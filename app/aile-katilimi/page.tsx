import { getLocale } from "next-intl/server";
import { requirePermission } from "@/lib/auth";
import { getFamilyParticipationLibrary } from "@/lib/family-participation/service";
import { markNotificationRead } from "@/lib/notifications/announcementNotifications";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import FamilyParticipationWorkspace from "@/components/family-participation/FamilyParticipationWorkspace";

type Props = {
  searchParams: Promise<{
    notificationType?: string;
    sourceId?: string;
    focus?: string;
  }>;
};

export default async function FamilyParticipationPage({
  searchParams,
}: Props) {
  const [user, localeValue, query] = await Promise.all([
    requirePermission("communication.familyParticipation.view"),
    getLocale(),
    searchParams,
  ]);

  const locale = localeValue === "de" ? "de" : "tr";

  if (query.notificationType && query.sourceId) {
    await markNotificationRead({
      user,
      notificationType: query.notificationType,
      sourceId: query.sourceId,
    });
  }

  const library = await getFamilyParticipationLibrary(
    user,
    locale,
  );

  const publishedCount = library.items.filter(
    (item) => item.status === "published",
  ).length;

  const pendingAcknowledgementCount = library.items.filter(
    (item) =>
      item.status === "published" &&
      item.requiresAcknowledgement &&
      !item.acknowledgedAt,
  ).length;

  const pendingApprovalCount = library.items.filter(
    (item) => item.approvalStatus === "pending",
  ).length;

  const ui =
    locale === "de"
      ? {
          eyebrow: "FAMILIENBETEILIGUNG",
          title: "Familienzentrum",
          description:
            "Elterninformationen, Familienaktivitäten, Begleitmaterialien und schulbezogene Hinweise an einem Ort.",
          visible: "SICHTBAR",
          visibleDescription: "Für dich verfügbare Inhalte",
          acknowledgement: library.canApprove
            ? "OFFENE FREIGABEN"
            : "OFFEN",
          acknowledgementDescription: library.canApprove
            ? "Von Lehrkräften eingereichte Inhalte"
            : "Noch zu bestätigende Inhalte",
        }
      : {
          eyebrow: "AİLE KATILIMI",
          title: "Aile Katılım Merkezi",
          description:
            "Veli bültenleri, ev/aile etkinlikleri, takip çizelgeleri ve aile-okul iş birliği içeriklerini tek yerde takip et.",
          visible: "YAYINDA",
          visibleDescription: "Erişilebilir aile katılım içerikleri",
          acknowledgement: library.canApprove
            ? "ONAY BEKLEYEN"
            : "BEKLEYEN",
          acknowledgementDescription: library.canApprove
            ? "Öğretmenlerin onaya gönderdiği içerikler"
            : "Okudum / tamamladım onayı bekleyenler",
        };

  const secondaryValue = library.canApprove
    ? pendingApprovalCount
    : pendingAcknowledgementCount;

  return (
    <main className="min-h-screen overflow-x-clip bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8 lg:p-10">
      <div className="mx-auto max-w-[1400px]">
        <PageHeader
          eyebrow={ui.eyebrow}
          title={ui.title}
          description={ui.description}
        />

        <section className="mb-6 grid gap-4 sm:grid-cols-2">
          <StatCard
            title={ui.visible}
            value={String(publishedCount)}
            description={ui.visibleDescription}
            tone="emerald"
          />
          <StatCard
            title={ui.acknowledgement}
            value={String(secondaryValue)}
            description={ui.acknowledgementDescription}
            tone={secondaryValue > 0 ? "amber" : "blue"}
          />
        </section>

        <FamilyParticipationWorkspace
          locale={locale}
          items={library.items}
          classes={library.classes}
          canManage={library.canManage}
          canCreate={library.canCreate}
          canApprove={library.canApprove}
          canAcknowledge={library.canAcknowledge}
          focusItemId={query.focus ?? null}
        />
      </div>
    </main>
  );
}