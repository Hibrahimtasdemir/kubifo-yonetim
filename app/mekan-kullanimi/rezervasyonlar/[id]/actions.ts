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

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function getTextValue(formData: FormData, fieldName: string) {
  const value = formData.get(fieldName);

  return typeof value === "string" ? value.trim() : "";
}

function normalizeSingleLine(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

function isValidUuid(value: string) {
  return UUID_PATTERN.test(value);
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

function revalidateFacilityBookingPages() {
  revalidatePath("/mekan-kullanimi");
  revalidatePath("/mekan-kullanimi/rezervasyonlar");
  revalidatePath("/islem-gecmisi");
}

export async function updateFacilityBooking(formData: FormData) {
  const bookingId = getTextValue(formData, "bookingId");

  if (!isValidUuid(bookingId)) {
    redirect(
      "/mekan-kullanimi/rezervasyonlar?error=Rezervasyon%20kimliği%20geçersiz."
    );
  }

  const access =
    await requireFacilityBookingManagementAccess(bookingId);
  const currentUser = access.user;

  const areaId = getTextValue(formData, "areaId");
  const usageDate = getTextValue(formData, "usageDate");
  const startTime = get24HourTimeFromForm(formData, "startTime");
  const endTime = get24HourTimeFromForm(formData, "endTime");
  const purpose = normalizeSingleLine(getTextValue(formData, "purpose"));
  const responsibleName = normalizeSingleLine(
    getTextValue(formData, "responsibleName")
  );
  const responsiblePhone = getTextValue(formData, "responsiblePhone");
  const responsibleEmail = getTextValue(formData, "responsibleEmail");
  const note = getTextValue(formData, "note");
  const requestedStatus = getTextValue(formData, "status");

  const status = access.canManageAll
    ? requestedStatus
    : "planned";

  if (
    !isValidUuid(areaId) ||
    !usageDate ||
    !isValidDate(usageDate) ||
    !startTime ||
    !isValid24HourTime(startTime) ||
    !endTime ||
    !isValid24HourTime(endTime) ||
    purpose.length < 2 ||
    purpose.length > 200 ||
    responsibleName.length < 2 ||
    responsibleName.length > 150 ||
    !responsiblePhone ||
    responsiblePhone.length > 50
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

  if (responsibleEmail.length > 254) {
    redirectToEditPage(
      bookingId,
      "E-posta adresi en fazla 254 karakter olabilir."
    );
  }

  if (
    responsibleEmail &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(responsibleEmail)
  ) {
    redirectToEditPage(
      bookingId,
      "Geçerli bir e-posta adresi girin."
    );
  }

  if (note.length > 1000) {
    redirectToEditPage(
      bookingId,
      "Rezervasyon notu en fazla 1000 karakter olabilir."
    );
  }

  if (!["planned", "confirmed"].includes(status)) {
    redirectToEditPage(
      bookingId,
      "Geçerli bir rezervasyon durumu seçin."
    );
  }

  const { data: area, error: areaError } = await supabaseAdmin
    .from("facility_areas")
    .select("id, name")
    .eq("id", areaId)
    .eq("is_active", true)
    .maybeSingle();

  if (areaError || !area) {
    console.error("[Rezervasyon alanı doğrulanamadı]", {
      message: areaError?.message,
      code: areaError?.code,
    });

    redirectToEditPage(
      bookingId,
      "Seçilen alan bulunamadı veya artık aktif değil."
    );
  }

  let existingBookingQuery = supabaseAdmin
    .from("facility_bookings")
    .select(
      "id, area_id, usage_date, start_time, end_time, status, created_by_user_id, updated_at"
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
    .eq("updated_at", existingBooking.updated_at)
    .neq("status", "cancelled");

  if (!access.canManageAll) {
    updateQuery = updateQuery.eq(
      "created_by_user_id",
      currentUser.id
    );
  }

  const { data: updatedBooking, error } = await updateQuery
    .select("id")
    .maybeSingle();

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

    if (error.code === "23514") {
      redirectToEditPage(
        bookingId,
        "Rezervasyon alanlarından biri izin verilen sınırların dışında."
      );
    }

    redirectToEditPage(
      bookingId,
      "Rezervasyon güncellenemedi. Bilgileri kontrol edip tekrar deneyin."
    );
  }

  if (!updatedBooking) {
    const { data: latestBooking } = await supabaseAdmin
      .from("facility_bookings")
      .select("status")
      .eq("id", bookingId)
      .maybeSingle();

    if (latestBooking?.status === "cancelled") {
      redirectToEditPage(
        bookingId,
        "Rezervasyon bu sırada iptal edildi ve artık düzenlenemez."
      );
    }

    redirectToEditPage(
      bookingId,
      "Rezervasyon başka bir işlemle güncellendi. Sayfayı yenileyip tekrar deneyin."
    );
  }

  try {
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
          area_name: area.name,
          usage_date: usageDate,
          start_time: startTime,
          end_time: endTime,
          status,
          has_note: Boolean(note),
        },
      },
    });
  } catch (auditError) {
    console.error(
      "[Rezervasyon güncelleme audit kaydı oluşturulamadı]",
      auditError
    );
  }

  revalidateFacilityBookingPages();

  redirect(
    `/mekan-kullanimi/rezervasyonlar?date=${usageDate}&success=booking-updated&focus=${bookingId}#booking-${bookingId}`
  );
}

export async function cancelFacilityBooking(formData: FormData) {
  const bookingId = getTextValue(formData, "bookingId");

  if (!isValidUuid(bookingId)) {
    redirect(
      "/mekan-kullanimi/rezervasyonlar?error=Rezervasyon%20kimliği%20geçersiz."
    );
  }

  const access =
    await requireFacilityBookingManagementAccess(bookingId);
  const currentUser = access.user;
  const cancellationReason = getTextValue(
    formData,
    "cancellationReason"
  );

  if (
    cancellationReason.length < 3 ||
    cancellationReason.length > 500
  ) {
    redirectToCancelPage(
      bookingId,
      "İptal nedeni 3 ile 500 karakter arasında olmalıdır."
    );
  }

  let bookingQuery = supabaseAdmin
    .from("facility_bookings")
    .select(
      "id, area_id, usage_date, start_time, end_time, status, created_by_user_id, updated_at"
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

    redirectToCancelPage(
      bookingId,
      "Rezervasyon bulunamadı."
    );
  }

  if (booking.status === "cancelled") {
    redirect(
      `/mekan-kullanimi/rezervasyonlar?date=${booking.usage_date}&success=booking-cancelled&focus=${bookingId}#booking-${bookingId}`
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
    .eq("updated_at", booking.updated_at)
    .neq("status", "cancelled");

  if (!access.canManageAll) {
    cancelQuery = cancelQuery.eq(
      "created_by_user_id",
      currentUser.id
    );
  }

  const { data: cancelledBooking, error } = await cancelQuery
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("[Rezervasyon iptal hatası]", {
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
    });

    if (error.code === "23514") {
      redirectToCancelPage(
        bookingId,
        "İptal bilgileri izin verilen sınırların dışında."
      );
    }

    redirectToCancelPage(
      bookingId,
      "Rezervasyon iptal edilemedi. Lütfen tekrar deneyin."
    );
  }

  if (!cancelledBooking) {
    const { data: latestBooking } = await supabaseAdmin
      .from("facility_bookings")
      .select("status")
      .eq("id", bookingId)
      .maybeSingle();

    if (latestBooking?.status === "cancelled") {
      redirect(
        `/mekan-kullanimi/rezervasyonlar?date=${booking.usage_date}&success=booking-cancelled&focus=${bookingId}#booking-${bookingId}`
      );
    }

    redirectToCancelPage(
      bookingId,
      "Rezervasyon başka bir işlemle güncellendi. Sayfayı yenileyip tekrar deneyin."
    );
  }

  try {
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
        has_cancellation_reason: true,
      },
    });
  } catch (auditError) {
    console.error(
      "[Rezervasyon iptal audit kaydı oluşturulamadı]",
      auditError
    );
  }

  revalidateFacilityBookingPages();

  redirect(
    `/mekan-kullanimi/rezervasyonlar?date=${booking.usage_date}&success=booking-cancelled&focus=${bookingId}#booking-${bookingId}`
  );
}