import "server-only";

import type { LessonBlockingBreak } from "@/lib/calendar/lesson-days";
import { supabaseAdmin } from "@/lib/supabase/admin";

/**
 * Tarih aralığına denk gelen ve dersleri durduran tatilleri getirir.
 * Tatil türleri, müfredat ders takvimini oluşturan listeyle aynıdır.
 */
export async function getLessonBlockingBreaks(
  startDate: string,
  endDate: string,
): Promise<LessonBlockingBreak[]> {
  const { data, error } = await supabaseAdmin
    .from("school_breaks")
    .select("starts_on, ends_on")
    .eq("blocks_lessons", true)
    .in("break_type", [
      "summer",
      "autumn",
      "christmas",
      "winter",
      "easter",
    ])
    .lte("starts_on", endDate)
    .gte("ends_on", startDate);

  if (error) {
    console.error("[Ders tatilleri alınamadı]", {
      message: error.message,
      code: error.code,
    });
    return [];
  }

  return (data ?? []) as LessonBlockingBreak[];
}
