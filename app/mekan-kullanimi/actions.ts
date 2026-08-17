"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createAuditLog } from "@/lib/audit";

function getTextValue(formData: FormData, fieldName: string) {
  const value = formData.get(fieldName);

  return typeof value === "string" ? value.trim() : "";
}

function normalizeSingleLine(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

function parseOptionalPositiveInteger(value: string) {
  if (!value) {
    return null;
  }

  const numberValue = Number(value);

  if (
    !Number.isInteger(numberValue) ||
    numberValue <= 0 ||
    !Number.isFinite(numberValue)
  ) {
    return null;
  }

  return numberValue;
}

function parseSortOrder(value: string) {
  if (!value) {
    return 0;
  }

  const numberValue = Number(value);

  if (
    !Number.isInteger(numberValue) ||
    !Number.isFinite(numberValue) ||
    numberValue < 0 ||
    numberValue > 9999
  ) {
    return null;
  }

  return numberValue;
}

function redirectToFacilityPage(message: string): never {
  redirect(`/mekan-kullanimi?error=${encodeURIComponent(message)}`);
}

export async function createFacilityArea(formData: FormData) {
  const currentUser = await requirePermission("venue.areas.manage");

  const name = normalizeSingleLine(getTextValue(formData, "name"));
  const description = getTextValue(formData, "description");
  const capacityText = getTextValue(formData, "capacity");
  const sortOrderText = getTextValue(formData, "sortOrder");

  if (name.length < 2 || name.length > 100) {
    redirectToFacilityPage(
      "Alan adı 2 ile 100 karakter arasında olmalıdır."
    );
  }

  if (description.length > 500) {
    redirectToFacilityPage(
      "Alan açıklaması en fazla 500 karakter olabilir."
    );
  }

  const capacity = parseOptionalPositiveInteger(capacityText);

  if (capacityText && capacity === null) {
    redirectToFacilityPage(
      "Kapasite boş bırakılabilir veya pozitif bir tam sayı olmalıdır."
    );
  }

  const sortOrder = parseSortOrder(sortOrderText);

  if (sortOrder === null) {
    redirectToFacilityPage(
      "Sıralama değeri 0 ile 9999 arasında bir tam sayı olmalıdır."
    );
  }

  const { data: area, error } = await supabaseAdmin
    .from("facility_areas")
    .insert({
      name,
      description: description || null,
      capacity,
      sort_order: sortOrder,
      is_active: true,
    })
    .select("id")
    .single();

  if (error || !area) {
    console.error("[Mekân alanı oluşturma hatası]", {
      code: error?.code,
      message: error?.message,
      details: error?.details,
      hint: error?.hint,
    });

    if (error?.code === "23505") {
      redirectToFacilityPage(
        "Bu isimde bir alan zaten mevcut."
      );
    }

    if (error?.code === "23514") {
      redirectToFacilityPage(
        "Alan bilgilerinden biri izin verilen sınırların dışında."
      );
    }

    redirectToFacilityPage(
      "Alan kaydedilemedi. Bilgileri kontrol edip tekrar deneyin."
    );
  }

  try {
    await createAuditLog({
      actorUserId: currentUser.id,
      action: "facility_area_created",
      entityType: "facility_area",
      entityId: area.id,
      summary: `Mekân kullanım alanı oluşturuldu: ${name}.`,
      metadata: {
        name,
        capacity,
        sort_order: sortOrder,
        has_description: Boolean(description),
      },
    });
  } catch (auditError) {
    console.error("[Mekân alanı audit kaydı oluşturulamadı]", auditError);
  }

  revalidatePath("/mekan-kullanimi");
  revalidatePath("/mekan-kullanimi/rezervasyonlar");
  revalidatePath("/islem-gecmisi");

  redirect("/mekan-kullanimi?success=area-created");
}