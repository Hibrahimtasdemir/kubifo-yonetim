"use server";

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

  if ((await getActivePortalRole(user)) !== "guardian") {
    return { ok: false, message: "Veli görünümü aktif değil." };
  }

  // Keep diagnostics specific without logging sensitive diary contents.
  if (typeof weekId !== "string" || !UUID_PATTERN.test(weekId)) {
    console.error("[Veli günlük kararı] Geçersiz hafta kimliği", {
      valueType: typeof weekId,
      valueLength: typeof weekId === "string" ? weekId.length : null,
    });
    return { ok: false, message: "Günlük kimliği geçersiz. Sayfayı yenileyip tekrar deneyin." };
  }

  if (decision !== "approve" && decision !== "request_changes") {
    console.error("[Veli günlük kararı] Geçersiz karar", { valueType: typeof decision });
    return { ok: false, message: "Karar bilgisi geçersiz. Sayfayı yenileyip tekrar deneyin." };
  }

  if (typeof note !== "string" || note.length > 4000) {
    console.error("[Veli günlük kararı] Geçersiz not", {
      valueType: typeof note,
      valueLength: typeof note === "string" ? note.length : null,
    });
    return { ok: false, message: "Veli notu geçersiz veya 4000 karakterden uzun." };
  }

  const parentNote = note.trim();
  if (decision === "request_changes" && !parentNote) {
    return { ok: false, message: "Düzeltme istemek için açıklama yazmalısın." };
  }

  const studentIds = await getGuardianStudentIds(user);
  if (!studentIds.length) {
    return { ok: false, message: "Aktif çocuk bağlantısı bulunamadı." };
  }

  const { data: week, error: lookupError } = await supabaseAdmin
    .from("learning_diary_weeks")
    .select("student_id,status")
    .eq("id", weekId)
    .maybeSingle();

  if (lookupError) {
    console.error("[Veli günlük kararı] Hafta sorgu hatası", { code: lookupError.code });
    return { ok: false, message: "Günlük doğrulanamadı. Tekrar deneyin." };
  }

  if (!week || !studentIds.includes(week.student_id) || week.status !== "submitted") {
    return {
      ok: false,
      message: "Bu günlük için işlem yetkiniz yok veya kayıt artık kontrol beklemiyor.",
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
    return { ok: false, message: "İşlem kaydedilemedi. Sunucu günlüğünü kontrol edin." };
  }

  return {
    ok: true,
    message: decision === "approve"
      ? "Günlük onaylandı."
      : "Düzeltme isteği öğrenciye iletildi.",
  };
}
