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

function formatTime(value: string) {
  return value.slice(0, 5);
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
              <Link
                href="/dashboard"
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
              >
                {t.back}
              </Link>

              <Link
                href={`/veli/cocuklar/${id}/gelisim-pasaportu`}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-black text-emerald-700 transition hover:bg-emerald-100"
              >
                {t.developmentPassport}
              </Link>

              <Link
                href="/duyurular"
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-violet-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-violet-700"
              >
                {t.announcements}
              </Link>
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
            <div className="grid gap-4 lg:grid-cols-2">
              {child.classes.map(
                (classRoom) => (
                  <article
                    key={classRoom.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5"
                  >
                    <h2 className="text-lg font-black text-slate-950">
                      {classRoom.name}
                    </h2>

                    <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                      <div>
                        <dt className="font-bold text-slate-500">
                          {t.academicYear}
                        </dt>
                        <dd className="mt-1 font-semibold text-slate-800">
                          {classRoom.academicYear}
                        </dd>
                      </div>

                      <div>
                        <dt className="font-bold text-slate-500">
                          {t.meeting}
                        </dt>
                        <dd className="mt-1 font-semibold text-slate-800">
                          {classRoom.meetingDay} ·{" "}
                          {formatTime(
                            classRoom.startTime,
                          )}
                          –
                          {formatTime(
                            classRoom.endTime,
                          )}
                        </dd>
                      </div>

                      {classRoom.room && (
                        <div className="sm:col-span-2">
                          <dt className="font-bold text-slate-500">
                            {t.room}
                          </dt>
                          <dd className="mt-1 font-semibold text-slate-800">
                            {classRoom.room}
                          </dd>
                        </div>
                      )}
                    </dl>

                    {classRoom.curriculum ? (
                      <div className="mt-5 border-t border-slate-200 pt-5">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-xs font-black tracking-[0.08em] text-slate-500">
                              {t.curriculum}
                            </p>
                            <p className="mt-1 font-black text-slate-900">
                              {
                                classRoom
                                  .curriculum
                                  .programTitle
                              }
                            </p>
                          </div>

                          <span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-black text-violet-700">
                            {
                              classRoom
                                .curriculum
                                .progressPercentage
                            }
                            %
                          </span>
                        </div>

                        <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-slate-200">
                          <div
                            className="h-full rounded-full bg-violet-500"
                            style={{
                              width: `${classRoom.curriculum.progressPercentage}%`,
                            }}
                          />
                        </div>

                        <p className="mt-3 text-sm font-semibold text-slate-600">
                          {t.annualProgress}:{" "}
                          {
                            classRoom
                              .curriculum
                              .completedCount
                          }
                          /
                          {
                            classRoom
                              .curriculum
                              .totalWeeks
                          }{" "}
                          {t.completed}
                        </p>

                        <p className="mt-2 text-sm font-semibold text-slate-600">
                          {classRoom
                            .curriculum
                            .nextWeekNumber ? (
                            <>
                              {t.nextWeek}:{" "}
                              {
                                classRoom
                                  .curriculum
                                  .nextWeekNumber
                              }
                              {classRoom
                                .curriculum
                                .nextWeekTheme
                                ? ` · ${classRoom.curriculum.nextWeekTheme}`
                                : ""}
                            </>
                          ) : (
                            t.curriculumCompleted
                          )}
                        </p>
                      </div>
                    ) : (
                      <p className="mt-5 border-t border-slate-200 pt-5 text-sm font-semibold text-slate-500">
                        {t.noCurriculum}
                      </p>
                    )}
                  </article>
                ),
              )}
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