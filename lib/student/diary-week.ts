const STATUS_LABELS: Record<string, { tr: string; de: string }> = {
  draft: { tr: "Taslak", de: "Entwurf" },
  submitted: { tr: "Veli kontrolünde", de: "Bei den Eltern" },
  changes_requested: {
    tr: "Düzeltme istendi",
    de: "Korrektur angefordert",
  },
  parent_approved: { tr: "Öğretmen kontrolünde", de: "Bei der Lehrkraft" },
  teacher_reviewed: { tr: "Değerlendirildi", de: "Bewertet" },
};

export const DIARY_WEEK_COUNT = 40;

export function diaryStatusLabel(status: string, locale: "tr" | "de") {
  return STATUS_LABELS[status]?.[locale] ?? status;
}

export function isDiaryWeekEditable(status: string | undefined) {
  return !status || status === "draft" || status === "changes_requested";
}

/**
 * Günlük açılınca gösterilecek hafta: önce düzeltme istenen, sonra yarım kalan
 * taslak, sonra son kayıttan sonraki hafta.
 */
export function getStartDiaryWeek(
  weeks: readonly { weekNumber: number; status: string }[],
) {
  const firstWith = (status: string) =>
    weeks
      .filter((week) => week.status === status)
      .map((week) => week.weekNumber)
      .sort((first, second) => first - second)[0];

  const lastWeek = weeks.reduce(
    (highest, week) => Math.max(highest, week.weekNumber),
    0,
  );

  return (
    firstWith("changes_requested") ??
    firstWith("draft") ??
    Math.min(lastWeek + 1, DIARY_WEEK_COUNT)
  );
}
