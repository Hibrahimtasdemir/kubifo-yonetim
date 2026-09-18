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
      "Duyuruları ve işlem gerektiren güncel bildirimleri tek yerde takip et.",
    total: "AKTİF BİLDİRİM",
    totalDescription:
      "Şu anda erişebildiğin aktif bildirimler",
    unread: "OKUNMAMIŞ",
    unreadDescription:
      "Henüz detayını açmadığın bildirimler",
    important: "ÖNEMLİ / ACİL",
    importantDescription:
      "Dikkat veya işlem gerektiren bildirimler",
    all: "Tümü",
    unreadOnly: "Okunmamış",
settings: "Bildirim Ayarları",
    listEyebrow: "GÜNCEL",
    listTitle: "Bildirimler",
    listDescription:
      "En yeni bildirimler üstte gösterilir.",
    emptyTitle: "Gösterilecek bildirim bulunmuyor",
    emptyDescription:
      "Bu filtreye uygun aktif bir bildirim yok.",
    error:
      "Bazı bildirim bilgileri şu anda alınamıyor. Sayfayı yenileyerek tekrar deneyebilirsin.",
    new: "Yeni",
    read: "Okundu",
    categories: {
      announcement: "Duyuru",
      family_participation: "Aile Katılımı",
      campaign: "Kampanya",
    },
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
      "Mitteilungen und aktuelle Aufgaben an einem Ort im Blick behalten.",
    total: "AKTIVE HINWEISE",
    totalDescription:
      "Aktive Benachrichtigungen, auf die du aktuell zugreifen kannst",
    unread: "UNGELESEN",
    unreadDescription:
      "Benachrichtigungen, deren Details du noch nicht geöffnet hast",
    important: "WICHTIG / DRINGEND",
    importantDescription:
      "Benachrichtigungen, die Aufmerksamkeit oder eine Aktion erfordern",
    all: "Alle",
    unreadOnly: "Ungelesen",
settings: "Benachrichtigungseinstellungen",
    listEyebrow: "AKTUELL",
    listTitle: "Benachrichtigungen",
    listDescription:
      "Die neuesten Benachrichtigungen werden zuerst angezeigt.",
    emptyTitle: "Keine Benachrichtigungen vorhanden",
    emptyDescription:
      "Für diesen Filter gibt es keine aktive Benachrichtigung.",
    error:
      "Einige Benachrichtigungsdaten können derzeit nicht geladen werden. Bitte lade die Seite erneut.",
    new: "Neu",
    read: "Gelesen",
    categories: {
      announcement: "Mitteilung",
      family_participation: "Familienbeteiligung",
      campaign: "Kampagne",
    },
    priorities: {
      normal: "Info",
      important: "Wichtig",
      urgent: "Dringend",
    },
  },
} as const;

function getAppLocale(locale: string): AppLocale {
  return locale === "de" ? "de" : "tr";
}

function getView(
  value: string | undefined,
): NotificationView {
  return value === "unread" ? "unread" : "all";
}

function formatDateTime(
  value: string | null,
  locale: AppLocale,
) {
  if (!value) return null;

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;

  return new Intl.DateTimeFormat(
    locale === "de" ? "de-DE" : "tr-TR",
    {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Europe/Berlin",
    },
  ).format(parsed);
}

function iconPaths(
  kind:
    | "center"
    | "unread"
    | "alert"
    | NotificationCenterItem["type"],
) {
  if (kind === "center") {
    return (
      <>
        <path d="M6 8a6 6 0 0 1 12 0c0 7 3 7 3 9H3c0-2 3-2 3-9" />
        <path d="M10 21h4" />
      </>
    );
  }

  if (kind === "unread") {
    return (
      <>
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="m3 7 9 6 9-6" />
      </>
    );
  }

  if (kind === "alert") {
    return (
      <>
        <path d="M12 3 2.8 19h18.4L12 3Z" />
        <path d="M12 9v4" />
        <path d="M12 17h.01" />
      </>
    );
  }

  if (kind === "family_participation") {
    return (
      <>
        <circle cx="8" cy="8" r="3" />
        <circle cx="16" cy="9" r="2.5" />
        <path d="M3 20c.5-4 2.2-6 5-6s4.5 2 5 6" />
        <path d="M13 15c3.8-1.2 6.5.4 7 4" />
      </>
    );
  }

  if (kind === "campaign") {
    return (
      <>
        <path d="M4 13h4l9 4V7l-9 4H4v2Z" />
        <path d="M8 13v6" />
        <path d="M20 9v6" />
      </>
    );
  }

  return (
    <>
      <path d="M4 5h16v14H4z" />
      <path d="M8 9h8M8 13h5" />
    </>
  );
}

function Icon({
  kind,
  size = 20,
}: {
  kind:
    | "center"
    | "unread"
    | "alert"
    | NotificationCenterItem["type"];
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {iconPaths(kind)}
    </svg>
  );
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
      icon: string;
    }
  > = {
    normal: {
      card:
        "border-sky-200 bg-gradient-to-br from-white to-sky-50/80 hover:border-sky-300",
      badge:
        "border-sky-200 bg-white text-sky-700",
      dot: "bg-sky-500",
      icon: "border-sky-200 bg-sky-50 text-sky-700",
    },
    important: {
      card:
        "border-amber-200 bg-gradient-to-br from-white to-amber-50/80 hover:border-amber-300",
      badge:
        "border-amber-200 bg-white text-amber-700",
      dot: "bg-amber-500",
      icon: "border-amber-200 bg-amber-50 text-amber-700",
    },
    urgent: {
      card:
        "border-red-200 bg-gradient-to-br from-white to-red-50/80 hover:border-red-300",
      badge:
        "border-red-200 bg-white text-red-700",
      dot: "bg-red-500",
      icon: "border-red-200 bg-red-50 text-red-700",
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
  const classes = priorityClasses(item.priority);
  const dateLabel = formatDateTime(
    item.publishedAt,
    locale,
  );

  return (
    <Link
      href={item.href}
      className={`group relative block overflow-hidden rounded-2xl border p-4 shadow-[0_14px_36px_-30px_rgba(15,23,42,.65)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_18px_40px_-28px_rgba(15,23,42,.55)] motion-reduce:transform-none sm:p-5 ${classes.card}`}
    >
      {!item.isRead && (
        <span
          aria-hidden="true"
          className="absolute inset-y-0 left-0 w-1 bg-[#264253]"
        />
      )}

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl border shadow-sm ${classes.icon}`}
          >
            <Icon kind={item.type} />
          </span>

          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-black text-slate-600 shadow-sm">
              {t.categories[item.type]}
            </span>

            <span
              className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-black ${classes.badge}`}
            >
              <span
                className={`h-2 w-2 rounded-full ${classes.dot}`}
              />
              {t.priorities[item.priority]}
            </span>
          </div>
        </div>

        <span
          className={`rounded-full px-2.5 py-1 text-xs font-black ${
            item.isRead
              ? "border border-slate-200 bg-white/80 text-slate-500"
              : "bg-[#264253] text-white shadow-sm"
          }`}
        >
          {item.isRead ? t.read : t.new}
        </span>
      </div>

      <h2 className="mt-4 break-words text-base font-black leading-6 text-slate-950 transition group-hover:text-[#264253] sm:text-lg">
        {item.title}
      </h2>

      {item.excerpt && (
        <p className="mt-2 line-clamp-3 text-sm font-medium leading-6 text-slate-600">
          {item.excerpt}
        </p>
      )}

      {dateLabel && (
        <p className="mt-4 inline-flex items-center gap-2 text-xs font-semibold text-slate-500">
          <svg
            width="14"
            height="14"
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
          {dateLabel}
        </p>
      )}
    </Link>
  );
}

export default async function NotificationsPage({
  searchParams,
}: Props) {
  const [currentUser, localeValue, query] =
    await Promise.all([
      requirePermission(
        "communication.notifications.view",
      ),
      getLocale(),
      searchParams,
    ]);

  const locale = getAppLocale(localeValue);
  const t = copy[locale];
  const view = getView(query.view);

  const data = await getNotificationCenterData({
    user: currentUser,
    locale,
    limit: 30,
  });

  const visibleItems =
    view === "unread"
      ? data.items.filter((item) => !item.isRead)
      : data.items;

  const importantCount = data.items.filter(
    (item) =>
      item.priority === "important" ||
      item.priority === "urgent",
  ).length;

  return (
    <main className="min-h-screen overflow-x-clip bg-transparent p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1320px]">
        <PageHeader
          className="mb-6"
          eyebrow={t.eyebrow}
          title={t.title}
          description={t.description}
        />

        <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <StatCard
            title={t.total}
            value={data.items.length}
            description={t.totalDescription}
            tone="brand"
            icon={<Icon kind="center" />}
          />

          <StatCard
            title={t.unread}
            value={data.unreadCount}
            description={t.unreadDescription}
            tone={
              data.unreadCount > 0
                ? "amber"
                : "emerald"
            }
            icon={<Icon kind="unread" />}
          />

          <StatCard
            title={t.important}
            value={importantCount}
            description={t.importantDescription}
            tone={
              importantCount > 0
                ? "red"
                : "emerald"
            }
            icon={<Icon kind="alert" />}
          />
        </section>

        {data.error && (
          <p className="mb-6 rounded-2xl border border-dashed border-amber-300 bg-amber-50 p-4 text-sm font-semibold text-amber-900">
            {t.error}
          </p>
        )}

        <SectionCard
          eyebrow={t.listEyebrow}
          title={t.listTitle}
          description={t.listDescription}
          actions={
            <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-1.5">
<Link
  href="/bildirimler/ayarlar"
  className="inline-flex min-h-10 items-center justify-center rounded-xl border border-transparent bg-white px-4 py-2 text-xs font-black text-[#264253] transition hover:border-[#264253]/20 hover:bg-[#edf4f7]"
>
  {t.settings}
</Link>
              <Link
                href="/bildirimler"
                className={`inline-flex min-h-10 items-center justify-center rounded-xl border px-4 py-2 text-xs font-black transition ${
                  view === "all"
                    ? "border-[#264253] bg-[#264253] text-white shadow-sm"
                    : "border-transparent bg-white text-slate-700 hover:border-slate-200 hover:bg-slate-50"
                }`}
              >
                {t.all}
              </Link>

              <Link
                href="/bildirimler?view=unread"
                className={`inline-flex min-h-10 items-center justify-center rounded-xl border px-4 py-2 text-xs font-black transition ${
                  view === "unread"
                    ? "border-[#264253] bg-[#264253] text-white shadow-sm"
                    : "border-transparent bg-white text-[#264253] hover:border-[#264253]/20 hover:bg-[#edf4f7]"
                }`}
              >
                <span className="mr-2 inline-flex">
                  <Icon kind="unread" size={15} />
                </span>
                {t.unreadOnly}
                {data.unreadCount > 0 && (
                  <span
                    className={`ml-2 rounded-full px-2 py-0.5 text-[10px] ${
                      view === "unread"
                        ? "bg-white/15 text-white"
                        : "bg-[#264253] text-white"
                    }`}
                  >
                    {data.unreadCount}
                  </span>
                )}
              </Link>
            </div>
          }
        >
          {visibleItems.length === 0 ? (
            <EmptyState
              title={t.emptyTitle}
              description={t.emptyDescription}
            />
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {visibleItems.map((item) => (
                <NotificationCard
                  key={`${item.notificationType}-${item.id}`}
                  item={item}
                  locale={locale}
                />
              ))}
            </div>
          )}
        </SectionCard>
      </div>
    </main>
  );
}
