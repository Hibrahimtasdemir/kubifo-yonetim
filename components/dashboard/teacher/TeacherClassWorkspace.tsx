import Link from "next/link";
import { formatMeetingDay } from "@/lib/format/meeting-day";

export type TeacherClassWorkspaceItem = {
  classId: string;
  className: string;
  academicYear: string;
  meetingDay: string;
  startTime: string;
  endTime: string;
  studentCount: number;
  programTitle: string | null;

  curriculumState:
    | "missing"
    | "active"
    | "completed";

  preparationStatus:
    | "missing"
    | "draft"
    | "completed"
    | "not-applicable";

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

  attendanceDate: string | null;
  attendanceState:
    | "complete"
    | "pending"
    | "no-students"
    | "no-lesson";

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

    description:
      "Sınıflarının müfredat, yoklama, ders hazırlığı ve öğrenci takip durumunu tek ekranda gör.",

    all: "Sınıflarım",

    students: "öğrenci",

    next: "SIRADAKİ",
    week: "Hafta",

    completed: "Müfredat tamamlandı",
    missing: "Müfredat atanmadı",

    curriculumProgress: "MÜFREDAT",
    classOpen: "Sınıfı Aç",
    yearEndReport: "Yıl Sonu Raporu",

    attendance: "Yoklama",
    attendanceComplete: "Tamamlandı",
    attendancePending: "Bekliyor",
    attendanceNoStudents: "Öğrenci yok",
    attendanceNoLesson: "Ders yok",

    preparation: "Ders hazırlığı",
    preparationMissing: "Hazırlık yok",
    preparationDraft: "Taslak",
    preparationCompleted: "Tamamlandı",
    preparationNotApplicable: "Gerekli değil",
    preparationOpen: "Ders hazırlığını aç",

    attention: "Takip",
    attentionClear: "Takip gerekmiyor",
    attentionNeeded: "işlem bekliyor",

    pendingAssessment: "Değerlendirme",
    reviewNeeded: "Tekrar",
    memorization: "Ezber",
    quranOverdue: "Kur’an takibi",

    noClasses:
      "Henüz atanmış aktif sınıf bulunmuyor.",

    progressCompleted: "tamamlandı",
  },

  de: {
    eyebrow: "MEINE KLASSEN",
    title: "Klassenarbeitsbereich",

    description:
      "Behalte Lehrplan, Anwesenheit, Unterrichtsvorbereitung und Schülerbedarf deiner Klassen im Blick.",

    all: "Meine Klassen",

    students: "Schüler",

    next: "ALS NÄCHSTES",
    week: "Woche",

    completed: "Lehrplan abgeschlossen",
    missing: "Kein Lehrplan zugewiesen",

    curriculumProgress: "LEHRPLAN",
    classOpen: "Klasse öffnen",
    yearEndReport: "Jahresbericht",

    attendance: "Anwesenheit",
    attendanceComplete: "Abgeschlossen",
    attendancePending: "Offen",
    attendanceNoStudents: "Keine Schüler",
    attendanceNoLesson: "Kein Unterricht",

    preparation: "Unterrichtsvorbereitung",
    preparationMissing: "Vorbereitung fehlt",
    preparationDraft: "Entwurf",
    preparationCompleted: "Abgeschlossen",
    preparationNotApplicable: "Nicht erforderlich",
    preparationOpen: "Vorbereitung öffnen",

    attention: "Handlungsbedarf",
    attentionClear: "Kein Handlungsbedarf",
    attentionNeeded: "Aufgaben offen",

    pendingAssessment: "Bewertung",
    reviewNeeded: "Wiederholung",
    memorization: "Auswendiglernen",
    quranOverdue: "Koran-Fortschritt",

    noClasses:
      "Aktuell sind keine aktiven Klassen zugewiesen.",

    progressCompleted: "abgeschlossen",
  },
} as const;

function formatTime(value: string) {
  return value.slice(0, 5);
}

function StatusBox({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone:
    | "neutral"
    | "success"
    | "warning"
    | "violet"
    | "info"
    | "danger";
}) {
  const tones = {
    neutral:
      "border-slate-200 bg-slate-50 text-slate-700",

    success:
      "border-emerald-200 bg-emerald-50 text-emerald-800",

    warning:
      "border-amber-200 bg-amber-50 text-amber-800",

    violet:
      "border-violet-200 bg-violet-50 text-violet-800",

    info:
      "border-sky-200 bg-sky-50 text-sky-800",

    danger:
      "border-rose-200 bg-rose-50 text-rose-800",
  } as const;

  return (
    <div
      className={`min-w-0 rounded-2xl border px-4 py-3 ${tones[tone]}`}
    >
      <p className="text-[12px] font-black uppercase tracking-[0.09em] opacity-75">
        {label}
      </p>

      <p className="mt-2 text-[14px] font-black leading-5">
        {value}
      </p>
    </div>
  );
}

function FollowUpChip({
  label,
  count,
  tone,
}: {
  label: string;
  count: number;
  tone: "amber" | "violet" | "rose" | "blue";
}) {
  if (count <= 0) {
    return null;
  }

  const tones = {
    amber:
      "border-amber-200 bg-amber-50 text-amber-800",

    violet:
      "border-violet-200 bg-violet-50 text-violet-800",

    rose:
      "border-rose-200 bg-rose-50 text-rose-800",

    blue:
      "border-blue-200 bg-blue-50 text-blue-800",
  } as const;

  return (
    <span
      className={`inline-flex min-h-9 items-center rounded-xl border px-3 text-[13px] font-black ${tones[tone]}`}
    >
      {label}

      <span className="ml-2 rounded-lg bg-white/80 px-2 py-0.5">
        {count}
      </span>
    </span>
  );
}

export default function TeacherClassWorkspace({
  locale,
  attendanceDate,
  items,
}: Props) {
  const t = copy[locale];

  return (
    <section className="relative overflow-hidden rounded-[28px] border-2 border-[#b8cbd6] bg-white shadow-[0_14px_34px_rgba(15,23,42,0.07)]">
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-[#264253] via-blue-500 to-violet-500"
      />

      <div className="border-b border-slate-200 bg-gradient-to-r from-[#f3f7f9] via-white to-violet-50/40 px-6 pb-5 pt-7 sm:px-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-[13px] font-black uppercase tracking-[0.14em] text-[#264253]">
              {t.eyebrow}
            </p>

            <h2 className="mt-2 text-2xl font-black tracking-tight text-slate-950">
              {t.title}
            </h2>

            <p className="mt-2 max-w-3xl text-[15px] font-medium leading-6 text-slate-500">
              {t.description}
            </p>
          </div>

          <Link
            href="/siniflar"
            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-[#264253] px-5 text-[14px] font-black text-white shadow-[0_8px_18px_rgba(38,66,83,0.20)] transition hover:bg-[#1b3140] hover:shadow-[0_10px_22px_rgba(38,66,83,0.25)]"
          >
            {t.all}
          </Link>
        </div>
      </div>

      <div className="p-5 sm:p-6">
        {items.length === 0 ? (
          <div className="rounded-[22px] border border-dashed border-slate-300 bg-slate-50 px-5 py-10 text-center">
            <p className="text-[15px] font-bold text-slate-500">
              {t.noClasses}
            </p>
          </div>
        ) : (
          <div className="grid gap-5 xl:grid-cols-2">
            {items.map((item) => {
              const hasActiveWeek =
                item.curriculumState === "active" &&
                Boolean(item.focusWeekNumber);

              const nextLabel =
                item.curriculumState === "completed"
                  ? t.completed
                  : item.curriculumState === "missing"
                    ? t.missing
                    : hasActiveWeek
                      ? `${t.week} ${item.focusWeekNumber}${
                          item.focusWeekTheme
                            ? ` · ${item.focusWeekTheme}`
                            : ""
                        }`
                      : item.programTitle ?? t.missing;

              const preparationLabel =
                item.preparationStatus === "completed"
                  ? t.preparationCompleted
                  : item.preparationStatus === "draft"
                    ? t.preparationDraft
                    : item.preparationStatus ===
                        "not-applicable"
                      ? t.preparationNotApplicable
                      : t.preparationMissing;

              const preparationTone =
                item.preparationStatus === "completed"
                  ? "success"
                  : item.preparationStatus === "draft"
                    ? "violet"
                    : item.preparationStatus ===
                        "not-applicable"
                      ? "neutral"
                      : "warning";

              const attendanceLabel =
                item.attendanceState === "complete"
                  ? t.attendanceComplete
                  : item.attendanceState ===
                      "no-students"
                    ? t.attendanceNoStudents
                    : item.attendanceState === "no-lesson"
                      ? t.attendanceNoLesson
                      : t.attendancePending;

              const attendanceTone =
  item.attendanceState === "complete"
    ? "success"
    : item.attendanceState === "pending"
      ? "info"
      : "neutral";

              const attendanceValue =
                item.attendanceState === "no-students" ||
                item.attendanceState === "no-lesson"
                  ? attendanceLabel
                  : `${attendanceLabel} · ${item.attendanceRecordedCount}/${item.attendanceExpectedCount}`;

              const attentionLabel =
                item.attentionCount > 0
                  ? `${item.attentionCount} ${t.attentionNeeded}`
                  : t.attentionClear;

              return (
                <article
                  key={item.classId}
                  className="min-w-0 rounded-[24px] border border-slate-300 bg-white p-5 shadow-[0_8px_20px_rgba(15,23,42,0.045)] transition hover:border-[#8faab8] hover:shadow-[0_10px_24px_rgba(15,23,42,0.07)]"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <h3 className="truncate text-xl font-black tracking-tight text-slate-950">
                        {item.className}
                      </h3>

                      <p className="mt-2 text-[14px] font-semibold leading-6 text-slate-500">
                        {item.studentCount} {t.students}
                        {" · "}
                        {formatMeetingDay(item.meetingDay, locale === "de")}{" "}
                        {formatTime(item.startTime)}–
                        {formatTime(item.endTime)}
                      </p>

                      {item.academicYear && (
                        <p className="mt-1 text-[13px] font-semibold text-slate-500">
                          {item.academicYear}
                        </p>
                      )}
                    </div>

                    <span
                      className={`shrink-0 rounded-full px-3 py-1.5 text-[12px] font-black ${
                        item.attentionCount > 0
                          ? "bg-amber-100 text-amber-800"
                          : "bg-emerald-100 text-emerald-800"
                      }`}
                    >
                      {item.attentionCount > 0
                        ? `${item.attentionCount} ${t.attention}`
                        : "✓"}
                    </span>
                  </div>

                  <div className="mt-5">
                    <div className="mb-2 flex items-center justify-between gap-3">
                      <p className="text-[12px] font-black uppercase tracking-[0.1em] text-[#264253]">
                        {t.curriculumProgress}
                      </p>

                      <p className="text-[13px] font-bold text-slate-500">
                        {item.completedCount}/
                        {item.totalWeeks} ·{" "}
                        {item.progressPercentage}%
                      </p>
                    </div>

                    <div
                      className="h-2.5 overflow-hidden rounded-full bg-slate-200"
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={
                        item.progressPercentage
                      }
                      aria-label={`${t.curriculumProgress}: ${item.progressPercentage}%`}
                    >
                      <div
                        className="h-full rounded-full bg-[#264253] transition-[width]"
                        style={{
                          width: `${Math.min(
                            100,
                            Math.max(
                              0,
                              item.progressPercentage,
                            ),
                          )}%`,
                        }}
                      />
                    </div>
                  </div>

                  <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4">
                    <p className="text-[12px] font-black uppercase tracking-[0.1em] text-slate-500">
                      {t.next}
                    </p>

                    <p className="mt-2 line-clamp-2 text-[14px] font-bold leading-6 text-slate-800">
                      {nextLabel}
                    </p>
                  </div>

                  <div className="mt-4 grid gap-3 sm:grid-cols-3">
                    <StatusBox
                      label={t.attendance}
                      value={attendanceValue}
                      tone={attendanceTone}
                    />

                    <StatusBox
                      label={t.preparation}
                      value={preparationLabel}
                      tone={preparationTone}
                    />

                    <StatusBox
  label={t.attention}
  value={attentionLabel}
  tone={
    item.attentionCount > 0
      ? "danger"
      : "success"
  }
/>
                  </div>

                  {item.attentionCount > 0 && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      <FollowUpChip
                        label={t.pendingAssessment}
                        count={
                          item.pendingAssessmentCount
                        }
                        tone="amber"
                      />

                      <FollowUpChip
                        label={t.reviewNeeded}
                        count={item.reviewNeededCount}
                        tone="rose"
                      />

                      <FollowUpChip
                        label={t.memorization}
                        count={
                          item.memorizationLearningCount
                        }
                        tone="violet"
                      />

                      <FollowUpChip
                        label={t.quranOverdue}
                        count={item.quranOverdueCount}
                        tone="blue"
                      />
                    </div>
                  )}

                  <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-200 pt-5">
                    <Link
                      href={`/siniflar/${item.classId}`}
                      className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-4 text-[13px] font-black text-white transition hover:bg-[#1b3140]"
                    >
                      {t.classOpen}
                    </Link>
                    <Link
  href={`/siniflar/${item.classId}/yil-sonu-raporu`}
  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-emerald-300 bg-emerald-50 px-4 text-[13px] font-black text-emerald-800 transition hover:bg-emerald-100"
>
  {t.yearEndReport}
</Link>
                    <Link
                      href={`/yoklama?date=${item.attendanceDate ?? attendanceDate}`}
                      className={`inline-flex min-h-11 items-center justify-center rounded-xl px-4 text-[13px] font-black transition ${
                        item.attendanceState === "pending"
                          ? "bg-[#264253] text-white hover:bg-[#1b3140]"
                          : "border border-[#264253] bg-white text-[#264253] hover:bg-slate-50"
                      }`}
                    >
                      {t.attendance}
                    </Link>

                    {hasActiveWeek &&
                      item.focusWeekId && (
                        <Link
                          href={`/siniflar/${item.classId}/mufredat?week=${item.focusWeekNumber}`}
                          className="inline-flex min-h-11 items-center justify-center rounded-xl border border-blue-300 bg-blue-50 px-4 text-[13px] font-black text-blue-800 transition hover:bg-blue-100"
                        >
                          {t.week}{" "}
                          {item.focusWeekNumber}
                        </Link>
                      )}

                    {item.curriculumState === "active" &&
                      item.focusWeekId && (
                        <Link
                          href={`/siniflar/${item.classId}/mufredat/${item.focusWeekId}/ders-hazirligi`}
                          className={`inline-flex min-h-11 items-center justify-center rounded-xl border px-4 text-[13px] font-black transition ${
                            item.preparationStatus ===
                            "completed"
                              ? "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                              : "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
                          }`}
                        >
                          {t.preparationOpen}
                        </Link>
                      )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}