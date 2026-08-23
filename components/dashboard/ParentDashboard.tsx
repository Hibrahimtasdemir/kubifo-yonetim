import Link from "next/link";
import { getLocale } from "next-intl/server";
import type { AppUser } from "@/lib/auth";
import { getParentDashboardData } from "@/lib/dashboard/parentDashboardData";
import { getParentDashboardAnnouncementSummary } from "@/lib/dashboard/parentAnnouncements";
import { getFamilyParticipationDashboardSummary } from "@/lib/family-participation/service";
import EmptyState from "@/components/ui/EmptyState";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import StatCard from "@/components/ui/StatCard";
import ParentChildProgress from "@/components/dashboard/parent/ParentChildProgress";
import ParentAnnouncementsPanel from "@/components/dashboard/parent/ParentAnnouncementsPanel";

type AppLocale = "tr" | "de";

const copy = {
  tr: {
    eyebrow: "VELİ PORTALI",
    title: "Veli Dashboard'u",
    description:
      "Çocuklarının sınıf bilgilerini, eğitim gelişimini ve KUBIFO duyurularını tek yerden takip et.",
    announcements: "Duyurular",
    familyParticipation: "Aile Katılım Merkezi",
    familyParticipationCount: "AİLE KATILIMI",
    familyParticipationCountDescription:
      "Sana açık aile katılım içerikleri",
    familyParticipationPending: "BEKLEYEN ONAY",
    familyParticipationPendingDescription:
      "Okudum / tamamladım onayı bekleyen içerikler",
    childCount: "ÇOCUKLARIM",
    childCountDescription: "Hesabına bağlı aktif öğrenci sayısı",
    classCount: "AKTİF SINIF",
    classCountDescription: "Çocuklarının aktif sınıf bağlantıları",
    unreadCount: "OKUNMAMIŞ DUYURU",
    unreadCountDescription:
      "Henüz detayını açmadığın aktif duyurular",
    sectionEyebrow: "ÇOCUKLARIM",
    sectionTitle: "Sınıf ve eğitim bilgileri",
    sectionDescription:
      "Çocuklarının güncel sınıf bilgilerini ve öğretmenlerin kaydettiği eğitim ilerlemesini burada görebilirsin.",
    academicYear: "Dönem",
    meeting: "Ders",
    room: "Oda",
    curriculum: "Müfredat",
    curriculumProgress: "Yıllık ilerleme",
    nextWeek: "Sıradaki hafta",
    completed: "tamamlandı",
    curriculumCompleted: "Yıllık müfredat tamamlandı",
    noCurriculum: "Bu sınıfa henüz aktif müfredat atanmadı.",
    noClass: "Aktif sınıf bağlantısı bulunmuyor.",
    detail: "Detayı Gör",
    missingLinkTitle: "Veli profili bağlantısı eksik",
    missingLinkDescription:
      "Bu kullanıcı hesabı mevcut bir veli kaydıyla eşleştirilmeden çocuk bilgileri gösterilemez.",
    noChildrenTitle: "Bağlı aktif öğrenci bulunmuyor",
    noChildrenDescription:
      "Veli kaydına bağlı aktif bir öğrenci bulunmuyor. Yöneticiyle öğrenci-veli bağlantısını kontrol edebilirsin.",
    loadErrorTitle: "Veli dashboard verileri alınamadı",
    loadErrorDescription:
      "Sayfayı yenile. Sorun devam ederse yöneticiye haber ver.",
  },
  de: {
    eyebrow: "ELTERNPORTAL",
    title: "Eltern-Dashboard",
    description:
      "Behalte Klasseninformationen, Lernfortschritt deiner Kinder und KUBIFO-Mitteilungen an einem Ort im Blick.",
    announcements: "Mitteilungen",
    familyParticipation: "Familienzentrum",
    familyParticipationCount: "FAMILIENBETEILIGUNG",
    familyParticipationCountDescription:
      "Für dich sichtbare Familieninhalte",
    familyParticipationPending: "OFFENE BESTÄTIGUNG",
    familyParticipationPendingDescription:
      "Noch zu bestätigende Inhalte",
    childCount: "MEINE KINDER",
    childCountDescription: "Aktive Schüler, die deinem Konto zugeordnet sind",
    classCount: "AKTIVE KLASSEN",
    classCountDescription: "Aktive Klassenzuordnungen deiner Kinder",
    unreadCount: "UNGELESENE MITTEILUNGEN",
    unreadCountDescription:
      "Aktive Mitteilungen, deren Detailansicht du noch nicht geöffnet hast",
    sectionEyebrow: "MEINE KINDER",
    sectionTitle: "Klassen- und Lerninformationen",
    sectionDescription:
      "Hier siehst du die aktuellen Klasseninformationen und den von den Lehrkräften erfassten Lernfortschritt deiner Kinder.",
    academicYear: "Schuljahr",
    meeting: "Unterricht",
    room: "Raum",
    curriculum: "Lehrplan",
    curriculumProgress: "Jahresfortschritt",
    nextWeek: "Nächste Woche",
    completed: "abgeschlossen",
    curriculumCompleted: "Jahreslehrplan abgeschlossen",
    noCurriculum: "Dieser Klasse ist noch kein aktiver Lehrplan zugewiesen.",
    noClass: "Keine aktive Klassenzuordnung vorhanden.",
    detail: "Details",
    missingLinkTitle: "Verknüpfung zum Elternprofil fehlt",
    missingLinkDescription:
      "Kinderinformationen können erst angezeigt werden, wenn dieses Benutzerkonto mit einem bestehenden Elternprofil verknüpft ist.",
    noChildrenTitle: "Keine aktiven Kinder zugeordnet",
    noChildrenDescription:
      "Dem Elternprofil ist derzeit kein aktiver Schüler zugeordnet. Bitte prüfe die Schüler-Eltern-Verknüpfung mit der Verwaltung.",
    loadErrorTitle: "Eltern-Dashboard konnte nicht geladen werden",
    loadErrorDescription:
      "Lade die Seite neu. Wenn das Problem bleibt, wende dich an die Verwaltung.",
  },
} as const;

function getAppLocale(locale: string): AppLocale {
  return locale === "de" ? "de" : "tr";
}

function formatTime(value: string) {
  return value.slice(0, 5);
}

function EmptyParentDashboard({
  locale,
  reason,
}: {
  locale: AppLocale;
  reason: "missing-link" | "no-children" | "load-error";
}) {
  const t = copy[locale];

  const title =
    reason === "missing-link"
      ? t.missingLinkTitle
      : reason === "no-children"
        ? t.noChildrenTitle
        : t.loadErrorTitle;

  const description =
    reason === "missing-link"
      ? t.missingLinkDescription
      : reason === "no-children"
        ? t.noChildrenDescription
        : t.loadErrorDescription;

  return (
    <main className="min-h-screen overflow-x-clip bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1200px]">
        <PageHeader
          className="mb-6"
          eyebrow={t.eyebrow}
          title={t.title}
          description={t.description}
          actions={
            <Link
              href="/duyurular"
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-violet-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-violet-700"
            >
              {t.announcements}
            </Link>
          }
        />

        <SectionCard>
          <EmptyState
            title={title}
            description={description}
          />
        </SectionCard>
      </div>
    </main>
  );
}

export default async function ParentDashboard({
  currentUser,
}: {
  currentUser: AppUser;
}) {
  const locale = getAppLocale(await getLocale());
  const t = copy[locale];

  const [
    dashboardData,
    announcementSummary,
    familyParticipationSummary,
  ] = await Promise.all([
    getParentDashboardData(currentUser),
    getParentDashboardAnnouncementSummary({
      user: currentUser,
      locale,
    }),
    getFamilyParticipationDashboardSummary(currentUser),
  ]);

  if (dashboardData.status === "missing-guardian-link") {
    return (
      <EmptyParentDashboard
        locale={locale}
        reason="missing-link"
      />
    );
  }

  if (dashboardData.status === "no-children") {
    return (
      <EmptyParentDashboard
        locale={locale}
        reason="no-children"
      />
    );
  }

  if (dashboardData.status === "load-error") {
    return (
      <EmptyParentDashboard
        locale={locale}
        reason="load-error"
      />
    );
  }

  return (
    <main className="min-h-screen overflow-x-clip bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1200px]">
        <PageHeader
          className="mb-6"
          eyebrow={t.eyebrow}
          title={t.title}
          description={t.description}
          actions={
            <div className="flex flex-wrap gap-2">
              <Link
                href="/aile-katilimi"
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-3 text-sm font-black text-emerald-700 transition hover:bg-emerald-100"
              >
                {t.familyParticipation}
              </Link>
              <Link
                href="/duyurular"
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-violet-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-violet-700"
              >
                {t.announcements}
              </Link>
            </div>
          }
        />

        <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title={t.childCount}
            value={dashboardData.children.length}
            description={t.childCountDescription}
            tone="violet"
          />

          <StatCard
            title={t.classCount}
            value={dashboardData.activeClassCount}
            description={t.classCountDescription}
            tone="blue"
          />

          <StatCard
            title={t.unreadCount}
            value={announcementSummary.unreadCount}
            description={t.unreadCountDescription}
            tone={
              announcementSummary.unreadCount > 0
                ? "amber"
                : "emerald"
            }
          />

          <StatCard
            title={
              familyParticipationSummary.pendingAcknowledgementCount > 0
                ? t.familyParticipationPending
                : t.familyParticipationCount
            }
            value={
              familyParticipationSummary.pendingAcknowledgementCount > 0
                ? familyParticipationSummary.pendingAcknowledgementCount
                : familyParticipationSummary.visibleCount
            }
            description={
              familyParticipationSummary.pendingAcknowledgementCount > 0
                ? t.familyParticipationPendingDescription
                : t.familyParticipationCountDescription
            }
            tone={
              familyParticipationSummary.pendingAcknowledgementCount > 0
                ? "amber"
                : "emerald"
            }
          />
        </section>

        <div className="mb-6">
          <ParentAnnouncementsPanel
            locale={locale}
            summary={announcementSummary}
          />
        </div>

        <SectionCard
          eyebrow={t.sectionEyebrow}
          title={t.sectionTitle}
          description={t.sectionDescription}
        >
          <div className="grid gap-4 xl:grid-cols-2">
            {dashboardData.children.map((child) => (
              <article
                key={child.id}
                className="rounded-2xl border border-slate-200 bg-white p-5"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-black tracking-[0.12em] text-violet-600">
                      {t.childCount}
                    </p>
                    <h2 className="mt-1 text-xl font-black text-slate-950">
                      {child.firstName} {child.lastName}
                    </h2>
                  </div>

                  <div className="flex items-center gap-2">
                    <Link
                      href={`/veli/cocuklar/${child.id}`}
                      className="inline-flex min-h-10 items-center justify-center rounded-xl border border-violet-200 bg-violet-50 px-3 py-2 text-xs font-black text-violet-700 transition hover:bg-violet-100"
                    >
                      {t.detail}
                    </Link>

                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-violet-100 font-black text-violet-700">
                      {child.firstName.charAt(0)}
                      {child.lastName.charAt(0)}
                    </div>
                  </div>
                </div>

                {child.classes.length > 0 ? (
                  <div className="mt-4 space-y-3">
                    {child.classes.map((classRoom) => (
                      <div
                        key={classRoom.id}
                        className="rounded-xl border border-slate-200 bg-slate-50 p-4"
                      >
                        <p className="font-black text-slate-900">
                          {classRoom.name}
                        </p>

                        <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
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
                              {formatTime(classRoom.startTime)}–
                              {formatTime(classRoom.endTime)}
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
                          <div className="mt-4 border-t border-slate-200 pt-4">
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <p className="text-xs font-black tracking-[0.08em] text-slate-500">
                                  {t.curriculum}
                                </p>
                                <p className="mt-1 text-sm font-black text-slate-900">
                                  {classRoom.curriculum.programTitle}
                                </p>
                              </div>

                              <span className="rounded-full bg-white px-2.5 py-1 text-xs font-black text-violet-700 shadow-sm">
                                {classRoom.curriculum.progressPercentage}%
                              </span>
                            </div>

                            <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200">
                              <div
                                className="h-full rounded-full bg-violet-500"
                                style={{
                                  width: `${classRoom.curriculum.progressPercentage}%`,
                                }}
                              />
                            </div>

                            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-500">
                              <span>
                                {t.curriculumProgress}:{" "}
                                {classRoom.curriculum.completedCount}/
                                {classRoom.curriculum.totalWeeks}{" "}
                                {t.completed}
                              </span>

                              <span>
                                {classRoom.curriculum.nextWeekNumber ? (
                                  <>
                                    {t.nextWeek}:{" "}
                                    {classRoom.curriculum.nextWeekNumber}
                                    {classRoom.curriculum.nextWeekTheme
                                      ? ` · ${classRoom.curriculum.nextWeekTheme}`
                                      : ""}
                                  </>
                                ) : (
                                  t.curriculumCompleted
                                )}
                              </span>
                            </div>
                          </div>
                        ) : (
                          <p className="mt-4 border-t border-slate-200 pt-4 text-xs font-semibold text-slate-500">
                            {t.noCurriculum}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-4 rounded-xl border border-dashed border-amber-200 bg-amber-50 p-4 text-sm font-semibold text-amber-900">
                    {t.noClass}
                  </p>
                )}

                <ParentChildProgress
                  locale={locale}
                  progress={child.educationProgress}
                />
              </article>
            ))}
          </div>
        </SectionCard>
      </div>
    </main>
  );
}