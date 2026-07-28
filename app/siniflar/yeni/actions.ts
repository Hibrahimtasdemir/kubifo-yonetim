"use server";

import { redirect } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

function getStringValue(formData: FormData, key: string) {
  const value = formData.get(key);

  return typeof value === "string" ? value.trim() : "";
}

function isValidTime(value: string) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

const VALID_MEETING_DAYS = new Set([
  "Pazartesi",
  "Salı",
  "Çarşamba",
  "Perşembe",
  "Cuma",
  "Cumartesi",
  "Pazar",
]);

export async function createClassRoom(formData: FormData) {
  await requireAnyRole("admin");

  const name = getStringValue(formData, "name");
  const academicYear = getStringValue(formData, "academicYear");
  const meetingDay = getStringValue(formData, "meetingDay");
  const startTime = getStringValue(formData, "startTime");
  const endTime = getStringValue(formData, "endTime");
  const room = getStringValue(formData, "room");
  const notes = getStringValue(formData, "notes");

  if (!name) {
    redirect("/siniflar/yeni?error=Sınıf adı boş bırakılamaz.");
  }

  if (!academicYear) {
    redirect("/siniflar/yeni?error=Akademik yıl boş bırakılamaz.");
  }

  if (!meetingDay) {
    redirect("/siniflar/yeni?error=Ders günü boş bırakılamaz.");
  }

  if (!VALID_MEETING_DAYS.has(meetingDay)) {
    redirect(
      "/siniflar/yeni?error=Geçerli ve belirli bir ders günü seçmelisin.",
    );
  }

  if (!isValidTime(startTime) || !isValidTime(endTime)) {
    redirect(
      "/siniflar/yeni?error=Başlangıç ve bitiş saati geçerli olmalıdır."
    );
  }

  if (startTime >= endTime) {
    redirect(
      "/siniflar/yeni?error=Bitiş saati başlangıç saatinden sonra olmalıdır."
    );
  }

  const { error } = await supabaseAdmin.from("classes").insert({
    name,
    academic_year: academicYear,
    meeting_day: meetingDay,
    start_time: startTime,
    end_time: endTime,
    room: room || null,
    notes: notes || null,
    is_active: true,
  });

  if (error) {
    console.error("[Sınıf oluşturulamadı]", {
      message: error.message,
      code: error.code,
    });

    redirect(
      `/siniflar/yeni?error=${encodeURIComponent(
        "Sınıf oluşturulamadı. Lütfen tekrar dene."
      )}`
    );
  }

  redirect("/siniflar?success=class-created");
}