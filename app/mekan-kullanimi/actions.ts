"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createAuditLog } from "@/lib/audit";

function getTextValue(formData: FormData, fieldName: string) {
  const value = formData.get(fieldName);

  return typeof value === "string" ? value.trim() : "";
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

  return Number.isInteger(numberValue) && Number.isFinite(numberValue)
    ? numberValue
    : 0;
}

function redirectToFacilityPage(message: string): never {
  redirect(`/mekan-kullanimi?error=${encodeURIComponent(message)}`);
}

export async function createFacilityArea(formData: FormData) {
  const currentUser = await requireAnyRole("admin");

  const name = getTextValue(formData, "name");
  const description = getTextValue(formData, "description");
  const capacityText = getTextValue(formData, "capacity");
  const sortOrderText = getTextValue(formData, "sortOrder");

  if (!name) {
    redirectToFacilityPage("Lütfen alan adını girin.");
  }

  const capacity = parseOptionalPositiveInteger(capacityText);

  if (capacityText && capacity === null) {
    redirectToFacilityPage(
      "Kapasite boş bırakılabilir veya pozitif bir tam sayı olmalıdır."
    );
  }

  const sortOrder = parseSortOrder(sortOrderText);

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
    });

    if (error?.code === "23505") {
      redirectToFacilityPage("Bu isimde bir alan zaten mevcut.");
    }

    redirectToFacilityPage(
      "Alan kaydedilemedi. Bilgileri kontrol edip tekrar deneyin."
    );
  }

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
    },
  });

  revalidatePath("/mekan-kullanimi");
  revalidatePath("/islem-gecmisi");

  redirect("/mekan-kullanimi?success=area-created");
}