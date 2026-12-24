import { getTranslations } from "next-intl/server";
import DelightActionLink from "@/components/ui/DelightActionLink";
import { getGreeting } from "@/lib/format/greeting";

type AppLocale = "tr" | "de";

type Props = {
  locale: AppLocale;
  teacherName: string;
  classCount: number;
  studentCount: number;
  completedAttendanceCount: number;
  dueAttendanceCount: number;
  followUpCount: number;
  unreadNotificationCount: number;
  attendanceDate: string;
};

const copy = {
  tr: {
    fallbackName: "Öğretmen",
    description:
      "Bugünkü derslerini, sınıflarını ve takip gerektiren öğrencileri tek ekrandan yönet.",
    notifications: "Bildirimler",
    attendanceAction: "Yoklamaya Git",

    todayEyebrow: "BUGÜN",
    todayTitle: "Günün özeti",

    allClear: "Her şey yolunda",
    attentionNeeded: "Takip gereken işler var",

    attendanceStatus: "Yoklama",
    attendanceNone: "Son 7 günde ders yapılmadı.",
    attendanceDone: "Son derslerin yoklaması tamamlandı.",
    attendanceOpen: "Tamamlanması gereken yoklama bulunuyor.",

    followUpStatus: "Görevler",
    followUpNone: "Bekleyen görev bulunmuyor.",
    followUpSingle: "görev seni bekliyor.",
    followUpMultiple: "görev seni bekliyor.",

    announcementStatus: "Bildirimler",
    announcementNone: "Okunmamış bildirim bulunmuyor.",
    announcementExists: "okunmamış bildirimin var.",

    metrics: {
      classes: "SINIFLARIM",
      classesDescription: "Aktif olarak görevli olduğun sınıflar",

      students: "ÖĞRENCİLER",
      studentsDescription: "Görevli olduğun sınıflardaki öğrenciler",

      attendance: "SON DERS YOKLAMASI",
      attendancePending: "Bir veya daha fazla sınıf bekliyor",
      attendanceComplete: "Tüm sınıfların yoklaması tamamlandı",

      followUp: "TAKİP",
      followUpDescription: "Bekleyen yoklama, değerlendirme ve takip görevleri",
    },
  },

  de: {
    fallbackName: "Lehrkraft",
    description:
      "Verwalte deine heutigen Unterrichtsaufgaben, Klassen und Schüler mit Unterstützungsbedarf an einem Ort.",
    notifications: "Benachrichtigungen",
    attendanceAction: "Zur Anwesenheit",

    todayEyebrow: "HEUTE",
    todayTitle: "Tagesübersicht",

    allClear: "Alles im grünen Bereich",
    attentionNeeded: "Es gibt offene Aufgaben",

    attendanceStatus: "Anwesenheit",
    attendanceNone: "In den letzten 7 Tagen fand kein Unterricht statt.",
    attendanceDone:
      "Die Anwesenheit der letzten Unterrichtstage ist abgeschlossen.",
    attendanceOpen: "Mindestens eine Anwesenheit ist noch offen.",

    followUpStatus: "Aufgaben",
    followUpNone: "Aktuell besteht kein Handlungsbedarf.",
    followUpSingle: "Aufgabe wartet auf dich.",
    followUpMultiple: "Aufgaben warten auf dich.",

    announcementStatus: "Benachrichtigungen",
    announcementNone: "Keine ungelesenen Benachrichtigungen.",
    announcementExists: "ungelesene Benachrichtigungen.",

    metrics: {
      classes: "MEINE KLASSEN",
      classesDescription: "Aktive Klassen mit deiner Zuordnung",

      students: "SCHÜLER",
      studentsDescription: "Schüler in deinen zugewiesenen Klassen",

      attendance: "LETZTE ANWESENHEIT",
      attendancePending: "Mindestens eine Klasse ist noch offen",
      attendanceComplete: "Alle Anwesenheiten sind abgeschlossen",

      followUp: "HANDLUNGSBEDARF",
      followUpDescription: "Offene Anwesenheiten, Bewertungen und weitere Aufgaben",
    },
  },
} as const;

type MetricTone =
  | "violet"
  | "blue"
  | "amber"
  | "emerald";

function MetricCard({
  label,
  value,
  description,
  tone,
}: {
  label: string;
  value: string | number;
  description: string;
  tone: MetricTone;
}) {
  const tones = {
    violet: {
      wrapper:
        "border-violet-300 bg-gradient-to-br from-white to-violet-50/80",
      accent: "bg-violet-500",
      label: "text-violet-700",
      value: "text-violet-800",
      glow: "bg-violet-400/12",
    },

    blue: {
      wrapper:
        "border-blue-300 bg-gradient-to-br from-white to-blue-50/80",
      accent: "bg-blue-500",
      label: "text-blue-700",
      value: "text-blue-800",
      glow: "bg-blue-400/12",
    },

    amber: {
      wrapper:
        "border-amber-300 bg-gradient-to-br from-white to-amber-50/80",
      accent: "bg-amber-500",
      label: "text-amber-700",
      value: "text-amber-800",
      glow: "bg-amber-400/12",
    },

    emerald: {
      wrapper:
        "border-emerald-300 bg-gradient-to-br from-white to-emerald-50/80",
      accent: "bg-emerald-500",
      label: "text-emerald-700",
      value: "text-emerald-800",
      glow: "bg-emerald-400/12",
    },
  } as const;

  const current = tones[tone];

  return (
    <article
      className={`group/metric relative min-w-0 overflow-hidden rounded-[24px] border p-5 shadow-[0_16px_40px_-34px_rgba(15,23,42,0.55)] transition duration-300 ease-out hover:-translate-y-1 hover:shadow-[0_24px_50px_-30px_rgba(15,23,42,0.48)] motion-reduce:transform-none motion-reduce:transition-none ${current.wrapper}`}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute -right-10 -top-12 h-28 w-28 rounded-full ${current.glow} opacity-0 blur-2xl transition duration-300 group-hover/metric:opacity-100 motion-reduce:transition-none`}
      />

      <span
        aria-hidden="true"
        className={`absolute left-5 top-0 h-1 w-14 rounded-b-full ${current.accent} transition-all duration-300 group-hover/metric:w-20 motion-reduce:transition-none`}
      />

      <p
        className={`relative z-10 pt-1 text-[13px] font-black uppercase tracking-[0.12em] ${current.label}`}
      >
        {label}
      </p>

      <p
        className={`relative z-10 mt-5 text-4xl font-black leading-none ${current.value}`}
      >
        {value}
      </p>

      <p className="relative z-10 mt-4 text-[15px] font-medium leading-6 text-slate-500">
        {description}
      </p>
    </article>
  );
}

function TodayItem({
  label,
  description,
  state,
}: {
  label: string;
  description: string;
  state: "ok" | "attention" | "neutral";
}) {
  const states = {
    ok: {
      dot: "bg-emerald-500",
      wrapper: "border-emerald-100 bg-emerald-50/60",
    },
    attention: {
      dot: "bg-amber-500",
      wrapper: "border-amber-100 bg-amber-50/70",
    },
    neutral: {
      dot: "bg-blue-500",
      wrapper: "border-blue-100 bg-blue-50/60",
    },
  } as const;

  const current = states[state];

  return (
    <div
      className={`flex min-w-0 gap-3 rounded-2xl border p-4 ${current.wrapper}`}
    >
      <span
        aria-hidden="true"
        className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${current.dot}`}
      />

      <div className="min-w-0">
        <p className="text-[14px] font-black text-slate-900">{label}</p>

        <p className="mt-1 text-[14px] font-medium leading-5 text-slate-500">
          {description}
        </p>
      </div>
    </div>
  );
}

export default async function TeacherPortalCommandCenter({
  locale,
  teacherName,
  classCount,
  studentCount,
  completedAttendanceCount,
  dueAttendanceCount,
  followUpCount,
  unreadNotificationCount,
  attendanceDate,
}: Props) {
  const auditT = await getTranslations(
    "FinalI18nAudit10.teacherPortal",
  );

  const t = {
    ...copy[locale],
    eyebrow: auditT("eyebrow"),
  };

  const displayName = teacherName.trim() || t.fallbackName;

  const hasDueAttendance = dueAttendanceCount > 0;
  const attendanceComplete =
    completedAttendanceCount >= dueAttendanceCount;

  const hasAttention =
    !attendanceComplete ||
    followUpCount > 0 ||
    unreadNotificationCount > 0;

  return (
    <>
      <section className="mb-7 overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-[0_14px_40px_rgba(15,23,42,0.07)]">
        <div className="relative px-6 py-7 sm:px-8 sm:py-8">
          <span
            aria-hidden="true"
            className="absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b from-[#e96f67] via-[#264253] to-[#264253]"
          />

          <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0">
              <span className="inline-flex rounded-full border border-slate-200 bg-[#eef5f7] px-4 py-2 text-[13px] font-black uppercase tracking-[0.15em] text-[#264253]">
                {t.eyebrow}
              </span>

              <h1 className="mt-4 break-words text-3xl font-black tracking-[-0.035em] text-slate-950 sm:text-4xl">
                {getGreeting(locale)}, {displayName} 👋
              </h1>

              <p className="mt-4 max-w-3xl text-base font-medium leading-7 text-slate-500">
                {t.description}
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap gap-3">
  <DelightActionLink
    href="/bildirimler"
    variant="secondary"
    size="lg"
  >
    {t.notifications}

    {unreadNotificationCount > 0 && (
      <span className="inline-flex min-w-6 items-center justify-center rounded-full bg-violet-600 px-2 py-0.5 text-[11px] font-black text-white">
        {unreadNotificationCount}
      </span>
    )}
  </DelightActionLink>

  <DelightActionLink
    href={`/yoklama?date=${attendanceDate}`}
    variant="primary"
    size="lg"
    showArrow
  >
    {t.attendanceAction}
  </DelightActionLink>
</div>
          </div>
        </div>

        <div
          className={`border-t px-6 py-4 sm:px-8 ${
            hasAttention
              ? "border-amber-200 bg-amber-50/70"
              : "border-emerald-200 bg-emerald-50/70"
          }`}
        >
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className={`h-2.5 w-2.5 rounded-full ${
                hasAttention ? "bg-amber-500" : "bg-emerald-500"
              }`}
            />

            <p
              className={`text-[14px] font-black ${
                hasAttention ? "text-amber-800" : "text-emerald-800"
              }`}
            >
              {hasAttention ? t.attentionNeeded : t.allClear}
            </p>
          </div>
        </div>
      </section>

      <section className="mb-7 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label={t.metrics.classes}
          value={classCount}
          description={t.metrics.classesDescription}
          tone="violet"
        />

        <MetricCard
          label={t.metrics.students}
          value={studentCount}
          description={t.metrics.studentsDescription}
          tone="blue"
        />

        <MetricCard
          label={t.metrics.attendance}
          value={
            hasDueAttendance
              ? `${completedAttendanceCount} / ${dueAttendanceCount}`
              : "–"
          }
          description={
            !hasDueAttendance
              ? t.attendanceNone
              : attendanceComplete
                ? t.metrics.attendanceComplete
                : t.metrics.attendancePending
          }
          tone={attendanceComplete ? "emerald" : "amber"}
        />

        <MetricCard
          label={t.metrics.followUp}
          value={followUpCount}
          description={t.metrics.followUpDescription}
          tone={followUpCount > 0 ? "amber" : "emerald"}
        />
      </section>

      <section className="mb-7 rounded-[26px] border border-slate-200 bg-white p-6 shadow-[0_10px_30px_rgba(15,23,42,0.04)] sm:p-7">
        <div className="mb-5">
          <p className="text-[13px] font-black uppercase tracking-[0.14em] text-[#264253]">
            {t.todayEyebrow}
          </p>

          <h2 className="mt-2 text-2xl font-black tracking-tight text-slate-950">
            {t.todayTitle}
          </h2>
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          <TodayItem
            label={t.attendanceStatus}
            description={
              !hasDueAttendance
                ? t.attendanceNone
                : attendanceComplete
                  ? t.attendanceDone
                  : t.attendanceOpen
            }
            state={attendanceComplete ? "ok" : "attention"}
          />

          <TodayItem
            label={t.followUpStatus}
            description={
              followUpCount > 0
                ? `${followUpCount} ${
                    followUpCount === 1
                      ? t.followUpSingle
                      : t.followUpMultiple
                  }`
                : t.followUpNone
            }
            state={followUpCount > 0 ? "attention" : "ok"}
          />

          <TodayItem
            label={t.announcementStatus}
            description={
              unreadNotificationCount > 0
                ? `${unreadNotificationCount} ${t.announcementExists}`
                : t.announcementNone
            }
            state={unreadNotificationCount > 0 ? "neutral" : "ok"}
          />
        </div>
      </section>
    </>
  );
}