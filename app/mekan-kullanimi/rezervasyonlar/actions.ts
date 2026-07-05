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

function redirectToBookingPage(message: string, date?: string): never {
  const params = new URLSearchParams({
    error: message,
  });

  if (date) {
    params.set("date", date);
  }

  redirect(`/mekan-kullanimi/rezervasyonlar?${params.toString()}`);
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

function isValidTime(value: string) {
  return /^\d{2}:\d{2}$/.test(value);
}

export async function createFacilityBooking(formData: FormData) {
  const currentUser = await requireAnyRole("admin");

  const areaId = getTextValue(formData, "areaId");
  const usageDate = getTextValue(formData, "usageDate");
  const startTime = getTextValue(formData, "startTime");
  const endTime = getTextValue(formData, "endTime");
  const purpose = getTextValue(formData, "purpose");

  const responsibleName = getTextValue(formData, "responsibleName");
  const responsiblePhone = getTextValue(formData, "responsiblePhone");
  const responsibleEmail = getTextValue(formData, "responsibleEmail");

  const note = getTextValue(formData, "note");
  const status = getTextValue(formData, "status") || "planned";

  if (
    !areaId ||
    !usageDate ||
    !isValidDate(usageDate) ||
    !startTime ||
    !isValidTime(startTime) ||
    !endTime ||
    !isValidTime(endTime) ||
    !purpose ||
    !responsibleName ||
    !responsiblePhone
  ) {
    redirectToBookingPage(
      "Lütfen tüm zorunlu alanları doğru şekilde doldurun.",
      usageDate
    );
  }

  if (endTime <= startTime) {
    redirectToBookingPage(
      "Bitiş saati başlangıç saatinden sonra olmalıdır.",
      usageDate
    );
  }

  if (
    responsibleEmail &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(responsibleEmail)
  ) {
    redirectToBookingPage(
      "Geçerli bir e-posta adresi girin.",
      usageDate
    );
  }

  if (!["planned", "confirmed"].includes(status)) {
    redirectToBookingPage("Geçersiz rezervasyon durumu.", usageDate);
  }

  const { data: booking, error } = await supabaseAdmin
    .from("facility_bookings")
    .insert({
      area_id: areaId,
      usage_date: usageDate,
      start_time: startTime,
      end_time: endTime,
      purpose,
      responsible_name: responsibleName,
      responsible_phone: responsiblePhone,
      responsible_email: responsibleEmail || null,
      note: note || null,
      status,
      created_by_user_id: currentUser.id,
    })
    .select("id")
    .single();

  if (error || !booking) {
    console.error("[Mekân rezervasyonu oluşturma hatası]", {
      code: error?.code,
      message: error?.message,
      details: error?.details,
      hint: error?.hint,
    });

    if (error?.code === "23P01") {
      redirectToBookingPage(
        "Bu alan için seçtiğiniz tarih ve saat aralığında başka bir rezervasyon bulunuyor.",
        usageDate
      );
    }

    redirectToBookingPage(
      "Rezervasyon kaydedilemedi. Bilgileri kontrol edip tekrar deneyin.",
      usageDate
    );
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "facility_booking_created",
    entityType: "facility_booking",
    entityId: booking.id,
    summary: `Mekân rezervasyonu oluşturuldu (${usageDate} · ${startTime}–${endTime}).`,
    metadata: {
      area_id: areaId,
      usage_date: usageDate,
      start_time: startTime,
      end_time: endTime,
      status,
    },
  });

  revalidatePath("/mekan-kullanimi");
  revalidatePath("/mekan-kullanimi/rezervasyonlar");
  revalidatePath("/islem-gecmisi");

  redirect(
    `/mekan-kullanimi/rezervasyonlar?date=${usageDate}&success=booking-created`
  );
}