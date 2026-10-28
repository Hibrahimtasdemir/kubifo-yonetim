import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { requireAnyRole } from "@/lib/auth";
import { getParentDashboardData } from "@/lib/dashboard/parentDashboardData";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";

type AppLocale = "tr" | "de";

const copy = {
  tr: {
    title: "Çocuklarım",
    description:
      "Çocuklarının sınıf ve eğitim bilgilerine tek yerden ulaş.",
    back: "Dashboard'a Dön",
    detail: "Detayı Gör",
    class: "Sınıf",
    noClass: "Aktif sınıf bağlantısı yok",
    progress: "Müfredat ilerlemesi",
    noCurriculum: "Aktif müfredat atanmadı",
    emptyDescription:
      "Veli hesabına bağlı aktif bir öğrenci bulunmuyor.",
  },
  de: {
    title: "Meine Kinder",
    description:
      "Klassen- und Lerninformationen deiner Kinder an einem Ort.",
    back: "Zurück zum Dashboard",
    detail: "Details",
    class: "Klasse",
    noClass: "Keine aktive Klassenzuordnung",
    progress: "Lehrplanfortschritt",
    noCurriculum: "Kein aktiver Lehrplan",
    emptyDescription:
      "Deinem Elternkonto ist derzeit kein aktiver Schüler zugeordnet.",
  },
} as const;

function getAppLocale(locale: string): AppLocale {
  return locale === "de" ? "de" : "tr";
}

export default async function ParentChildrenPage() {
  const [currentUser, localeValue, auditT] = await Promise.all([
    requireAnyRole("guardian"),
    getLocale(),
    getTranslations("FinalI18nAudit8.parentChildren"),
  ]);

  const dashboardData =
    await getParentDashboardData(currentUser);

  const locale = getAppLocale(localeValue);
  const t = {
    ...copy[locale],
    eyebrow: auditT("eyebrow"),
    emptyTitle: auditT("emptyTitle"),
  };

  if (dashboardData.status === "no-children") {
    return (
      <main className="min-h-screen overflow-x-clip bg-[#f6f8fa] p-4 text-slate-900 sm:p-6 md:p-8">
        <div className="mx-auto max-w-[1200px]">
          <PageHeader
            className="mb-6"
            eyebrow={t.eyebrow}
            title={t.title}
            description={t.description}
            actions={
              <Link
                href="/dashboard"
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-black text-[#264253] transition hover:bg-slate-50"
              >
                {t.back}
              </Link>
            }
          />

          <SectionCard>
            <EmptyState
              title={t.emptyTitle}
              description={t.emptyDescription}
            />
          </SectionCard>
        </div>
      </main>
    );
  }

  if (dashboardData.status !== "ready") {
    redirect("/dashboard");
  }

  return (
    <main className="min-h-screen overflow-x-clip bg-[#f6f8fa] p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1200px]">
        <PageHeader
          className="mb-6"
          eyebrow={t.eyebrow}
          title={t.title}
          description={t.description}
          actions={
            <Link
              href="/dashboard"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-black text-[#264253] transition hover:bg-slate-50"
            >
              {t.back}
            </Link>
          }
        />

        <Link href="/veli/gunlukler" className="mb-5 inline-flex min-h-11 items-center justify-center rounded-xl bg-violet-800 px-4 py-3 font-bold text-white">{locale === "tr" ? "Bekleyen Günlükler" : "Lerntagebücher zur Prüfung"}</Link>
        <div className="grid gap-4 lg:grid-cols-2">
          {dashboardData.children.map((child) => {
            const primaryClass = child.classes[0] ?? null;
            const curriculum =
              primaryClass?.curriculum ?? null;

            const initials =
              `${child.firstName.charAt(0)}${child.lastName.charAt(0)}`.toUpperCase();

            return (
              <article
                key={child.id}
                className="rounded-2xl border border-slate-200 bg-white p-5"
              >
                <div className="flex items-start gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-violet-50 text-sm font-black text-violet-700">
                    {initials}
                  </div>

                  <div className="min-w-0 flex-1">
                    <h2 className="truncate text-lg font-black text-slate-950">
                      {child.firstName} {child.lastName}
                    </h2>
                    <p className="mt-1 text-xs font-semibold text-slate-500">
                      {primaryClass
                        ? `${t.class}: ${primaryClass.name}`
                        : t.noClass}
                    </p>
                  </div>

                  <Link
                    href={`/veli/cocuklar/${child.id}`}
                    className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl bg-[#264253] px-3 text-xs font-black text-white transition hover:bg-[#1b3140]"
                  >
                    {t.detail}
                  </Link>
                </div>

                {curriculum ? (
                  <div className="mt-5">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-xs font-black text-slate-500">
                        {t.progress}
                      </p>

                      <span className="rounded-full bg-violet-50 px-2.5 py-1 text-[11px] font-black text-violet-700">
                        {curriculum.progressPercentage}%
                      </span>
                    </div>

                    <div
                      className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200"
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={
                        curriculum.progressPercentage
                      }
                    >
                      <div
                        className="h-full rounded-full bg-violet-600"
                        style={{
                          width: `${Math.min(
                            100,
                            Math.max(
                              0,
                              curriculum.progressPercentage,
                            ),
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                ) : (
                  <p className="mt-5 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-3 text-xs font-semibold text-slate-500">
                    {t.noCurriculum}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </main>
  );
}