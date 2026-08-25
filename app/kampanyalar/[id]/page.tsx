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
import StatusPill from "@/components/ui/StatusPill";
import ToastNotification from "@/components/ui/ToastNotification";
import CampaignProgressPanel from "@/components/campaigns/CampaignProgressPanel";
import CampaignLifecycleActions from "@/components/campaigns/CampaignLifecycleActions";

type Props = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    success?: string;
    error?: string;
    notificationType?: string;
    sourceId?: string;
  }>;
};

function formatDate(
  value: string,
  locale: "tr" | "de",
) {
  return new Intl.DateTimeFormat(
    locale === "de" ? "de-DE" : "tr-TR",
    {
      dateStyle: "medium",
      timeZone: "Europe/Berlin",
    },
  ).format(new Date(`${value}T12:00:00`));
}

export default async function CampaignDetailPage({
  params,
  searchParams,
}: Props) {
  const [user, localeValue, route, query] =
    await Promise.all([
      requireAnyPermission(
        "education.campaigns.viewAll",
        "education.campaigns.viewAssigned",
        "education.campaigns.viewOwnFamily",
      ),
      getLocale(),
      params,
      searchParams,
    ]);

  const locale: "tr" | "de" =
    localeValue === "de" ? "de" : "tr";

  const campaign = await getCampaignDetail({
    campaignId: route.id,
    user,
    locale,
  });

  if (!campaign) {
    notFound();
  }
  const canManageLifecycle =
    await canManageCampaign(
      user,
      campaign.id,
    );


  if (
    query.notificationType ===
      CAMPAIGN_NOTIFICATION_TYPE &&
    query.sourceId === campaign.id
  ) {
    await markNotificationRead({
      user,
      notificationType:
        CAMPAIGN_NOTIFICATION_TYPE,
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

  return (
    <main className="min-h-screen overflow-x-clip bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1200px]">
        <PageHeader
          className="mb-6"
          eyebrow={
            locale === "de"
              ? "KAMPAGNENDETAIL"
              : "KAMPANYA DETAYI"
          }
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
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-black text-slate-700"
              >
                ←{" "}
                {locale === "de"
                  ? "Kampagnen"
                  : "Kampanyalar"}
              </Link>
            </div>
          }
        />

        {successMessage && (
          <ToastNotification
            type="success"
            title={successMessage}
          />
        )}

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
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-black uppercase tracking-wide text-slate-500">
              {locale === "de"
                ? "Zeitraum"
                : "Tarih"}
            </p>
            <p className="mt-2 font-black text-slate-950">
              {formatDate(
                campaign.startsOn,
                locale,
              )}
              {" – "}
              {formatDate(
                campaign.endsOn,
                locale,
              )}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-black uppercase tracking-wide text-slate-500">
              {locale === "de"
                ? "Zielgruppe"
                : "Hedef kitle"}
            </p>
            <p className="mt-2 font-black text-slate-950">
              {campaign.targetLabel}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-black uppercase tracking-wide text-slate-500">
              {locale === "de"
                ? "Aufgaben"
                : "Görevler"}
            </p>
            <div className="mt-2 flex items-center gap-2">
              <p className="font-black text-slate-950">
                {campaign.tasks.length}
              </p>
              <StatusPill
                tone={
                  campaign.status === "published"
                    ? "success"
                    : campaign.status === "draft"
                      ? "warning"
                      : campaign.status === "completed"
                        ? "info"
                        : "neutral"
                }
              >
                {campaign.status === "published"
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
                        : "Arşiv"}
              </StatusPill>
            </div>
          </div>
        </section>

        <SectionCard
          eyebrow={
            locale === "de"
              ? "AUFGABEN"
              : "GÖREVLER"
          }
          title={
            locale === "de"
              ? "Kampagnenaufgaben"
              : "Kampanya görevleri"
          }
          description={
            locale === "de"
              ? "Die Ziele dieser Kampagne."
              : "Bu kampanyada tamamlanacak hedefler."
          }
        >
          <div className="grid gap-3 md:grid-cols-2">
            {campaign.tasks.map((task) => (
              <div
                key={task.id}
                className="rounded-2xl border border-slate-200 bg-slate-50 p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-black text-violet-600">
                      {locale === "de"
                        ? `Aufgabe ${task.position}`
                        : `Görev ${task.position}`}
                    </p>
                    <h3 className="mt-1 font-black text-slate-950">
                      {task.title}
                    </h3>
                  </div>

                  <StatusPill
                    tone={
                      task.taskType === "counter"
                        ? "violet"
                        : "neutral"
                    }
                  >
                    {task.taskType === "counter"
                      ? `${task.targetValue ?? 0} ${task.unit}`.trim()
                      : locale === "de"
                        ? "Erledigen"
                        : "Tamamla"}
                  </StatusPill>
                </div>

                {task.description && (
                  <p className="mt-2 text-sm font-semibold leading-6 text-slate-600">
                    {task.description}
                  </p>
                )}
              </div>
            ))}
          </div>
        </SectionCard>

        <div className="h-6" />

        <SectionCard
          eyebrow={
            locale === "de"
              ? "FORTSCHRITT"
              : "İLERLEME"
          }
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