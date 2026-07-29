"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createAuditLog } from "@/lib/audit";
import {
  get24HourTimeFromForm,
  isValid24HourTime,
} from "@/lib/time";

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

export async function createFacilityBooking(formData: FormData) {
  const currentUser = await requirePermission("venue.bookings.create");

  const areaId = getTextValue(formData, "areaId");
  const usageDate = getTextValue(formData, "usageDate");
  const startTime = get24HourTimeFromForm(formData, "startTime");
  const endTime = get24HourTimeFromForm(formData, "endTime");
  const purpose = getTextValue(formData, "purpose");

  const responsibleName = getTextValue(formData, "responsibleName");
  const responsiblePhone = getTextValue(formData, "responsiblePhone");
  const responsibleEmail = getTextValue(formData, "responsibleEmail");

  const note = getTextValue(formData, "note");
  const requestedStatus = getTextValue(formData, "status") || "planned";
  const status = hasPermission(
    currentUser.role,
    "venue.bookings.manageAll"
  )
    ? requestedStatus
    : "planned";

  if (
    !areaId ||
    !usageDate ||
    !isValidDate(usageDate) ||
    !startTime ||
    !isValid24HourTime(startTime) ||
    !endTime ||
    !isValid24HourTime(endTime) ||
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
    .select("id, usage_date")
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

  const redirectDate = booking.usage_date ?? usageDate;

  redirect(
    `/mekan-kullanimi/rezervasyonlar?date=${redirectDate}&success=booking-created&focus=${booking.id}#booking-${booking.id}`
  );
}