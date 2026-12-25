"use server";

import { revalidatePath } from "next/cache";
import { getLocale } from "next-intl/server";
import { requireAnyRole } from "@/lib/auth";
import { getActivePortalRole } from "@/lib/active-portal-view";
import { supabaseAdmin } from "@/lib/supabase/admin";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function reviewDiaryAsTeacher(weekId: string, note: string): Promise<{ok:boolean;message:string}> {
  const user = await requireAnyRole("teacher");
  const isGerman = (await getLocale()) === "de";
  if ((await getActivePortalRole(user)) !== "teacher") {
    return {ok:false,message:isGerman ? "Die Lehrkraftansicht ist nicht aktiv." : "Öğretmen görünümü aktif değil."};
  }
  if (typeof weekId !== "string" || !UUID.test(weekId)) {
    return {ok:false,message:isGerman ? "Das Lerntagebuch ist ungültig." : "Geçersiz günlük kimliği."};
  }
  if (typeof note !== "string" || !note.trim() || note.length > 4000) {
    return {ok:false,message:isGerman ? "Bitte schreibe eine Rückmeldung mit 1 bis 4000 Zeichen." : "1–4000 karakter arasında değerlendirme yazmalısınız."};
  }
  // The database RPC performs atomic row locking, status and assignment checks.
  const {error} = await supabaseAdmin.rpc("review_student_learning_diary_as_teacher", {
    p_user_id:user.id,
    p_diary_week_id:weekId,
    p_teacher_note:note.trim(),
  });
  if (error) {
    console.error("[Öğretmen günlük değerlendirmesi]", {code:error.code});
    return {ok:false,message:isGerman ? "Die Bewertung konnte nicht gespeichert werden. Bitte prüfe Berechtigung, Klasse und Status." : "Değerlendirme kaydedilemedi. Yetki, sınıf ve günlük durumunu kontrol edin."};
  }
  revalidatePath("/ogretmen/gunlukler");
  return {ok:true,message:isGerman ? "Die Bewertung ist abgeschlossen." : "Değerlendirme tamamlandı."};
}
