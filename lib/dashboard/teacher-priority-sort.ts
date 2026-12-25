export type TeacherPriorityItem = {
  id: string;
  kind: "announcement" | "attendance" | "assessment" | "review" | "diary" | "quran";
  count: number;
  severity: "info" | "warning" | "danger";
};

const SEVERITY_RANK = {
  danger: 0,
  warning: 1,
  info: 2,
} as const;

const KIND_RANK = {
  review: 0,
  attendance: 1,
  assessment: 2,
  diary: 3,
  quran: 4,
  announcement: 5,
} as const;

export function sortTeacherPriorityItems<T extends TeacherPriorityItem>(
  items: readonly T[],
): T[] {
  return [...items].sort((a, b) => {
    const severityDifference =
      SEVERITY_RANK[a.severity] -
      SEVERITY_RANK[b.severity];

    if (severityDifference !== 0) {
      return severityDifference;
    }

    const countDifference = b.count - a.count;

    if (countDifference !== 0) {
      return countDifference;
    }

    const kindDifference =
      KIND_RANK[a.kind] - KIND_RANK[b.kind];

    if (kindDifference !== 0) {
      return kindDifference;
    }

    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}
