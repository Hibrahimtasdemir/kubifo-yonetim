import Link from "next/link";
import { getTranslations } from "next-intl/server";

type AppLocale = "tr" | "de";

type Props = {
  locale: AppLocale;
  teacherName: string;
  classCount: number;
  studentCount: number;
  completedAttendanceCount: number;
  totalClassCount: number;
  followUpCount: number;
  unreadAnnouncementCount: number;
  attendanceDate: string;
};

const copy = {
  tr: {
    greeting: "Günaydın",
    fallbackName: "Öğretmen",
    description:
      "Bugün yapılması gerekenler ve sınıflarının son durumu.",
    notifications: "Bildirimler",
    attendanceAction: "Yoklamaya Git",
    metrics: {
      classes: "Sınıflarım",
      classesDescription: "Aktif sınıf",
      students: "Öğrenciler",
      studentsDescription: "Toplam öğrenci",
      attendance: "Bugünkü yoklama",
      attendancePending: "Bir veya daha fazla sınıf bekliyor",
      attendanceComplete: "Tüm sınıflar tamamlandı",
      followUp: "Takip",
      followUpDescription: "İlgilenmen gereken",
    },
  },
  de: {
    greeting: "Guten Morgen",
    fallbackName: "Lehrkraft",
    description:
      "Die heutigen Aufgaben und der aktuelle Stand deiner Klassen.",
    notifications: "Benachrichtigungen",
    attendanceAction: "Zur Anwesenheit",
    metrics: {
      classes: "Meine Klassen",
      classesDescription: "Aktive Klassen",
      students: "Schüler",
      studentsDescription: "Schüler insgesamt",
      attendance: "Heutige Anwesenheit",
      attendancePending: "Mindestens eine Klasse ist noch offen",
      attendanceComplete: "Alle Klassen abgeschlossen",
      followUp: "Offen",
      followUpDescription: "Benötigt Aufmerksamkeit",
    },
  },
} as const;

function MetricCard({
  label,
  value,
  description,
  tone,
}: {
  label: string;
  value: string | number;
  description: string;
  tone: "violet" | "sky" | "amber" | "emerald";
}) {
  const tones = {
    violet: "bg-violet-50",
    sky: "bg-sky-50",
    amber: "bg-amber-50",
    emerald: "bg-emerald-50",
  } as const;

  return (
    <div className={`min-w-0 rounded-2xl p-4 ${tones[tone]}`}>
      <p className="text-[10px] font-black uppercase tracking-[0.08em] text-slate-500">
        {label}
      </p>
      <p className="mt-1 text-2xl font-black text-slate-950">
        {value}
      </p>
      <p className="mt-1 text-xs font-semibold text-slate-500">
        {description}
      </p>
    </div>
  );
}

export default async function TeacherPortalCommandCenter({
  locale,
  teacherName,
  classCount,
  studentCount,
  completedAttendanceCount,
  totalClassCount,
  followUpCount,
  unreadAnnouncementCount,
  attendanceDate,
}: Props) {
  const auditT = await getTranslations("FinalI18nAudit10.teacherPortal");
  const t = {
    ...copy[locale],
    eyebrow: auditT("eyebrow"),
  };
  const displayName = teacherName.trim() || t.fallbackName;

  const attendanceComplete =
    totalClassCount > 0 &&
    completedAttendanceCount >= totalClassCount;

  return (
    <>
      <header className="mb-5 rounded-2xl bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <p className="text-[10px] font-black uppercase tracking-[0.12em] text-violet-600">
              {t.eyebrow}
            </p>
            <h1 className="mt-2 break-words text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
              {t.greeting}, {displayName} 👋
            </h1>
            <p className="mt-2 text-sm font-medium leading-6 text-slate-500">
              {t.description}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              href="/bildirimler"
              className="relative inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-black text-[#264253] transition hover:bg-slate-50"
            >
              {t.notifications}
              {unreadAnnouncementCount > 0 && (
                <span className="ml-2 inline-flex min-w-5 items-center justify-center rounded-full bg-violet-600 px-1.5 py-0.5 text-[10px] font-black text-white">
                  {unreadAnnouncementCount}
                </span>
              )}
            </Link>

            <Link
              href={`/yoklama?date=${attendanceDate}`}
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-4 text-sm font-black text-white transition hover:bg-[#1b3140]"
            >
              {t.attendanceAction}
            </Link>
          </div>
        </div>
      </header>

      <section className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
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
          tone="sky"
        />
        <MetricCard
          label={t.metrics.attendance}
          value={`${completedAttendanceCount} / ${totalClassCount}`}
          description={
            attendanceComplete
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
    </>
  );
}