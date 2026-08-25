import Link from "next/link";
import { getLocale } from "next-intl/server";
import { requireAnyPermission } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import {
  getVisibleCampaigns,
  type CampaignCategory,
  type CampaignStatus,
} from "@/lib/campaigns/service";
import EmptyState from "@/components/ui/EmptyState";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import StatCard from "@/components/ui/StatCard";
import StatusPill from "@/components/ui/StatusPill";

type Props = {
  searchParams: Promise<{
    success?: string;
  }>;
};

const categoryLabels: Record<
  CampaignCategory,
  { tr: string; de: string }
> = {
  reading: {
    tr: "Kitap / Okuma",
    de: "Lesen / Bücher",
  },
  spiritual: {
    tr: "Kur'an / İbadet / Zikir",
    de: "Koran / Gebet / Dhikr",
  },
  social_responsibility: {
    tr: "Sosyal Sorumluluk",
    de: "Soziales Engagement",
  },
  family: {
    tr: "Aile Katılımı",
    de: "Familienbeteiligung",
  },
  values: {
    tr: "Ahlak / Değerler",
    de: "Werte / Charakter",
  },
  custom: {
    tr: "Diğer",
    de: "Sonstiges",
  },
};

const statusLabels: Record<
  CampaignStatus,
  { tr: string; de: string }
> = {
  draft: { tr: "Taslak", de: "Entwurf" },
  published: { tr: "Aktif", de: "Aktiv" },
  completed: { tr: "Tamamlandı", de: "Abgeschlossen" },
  archived: { tr: "Arşiv", de: "Archiv" },
};

function statusTone(status: CampaignStatus) {
  if (status === "published") return "success" as const;
  if (status === "draft") return "warning" as const;
  if (status === "completed") return "info" as const;
  return "neutral" as const;
}

function formatDate(value: string, locale: "tr" | "de") {
  const date = new Date(`${value}T12:00:00`);
  return new Intl.DateTimeFormat(
    locale === "de" ? "de-DE" : "tr-TR",
    {
      dateStyle: "medium",
      timeZone: "Europe/Berlin",
    },
  ).format(date);
}

export default async function CampaignsPage({
  searchParams,
}: Props) {
  const [user, localeValue, query] = await Promise.all([
    requireAnyPermission(
      "education.campaigns.viewAll",
      "education.campaigns.viewAssigned",
      "education.campaigns.viewOwnFamily",
    ),
    getLocale(),
    searchParams,
  ]);

  const locale: "tr" | "de" =
    localeValue === "de" ? "de" : "tr";

  const campaigns = await getVisibleCampaigns({
    user,
    locale,
  });

  const canManage =
    hasPermission(
      user.role,
      "education.campaigns.manageAll",
    ) ||
    hasPermission(
      user.role,
      "education.campaigns.manageAssigned",
    );

  const activeCount = campaigns.filter(
    (campaign) => campaign.status === "published",
  ).length;

  const completedCount = campaigns.filter(
    (campaign) => campaign.status === "completed",
  ).length;

  const successMessage =
    query.success === "published"
      ? "Kampanya yayınlandı."
      : query.success === "draft-created"
        ? "Kampanya taslak olarak kaydedildi."
        : null;

  return (
    <main className="min-h-screen overflow-x-clip bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1200px]">
        <PageHeader
          className="mb-6"
          eyebrow={
            locale === "de"
              ? "SCHÜLER & FAMILIE"
              : "ÖĞRENCİ & AİLE"
          }
          title={
            locale === "de"
              ? "Kampagnen"
              : "Kampanyalar"
          }
          description={
            locale === "de"
              ? "Zeitlich begrenzte Lese-, Werte-, Familien- und Sozialaktionen gemeinsam verfolgen."
              : "Okuma, değerler, aile katılımı ve sosyal sorumluluk gibi süreli çalışmaları birlikte takip et."
          }
          actions={
            canManage ? (
              <Link
                href="/kampanyalar/yeni"
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-5 py-2 text-sm font-black text-white transition hover:bg-[#1b3140]"
              >
                {locale === "de"
                  ? "+ Neue Kampagne"
                  : "+ Yeni Kampanya"}
              </Link>
            ) : undefined
          }
        />

        {successMessage && (
          <div className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-bold text-emerald-800">
            {successMessage}
          </div>
        )}

        <section className="mb-6 grid gap-4 sm:grid-cols-3">
          <StatCard
            title={locale === "de" ? "SICHTBAR" : "GÖRÜNEN"}
            value={campaigns.length}
            description={
              locale === "de"
                ? "Kampagnen in deinem Bereich"
                : "Erişim alanındaki kampanyalar"
            }
            tone="blue"
          />
          <StatCard
            title={locale === "de" ? "AKTIV" : "AKTİF"}
            value={activeCount}
            description={
              locale === "de"
                ? "Aktuell veröffentlichte Kampagnen"
                : "Şu anda yayınlanmış kampanyalar"
            }
            tone={activeCount > 0 ? "emerald" : "blue"}
          />
          <StatCard
            title={
              locale === "de" ? "ABGESCHLOSSEN" : "TAMAMLANAN"
            }
            value={completedCount}
            description={
              locale === "de"
                ? "Abgeschlossene Kampagnen"
                : "Tamamlanan kampanyalar"
            }
            tone="violet"
          />
        </section>

        <SectionCard
          eyebrow={locale === "de" ? "ÜBERSICHT" : "GENEL BAKIŞ"}
          title={
            locale === "de"
              ? "Kampagnenübersicht"
              : "Kampanya listesi"
          }
          description={
            locale === "de"
              ? "Zielgruppe, Zeitraum und Aufgaben auf einen Blick."
              : "Hedef kitleyi, tarihleri ve görev sayısını tek bakışta gör."
          }
        >
          {campaigns.length === 0 ? (
            <EmptyState
              title={
                locale === "de"
                  ? "Keine Kampagne vorhanden"
                  : "Henüz kampanya yok"
              }
              description={
                canManage
                  ? locale === "de"
                    ? "Erstelle die erste Schüler- und Familienkampagne."
                    : "İlk öğrenci ve aile kampanyasını oluşturarak başlayabilirsin."
                  : locale === "de"
                    ? "Für deinen Bereich ist derzeit keine Kampagne veröffentlicht."
                    : "Şu anda erişim alanına yayınlanmış bir kampanya bulunmuyor."
              }
            />
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {campaigns.map((campaign) => (
                <article
                  key={campaign.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex flex-wrap gap-2">
                      <StatusPill tone={statusTone(campaign.status)}>
                        {statusLabels[campaign.status][locale]}
                      </StatusPill>
                      <StatusPill tone="violet">
                        {categoryLabels[campaign.category][locale]}
                      </StatusPill>
                    </div>
                  </div>

                  <h2 className="mt-4 text-lg font-black text-slate-950">
                    {campaign.title}
                  </h2>

                  {campaign.description && (
                    <p className="mt-2 line-clamp-3 text-sm font-semibold leading-6 text-slate-600">
                      {campaign.description}
                    </p>
                  )}

                  <dl className="mt-4 grid gap-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-xs font-black uppercase tracking-wide text-slate-500">
                        {locale === "de" ? "Zeitraum" : "Tarih"}
                      </dt>
                      <dd className="mt-1 font-bold text-slate-800">
                        {formatDate(campaign.startsOn, locale)}
                        {" – "}
                        {formatDate(campaign.endsOn, locale)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-black uppercase tracking-wide text-slate-500">
                        {locale === "de" ? "Zielgruppe" : "Hedef"}
                      </dt>
                      <dd className="mt-1 font-bold text-slate-800">
                        {campaign.targetLabel}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-black uppercase tracking-wide text-slate-500">
                        {locale === "de" ? "Aufgaben" : "Görevler"}
                      </dt>
                      <dd className="mt-1 font-bold text-slate-800">
                        {campaign.taskCount}
                      </dd>
                    </div>
                  </dl>

                  <div className="mt-4 flex justify-end">
                    <Link
                      href={`/kampanyalar/${campaign.id}`}
                      className="inline-flex min-h-10 items-center justify-center rounded-xl border border-violet-200 bg-violet-50 px-4 py-2 text-sm font-black text-violet-700 transition hover:bg-violet-100"
                    >
                      {locale === "de"
                        ? "Details & Fortschritt →"
                        : "Detay & İlerleme →"}
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </SectionCard>
      </div>
    </main>
  );
}