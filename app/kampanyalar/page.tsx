import Link from "next/link";
import { getLocale } from "next-intl/server";
import { requireAnyPermission } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import {
  getVisibleCampaigns,
  type CampaignCategory,
  type CampaignStatus,
} from "@/lib/campaigns/service";
import { isCampaignExpired } from "@/lib/campaigns/expiry";
import { getTodayInBerlin } from "@/lib/format/berlin-month";
import EmptyState from "@/components/ui/EmptyState";
import PageHeader from "@/components/ui/PageHeader";
import ToastNotification from "@/components/ui/ToastNotification";
import SectionCard from "@/components/ui/SectionCard";
import StatCard from "@/components/ui/StatCard";
import StatusPill from "@/components/ui/StatusPill";

type Props = {
  searchParams: Promise<{
    success?: string;
  }>;
};

type CampaignStatIconType = "visible" | "active" | "completed";

function CampaignStatIcon({ type }: { type: CampaignStatIconType }) {
  const common = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className: "h-5 w-5",
    "aria-hidden": true,
  };

  if (type === "visible") {
    return (
      <svg {...common}>
        <path d="M4 13v-2l11-4v10Z" />
        <path d="M15 10l4-2v8l-4-2" />
        <path d="M6 13l1 6h3l-1-6" />
      </svg>
    );
  }

  if (type === "active") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="9" />
        <path d="m8.5 12 2.2 2.2L15.8 9" />
      </svg>
    );
  }

  return (
    <svg {...common}>
      <path d="M5 4h14v16H5Z" />
      <path d="M9 4V2h6v2" />
      <path d="m8.5 12 2 2 5-5" />
    </svg>
  );
}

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

  const today = getTodayInBerlin();

  const activeCount = campaigns.filter(
    (campaign) =>
      campaign.status === "published" &&
      !isCampaignExpired(campaign, today),
  ).length;

  const completedCount = campaigns.filter(
    (campaign) => campaign.status === "completed",
  ).length;

  const successMessage =
    query.success === "published"
      ? locale === "de"
        ? "Kampagne wurde veröffentlicht."
        : "Kampanya yayınlandı."
      : query.success === "draft-created"
        ? locale === "de"
          ? "Kampagne wurde als Entwurf gespeichert."
          : "Kampanya taslak olarak kaydedildi."
        : null;

  return (
    <main className="min-h-screen overflow-x-clip bg-transparent p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1320px]">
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
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-gradient-to-r from-[#264253] to-[#31596f] px-5 py-2 text-sm font-black text-white shadow-sm shadow-[#264253]/20 transition hover:from-[#1d3542] hover:to-[#264253] hover:shadow-md focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/20"
              >
                {locale === "de"
                  ? "+ Neue Kampagne"
                  : "+ Yeni Kampanya"}
              </Link>
            ) : undefined
          }
        />

        {successMessage && (
          <ToastNotification type="success" title={successMessage} />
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
            icon={<CampaignStatIcon type="visible" />}
          />
          <StatCard
            title={locale === "de" ? "AKTIV" : "AKTİF"}
            value={activeCount}
            description={
              locale === "de"
                ? "Veröffentlicht und noch nicht abgelaufen"
                : "Yayında ve süresi dolmamış kampanyalar"
            }
            tone={activeCount > 0 ? "emerald" : "slate"}
            icon={<CampaignStatIcon type="active" />}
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
            tone="brand"
            icon={<CampaignStatIcon type="completed" />}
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
            <div className="grid items-stretch gap-4 lg:grid-cols-2">
              {campaigns.map((campaign) => (
                <article
                  key={campaign.id}
                  className="relative flex h-full flex-col overflow-hidden rounded-2xl border border-slate-300 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-slate-400 hover:shadow-md motion-reduce:transform-none sm:p-5"
                >
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-0 h-full w-1 bg-[#264253]/70"
                  />

                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex flex-wrap gap-2">
                      {isCampaignExpired(campaign, today) ? (
                        <StatusPill tone="neutral">
                          {locale === "de" ? "Abgelaufen" : "Süresi doldu"}
                        </StatusPill>
                      ) : (
                        <StatusPill tone={statusTone(campaign.status)}>
                          {statusLabels[campaign.status][locale]}
                        </StatusPill>
                      )}
                      <StatusPill tone="info">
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

                  <dl className="mt-4 grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm sm:grid-cols-2">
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

                  <div className="mt-auto flex justify-end pt-4">
                    <Link
                      href={`/kampanyalar/${campaign.id}`}
                      className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-[#264253]/25 bg-[#edf4f7] px-4 py-2 text-sm font-black text-[#264253] shadow-sm transition hover:border-[#264253]/40 hover:bg-[#dfecef] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/15"
                    >
                      {locale === "de"
                        ? "Details & Fortschritt"
                        : "Detay & İlerleme"}
                      <span aria-hidden="true">→</span>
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
