"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

function getTextValue(formData: FormData, fieldName: string) {
  const value = formData.get(fieldName);

  return typeof value === "string" ? value.trim() : "";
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

function redirectToEditPage(
  bookingId: string,
  message: string
): never {
  redirect(
    `/mekan-kullanimi/rezervasyonlar/${bookingId}/duzenle?error=${encodeURIComponent(
      message
    )}`
  );
}

function redirectToCancelPage(
  bookingId: string,
  message: string
): never {
  redirect(
    `/mekan-kullanimi/rezervasyonlar/${bookingId}/iptal?error=${encodeURIComponent(
      message
    )}`
  );
}

export async function updateFacilityBooking(formData: FormData) {
  await requireAnyRole("admin");

  const bookingId = getTextValue(formData, "bookingId");
  const areaId = getTextValue(formData, "areaId");
  const usageDate = getTextValue(formData, "usageDate");
  const startTime = getTextValue(formData, "startTime");
  const endTime = getTextValue(formData, "endTime");
  const purpose = getTextValue(formData, "purpose");
  const responsibleName = getTextValue(formData, "responsibleName");
  const responsiblePhone = getTextValue(formData, "responsiblePhone");
  const responsibleEmail = getTextValue(formData, "responsibleEmail");
  const note = getTextValue(formData, "note");
  const status = getTextValue(formData, "status");

  if (
    !bookingId ||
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
    redirectToEditPage(
      bookingId,
      "Lütfen tüm zorunlu alanları doğru şekilde doldurun."
    );
  }

  if (endTime <= startTime) {
    redirectToEditPage(
      bookingId,
      "Bitiş saati başlangıç saatinden sonra olmalıdır."
    );
  }

  if (
    responsibleEmail &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(responsibleEmail)
  ) {
    redirectToEditPage(bookingId, "Geçerli bir e-posta adresi girin.");
  }

  if (!["planned", "confirmed"].includes(status)) {
    redirectToEditPage(bookingId, "Geçerli bir rezervasyon durumu seçin.");
  }

  const { data: existingBooking, error: existingBookingError } =
    await supabaseAdmin
      .from("facility_bookings")
      .select("id")
      .eq("id", bookingId)
      .neq("status", "cancelled")
      .maybeSingle();

  if (existingBookingError || !existingBooking) {
    console.error("[Rezervasyon düzenleme kontrol hatası]", {
      existingBookingError,
    });

    redirectToEditPage(
      bookingId,
      "Rezervasyon bulunamadı veya daha önce iptal edilmiş."
    );
  }

  const { error } = await supabaseAdmin
    .from("facility_bookings")
    .update({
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
    })
    .eq("id", bookingId);

  if (error) {
    console.error("[Rezervasyon güncelleme hatası]", {
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
    });

    if (error.code === "23P01") {
      redirectToEditPage(
        bookingId,
        "Bu alan için seçtiğiniz tarih ve saat aralığında başka bir rezervasyon bulunuyor."
      );
    }

    redirectToEditPage(
      bookingId,
      "Rezervasyon güncellenemedi. Bilgileri kontrol edip tekrar deneyin."
    );
  }

  revalidatePath("/mekan-kullanimi");
  revalidatePath("/mekan-kullanimi/rezervasyonlar");

  redirect(
    `/mekan-kullanimi/rezervasyonlar?date=${usageDate}&success=booking-updated`
  );
}

export async function cancelFacilityBooking(formData: FormData) {
  await requireAnyRole("admin");

  const bookingId = getTextValue(formData, "bookingId");
  const cancellationReason = getTextValue(formData, "cancellationReason");

  if (!bookingId || !cancellationReason) {
    redirectToCancelPage(
      bookingId,
      "İptal nedeni zorunludur."
    );
  }

  const { data: booking, error: bookingError } = await supabaseAdmin
    .from("facility_bookings")
    .select("id, usage_date, status")
    .eq("id", bookingId)
    .maybeSingle();

  if (bookingError || !booking) {
    console.error("[Rezervasyon iptal kontrol hatası]", {
      bookingError,
    });

    redirectToCancelPage(bookingId, "Rezervasyon bulunamadı.");
  }

  if (booking.status === "cancelled") {
    redirectToCancelPage(
      bookingId,
      "Bu rezervasyon zaten iptal edilmiş."
    );
  }

  const { error } = await supabaseAdmin
    .from("facility_bookings")
    .update({
      status: "cancelled",
      cancelled_at: new Date().toISOString(),
      cancellation_reason: cancellationReason,
    })
    .eq("id", bookingId)
    .neq("status", "cancelled");

  if (error) {
    console.error("[Rezervasyon iptal hatası]", error);

    redirectToCancelPage(
      bookingId,
      "Rezervasyon iptal edilemedi. Lütfen tekrar deneyin."
    );
  }

  revalidatePath("/mekan-kullanimi");
  revalidatePath("/mekan-kullanimi/rezervasyonlar");

  redirect(
    `/mekan-kullanimi/rezervasyonlar?date=${booking.usage_date}&success=booking-cancelled`
  );
}