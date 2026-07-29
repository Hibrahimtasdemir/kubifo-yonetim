"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  requireFacilityBookingManagementAccess,
} from "@/lib/auth";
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
  const bookingId = getTextValue(formData, "bookingId");

  if (!bookingId) {
    redirect("/mekan-kullanimi/rezervasyonlar?error=Rezervasyon%20kimliği%20eksik.");
  }

  const access =
    await requireFacilityBookingManagementAccess(bookingId);
  const currentUser = access.user;
  const areaId = getTextValue(formData, "areaId");
  const usageDate = getTextValue(formData, "usageDate");
  const startTime = get24HourTimeFromForm(formData, "startTime");
  const endTime = get24HourTimeFromForm(formData, "endTime");
  const purpose = getTextValue(formData, "purpose");
  const responsibleName = getTextValue(formData, "responsibleName");
  const responsiblePhone = getTextValue(formData, "responsiblePhone");
  const responsibleEmail = getTextValue(formData, "responsibleEmail");
  const note = getTextValue(formData, "note");
  const requestedStatus = getTextValue(formData, "status");
  const status = access.canManageAll
    ? requestedStatus
    : "planned";

  if (
    !bookingId ||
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

  let existingBookingQuery = supabaseAdmin
    .from("facility_bookings")
    .select(
      "id, area_id, usage_date, start_time, end_time, status, created_by_user_id"
    )
    .eq("id", bookingId)
    .neq("status", "cancelled");

  if (!access.canManageAll) {
    existingBookingQuery = existingBookingQuery.eq(
      "created_by_user_id",
      currentUser.id
    );
  }

  const { data: existingBooking, error: existingBookingError } =
    await existingBookingQuery.maybeSingle();

  if (existingBookingError || !existingBooking) {
    console.error("[Rezervasyon düzenleme kontrol hatası]", {
      existingBookingError,
    });

    redirectToEditPage(
      bookingId,
      "Rezervasyon bulunamadı veya daha önce iptal edilmiş."
    );
  }

  let updateQuery = supabaseAdmin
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
    .eq("id", bookingId)
    .neq("status", "cancelled");

  if (!access.canManageAll) {
    updateQuery = updateQuery.eq(
      "created_by_user_id",
      currentUser.id
    );
  }

  const { error } = await updateQuery;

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

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "facility_booking_updated",
    entityType: "facility_booking",
    entityId: bookingId,
    summary: `Mekân rezervasyonu güncellendi (${usageDate} · ${startTime}–${endTime}).`,
    metadata: {
      previous: {
        area_id: existingBooking.area_id,
        usage_date: existingBooking.usage_date,
        start_time: existingBooking.start_time,
        end_time: existingBooking.end_time,
        status: existingBooking.status,
      },
      current: {
        area_id: areaId,
        usage_date: usageDate,
        start_time: startTime,
        end_time: endTime,
        status,
      },
    },
  });

  revalidatePath("/mekan-kullanimi");
  revalidatePath("/mekan-kullanimi/rezervasyonlar");
  revalidatePath("/islem-gecmisi");

  redirect(
    `/mekan-kullanimi/rezervasyonlar?date=${usageDate}&success=booking-updated&focus=${bookingId}#booking-${bookingId}`
  );
}

export async function cancelFacilityBooking(formData: FormData) {
  const bookingId = getTextValue(formData, "bookingId");

  if (!bookingId) {
    redirect("/mekan-kullanimi/rezervasyonlar?error=Rezervasyon%20kimliği%20eksik.");
  }

  const access =
    await requireFacilityBookingManagementAccess(bookingId);
  const currentUser = access.user;
  const cancellationReason = getTextValue(formData, "cancellationReason");

  if (!bookingId || !cancellationReason) {
    redirectToCancelPage(bookingId, "İptal nedeni zorunludur.");
  }

  let bookingQuery = supabaseAdmin
    .from("facility_bookings")
    .select(
      "id, area_id, usage_date, start_time, end_time, status, created_by_user_id"
    )
    .eq("id", bookingId);

  if (!access.canManageAll) {
    bookingQuery = bookingQuery.eq(
      "created_by_user_id",
      currentUser.id
    );
  }

  const { data: booking, error: bookingError } =
    await bookingQuery.maybeSingle();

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

  let cancelQuery = supabaseAdmin
    .from("facility_bookings")
    .update({
      status: "cancelled",
      cancelled_at: new Date().toISOString(),
      cancellation_reason: cancellationReason,
    })
    .eq("id", bookingId)
    .neq("status", "cancelled");

  if (!access.canManageAll) {
    cancelQuery = cancelQuery.eq(
      "created_by_user_id",
      currentUser.id
    );
  }

  const { error } = await cancelQuery;

  if (error) {
    console.error("[Rezervasyon iptal hatası]", error);

    redirectToCancelPage(
      bookingId,
      "Rezervasyon iptal edilemedi. Lütfen tekrar deneyin."
    );
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "facility_booking_cancelled",
    entityType: "facility_booking",
    entityId: bookingId,
    summary: `Mekân rezervasyonu iptal edildi (${booking.usage_date} · ${booking.start_time.slice(
      0,
      5
    )}–${booking.end_time.slice(0, 5)}).`,
    metadata: {
      area_id: booking.area_id,
      usage_date: booking.usage_date,
      start_time: booking.start_time,
      end_time: booking.end_time,
      cancellation_reason: cancellationReason,
    },
  });

  revalidatePath("/mekan-kullanimi");
  revalidatePath("/mekan-kullanimi/rezervasyonlar");
  revalidatePath("/islem-gecmisi");

  redirect(
    `/mekan-kullanimi/rezervasyonlar?date=${booking.usage_date}&success=booking-cancelled&focus=${bookingId}#booking-${bookingId}`
  );
}