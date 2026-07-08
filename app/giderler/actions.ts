"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { supabaseAdmin } from "@/lib/supabase/admin";

type ExpenseForCancellation = {
  id: string;
  expense_date: string;
  amount: number | string;
  payment_method: string;
  payee_name: string;
  reference_number: string | null;
  note: string | null;
  status: "posted" | "cancelled";
  expense_categories: {
    name: string;
  } | null;
};

function getTextValue(formData: FormData, fieldName: string) {
  const value = formData.get(fieldName);

  return typeof value === "string" ? value.trim() : "";
}

function redirectToNewExpenseForm(message: string): never {
  redirect(`/giderler/yeni?error=${encodeURIComponent(message)}`);
}

function getValidMonth(value: string) {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value) ? value : null;
}

function getExpensesUrl(month: string | null, success?: string) {
  const params = new URLSearchParams();

  if (month) {
    params.set("month", month);
  }

  if (success) {
    params.set("success", success);
  }

  const queryString = params.toString();

  return queryString ? `/giderler?${queryString}` : "/giderler";
}

function redirectToCancelExpensePage(
  expenseId: string,
  message: string,
  month: string | null
): never {
  const params = new URLSearchParams();

  if (month) {
    params.set("month", month);
  }

  params.set("error", message);

  redirect(`/giderler/${expenseId}/iptal?${params.toString()}`);
}

function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T12:00:00`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function parseMoney(value: string) {
  const normalizedValue = value.trim().replace(",", ".");

  if (!/^\d+(\.\d{1,2})?$/.test(normalizedValue)) {
    return null;
  }

  const amount = Number(normalizedValue);

  if (!Number.isFinite(amount) || amount <= 0) {
    return null;
  }

  return Math.round(amount * 100) / 100;
}

function paymentMethodLabel(paymentMethod: string) {
  const labels: Record<string, string> = {
    cash: "Elden ödeme",
    manual_bank: "Manuel banka ödemesi",
  };

  return labels[paymentMethod] ?? paymentMethod;
}

function formatEuro(amount: number) {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(amount);
}

export async function createExpense(formData: FormData) {
  const currentUser = await requireAnyRole("admin", "finance");

  const categoryId = getTextValue(formData, "categoryId");
  const expenseDate = getTextValue(formData, "expenseDate");
  const amountText = getTextValue(formData, "amount");
  const paymentMethod = getTextValue(formData, "paymentMethod");
  const payeeName = getTextValue(formData, "payeeName");
  const referenceNumber = getTextValue(formData, "referenceNumber");
  const note = getTextValue(formData, "note");

  const amount = parseMoney(amountText);

  if (
    !categoryId ||
    !expenseDate ||
    !isValidDate(expenseDate) ||
    !amount ||
    !paymentMethod ||
    !["cash", "manual_bank"].includes(paymentMethod) ||
    !payeeName
  ) {
    redirectToNewExpenseForm(
      "Lütfen tüm zorunlu alanları doğru şekilde doldurun."
    );
  }

  const { data: category, error: categoryError } = await supabaseAdmin
    .from("expense_categories")
    .select("id, name")
    .eq("id", categoryId)
    .eq("is_active", true)
    .maybeSingle();

  if (categoryError || !category) {
    console.error("[Gider kategorisi alınamadı]", categoryError);

    redirectToNewExpenseForm(
      "Seçilen gider kategorisi bulunamadı veya aktif değil."
    );
  }

  const { data: expense, error: expenseError } = await supabaseAdmin
    .from("expenses")
    .insert({
      category_id: categoryId,
      expense_date: expenseDate,
      amount,
      payment_method: paymentMethod,
      payee_name: payeeName,
      reference_number: referenceNumber || null,
      note: note || null,
      status: "posted",
      created_by_user_id: currentUser.id,
    })
    .select("id")
    .single();

  if (expenseError || !expense) {
    console.error("[Gider oluşturma hatası]", expenseError);

    redirectToNewExpenseForm(
      "Gider kaydedilemedi. Bilgileri kontrol edip tekrar deneyin."
    );
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "expense_created",
    entityType: "expense",
    entityId: expense.id,
    summary: `Yeni gider kaydedildi: ${category.name} · ${formatEuro(amount)}.`,
    metadata: {
      category_id: categoryId,
      category_name: category.name,
      expense_date: expenseDate,
      amount,
      payment_method: paymentMethod,
      payment_method_label: paymentMethodLabel(paymentMethod),
      payee_name: payeeName,
      reference_number: referenceNumber || null,
    },
  });

  revalidatePath("/");
  revalidatePath("/dashboard");
  revalidatePath("/giderler");
  revalidatePath("/finans-raporlari");
  revalidatePath("/islem-gecmisi");

  redirect("/giderler?success=expense-created");
}

export async function cancelExpense(formData: FormData) {
  const currentUser = await requireAnyRole("admin", "finance");

  const expenseId = getTextValue(formData, "expenseId");
  const cancellationReason = getTextValue(formData, "cancellationReason");
  const month = getValidMonth(getTextValue(formData, "month"));

  if (!expenseId || !cancellationReason) {
    redirectToCancelExpensePage(
      expenseId,
      "İptal nedeni zorunludur.",
      month
    );
  }

  const { data: expenseData, error: expenseError } = await supabaseAdmin
    .from("expenses")
    .select(
      "id, expense_date, amount, payment_method, payee_name, reference_number, note, status, expense_categories(name)"
    )
    .eq("id", expenseId)
    .maybeSingle();

  const expense =
    expenseData as unknown as ExpenseForCancellation | null;

  if (expenseError || !expense) {
    console.error("[İptal edilecek gider alınamadı]", expenseError);

    redirect(getExpensesUrl(month, "expense-not-found"));
  }

  if (expense.status !== "posted") {
    redirectToCancelExpensePage(
      expenseId,
      "Bu gider zaten iptal edilmiş veya geçerli durumda değil.",
      month
    );
  }

  const { data: updatedExpense, error: updateError } = await supabaseAdmin
    .from("expenses")
    .update({
      status: "cancelled",
      cancelled_at: new Date().toISOString(),
      cancellation_reason: cancellationReason,
      cancelled_by_user_id: currentUser.id,
    })
    .eq("id", expenseId)
    .eq("status", "posted")
    .select("id")
    .maybeSingle();

  if (updateError || !updatedExpense) {
    console.error("[Gider iptal hatası]", updateError);

    redirectToCancelExpensePage(
      expenseId,
      "Gider iptal edilemedi. Lütfen tekrar deneyin.",
      month
    );
  }

  const categoryName = expense.expense_categories?.name ?? "Kategori yok";
  const amount = Number(expense.amount);

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "expense_cancelled",
    entityType: "expense",
    entityId: expenseId,
    summary: `Gider iptal edildi: ${categoryName} · ${formatEuro(amount)}.`,
    metadata: {
      category_name: categoryName,
      expense_date: expense.expense_date,
      amount,
      payment_method: expense.payment_method,
      payment_method_label: paymentMethodLabel(expense.payment_method),
      payee_name: expense.payee_name,
      reference_number: expense.reference_number,
      cancellation_reason: cancellationReason,
    },
  });

  revalidatePath("/");
  revalidatePath("/dashboard");
  revalidatePath("/giderler");
  revalidatePath("/finans-raporlari");
  revalidatePath("/islem-gecmisi");

  redirect(getExpensesUrl(month, "expense-cancelled"));
}