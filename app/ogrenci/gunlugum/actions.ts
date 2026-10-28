"use server";

import { requireAnyRole } from "@/lib/auth";
import { getActivePortalRole } from "@/lib/active-portal-view";
import { requireStudentAccount } from "@/lib/student/access";
import { supabaseAdmin } from "@/lib/supabase/admin";

export type DiaryDay = {
  day_of_week: number;
  quran_pages: number | null;
  quran_activity: "elifba" | "quran" | "surah" | null;
  memorization_name: string | null;
  book_pages: number | null;
  memorization_review: boolean | null;
  prayer_fajr: boolean | null;
  prayer_dhuhr: boolean | null;
  prayer_asr: boolean | null;
  prayer_maghrib: boolean | null;
  prayer_isha: boolean | null;
};
export type DiaryDraftInput = {
  academicYearId: string;
  weekNumber: number;
  studentNote: string;
  bookTitle: string;
  days: DiaryDay[];
};
export type DiaryActionResult = { ok: boolean; message: string };
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const booleanFields = ["memorization_review", "prayer_fajr", "prayer_dhuhr", "prayer_asr", "prayer_maghrib", "prayer_isha"] as const;

export async function saveDiaryDraft(input: DiaryDraftInput): Promise<DiaryActionResult> {
  const user = await requireAnyRole("student");
  if ((await getActivePortalRole(user)) !== "student") return { ok: false, message: "Öğrenci görünümü aktif değil." };
  await requireStudentAccount(); // Identity and student association revalidated on every write.
  if (!input || typeof input !== "object" || !uuidPattern.test(input.academicYearId ?? "") ||
      !Number.isInteger(input.weekNumber) || input.weekNumber < 1 || input.weekNumber > 40 ||
      typeof input.studentNote !== "string" || input.studentNote.length > 4000 ||
      typeof input.bookTitle !== "string" || input.bookTitle.length > 300 ||
      !Array.isArray(input.days) || input.days.length !== 7) {
    return { ok: false, message: "Günlük bilgileri geçersiz." };
  }
  const seen = new Set<number>();
  for (const day of input.days) {
    if (!day || !Number.isInteger(day.day_of_week) || day.day_of_week < 1 || day.day_of_week > 7 || seen.has(day.day_of_week)) {
      return { ok: false, message: "Gün bilgileri hatalı." };
    }
    seen.add(day.day_of_week);
    for (const field of ["quran_pages", "book_pages"] as const) {
      const value = day[field];
      if (value !== null && (!Number.isInteger(value) || value < 0 || value > 1000)) {
        return { ok: false, message: "Sayfa sayısı 0–1000 arasında olmalı." };
      }
    }
    if (day.quran_activity !== null && !["elifba", "quran", "surah"].includes(day.quran_activity)) {
      return { ok: false, message: "Kur'an çalışma türü geçersiz." };
    }
    if (day.memorization_name !== null && (typeof day.memorization_name !== "string" || day.memorization_name.length > 120)) {
      return { ok: false, message: "Ezber adı geçersiz." };
    }
    for (const field of booleanFields) {
      const value = day[field];
      if (value !== null && typeof value !== "boolean") return { ok: false, message: "Takip seçimi geçersiz." };
    }
  }

  const { error } = await supabaseAdmin.rpc("save_student_learning_diary_draft_v2", {
    p_user_id: user.id,
    p_academic_year_id: input.academicYearId,
    p_week_number: input.weekNumber,
    p_student_note: input.studentNote.trim() || null,
    p_book_title: input.bookTitle.trim() || null,
    p_days: input.days,
  });
  if (error) {
    console.error("[Öğrenme günlüğü taslak kaydı başarısız]", { code: error.code });
    return { ok: false, message: "Taslak kaydedilemedi. Haftanın açık olduğunu kontrol et veya daha sonra tekrar dene." };
  }
  return { ok: true, message: "Taslak kaydedildi." };
}
