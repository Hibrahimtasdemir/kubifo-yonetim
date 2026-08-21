import Link from "next/link";
import { getLocale } from "next-intl/server";
import { requirePermission } from "@/lib/auth";
import {
  getNotificationCenterData,
  type NotificationCenterItem,
  type NotificationPriority,
} from "@/lib/notifications/announcementNotifications";
import EmptyState from "@/components/ui/EmptyState";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import StatCard from "@/components/ui/StatCard";

type AppLocale = "tr" | "de";
type NotificationView = "all" | "unread";

type Props = {
  searchParams: Promise<{
    view?: string;
  }>;
};

const copy = {
  tr: {
    eyebrow: "BİLDİRİMLER",
    title: "Bildirim Merkezi",
    description:
      "Sana ulaşan güncel bildirimleri tek yerde takip et. Bir bildirimin detayını açtığında okundu olarak işaretlenir.",
    total: "AKTİF BİLDİRİM",
    totalDescription:
      "Şu anda erişebildiğin aktif bildirimler",
    unread: "OKUNMAMIŞ",
    unreadDescription:
      "Henüz detayını açmadığın bildirimler",
    important: "ÖNEMLİ / ACİL",
    importantDescription:
      "Dikkat gerektiren aktif bildirimler",
    all: "Tümü",
    unreadOnly: "Okunmamış",
    listEyebrow: "GÜNCEL",
    listTitle: "Bildirimler",
    listDescription:
      "En yeni bildirimler üstte gösterilir.",
    emptyTitle:
      "Gösterilecek bildirim bulunmuyor",
    emptyDescription:
      "Bu filtreye uygun aktif bir bildirim yok.",
    error:
      "Bazı bildirim bilgileri şu anda alınamıyor. Sayfayı yenileyerek tekrar deneyebilirsin.",
    new: "Yeni",
    read: "Okundu",
    category: "Duyuru",
    priorities: {
      normal: "Bilgi",
      important: "Önemli",
      urgent: "Acil",
    },
  },
  de: {
    eyebrow: "BENACHRICHTIGUNGEN",
    title: "Benachrichtigungszentrum",
    description:
      "Behalte aktuelle Benachrichtigungen an einem Ort im Blick. Beim Öffnen der Detailansicht wird eine Benachrichtigung als gelesen markiert.",
    total: "AKTIVE HINWEISE",
    totalDescription:
      "Aktive Benachrichtigungen, auf die du aktuell zugreifen kannst",
    unread: "UNGELESEN",
    unreadDescription:
      "Benachrichtigungen, deren Details du noch nicht geöffnet hast",
    important: "WICHTIG / DRINGEND",
    importantDescription:
      "Aktive Benachrichtigungen mit erhöhter Priorität",
    all: "Alle",
    unreadOnly: "Ungelesen",
    listEyebrow: "AKTUELL",
    listTitle: "Benachrichtigungen",
    listDescription:
      "Die neuesten Benachrichtigungen werden zuerst angezeigt.",
    emptyTitle:
      "Keine Benachrichtigungen vorhanden",
    emptyDescription:
      "Für diesen Filter gibt es keine aktive Benachrichtigung.",
    error:
      "Einige Benachrichtigungsdaten können derzeit nicht geladen werden. Bitte lade die Seite erneut.",
    new: "Neu",
    read: "Gelesen",
    category: "Mitteilung",
    priorities: {
      normal: "Info",
      important: "Wichtig",
      urgent: "Dringend",
    },
  },
} as const;

function getAppLocale(
  locale: string,
): AppLocale {
  return locale === "de"
    ? "de"
    : "tr";
}

function getView(
  value: string | undefined,
): NotificationView {
  return value === "unread"
    ? "unread"
    : "all";
}

function formatDateTime(
  value: string | null,
  locale: AppLocale,
) {
  if (!value) {
    return null;
  }

  const parsed = new Date(value);

  if (
    Number.isNaN(
      parsed.getTime(),
    )
  ) {
    return null;
  }

  return new Intl.DateTimeFormat(
    locale === "de"
      ? "de-DE"
      : "tr-TR",
    {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Europe/Berlin",
    },
  ).format(parsed);
}

function priorityClasses(
  priority: NotificationPriority,
) {
  const classes: Record<
    NotificationPriority,
    {
      card: string;
      badge: string;
      dot: string;
    }
  > = {
    normal: {
      card:
        "border-sky-200 bg-sky-50/70 hover:bg-sky-50",
      badge:
        "border-sky-200 bg-white text-sky-700",
      dot: "bg-sky-500",
    },
    important: {
      card:
        "border-amber-200 bg-amber-50/70 hover:bg-amber-50",
      badge:
        "border-amber-200 bg-white text-amber-700",
      dot: "bg-amber-500",
    },
    urgent: {
      card:
        "border-red-200 bg-red-50/70 hover:bg-red-50",
      badge:
        "border-red-200 bg-white text-red-700",
      dot: "bg-red-500",
    },
  };

  return classes[priority];
}

function NotificationCard({
  item,
  locale,
}: {
  item: NotificationCenterItem;
  locale: AppLocale;
}) {
  const t = copy[locale];
  const classes =
    priorityClasses(
      item.priority,
    );

  const dateLabel =
    formatDateTime(
      item.publishedAt,
      locale,
    );

  return (
    <Link
      href={item.href}
      className={`group block rounded-2xl border p-4 transition sm:p-5 ${classes.card}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-black text-slate-600">
            {t.category}
          </span>

          <span
            className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-black ${classes.badge}`}
          >
            <span
              className={`h-2 w-2 rounded-full ${classes.dot}`}
            />
            {
              t.priorities[
                item.priority
              ]
            }
          </span>
        </div>

        <span
          className={`rounded-full px-2.5 py-1 text-xs font-black ${
            item.isRead
              ? "bg-white/80 text-slate-500"
              : "bg-violet-600 text-white"
          }`}
        >
          {item.isRead
            ? t.read
            : t.new}
        </span>
      </div>

      <h2 className="mt-3 break-words text-base font-black leading-6 text-slate-950 transition group-hover:text-violet-700 sm:text-lg">
        {item.title}
      </h2>

      {item.excerpt && (
        <p className="mt-2 line-clamp-3 text-sm font-medium leading-6 text-slate-600">
          {item.excerpt}
        </p>
      )}

      {dateLabel && (
        <p className="mt-3 text-xs font-semibold text-slate-500">
          {dateLabel}
        </p>
      )}
    </Link>
  );
}

export default async function NotificationsPage({
  searchParams,
}: Props) {
  const [
    currentUser,
    localeValue,
    query,
  ] = await Promise.all([
    requirePermission(
      "communication.notifications.view",
    ),
    getLocale(),
    searchParams,
  ]);

  const locale =
    getAppLocale(
      localeValue,
    );

  const t = copy[locale];
  const view =
    getView(query.view);

  const data =
    await getNotificationCenterData(
      {
        user: currentUser,
        locale,
        limit: 30,
      },
    );

  const visibleItems =
    view === "unread"
      ? data.items.filter(
          (item) =>
            !item.isRead,
        )
      : data.items;

  const importantCount =
    data.items.filter(
      (item) =>
        item.priority ===
          "important" ||
        item.priority ===
          "urgent",
    ).length;

  return (
    <main className="min-h-screen overflow-x-clip bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1200px]">
        <PageHeader
          className="mb-6"
          eyebrow={t.eyebrow}
          title={t.title}
          description={t.description}
        />

        <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <StatCard
            title={t.total}
            value={
              data.items.length
            }
            description={
              t.totalDescription
            }
            tone="blue"
          />

          <StatCard
            title={t.unread}
            value={
              data.unreadCount
            }
            description={
              t.unreadDescription
            }
            tone={
              data.unreadCount > 0
                ? "amber"
                : "emerald"
            }
          />

          <StatCard
            title={t.important}
            value={
              importantCount
            }
            description={
              t.importantDescription
            }
            tone={
              importantCount > 0
                ? "red"
                : "emerald"
            }
          />
        </section>

        {data.error && (
          <p className="mb-6 rounded-xl border border-dashed border-amber-200 bg-amber-50 p-4 text-sm font-semibold text-amber-900">
            {t.error}
          </p>
        )}

        <SectionCard
          eyebrow={t.listEyebrow}
          title={t.listTitle}
          description={
            t.listDescription
          }
          actions={
            <div className="flex flex-wrap gap-2">
              <Link
                href="/bildirimler"
                className={`inline-flex min-h-10 items-center justify-center rounded-xl border px-4 py-2 text-xs font-black transition ${
                  view === "all"
                    ? "border-[#264253] bg-[#264253] text-white"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {t.all}
              </Link>

              <Link
                href="/bildirimler?view=unread"
                className={`inline-flex min-h-10 items-center justify-center rounded-xl border px-4 py-2 text-xs font-black transition ${
                  view === "unread"
                    ? "border-violet-600 bg-violet-600 text-white"
                    : "border-violet-200 bg-violet-50 text-violet-700 hover:bg-violet-100"
                }`}
              >
                {t.unreadOnly}
                {data.unreadCount >
                  0 && (
                  <span className="ml-2 rounded-full bg-white/90 px-2 py-0.5 text-[10px] text-violet-700">
                    {
                      data.unreadCount
                    }
                  </span>
                )}
              </Link>
            </div>
          }
        >
          {visibleItems.length ===
          0 ? (
            <EmptyState
              title={
                t.emptyTitle
              }
              description={
                t.emptyDescription
              }
            />
          ) : (
            <div className="grid gap-3 lg:grid-cols-2">
              {visibleItems.map(
                (item) => (
                  <NotificationCard
                    key={
                      `${item.type}-${item.id}`
                    }
                    item={item}
                    locale={
                      locale
                    }
                  />
                ),
              )}
            </div>
          )}
        </SectionCard>
      </div>
    </main>
  );
}