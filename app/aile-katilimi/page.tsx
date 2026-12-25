import { getLocale, getTranslations } from "next-intl/server";
import { requirePermission } from "@/lib/auth";
import { getFamilyParticipationLibrary } from "@/lib/family-participation/service";
import { markNotificationRead } from "@/lib/notifications/announcementNotifications";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import FamilyParticipationWorkspace from "@/components/family-participation/FamilyParticipationWorkspace";
import styles from "./family-participation.module.css";

type Props = {
  searchParams: Promise<{
    notificationType?: string;
    sourceId?: string;
    focus?: string;
    view?: string;
  }>;
};

function publishedIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 5h16v14H4z" />
      <path d="M8 9h8M8 13h5" />
      <path d="m15 16 2 2 3-4" />
    </svg>
  );
}

function pendingIcon(canApprove: boolean) {
  return canApprove ? (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 4h14v16H5z" />
      <path d="M9 4V2h6v2" />
      <path d="M8 11h8M8 15h5" />
    </svg>
  ) : (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

function collaborationIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M8 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z" />
      <path d="M16 13a3 3 0 1 0 0-6" />
      <path d="M2.5 21a5.5 5.5 0 0 1 11 0" />
      <path d="M15 16.5c3.2 0 5.5 1.7 6.5 4.5" />
    </svg>
  );
}

export default async function FamilyParticipationPage({
  searchParams,
}: Props) {
  const [user, localeValue, query, auditT] = await Promise.all([
    requirePermission("communication.familyParticipation.view"),
    getLocale(),
    searchParams,
    getTranslations("FinalI18nAudit8.familyParticipation"),
  ]);

  const locale = localeValue === "de" ? "de" : "tr";

  if (query.notificationType && query.sourceId) {
    await markNotificationRead({
      user,
      notificationType: query.notificationType,
      sourceId: query.sourceId,
    });
  }

  const library = await getFamilyParticipationLibrary(user, locale);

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

  const baseUi =
    locale === "de"
      ? {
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
          cooperation: "ZUSAMMENARBEIT",
          cooperationDescription:
            "Familie und Unterricht in einem gemeinsamen Arbeitsbereich verbinden.",
        }
      : {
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
          cooperation: "AİLE–OKUL İŞ BİRLİĞİ",
          cooperationDescription:
            "Aileyi eğitim sürecine bağlayan içerik ve takip alanı.",
        };
  const ui = {
    ...baseUi,
    eyebrow: auditT("eyebrow"),
  };

  const secondaryValue = library.canApprove
    ? pendingApprovalCount
    : pendingAcknowledgementCount;

  return (
    <main className="min-h-screen overflow-x-clip bg-transparent p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1320px]">
        <PageHeader
          className="mb-6"
          eyebrow={ui.eyebrow}
          title={ui.title}
          description={ui.description}
        />

        <section className="mb-6 grid gap-4 lg:grid-cols-[1fr_1fr_1.2fr]">
          <StatCard
            title={ui.visible}
            value={String(publishedCount)}
            description={ui.visibleDescription}
            tone="emerald"
            icon={publishedIcon()}
          />
          <StatCard
            title={ui.acknowledgement}
            value={String(secondaryValue)}
            description={ui.acknowledgementDescription}
            tone={secondaryValue > 0 ? "amber" : "brand"}
            icon={pendingIcon(library.canApprove)}
          />
          <StatCard
            title={ui.cooperation}
            value={locale === "de" ? "Familie + Bildung" : "Aile + Eğitim"}
            description={ui.cooperationDescription}
            tone="brand"
            icon={collaborationIcon()}
          />
        </section>

        <div className={styles.workspace}>
          <FamilyParticipationWorkspace
            locale={locale}
            items={library.items}
            classes={library.classes}
            canManage={library.canManage}
            canCreate={library.canCreate}
            canApprove={library.canApprove}
            canAcknowledge={library.canAcknowledge}
            focusItemId={query.focus ?? null}
            showPendingFirst={query.view === "pending"}
          />
        </div>
      </div>
    </main>
  );
}
