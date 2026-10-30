"use server";

import { requireAnyRole } from "@/lib/auth";
import { getActivePortalRole } from "@/lib/active-portal-view";
import { requireStudentAccount } from "@/lib/student/access";
import { supabaseAdmin } from "@/lib/supabase/admin";

type SubmitResult = { ok: boolean; message: string };

export async function submitDiaryForGuardian(
  academicYearId: string,
  weekNumber: number,
): Promise<SubmitResult> {
  const user = await requireAnyRole("student");
  if ((await getActivePortalRole(user)) !== "student") {
    return { ok: false, message: "Öğrenci görünümü aktif değil." };
  }

  const { studentId } = await requireStudentAccount();

  // The academic year is resolved again on the trusted server. Never use a
  // browser-supplied year ID as authorization input for a privileged RPC.
  const { data: year, error: yearError } = await supabaseAdmin
    .from("academic_years")
    .select("id")
    .eq("status", "active")
    .order("association_start_date", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (yearError || !year) {
    return { ok: false, message: "Aktif eğitim yılı bulunamadı." };
  }

  if (!Number.isInteger(weekNumber) || weekNumber < 1 || weekNumber > 40) {
    return { ok: false, message: "Hafta numarası geçersiz." };
  }

  if (academicYearId !== year.id) {
    return {
      ok: false,
      message: "Eğitim yılı değişmiş olabilir. Sayfayı yenileyip tekrar dene.",
    };
  }

  const { data: week, error: fetchError } = await supabaseAdmin
    .from("learning_diary_weeks")
    .select("id, status")
    .eq("student_id", studentId)
    .eq("academic_year_id", year.id)
    .eq("week_number", weekNumber)
    .maybeSingle();

  if (fetchError) {
    console.error("[Günlük haftası sorgulanamadı]", { code: fetchError.code });
    return { ok: false, message: "Günlük kaydı kontrol edilemedi." };
  }

  if (!week || !["draft", "changes_requested"].includes(week.status)) {
    return {
      ok: false,
      message: "Önce açık taslağını kaydetmelisin. Gönderilmiş hafta tekrar gönderilemez.",
    };
  }

  const { error } = await supabaseAdmin.rpc("submit_student_learning_diary", {
    p_user_id: user.id,
    p_diary_week_id: week.id,
  });

  if (error) {
    console.error("[Günlük veli gönderimi başarısız]", { code: error.code });
    return {
      ok: false,
      message: error.message?.includes("no_active_guardian_account")
        ? "Bu öğrenciye bağlı aktif veli hesabı bulunamadı."
        : "Günlük gönderilemedi. Veli bağlantısını ve hafta durumunu kontrol edin.",
    };
  }

  return { ok: true, message: "Günlük veli kontrolüne gönderildi." };
}
