"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { supabaseAdmin } from "@/lib/supabase/admin";

type ExpenseCategory = {
  id: string;
  name: string;
  description: string | null;
  sort_order: number;
  is_active: boolean;
};

function getTextValue(formData: FormData, fieldName: string) {
  const value = formData.get(fieldName);

  return typeof value === "string" ? value.trim() : "";
}

function normalizeCategoryName(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

function parseSortOrder(value: string) {
  const parsedValue = Number(value);

  if (
    !Number.isInteger(parsedValue) ||
    parsedValue < 0 ||
    parsedValue > 9999
  ) {
    return null;
  }

  return parsedValue;
}

function redirectToCategories(message: string): never {
  redirect(`/giderler/kategoriler?error=${encodeURIComponent(message)}`);
}

function redirectToEditCategory(
  categoryId: string,
  message: string
): never {
  redirect(
    `/giderler/kategoriler/${categoryId}/duzenle?error=${encodeURIComponent(
      message
    )}`
  );
}

function getDatabaseErrorMessage(error: { code?: string } | null) {
  if (error?.code === "23505") {
    return "Bu isimde bir gider kategorisi zaten bulunuyor.";
  }

  return "İşlem tamamlanamadı. Lütfen tekrar deneyin.";
}

function revalidateExpenseCategoryPages() {
  revalidatePath("/giderler");
  revalidatePath("/giderler/yeni");
  revalidatePath("/giderler/kategoriler");
  revalidatePath("/finans-raporlari");
  revalidatePath("/islem-gecmisi");
}

export async function createExpenseCategory(formData: FormData) {
  const currentUser = await requireAnyRole("admin");

  const name = normalizeCategoryName(getTextValue(formData, "name"));
  const description = getTextValue(formData, "description");
  const sortOrder = parseSortOrder(getTextValue(formData, "sortOrder"));

  if (!name || name.length < 2 || name.length > 100 || sortOrder === null) {
    redirectToCategories(
      "Kategori adı en az 2 karakter olmalı ve sıralama değeri geçerli bir sayı olmalı."
    );
  }

  const { data: categoryData, error } = await supabaseAdmin
    .from("expense_categories")
    .insert({
      name,
      description: description || null,
      sort_order: sortOrder,
      is_active: true,
    })
    .select("id, name, description, sort_order, is_active")
    .single();

  const category = categoryData as ExpenseCategory | null;

  if (error || !category) {
    console.error("[Gider kategorisi oluşturulamadı]", error);

    redirectToCategories(getDatabaseErrorMessage(error));
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "expense_category_created",
    entityType: "expense_category",
    entityId: category.id,
    summary: `Yeni gider kategorisi oluşturuldu: ${category.name}.`,
    metadata: {
      name: category.name,
      description: category.description,
      sort_order: category.sort_order,
      is_active: category.is_active,
    },
  });

  revalidateExpenseCategoryPages();

  redirect("/giderler/kategoriler?success=category-created");
}

export async function updateExpenseCategory(formData: FormData) {
  const currentUser = await requireAnyRole("admin");

  const categoryId = getTextValue(formData, "categoryId");
  const name = normalizeCategoryName(getTextValue(formData, "name"));
  const description = getTextValue(formData, "description");
  const sortOrder = parseSortOrder(getTextValue(formData, "sortOrder"));

  if (!categoryId || !name || name.length < 2 || name.length > 100) {
    redirectToEditCategory(
      categoryId,
      "Kategori adı en az 2 karakter olmalıdır."
    );
  }

  if (sortOrder === null) {
    redirectToEditCategory(
      categoryId,
      "Sıralama değeri geçerli bir tam sayı olmalıdır."
    );
  }

  const { data: existingData, error: existingError } = await supabaseAdmin
    .from("expense_categories")
    .select("id, name, description, sort_order, is_active")
    .eq("id", categoryId)
    .maybeSingle();

  const existingCategory = existingData as ExpenseCategory | null;

  if (existingError || !existingCategory) {
    console.error("[Gider kategorisi bulunamadı]", existingError);

    redirectToCategories("Gider kategorisi bulunamadı.");
  }

  const { data: updatedData, error: updateError } = await supabaseAdmin
    .from("expense_categories")
    .update({
      name,
      description: description || null,
      sort_order: sortOrder,
    })
    .eq("id", categoryId)
    .select("id, name, description, sort_order, is_active")
    .single();

  const updatedCategory = updatedData as ExpenseCategory | null;

  if (updateError || !updatedCategory) {
    console.error("[Gider kategorisi güncellenemedi]", updateError);

    redirectToEditCategory(
      categoryId,
      getDatabaseErrorMessage(updateError)
    );
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "expense_category_updated",
    entityType: "expense_category",
    entityId: updatedCategory.id,
    summary: `Gider kategorisi güncellendi: ${updatedCategory.name}.`,
    metadata: {
      previous: {
        name: existingCategory.name,
        description: existingCategory.description,
        sort_order: existingCategory.sort_order,
      },
      current: {
        name: updatedCategory.name,
        description: updatedCategory.description,
        sort_order: updatedCategory.sort_order,
      },
    },
  });

  revalidateExpenseCategoryPages();

  redirect("/giderler/kategoriler?success=category-updated");
}

export async function setExpenseCategoryStatus(formData: FormData) {
  const currentUser = await requireAnyRole("admin");

  const categoryId = getTextValue(formData, "categoryId");
  const nextIsActive = getTextValue(formData, "nextIsActive") === "true";

  if (!categoryId) {
    redirectToCategories("Gider kategorisi bulunamadı.");
  }

  const { data: categoryData, error: categoryError } = await supabaseAdmin
    .from("expense_categories")
    .select("id, name, description, sort_order, is_active")
    .eq("id", categoryId)
    .maybeSingle();

  const category = categoryData as ExpenseCategory | null;

  if (categoryError || !category) {
    console.error("[Gider kategorisi durumu alınamadı]", categoryError);

    redirectToCategories("Gider kategorisi bulunamadı.");
  }

  const { data: updatedData, error: updateError } = await supabaseAdmin
    .from("expense_categories")
    .update({
      is_active: nextIsActive,
    })
    .eq("id", categoryId)
    .select("id, name, description, sort_order, is_active")
    .single();

  const updatedCategory = updatedData as ExpenseCategory | null;

  if (updateError || !updatedCategory) {
    console.error("[Gider kategorisi durumu güncellenemedi]", updateError);

    redirectToCategories(
      "Kategori durumu güncellenemedi. Lütfen tekrar deneyin."
    );
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    action: nextIsActive
      ? "expense_category_activated"
      : "expense_category_deactivated",
    entityType: "expense_category",
    entityId: updatedCategory.id,
    summary: `Gider kategorisi ${
      nextIsActive ? "aktif edildi" : "pasife alındı"
    }: ${updatedCategory.name}.`,
    metadata: {
      name: updatedCategory.name,
      is_active: nextIsActive,
    },
  });

  revalidateExpenseCategoryPages();

  redirect(
    `/giderler/kategoriler?success=${
      nextIsActive ? "category-activated" : "category-deactivated"
    }`
  );
}