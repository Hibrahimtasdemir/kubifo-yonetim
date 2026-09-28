import Link from "next/link";

export type TeacherClassWorkspaceItem = {
  classId: string;
  className: string;
  academicYear: string;
  meetingDay: string;
  startTime: string;
  endTime: string;
  studentCount: number;
  programTitle: string | null;
  curriculumState: "missing" | "active" | "completed";
  preparationStatus: "missing" | "draft" | "completed" | "not-applicable";
  focusWeekId: string | null;
  focusWeekNumber: number | null;
  focusWeekTheme: string | null;
  lessonDate: string | null;
  isThisWeek: boolean;
  completedCount: number;
  totalWeeks: number;
  progressPercentage: number;
  pendingAssessmentCount: number;
  reviewNeededCount: number;
  memorizationLearningCount: number;
  quranOverdueCount: number;
  attendanceState: "complete" | "pending" | "no-students";
  attendanceRecordedCount: number;
  attendanceExpectedCount: number;
  attentionCount: number;
};

type Props = {
  locale: "tr" | "de";
  attendanceDate: string;
  items: TeacherClassWorkspaceItem[];
};

const copy = {
  tr: {
    eyebrow: "SINIFLARIM",
    title: "Sınıf çalışma alanı",
    all: "Sınıflarım",
    students: "öğrenci",
    next: "Sıradaki",
    week: "Hafta",
    completed: "Müfredat tamamlandı",
    missing: "Müfredat atanmadı",
    classOpen: "Sınıfı Aç",
    attendance: "Yoklama",
    preparation: "Ders hazırlığı",
    preparationMissing: "Hazırlık yok",
    preparationDraft: "Taslak",
    preparationCompleted: "Hazırlık tamamlandı",
    preparationOpen: "Ders hazırlığını aç",
  },
  de: {
    eyebrow: "MEINE KLASSEN",
    title: "Klassenarbeitsbereich",
    all: "Meine Klassen",
    students: "Schüler",
    next: "Als Nächstes",
    week: "Woche",
    completed: "Lehrplan abgeschlossen",
    missing: "Kein Lehrplan zugewiesen",
    classOpen: "Klasse öffnen",
    attendance: "Anwesenheit",
    preparation: "Unterrichtsvorbereitung",
    preparationMissing: "Vorbereitung fehlt",
    preparationDraft: "Entwurf",
    preparationCompleted: "Vorbereitung abgeschlossen",
    preparationOpen: "Vorbereitung öffnen",
  },
} as const;

function formatTime(value: string) {
  return value.slice(0, 5);
}

export default function TeacherClassWorkspace({ locale, attendanceDate, items }: Props) {
  const t = copy[locale];

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-[18px]">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[0.1em] text-violet-600">
            {t.eyebrow}
          </p>
          <h2 className="mt-1 text-lg font-black text-slate-950">{t.title}</h2>
        </div>
        <Link href="/siniflar" className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-3 text-xs font-black text-[#264253] transition hover:bg-slate-50">
          {t.all}
        </Link>
      </div>

      <div className="grid gap-3 xl:grid-cols-2">
        {items.map((item) => {
          const hasActiveWeek = item.curriculumState === "active" && Boolean(item.focusWeekNumber);
          const nextLabel =
            item.curriculumState === "completed"
              ? t.completed
              : item.curriculumState === "missing"
                ? t.missing
                : hasActiveWeek
                  ? `${t.week} ${item.focusWeekNumber}${item.focusWeekTheme ? ` · ${item.focusWeekTheme}` : ""}`
                  : item.programTitle ?? t.missing;

          return (
            <article key={item.classId} className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="truncate text-base font-black text-slate-950">{item.className}</h3>
                  <p className="mt-1 text-xs font-semibold text-slate-500">
                    {item.studentCount} {t.students} · {item.meetingDay} {formatTime(item.startTime)}–{formatTime(item.endTime)}
                  </p>
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-black ${item.attentionCount > 0 ? "bg-amber-50 text-amber-700" : "bg-violet-50 text-violet-700"}`}>
                  {item.progressPercentage}%
                </span>
              </div>

              <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={item.progressPercentage}>
                <div className="h-full rounded-full bg-violet-600" style={{ width: `${Math.min(100, Math.max(0, item.progressPercentage))}%` }} />
              </div>

              <p className="mt-3 line-clamp-2 text-xs font-semibold text-slate-500">
                {t.next}: {nextLabel}
              </p>
              {item.curriculumState === "active" && item.focusWeekId && (
                <p className="mt-2 text-xs font-bold text-slate-600">
                  {t.preparation}: {item.preparationStatus === "completed"
                    ? t.preparationCompleted
                    : item.preparationStatus === "draft"
                      ? t.preparationDraft
                      : t.preparationMissing}
                </p>
              )}

              <div className="mt-4 flex flex-wrap gap-2">
                <Link href={`/siniflar/${item.classId}`} className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-3 text-xs font-black text-[#264253] transition hover:bg-slate-50">
                  {t.classOpen}
                </Link>
                <Link href={`/yoklama?date=${attendanceDate}`} className="inline-flex min-h-10 items-center justify-center rounded-xl bg-[#264253] px-3 text-xs font-black text-white transition hover:bg-[#1b3140]">
                  {t.attendance}
                </Link>
                {hasActiveWeek && item.focusWeekId && (
                  <Link href={`/siniflar/${item.classId}/mufredat?week=${item.focusWeekNumber}`} className="inline-flex min-h-10 items-center justify-center rounded-xl border border-violet-200 bg-violet-50 px-3 text-xs font-black text-violet-700 transition hover:bg-violet-100">
                    {t.week} {item.focusWeekNumber}
                  </Link>
                )}
                {item.curriculumState === "active" && item.focusWeekId && (
                  <Link href={`/siniflar/${item.classId}/mufredat/${item.focusWeekId}/ders-hazirligi`} className="inline-flex min-h-10 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 px-3 text-xs font-black text-amber-700 transition hover:bg-amber-100">
                    {t.preparationOpen}
                  </Link>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}