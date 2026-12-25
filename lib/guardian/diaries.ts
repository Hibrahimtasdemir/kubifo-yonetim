import "server-only";

import type { AppUser } from "@/lib/auth";
import { getGuardianStudentIds } from "@/lib/guardian/access";
import { supabaseAdmin } from "@/lib/supabase/admin";

/**
 * Çocukların gönderdiği ve veli onayı bekleyen günlük sayısı.
 * Okunamazsa null döner; panel yanlışlıkla "bekleyen yok" demez.
 */
export async function getPendingGuardianDiaryCount(
  user: AppUser,
): Promise<number | null> {
  const studentIds = await getGuardianStudentIds(user);

  if (studentIds.length === 0) return 0;

  const { count, error } = await supabaseAdmin
    .from("learning_diary_weeks")
    .select("id", { count: "exact", head: true })
    .in("student_id", studentIds)
    .eq("status", "submitted");

  if (error || count === null) {
    console.error("[Veli onayı bekleyen günlükler alınamadı]", {
      code: error?.code,
    });
    return null;
  }

  return count;
}
