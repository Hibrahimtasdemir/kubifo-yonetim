import type {
  ParentDashboardClassItem,
} from "@/lib/dashboard/parentDashboardData";

import type {
  ParentAttendanceItem,
  ParentAttendanceStatus,
} from "@/lib/dashboard/parentAttendanceData";
import { formatMeetingDay } from "@/lib/format/meeting-day";

type AppLocale = "tr" | "de";

type Props = {
  locale: AppLocale;
  classRoom: ParentDashboardClassItem;
  latestAttendance: ParentAttendanceItem | null;
};

const copy = {
  tr: {
    activeClass: "AKTİF SINIF",
    academicYear: "Dönem",
    meeting: "Ders",
    room: "Oda",
    curriculum: "Müfredat",
    annualProgress: "Yıllık ilerleme",
    completed: "tamamlandı",
    nextWeek: "Sıradaki hafta",
    curriculumCompleted: "Yıllık müfredat tamamlandı",
    noCurriculum:
      "Bu sınıfa henüz aktif müfredat atanmadı.",

    thisWeek: "BU HAFTA",
    upcoming: "SIRADAKİ PLAN",
    weeklyPlan: "Bu haftanın ders planı",
    upcomingPlan: "Sıradaki ders planı",
    noWeeklyPlan:
      "Bu hafta için planlanan ders bilgisi henüz bulunmuyor.",

    quickSummary: "HIZLI ÖZET",
    progress: "Müfredat ilerlemesi",
    lastAttendance: "Son yoklama",
    lessonTime: "Ders zamanı",
    classroom: "Derslik",
    noAttendance: "Henüz kayıt yok",
    week: "Hafta",

    statuses: {
      present: "Geldi",
      absent: "Gelmedi",
      excused: "İzinli",
      late: "Geç geldi",
    },
  },

  de: {
    activeClass: "AKTIVE KLASSE",
    academicYear: "Schuljahr",
    meeting: "Unterricht",
    room: "Raum",
    curriculum: "Lehrplan",
    annualProgress: "Jahresfortschritt",
    completed: "abgeschlossen",
    nextWeek: "Nächste Woche",
    curriculumCompleted: "Jahreslehrplan abgeschlossen",
    noCurriculum:
      "Dieser Klasse ist noch kein aktiver Lehrplan zugewiesen.",

    thisWeek: "DIESE WOCHE",
    upcoming: "NÄCHSTER PLAN",
    weeklyPlan: "Unterrichtsplan dieser Woche",
    upcomingPlan: "Nächster Unterrichtsplan",
    noWeeklyPlan:
      "Für diese Woche ist noch kein Unterrichtsplan hinterlegt.",

    quickSummary: "KURZÜBERSICHT",
    progress: "Lehrplanfortschritt",
    lastAttendance: "Letzte Anwesenheit",
    lessonTime: "Unterrichtszeit",
    classroom: "Raum",
    noAttendance: "Noch kein Eintrag",
    week: "Woche",

    statuses: {
      present: "Anwesend",
      absent: "Abwesend",
      excused: "Entschuldigt",
      late: "Verspätet",
    },
  },
} as const;

function formatTime(value: string) {
  return value.slice(0, 5);
}

function formatDate(
  value: string,
  locale: AppLocale,
) {
  return new Intl.DateTimeFormat(
    locale === "de" ? "de-DE" : "tr-TR",
    {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "Europe/Berlin",
    },
  ).format(
    new Date(`${value.slice(0, 10)}T12:00:00`),
  );
}

function attendanceTone(
  status: ParentAttendanceStatus,
) {
  const tones: Record<
    ParentAttendanceStatus,
    string
  > = {
    present:
      "border-emerald-200 bg-emerald-50 text-emerald-800",
    absent:
      "border-red-200 bg-red-50 text-red-800",
    excused:
      "border-amber-200 bg-amber-50 text-amber-800",
    late:
      "border-violet-200 bg-violet-50 text-violet-800",
  };

  return tones[status];
}

export default function ParentClassWeeklyOverview({
  locale,
  classRoom,
  latestAttendance,
}: Props) {
  const t = copy[locale];
  const curriculum = classRoom.curriculum;
  const plannedLesson =
    curriculum?.plannedLesson ?? null;

  const plannedLessonTitle = plannedLesson
    ? `${t.week} ${plannedLesson.weekNumber} · ${
        plannedLesson.theme
      }`
    : curriculum?.nextWeekNumber
      ? `${t.week} ${
          curriculum.nextWeekNumber
        }${
          curriculum.nextWeekTheme
            ? ` · ${curriculum.nextWeekTheme}`
            : ""
        }`
      : null;

  return (
    <div className="grid min-w-0 gap-4 md:grid-cols-[minmax(0,1.15fr)_minmax(300px,0.85fr)]">
      {/* SOL: SINIF + MÜFREDAT */}
      <article className="group/class relative min-w-0 overflow-hidden rounded-[24px] border border-sky-200 bg-gradient-to-br from-white via-sky-50/40 to-violet-50/50 p-5 shadow-[0_16px_40px_-32px_rgba(15,23,42,0.5)] transition duration-300 hover:-translate-y-0.5 hover:border-sky-300 hover:shadow-[0_22px_46px_-28px_rgba(15,23,42,0.42)] motion-reduce:transform-none motion-reduce:transition-none">
        <span
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-sky-500 via-indigo-500 to-violet-500"
        />

        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-14 -top-16 h-40 w-40 rounded-full bg-violet-400/10 blur-3xl transition duration-300 group-hover/class:bg-violet-400/15"
        />

        <div className="relative z-10">
          {/* Class header */}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-black uppercase tracking-[0.14em] text-sky-700">
                {t.activeClass}
              </p>

              <h2 className="mt-1.5 text-xl font-black tracking-tight text-slate-950">
                {classRoom.name}
              </h2>
            </div>

            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-black text-emerald-700">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-emerald-500"
              />
              {locale === "de" ? "Aktiv" : "Aktif"}
            </span>
          </div>

          {/* Class meta */}
          <dl className="mt-5 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-200/90 bg-white/85 p-3.5 shadow-[0_10px_26px_-24px_rgba(15,23,42,0.5)]">
              <dt className="text-[11px] font-black uppercase tracking-[0.1em] text-slate-500">
                {t.academicYear}
              </dt>

              <dd className="mt-1.5 text-sm font-black text-slate-950">
                {classRoom.academicYear}
              </dd>
            </div>

            <div className="rounded-2xl border border-slate-200/90 bg-white/85 p-3.5 shadow-[0_10px_26px_-24px_rgba(15,23,42,0.5)]">
              <dt className="text-[11px] font-black uppercase tracking-[0.1em] text-slate-500">
                {t.meeting}
              </dt>

              <dd className="mt-1.5 text-sm font-black text-slate-950">
                {formatMeetingDay(classRoom.meetingDay, locale === "de")}
              </dd>

              <dd className="mt-0.5 text-xs font-semibold text-slate-500">
                {formatTime(classRoom.startTime)}–
                {formatTime(classRoom.endTime)}
              </dd>
            </div>

            {classRoom.room && (
              <div className="rounded-2xl border border-slate-200/90 bg-white/85 p-3.5 shadow-[0_10px_26px_-24px_rgba(15,23,42,0.5)] sm:col-span-2">
                <dt className="text-[11px] font-black uppercase tracking-[0.1em] text-slate-500">
                  {t.room}
                </dt>

                <dd className="mt-1.5 text-sm font-black text-slate-950">
                  {classRoom.room}
                </dd>
              </div>
            )}
          </dl>

          {/* Curriculum */}
          {curriculum ? (
            <div className="mt-4 overflow-hidden rounded-2xl border border-violet-200/90 bg-white/90 shadow-[0_12px_30px_-26px_rgba(124,58,237,0.35)]">
              <div className="border-b border-violet-100 bg-gradient-to-r from-violet-50 via-white to-sky-50 px-4 py-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] font-black uppercase tracking-[0.12em] text-violet-700">
                      {t.curriculum}
                    </p>

                    <p className="mt-1 break-words text-sm font-black leading-5 text-slate-950">
                      {curriculum.programTitle}
                    </p>
                  </div>

                  <span className="shrink-0 rounded-full border border-violet-200 bg-white px-3 py-1 text-xs font-black text-violet-700 shadow-sm">
                    {curriculum.progressPercentage}%
                  </span>
                </div>
              </div>

              <div className="p-4">
                <div className="h-2.5 overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-violet-500 via-indigo-500 to-sky-500 transition-[width] duration-500"
                    style={{
                      width: `${curriculum.progressPercentage}%`,
                    }}
                  />
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl bg-[#edf4f7] p-3">
                    <p className="text-[11px] font-black uppercase tracking-[0.08em] text-[#31596f]">
                      {t.annualProgress}
                    </p>

                    <p className="mt-1 text-sm font-black text-[#264253]">
                      {curriculum.completedCount}/
                      {curriculum.totalWeeks}{" "}
                      {t.completed}
                    </p>
                  </div>

                  <div className="rounded-xl bg-violet-50 p-3">
                    <p className="text-[11px] font-black uppercase tracking-[0.08em] text-violet-700">
                      {t.nextWeek}
                    </p>

                    <p className="mt-1 text-sm font-black leading-5 text-violet-950">
                      {curriculum.nextWeekNumber ? (
                        <>
                          {t.week}{" "}
                          {curriculum.nextWeekNumber}
                          {curriculum.nextWeekTheme
                            ? ` · ${curriculum.nextWeekTheme}`
                            : ""}
                        </>
                      ) : (
                        t.curriculumCompleted
                      )}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <p className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-white/80 p-4 text-sm font-semibold text-slate-500">
              {t.noCurriculum}
            </p>
          )}
        </div>
      </article>

      {/* SAĞ: BU HAFTA + HIZLI ÖZET */}
      <aside className="group/week relative isolate min-w-0 overflow-hidden rounded-[24px] border border-[#b8cbd6] bg-gradient-to-br from-[#f7fafb] via-white to-violet-50/60 p-5 shadow-[0_16px_40px_-32px_rgba(38,66,83,0.48)] transition duration-300 hover:-translate-y-0.5 hover:border-[#91a9b6] hover:shadow-[0_22px_46px_-30px_rgba(38,66,83,0.42)] motion-reduce:transform-none motion-reduce:transition-none">
        <span
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#264253] via-sky-500 to-violet-500"
        />

        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-14 -top-16 -z-10 h-40 w-40 rounded-full bg-violet-400/12 blur-3xl transition duration-300 group-hover/week:bg-violet-400/18"
        />

        {/* Header */}
        <div className="relative z-10 flex items-start gap-3">
          <span
            aria-hidden="true"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#264253] text-lg font-black text-white shadow-[0_10px_24px_-14px_rgba(38,66,83,0.8)]"
          >
            ↗
          </span>

          <div className="min-w-0">
            <p className="text-[11px] font-black uppercase tracking-[0.14em] text-[#31596f]">
              {plannedLesson?.isThisWeek
                ? t.thisWeek
                : t.upcoming}
            </p>

            <h3 className="mt-1 text-lg font-black tracking-tight text-slate-950">
              {plannedLesson?.isThisWeek
                ? t.weeklyPlan
                : t.upcomingPlan}
            </h3>
          </div>
        </div>

        {/* Planned lesson */}
        <div className="relative z-10 mt-4 overflow-hidden rounded-2xl border border-violet-200 bg-gradient-to-r from-violet-50 via-white to-sky-50 p-4 shadow-[0_12px_28px_-24px_rgba(99,102,241,0.4)]">
          {plannedLessonTitle ? (
            <>
              <div className="flex items-start gap-3">
                <span
                  aria-hidden="true"
                  className="mt-0.5 h-2.5 w-2.5 shrink-0 rounded-full bg-violet-500 shadow-[0_0_0_4px_rgba(139,92,246,0.12)]"
                />

                <div className="min-w-0">
                  <p className="break-words text-base font-black leading-6 text-slate-950">
                    {plannedLessonTitle}
                  </p>

                  {plannedLesson && (
                    <p className="mt-1.5 text-xs font-bold text-slate-500">
                      {formatDate(
                        plannedLesson.plannedDate,
                        locale,
                      )}
                    </p>
                  )}
                </div>
              </div>
            </>
          ) : (
            <p className="text-sm font-semibold leading-6 text-slate-600">
              {curriculum
                ? t.curriculumCompleted
                : t.noWeeklyPlan}
            </p>
          )}
        </div>

        {/* Quick summary */}
        <div className="relative z-10 mt-5">
          <p className="text-[11px] font-black uppercase tracking-[0.14em] text-slate-500">
            {t.quickSummary}
          </p>

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {/* Curriculum */}
            <div className="rounded-2xl border border-violet-200 bg-white p-3.5 shadow-[0_10px_24px_-22px_rgba(124,58,237,0.4)]">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-black uppercase tracking-[0.1em] text-violet-700">
                  {t.progress}
                </p>

                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full bg-violet-500"
                />
              </div>

              <p className="mt-2 text-xl font-black tracking-tight text-violet-950">
                {curriculum
                  ? `${curriculum.progressPercentage}%`
                  : "—"}
              </p>

              {curriculum && (
                <p className="mt-1 text-[11px] font-semibold text-slate-500">
                  {curriculum.completedCount}/
                  {curriculum.totalWeeks}{" "}
                  {t.completed}
                </p>
              )}
            </div>

            {/* Attendance */}
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-[0_10px_24px_-22px_rgba(15,23,42,0.38)]">
              <p className="text-[11px] font-black uppercase tracking-[0.1em] text-slate-500">
                {t.lastAttendance}
              </p>

              {latestAttendance ? (
                <>
                  <span
                    className={`mt-2 inline-flex rounded-full border px-2.5 py-1 text-xs font-black ${attendanceTone(
                      latestAttendance.status,
                    )}`}
                  >
                    {t.statuses[
                      latestAttendance.status
                    ]}
                  </span>

                  <p className="mt-1.5 text-[11px] font-semibold text-slate-500">
                    {formatDate(
                      latestAttendance.attendanceDate,
                      locale,
                    )}
                  </p>
                </>
              ) : (
                <p className="mt-2 text-sm font-bold text-slate-500">
                  {t.noAttendance}
                </p>
              )}
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}