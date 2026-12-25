"use server";

import { getLocale } from "next-intl/server";
import { requireAnyRole } from "@/lib/auth";
import { getActivePortalRole } from "@/lib/active-portal-view";
import { getGuardianStudentIds } from "@/lib/guardian/access";
import { supabaseAdmin } from "@/lib/supabase/admin";

type ReviewDecision = "approve" | "request_changes";
type ReviewResult = { ok: boolean; message: string };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function reviewChildDiary(
  weekId: string,
  decision: ReviewDecision,
  note: string,
): Promise<ReviewResult> {
  const user = await requireAnyRole("guardian");
  const isGerman = (await getLocale()) === "de";
  const text = (turkish: string, german: string) =>
    isGerman ? german : turkish;

  if ((await getActivePortalRole(user)) !== "guardian") {
    return { ok: false, message: text(
        "Veli görünümü aktif değil.",
        "Die Elternansicht ist nicht aktiv.",
      ) };
  }

  // Keep diagnostics specific without logging sensitive diary contents.
  if (typeof weekId !== "string" || !UUID_PATTERN.test(weekId)) {
    console.error("[Veli günlük kararı] Geçersiz hafta kimliği", {
      valueType: typeof weekId,
      valueLength: typeof weekId === "string" ? weekId.length : null,
    });
    return { ok: false, message: text(
        "Günlük kimliği geçersiz. Sayfayı yenileyip tekrar deneyin.",
        "Das Lerntagebuch ist ungültig. Bitte lade die Seite neu und versuche es erneut.",
      ) };
  }

  if (decision !== "approve" && decision !== "request_changes") {
    console.error("[Veli günlük kararı] Geçersiz karar", { valueType: typeof decision });
    return { ok: false, message: text(
        "Karar bilgisi geçersiz. Sayfayı yenileyip tekrar deneyin.",
        "Die Entscheidung ist ungültig. Bitte lade die Seite neu und versuche es erneut.",
      ) };
  }

  if (typeof note !== "string" || note.length > 4000) {
    console.error("[Veli günlük kararı] Geçersiz not", {
      valueType: typeof note,
      valueLength: typeof note === "string" ? note.length : null,
    });
    return { ok: false, message: text(
        "Veli notu geçersiz veya 4000 karakterden uzun.",
        "Die Elternnotiz ist ungültig oder länger als 4000 Zeichen.",
      ) };
  }

  const parentNote = note.trim();
  if (decision === "request_changes" && !parentNote) {
    return { ok: false, message: text(
        "Düzeltme istemek için açıklama yazmalısın.",
        "Bitte beschreibe, was korrigiert werden soll.",
      ) };
  }

  const studentIds = await getGuardianStudentIds(user);
  if (!studentIds.length) {
    return { ok: false, message: text(
        "Aktif çocuk bağlantısı bulunamadı.",
        "Es ist kein aktives Kind verknüpft.",
      ) };
  }

  const { data: week, error: lookupError } = await supabaseAdmin
    .from("learning_diary_weeks")
    .select("student_id,status")
    .eq("id", weekId)
    .maybeSingle();

  if (lookupError) {
    console.error("[Veli günlük kararı] Hafta sorgu hatası", { code: lookupError.code });
    return { ok: false, message: text(
        "Günlük doğrulanamadı. Tekrar deneyin.",
        "Das Lerntagebuch konnte nicht geprüft werden. Bitte versuche es erneut.",
      ) };
  }

  if (!week || !studentIds.includes(week.student_id) || week.status !== "submitted") {
    return {
      ok: false,
      message: text(
        "Bu günlük için işlem yetkiniz yok veya kayıt artık kontrol beklemiyor.",
        "Du hast dafür keine Berechtigung oder das Lerntagebuch wartet nicht mehr auf eine Prüfung.",
      ),
    };
  }

  const { error } = await supabaseAdmin.rpc("review_student_learning_diary_as_guardian", {
    p_user_id: user.id,
    p_diary_week_id: weekId,
    p_decision: decision,
    p_parent_note: parentNote || null,
  });

  if (error) {
    console.error("[Veli günlük kararı] RPC hatası", {
      code: error.code,
      message: error.message,
    });
    return { ok: false, message: text(
        "İşlem kaydedilemedi. Lütfen tekrar dene.",
        "Die Entscheidung konnte nicht gespeichert werden. Bitte versuche es erneut.",
      ) };
  }

  return {
    ok: true,
    message: decision === "approve"
      ? text(
        "Günlük onaylandı.",
        "Lerntagebuch wurde freigegeben.",
      )
      : text(
        "Düzeltme isteği öğrenciye iletildi.",
        "Die Korrektur wurde angefordert.",
      ),
  };
}
