import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { requireAnyRole } from "@/lib/auth";
import { guardianOwnsStudent } from "@/lib/guardian/access";
import { getParentDashboardData } from "@/lib/dashboard/parentDashboardData";
import { getParentChildAttendanceData } from "@/lib/dashboard/parentAttendanceData";
import { getParentChildFinanceData } from "@/lib/dashboard/parentFinanceData";
import ParentChildProgress from "@/components/dashboard/parent/ParentChildProgress";
import ParentChildAttendance from "@/components/dashboard/parent/ParentChildAttendance";
import ParentChildFinance from "@/components/dashboard/parent/ParentChildFinance";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import StatCard from "@/components/ui/StatCard";
import ParentClassWeeklyOverview from "@/components/dashboard/parent/ParentClassWeeklyOverview";
import DelightActionLink from "@/components/ui/DelightActionLink";

type AppLocale = "tr" | "de";

type Props = {
  params: Promise<{
    id: string;
  }>;
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const copy = {
  tr: {
    description:
      "Çocuğunun sınıf, eğitim gelişimi, yoklama ve ödeme durumunu güvenli, salt okunur bir görünümde takip et.",
    back: "Dashboard'a Dön",
    announcements: "Duyurular",
    developmentPassport: "Gelişim Pasaportu",
    classCount: "AKTİF SINIF",
    classCountDescription: "Çocuğun aktif sınıf bağlantıları",
    curriculumCount: "AKTİF MÜFREDAT",
    curriculumCountDescription: "İlerleme bilgisi bulunan sınıflar",
    classesEyebrow: "SINIFLAR",
    classesTitle: "Sınıf ve müfredat",
    classesDescription:
      "Aktif sınıf bilgileri ve sınıfın yıllık müfredat ilerlemesi.",
    academicYear: "Dönem",
    meeting: "Ders",
    room: "Oda",
    curriculum: "Müfredat",
    annualProgress: "Yıllık ilerleme",
    completed: "tamamlandı",
    nextWeek: "Sıradaki hafta",
    curriculumCompleted: "Yıllık müfredat tamamlandı",
    noCurriculum: "Bu sınıfa henüz aktif müfredat atanmadı.",
    noClass: "Aktif sınıf bağlantısı bulunmuyor.",
  },
  de: {
    description:
      "Verfolge Klasse, Lernfortschritt, Anwesenheit und Zahlungsstatus deines Kindes in einer sicheren, schreibgeschützten Ansicht.",
    back: "Zurück zum Dashboard",
    announcements: "Mitteilungen",
    developmentPassport: "Entwicklungspass",
    classCount: "AKTIVE KLASSEN",
    classCountDescription: "Aktive Klassenzuordnungen des Kindes",
    curriculumCount: "AKTIVE LEHRPLÄNE",
    curriculumCountDescription: "Klassen mit erfasstem Lehrplanfortschritt",
    classesEyebrow: "KLASSEN",
    classesTitle: "Klasse und Lehrplan",
    classesDescription:
      "Aktive Klasseninformationen und Fortschritt im Jahreslehrplan.",
    academicYear: "Schuljahr",
    meeting: "Unterricht",
    room: "Raum",
    curriculum: "Lehrplan",
    annualProgress: "Jahresfortschritt",
    completed: "abgeschlossen",
    nextWeek: "Nächste Woche",
    curriculumCompleted: "Jahreslehrplan abgeschlossen",
    noCurriculum: "Dieser Klasse ist noch kein aktiver Lehrplan zugewiesen.",
    noClass: "Keine aktive Klassenzuordnung vorhanden.",
  },
} as const;

function getAppLocale(locale: string): AppLocale {
  return locale === "de" ? "de" : "tr";
}

export default async function ParentChildDetailPage({
  params,
}: Props) {
  const [{ id }, currentUser, localeValue, auditT] = await Promise.all([
    params,
    requireAnyRole("guardian"),
    getLocale(),
    getTranslations("FinalI18nAudit9.parentChildDetail"),
  ]);

  if (!UUID_PATTERN.test(id)) {
    notFound();
  }

  const ownsStudent = await guardianOwnsStudent(
    currentUser,
    id,
  );

  if (!ownsStudent) {
    redirect("/yetkisiz");
  }

  const [
    dashboardData,
    attendanceData,
    financeData,
  ] = await Promise.all([
    getParentDashboardData(currentUser),
    getParentChildAttendanceData(
      currentUser,
      id,
    ),
    getParentChildFinanceData(
      currentUser,
      id,
    ),
  ]);

  if (dashboardData.status !== "ready") {
    redirect("/dashboard");
  }

  const child = dashboardData.children.find(
    (item) => item.id === id,
  );

  if (!child) {
    notFound();
  }

  const locale = getAppLocale(localeValue);
  const t = {
    ...copy[locale],
    eyebrow: auditT("eyebrow"),
  };

  const curriculumCount = child.classes.filter(
    (classRoom) =>
      Boolean(classRoom.curriculum),
  ).length;

  return (
    <main className="min-h-screen overflow-x-clip bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1200px]">
        <PageHeader
          className="mb-6"
          eyebrow={t.eyebrow}
          title={`${child.firstName} ${child.lastName}`}
          description={t.description}
          actions={
  <div className="flex flex-wrap gap-2">
    <DelightActionLink
      href="/dashboard"
      variant="secondary"
    >
      {t.back}
    </DelightActionLink>

    <Link
      href={`/veli/cocuklar/${id}/gelisim-pasaportu`}
      className="inline-flex min-h-11 items-center justify-center rounded-xl border border-emerald-300 bg-gradient-to-br from-white to-emerald-50 px-4 py-2.5 text-sm font-black text-emerald-800 shadow-[0_8px_22px_-16px_rgba(16,185,129,0.45)] transition duration-200 hover:-translate-y-0.5 hover:border-emerald-400 hover:shadow-[0_13px_26px_-15px_rgba(16,185,129,0.5)] motion-reduce:transform-none motion-reduce:transition-none"
    >
      {t.developmentPassport}
    </Link>

    <DelightActionLink
      href="/duyurular"
      variant="primary"
      showArrow
    >
      {t.announcements}
    </DelightActionLink>
  </div>
}
        />

        <section className="mb-6 grid gap-4 sm:grid-cols-2">
          <StatCard
            title={t.classCount}
            value={child.classes.length}
            description={t.classCountDescription}
            tone="blue"
          />

          <StatCard
            title={t.curriculumCount}
            value={curriculumCount}
            description={t.curriculumCountDescription}
            tone="violet"
          />
        </section>

        <SectionCard
          className="mb-6"
          eyebrow={t.classesEyebrow}
          title={t.classesTitle}
          description={t.classesDescription}
        >
         {child.classes.length > 0 ? (
  <div className="space-y-5">
    {child.classes.map((classRoom) => {
      const latestAttendance =
        attendanceData.status === "ready"
          ? attendanceData.items.find(
              (item) =>
                item.classId === classRoom.id,
            ) ?? null
          : null;

      return (
        <ParentClassWeeklyOverview
          key={classRoom.id}
          locale={locale}
          classRoom={classRoom}
          latestAttendance={latestAttendance}
        />
      );
    })}
  </div>
) : (
  <p className="rounded-xl border border-dashed border-amber-200 bg-amber-50 p-4 text-sm font-semibold text-amber-900">
    {t.noClass}
  </p>
)}
        </SectionCard>

        <SectionCard className="mb-6">
          <ParentChildProgress
            locale={locale}
            progress={child.educationProgress}
          />
        </SectionCard>

        <SectionCard className="mb-6">
          <ParentChildAttendance
            locale={locale}
            data={attendanceData}
          />
        </SectionCard>

        <SectionCard>
          <ParentChildFinance
            locale={locale}
            data={financeData}
          />
        </SectionCard>
      </div>
    </main>
  );
}