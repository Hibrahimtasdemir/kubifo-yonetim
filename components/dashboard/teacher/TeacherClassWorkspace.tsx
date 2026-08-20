import Link from "next/link";
import SectionCard from "@/components/ui/SectionCard";
import StatusPill from "@/components/ui/StatusPill";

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
    eyebrow: "SINIF ÇALIŞMA ALANI",
    title: "Bu haftanın sınıf işleri",
    description:
      "Müfredat, öğrenci değerlendirmeleri, ezber/Kur’an ve yoklamayı sınıf bazında tek karttan yönet.",
    week: "Hafta",
    thisWeek: "Bu hafta",
    nextLesson: "Sıradaki ders",
    dateNotPlanned: "Ders tarihi planlanmadı",
    curriculumMissing: "Müfredat atanmadı",
    curriculumMissingDescription:
      "Bu sınıfa henüz yıllık müfredat atanmadı.",
    curriculumCompleted: "Müfredat tamamlandı",
    curriculumCompletedDescription:
      "Bu sınıfa atanmış yıllık müfredatın tüm haftaları tamamlandı.",
    curriculumAssigned: "Müfredat atanmış",
    curriculumAssignedDescription:
      "Yıllık müfredat mevcut; ancak şu anda açılacak sıradaki hafta belirlenemedi.",
    progress: "Yıllık ilerleme",
    students: "öğrenci",
    ready: "Hazır",
    followUp: "{count} takip",
    assessment: "Değerlendirme",
    assessmentComplete: "Tamam",
    assessmentPending: "{count} bekliyor",
    reviewNeeded: "{count} tekrar",
    memorization: "Ezber",
    memorizationClear: "Aktif çalışma yok",
    memorizationLearning: "{count} çalışıyor",
    quran: "Kur’an",
    quranClear: "Gecikme yok",
    quranOverdue: "{count} gecikmiş",
    attendance: "Yoklama",
    attendanceComplete: "Tamamlandı",
    attendancePending: "{recorded}/{expected} kayıt",
    noStudents: "Öğrenci yok",
    actions: {
      week: "Haftayı Aç",
      assessment: "Değerlendir",
      quran: "Ezber & Kur’an",
      attendance: "Yoklama",
      classDetail: "Sınıfı Aç",
      annualPlan: "Yıllık Planı Aç",
    },
  },
  de: {
    eyebrow: "KLASSENARBEITSBEREICH",
    title: "Klassenaufgaben dieser Woche",
    description:
      "Verwalte Lehrplan, Schülerbewertungen, Auswendiglernen/Koran und Anwesenheit je Klasse in einer kompakten Ansicht.",
    week: "Woche",
    thisWeek: "Diese Woche",
    nextLesson: "Nächster Unterricht",
    dateNotPlanned: "Unterrichtsdatum nicht geplant",
    curriculumMissing: "Kein Lehrplan zugewiesen",
    curriculumMissingDescription:
      "Dieser Klasse ist noch kein Jahreslehrplan zugewiesen.",
    curriculumCompleted: "Lehrplan abgeschlossen",
    curriculumCompletedDescription:
      "Alle Wochen des dieser Klasse zugewiesenen Jahreslehrplans sind abgeschlossen.",
    curriculumAssigned: "Lehrplan zugewiesen",
    curriculumAssignedDescription:
      "Ein Jahreslehrplan ist vorhanden, aber derzeit konnte keine nächste Woche bestimmt werden.",
    progress: "Jahresfortschritt",
    students: "Schüler",
    ready: "Bereit",
    followUp: "{count} offen",
    assessment: "Bewertung",
    assessmentComplete: "Erledigt",
    assessmentPending: "{count} offen",
    reviewNeeded: "{count} Wiederholung",
    memorization: "Auswendiglernen",
    memorizationClear: "Keine aktive Aufgabe",
    memorizationLearning: "{count} aktiv",
    quran: "Koran",
    quranClear: "Keine Verzögerung",
    quranOverdue: "{count} überfällig",
    attendance: "Anwesenheit",
    attendanceComplete: "Abgeschlossen",
    attendancePending: "{recorded}/{expected} Einträge",
    noStudents: "Keine Schüler",
    actions: {
      week: "Woche öffnen",
      assessment: "Bewerten",
      quran: "Auswendiglernen & Koran",
      attendance: "Anwesenheit",
      classDetail: "Klasse öffnen",
      annualPlan: "Jahreslehrplan öffnen",
    },
  },
} as const;

function interpolate(
  template: string,
  values: Record<string, string | number>,
) {
  return Object.entries(values).reduce(
    (result, [key, value]) =>
      result.replace(`{${key}}`, String(value)),
    template,
  );
}

function formatTime(value: string) {
  return value.slice(0, 5);
}

function formatDate(
  value: string,
  locale: "tr" | "de",
) {
  return new Intl.DateTimeFormat(
    locale === "de" ? "de-DE" : "tr-TR",
    {
      dateStyle: "medium",
      timeZone: "Europe/Berlin",
    },
  ).format(new Date(`${value}T12:00:00`));
}

function MetricBox({
  label,
  value,
  tone,
  detail,
}: {
  label: string;
  value: string;
  tone: "sky" | "emerald" | "amber" | "violet";
  detail?: string | null;
}) {
  const classes = {
    sky: "border-sky-100 bg-sky-50 text-sky-950",
    emerald:
      "border-emerald-100 bg-emerald-50 text-emerald-950",
    amber: "border-amber-100 bg-amber-50 text-amber-950",
    violet:
      "border-violet-100 bg-violet-50 text-violet-950",
  } as const;

  return (
    <div className={`rounded-xl border p-3 ${classes[tone]}`}>
      <p className="text-[11px] font-black tracking-[0.08em] opacity-65">
        {label}
      </p>
      <p className="mt-1 text-sm font-black">{value}</p>
      {detail && (
        <p className="mt-1 text-xs font-bold opacity-65">
          {detail}
        </p>
      )}
    </div>
  );
}

export default function TeacherClassWorkspace({
  locale,
  attendanceDate,
  items,
}: Props) {
  const t = copy[locale];

  return (
    <SectionCard
      className="mb-6"
      eyebrow={t.eyebrow}
      title={t.title}
      description={t.description}
    >
      <div className="grid gap-4 xl:grid-cols-2">
        {items.map((item) => {
          const hasActiveWeek = Boolean(
            item.curriculumState === "active" &&
              item.programTitle &&
              item.focusWeekId &&
              item.focusWeekNumber,
          );

          const attendanceLabel =
            item.attendanceState === "complete"
              ? t.attendanceComplete
              : item.attendanceState === "no-students"
                ? t.noStudents
                : interpolate(t.attendancePending, {
                    recorded: item.attendanceRecordedCount,
                    expected: item.attendanceExpectedCount,
                  });

          return (
            <article
              key={item.classId}
              className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
            >
              <div className="border-b border-slate-100 p-4 sm:p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-xs font-black tracking-[0.12em] text-violet-600">
                      {item.academicYear}
                    </p>
                    <h3 className="mt-1 text-xl font-black text-slate-950">
                      {item.className}
                    </h3>
                    <p className="mt-1 text-sm font-semibold text-slate-500">
                      {item.meetingDay} ·{" "}
                      {formatTime(item.startTime)}–
                      {formatTime(item.endTime)} ·{" "}
                      {item.studentCount} {t.students}
                    </p>
                  </div>

                  <StatusPill
                    tone={
                      item.attentionCount > 0
                        ? "warning"
                        : "success"
                    }
                  >
                    {item.attentionCount > 0
                      ? interpolate(t.followUp, {
                          count: item.attentionCount,
                        })
                      : t.ready}
                  </StatusPill>
                </div>

                {hasActiveWeek ? (
                  <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusPill
                            tone={
                              item.isThisWeek
                                ? "info"
                                : "neutral"
                            }
                          >
                            {item.isThisWeek
                              ? t.thisWeek
                              : t.nextLesson}
                          </StatusPill>

                          <span className="text-xs font-black text-slate-500">
                            {t.week} {item.focusWeekNumber}
                          </span>
                        </div>

                        <h4 className="mt-2 text-base font-black leading-6 text-slate-950">
                          {item.focusWeekTheme}
                        </h4>

                        <p className="mt-1 text-xs font-semibold text-slate-500">
                          {item.lessonDate
                            ? formatDate(
                                item.lessonDate,
                                locale,
                              )
                            : t.dateNotPlanned}
                        </p>
                      </div>

                      <div className="shrink-0 text-left sm:text-right">
                        <p className="text-xs font-black text-slate-500">
                          {t.progress}
                        </p>
                        <p className="mt-1 text-lg font-black text-[#264253]">
                          {item.completedCount}/{item.totalWeeks}
                        </p>
                      </div>
                    </div>

                    <div
                      className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200"
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={item.totalWeeks}
                      aria-valuenow={item.completedCount}
                    >
                      <div
                        className="h-full rounded-full bg-emerald-500"
                        style={{
                          width: `${item.progressPercentage}%`,
                        }}
                      />
                    </div>
                  </div>
                ) : item.curriculumState === "completed" ? (
                  <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <p className="font-black text-emerald-950">
                          {t.curriculumCompleted}
                        </p>
                        <p className="mt-1 text-sm font-semibold leading-6 text-emerald-800">
                          {t.curriculumCompletedDescription}
                        </p>
                      </div>

                      <div className="shrink-0 text-left sm:text-right">
                        <p className="text-xs font-black text-emerald-700">
                          {t.progress}
                        </p>
                        <p className="mt-1 text-lg font-black text-emerald-950">
                          {item.completedCount}/{item.totalWeeks}
                        </p>
                      </div>
                    </div>

                    <div
                      className="mt-3 h-2 overflow-hidden rounded-full bg-emerald-100"
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={item.totalWeeks}
                      aria-valuenow={item.completedCount}
                    >
                      <div
                        className="h-full rounded-full bg-emerald-500"
                        style={{ width: "100%" }}
                      />
                    </div>
                  </div>
                ) : item.curriculumState === "missing" ? (
                  <div className="mt-4 rounded-2xl border border-dashed border-amber-200 bg-amber-50 p-4">
                    <p className="font-black text-amber-900">
                      {t.curriculumMissing}
                    </p>
                    <p className="mt-1 text-sm font-semibold leading-6 text-amber-800">
                      {t.curriculumMissingDescription}
                    </p>
                  </div>
                ) : (
                  <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <p className="font-black text-slate-900">
                      {t.curriculumAssigned}
                    </p>
                    <p className="mt-1 text-sm font-semibold leading-6 text-slate-600">
                      {t.curriculumAssignedDescription}
                    </p>
                  </div>
                )}
              </div>

              <div className="grid gap-2 p-4 sm:grid-cols-2 sm:p-5">
                <MetricBox
                  label={t.assessment}
                  value={
                    item.curriculumState === "missing"
                      ? t.curriculumMissing
                      : item.curriculumState === "completed"
                        ? t.curriculumCompleted
                        : !hasActiveWeek
                          ? t.curriculumAssigned
                          : item.pendingAssessmentCount > 0
                        ? interpolate(t.assessmentPending, {
                            count:
                              item.pendingAssessmentCount,
                          })
                        : t.assessmentComplete
                  }
                  detail={
                    item.reviewNeededCount > 0
                      ? interpolate(t.reviewNeeded, {
                          count: item.reviewNeededCount,
                        })
                      : null
                  }
                  tone="sky"
                />

                <MetricBox
                  label={t.memorization}
                  value={
                    item.memorizationLearningCount > 0
                      ? interpolate(
                          t.memorizationLearning,
                          {
                            count:
                              item.memorizationLearningCount,
                          },
                        )
                      : t.memorizationClear
                  }
                  tone="emerald"
                />

                <MetricBox
                  label={t.quran}
                  value={
                    item.quranOverdueCount > 0
                      ? interpolate(t.quranOverdue, {
                          count: item.quranOverdueCount,
                        })
                      : t.quranClear
                  }
                  tone="amber"
                />

                <MetricBox
                  label={t.attendance}
                  value={attendanceLabel}
                  tone="violet"
                />
              </div>

              <div className="grid gap-2 border-t border-slate-100 bg-slate-50/70 p-4 sm:grid-cols-2 lg:grid-cols-4 sm:p-5">
                {hasActiveWeek ? (
                  <>
                    <Link
                      href={`/siniflar/${item.classId}/mufredat?week=${item.focusWeekNumber}`}
                      className="inline-flex min-h-10 items-center justify-center rounded-xl bg-[#264253] px-3 text-center text-sm font-black text-white transition hover:bg-[#1b3140]"
                    >
                      {t.actions.week}
                    </Link>

                    <Link
                      href={`/siniflar/${item.classId}/mufredat/${item.focusWeekId}/degerlendirmeler`}
                      className="inline-flex min-h-10 items-center justify-center rounded-xl border border-sky-200 bg-sky-50 px-3 text-center text-sm font-black text-sky-700 transition hover:bg-sky-100"
                    >
                      {t.actions.assessment}
                    </Link>
                  </>
                ) : item.curriculumState === "missing" ? (
                  <Link
                    href={`/siniflar/${item.classId}`}
                    className="inline-flex min-h-10 items-center justify-center rounded-xl bg-[#264253] px-3 text-center text-sm font-black text-white transition hover:bg-[#1b3140] sm:col-span-2"
                  >
                    {t.actions.classDetail}
                  </Link>
                ) : (
                  <Link
                    href={`/siniflar/${item.classId}/mufredat`}
                    className="inline-flex min-h-10 items-center justify-center rounded-xl bg-[#264253] px-3 text-center text-sm font-black text-white transition hover:bg-[#1b3140] sm:col-span-2"
                  >
                    {t.actions.annualPlan}
                  </Link>
                )}

                <Link
                  href={`/siniflar/${item.classId}/ezber-kuran`}
                  className="inline-flex min-h-10 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-center text-sm font-black text-emerald-700 transition hover:bg-emerald-100"
                >
                  {t.actions.quran}
                </Link>

                <Link
                  href={`/yoklama?date=${attendanceDate}`}
                  className="inline-flex min-h-10 items-center justify-center rounded-xl border border-violet-200 bg-violet-50 px-3 text-center text-sm font-black text-violet-700 transition hover:bg-violet-100"
                >
                  {t.actions.attendance}
                </Link>
              </div>
            </article>
          );
        })}
      </div>
    </SectionCard>
  );
}