import Link from "next/link";
import { getLocale } from "next-intl/server";
import type { AppUser } from "@/lib/auth";
import { getParentDashboardData } from "@/lib/dashboard/parentDashboardData";
import EmptyState from "@/components/ui/EmptyState";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import StatCard from "@/components/ui/StatCard";

type AppLocale = "tr" | "de";

const copy = {
  tr: {
    eyebrow: "VELİ PORTALI",
    title: "Veli Dashboard'u",
    description:
      "Çocuklarının sınıf bilgilerini ve KUBIFO duyurularını tek yerden takip et.",
    announcements: "Duyurular",
    childCount: "ÇOCUKLARIM",
    childCountDescription: "Hesabına bağlı aktif öğrenci sayısı",
    classCount: "AKTİF SINIF",
    classCountDescription: "Çocuklarının aktif sınıf bağlantıları",
    sectionEyebrow: "ÇOCUKLARIM",
    sectionTitle: "Sınıf bilgileri",
    sectionDescription:
      "Hesabına bağlı çocukların güncel sınıf bilgilerini burada görebilirsin.",
    academicYear: "Dönem",
    meeting: "Ders",
    room: "Oda",
    noClass: "Aktif sınıf bağlantısı bulunmuyor.",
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
      "Behalte Klasseninformationen deiner Kinder und KUBIFO-Mitteilungen an einem Ort im Blick.",
    announcements: "Mitteilungen",
    childCount: "MEINE KINDER",
    childCountDescription: "Aktive Schüler, die deinem Konto zugeordnet sind",
    classCount: "AKTIVE KLASSEN",
    classCountDescription: "Aktive Klassenzuordnungen deiner Kinder",
    sectionEyebrow: "MEINE KINDER",
    sectionTitle: "Klasseninformationen",
    sectionDescription:
      "Hier siehst du die aktuellen Klasseninformationen der mit deinem Konto verbundenen Kinder.",
    academicYear: "Schuljahr",
    meeting: "Unterricht",
    room: "Raum",
    noClass: "Keine aktive Klassenzuordnung vorhanden.",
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
  const dashboardData =
    await getParentDashboardData(currentUser);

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
            <Link
              href="/duyurular"
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-violet-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-violet-700"
            >
              {t.announcements}
            </Link>
          }
        />

        <section className="mb-6 grid gap-4 sm:grid-cols-2">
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
        </section>

        <SectionCard
          eyebrow={t.sectionEyebrow}
          title={t.sectionTitle}
          description={t.sectionDescription}
        >
          <div className="grid gap-4 lg:grid-cols-2">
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

                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-violet-100 font-black text-violet-700">
                    {child.firstName.charAt(0)}
                    {child.lastName.charAt(0)}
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
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-4 rounded-xl border border-dashed border-amber-200 bg-amber-50 p-4 text-sm font-semibold text-amber-900">
                    {t.noClass}
                  </p>
                )}
              </article>
            ))}
          </div>
        </SectionCard>
      </div>
    </main>
  );
}