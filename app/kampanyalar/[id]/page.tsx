import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale } from "next-intl/server";
import { requireAnyPermission } from "@/lib/auth";
import { getCampaignDetail } from "@/lib/campaigns/detail";
import { canManageCampaign } from "@/lib/campaigns/access";
import { markNotificationRead } from "@/lib/notifications/announcementNotifications";
import { CAMPAIGN_NOTIFICATION_TYPE } from "@/lib/notifications/campaignNotifications";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import StatCard from "@/components/ui/StatCard";
import StatusPill from "@/components/ui/StatusPill";
import ToastNotification from "@/components/ui/ToastNotification";
import CampaignProgressPanel from "@/components/campaigns/CampaignProgressPanel";
import CampaignLifecycleActions from "@/components/campaigns/CampaignLifecycleActions";
import { isCampaignExpired } from "@/lib/campaigns/expiry";
import { getTodayInBerlin } from "@/lib/format/berlin-month";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    success?: string;
    error?: string;
    notificationType?: string;
    sourceId?: string;
  }>;
};

function formatDate(value: string, locale: "tr" | "de") {
  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "tr-TR", {
    dateStyle: "medium",
    timeZone: "Europe/Berlin",
  }).format(new Date(`${value}T12:00:00`));
}

function SummaryIcon({ type }: { type: "date" | "target" | "tasks" }) {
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

  if (type === "date") {
    return (
      <svg {...common}>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M8 3v4M16 3v4M3 10h18" />
      </svg>
    );
  }

  if (type === "target") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="8" />
        <circle cx="12" cy="12" r="3" />
        <path d="m15 9 5-5M16 4h4v4" />
      </svg>
    );
  }

  return (
    <svg {...common}>
      <path d="m5 7 2 2 3-4" />
      <path d="M12 7h7" />
      <path d="m5 14 2 2 3-4" />
      <path d="M12 14h7" />
    </svg>
  );
}

export default async function CampaignDetailPage({ params, searchParams }: Props) {
  const [user, localeValue, route, query] = await Promise.all([
    requireAnyPermission(
      "education.campaigns.viewAll",
      "education.campaigns.viewAssigned",
      "education.campaigns.viewOwnFamily",
    ),
    getLocale(),
    params,
    searchParams,
  ]);

  const locale: "tr" | "de" = localeValue === "de" ? "de" : "tr";

  const campaign = await getCampaignDetail({
    campaignId: route.id,
    user,
    locale,
  });

  if (!campaign) {
    notFound();
  }

  const canManageLifecycle = await canManageCampaign(user, campaign.id);

  if (
    query.notificationType === CAMPAIGN_NOTIFICATION_TYPE &&
    query.sourceId === campaign.id
  ) {
    await markNotificationRead({
      user,
      notificationType: CAMPAIGN_NOTIFICATION_TYPE,
      sourceId: campaign.id,
    });
  }

  const successMessage =
    query.success === "progress-updated"
      ? locale === "de"
        ? "Fortschritt wurde aktualisiert."
        : "İlerleme güncellendi."
      : query.success === "draft-updated"
        ? locale === "de"
          ? "Der Entwurf wurde aktualisiert."
          : "Kampanya taslağı güncellendi."
        : query.success === "published"
          ? locale === "de"
            ? "Die Kampagne wurde veröffentlicht."
            : "Kampanya yayınlandı."
          : query.success === "completed"
            ? locale === "de"
              ? "Die Kampagne wurde abgeschlossen."
              : "Kampanya tamamlandı."
            : query.success === "archived"
              ? locale === "de"
                ? "Die Kampagne wurde archiviert."
                : "Kampanya arşivlendi."
              : null;

  const errorMessage =
    query.error === "edit-only-draft"
      ? locale === "de"
        ? "Nur Entwürfe können strukturell bearbeitet werden."
        : "Yalnızca taslak kampanyaların yapısı düzenlenebilir."
      : query.error === "invalid-transition"
        ? locale === "de"
          ? "Dieser Statuswechsel ist nicht mehr möglich."
          : "Bu durum geçişi artık mümkün değil."
        : query.error === "transition-failed"
          ? locale === "de"
            ? "Der Kampagnenstatus konnte nicht geändert werden."
            : "Kampanya durumu değiştirilemedi."
          : query.error
            ? locale === "de"
              ? "Der Fortschritt konnte nicht gespeichert werden."
              : "İlerleme kaydedilemedi."
            : null;

  const isExpired = isCampaignExpired(campaign, getTodayInBerlin());
  const isRunning = campaign.status === "published" && !isExpired;

  const statusLabel = isExpired
    ? locale === "de"
      ? "Abgelaufen"
      : "Süresi doldu"
    : campaign.status === "published"
      ? locale === "de"
        ? "Aktiv"
        : "Aktif"
      : campaign.status === "draft"
        ? locale === "de"
          ? "Entwurf"
          : "Taslak"
        : campaign.status === "completed"
          ? locale === "de"
            ? "Abgeschlossen"
            : "Tamamlandı"
          : locale === "de"
            ? "Archiv"
            : "Arşiv";

  return (
    <main className="min-h-screen overflow-x-clip bg-transparent p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1320px]">
        <PageHeader
          className="mb-6"
          eyebrow={locale === "de" ? "KAMPAGNENDETAIL" : "KAMPANYA DETAYI"}
          title={campaign.title}
          description={campaign.description}
          actions={
            <div className="flex flex-wrap justify-end gap-2">
              {canManageLifecycle && (
                <CampaignLifecycleActions
                  campaignId={campaign.id}
                  status={campaign.status}
                  locale={locale}
                />
              )}

              <Link
                href="/kampanyalar"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-black text-slate-700 shadow-sm transition hover:border-slate-400 hover:bg-slate-50"
              >
                <span aria-hidden="true">←</span>
                {locale === "de" ? "Kampagnen" : "Kampanyalar"}
              </Link>
            </div>
          }
        />

        {successMessage && <ToastNotification type="success" title={successMessage} />}

        {errorMessage && (
          <ToastNotification
            type="error"
            title={
              locale === "de"
                ? "Vorgang konnte nicht abgeschlossen werden."
                : "İşlem tamamlanamadı."
            }
            description={errorMessage}
          />
        )}

        <section className="mb-6 grid gap-4 md:grid-cols-3">
          <StatCard
            title={locale === "de" ? "ZEITRAUM" : "TARİH"}
            value={`${formatDate(campaign.startsOn, locale)} – ${formatDate(
              campaign.endsOn,
              locale,
            )}`}
            tone="blue"
            icon={<SummaryIcon type="date" />}
          />
          <StatCard
            title={locale === "de" ? "ZIELGRUPPE" : "HEDEF KİTLE"}
            value={campaign.targetLabel}
            tone="brand"
            icon={<SummaryIcon type="target" />}
          />
          <StatCard
            title={locale === "de" ? "AUFGABEN" : "GÖREVLER"}
            value={campaign.tasks.length}
            description={statusLabel}
            tone={isRunning ? "emerald" : "brand"}
            icon={<SummaryIcon type="tasks" />}
          />
        </section>

        <SectionCard
          className="mb-6"
          eyebrow={locale === "de" ? "AUFGABEN" : "GÖREVLER"}
          title={locale === "de" ? "Kampagnenaufgaben" : "Kampanya görevleri"}
          description={
            locale === "de"
              ? "Die Ziele dieser Kampagne – klar priorisiert und schnell erfassbar."
              : "Bu kampanyadaki hedefleri hızlıca gör ve görev yapısını takip et."
          }
          actions={
            <StatusPill
              tone={
                isRunning
                  ? "success"
                  : campaign.status === "draft"
                    ? "warning"
                    : campaign.status === "completed"
                      ? "info"
                      : "neutral"
              }
            >
              {statusLabel}
            </StatusPill>
          }
        >
          <div className="grid gap-3 md:grid-cols-2">
            {campaign.tasks.map((task) => (
              <article
                key={task.id}
                className="relative overflow-hidden rounded-2xl border border-slate-300 bg-white p-4 shadow-sm"
              >
                <span
                  aria-hidden="true"
                  className={`absolute left-0 top-0 h-full w-1 ${
                    task.taskType === "counter" ? "bg-amber-400" : "bg-[#264253]"
                  }`}
                />

                <div className="flex items-start justify-between gap-3 pl-1">
                  <div className="min-w-0">
                    <p className="text-[11px] font-black uppercase tracking-[0.1em] text-[#264253]">
                      {locale === "de"
                        ? `Aufgabe ${task.position}`
                        : `Görev ${task.position}`}
                    </p>
                    <h3 className="mt-1 break-words font-black text-slate-950">
                      {task.title}
                    </h3>
                  </div>

                  <StatusPill tone={task.taskType === "counter" ? "warning" : "neutral"}>
                    {task.taskType === "counter"
                      ? `${task.targetValue ?? 0} ${task.unit}`.trim()
                      : locale === "de"
                        ? "Erledigen"
                        : "Tamamla"}
                  </StatusPill>
                </div>

                {task.description && (
                  <p className="mt-3 text-sm font-semibold leading-6 text-slate-600">
                    {task.description}
                  </p>
                )}
              </article>
            ))}
          </div>
        </SectionCard>

        <SectionCard
          eyebrow={locale === "de" ? "FORTSCHRITT" : "İLERLEME"}
          title={
            user.role === "guardian"
              ? locale === "de"
                ? "Meine Kinder"
                : "Çocuklarım"
              : locale === "de"
                ? "Schülerfortschritt"
                : "Öğrenci ilerlemesi"
          }
          description={
            user.role === "guardian"
              ? locale === "de"
                ? "Verfolge und aktualisiere den Kampagnenfortschritt deiner Kinder."
                : "Çocuğunun kampanya görevlerini takip et ve güncelle."
              : locale === "de"
                ? "Klassenweise zusammengefasst, mit Suche und Fortschrittsfiltern."
                : "Sınıflara göre gruplanmış görünüm, öğrenci arama ve ilerleme filtreleri."
          }
        >
          <CampaignProgressPanel
            campaignId={campaign.id}
            locale={locale}
            userRole={user.role}
            canTrack={campaign.canTrack}
            tasks={campaign.tasks}
            students={campaign.students}
          />
        </SectionCard>
      </div>
    </main>
  );
}
