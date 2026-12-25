import "server-only";

import { supabaseAdmin } from "@/lib/supabase/admin";

/**
 * Aktif eğitim yılında velinin onayladığı, öğretmenin henüz değerlendirmediği
 * günlük sayısı. Yetki, çağıranın verdiği öğrenci listesiyle sınırlıdır.
 */
export async function getPendingDiaryReviewCount(studentIds: string[]) {
  if (studentIds.length === 0) return 0;

  const { data: years, error: yearsError } = await supabaseAdmin
    .from("academic_years")
    .select("id")
    .eq("status", "active");

  if (yearsError) {
    console.error("[Öğretmen paneli günlük dönemi alınamadı]", {
      code: yearsError.code,
    });
    return 0;
  }

  if (!years || years.length === 0) return 0;

  const { count, error } = await supabaseAdmin
    .from("learning_diary_weeks")
    .select("id", { count: "exact", head: true })
    .in("student_id", studentIds)
    .in(
      "academic_year_id",
      years.map((year) => year.id),
    )
    .eq("status", "parent_approved");

  if (error) {
    console.error("[Öğretmen paneli bekleyen günlükler alınamadı]", {
      code: error.code,
    });
    return 0;
  }

  return count ?? 0;
}
