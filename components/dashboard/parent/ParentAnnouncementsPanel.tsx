import Link from "next/link";
import type {
  ParentAnnouncementPriority,
  ParentAnnouncementSummary,
  ParentAnnouncementSummaryItem,
} from "@/lib/dashboard/parentAnnouncements";

type AppLocale = "tr" | "de";

const VISIBLE_ANNOUNCEMENT_COUNT = 3;

const copy = {
  tr: {
    eyebrow: "İLETİŞİM",
    title: "Son duyurular",
    description:
      "Sana ve çocuklarının sınıflarına gönderilen güncel duyurular.",
    viewAll: "Tüm Duyuruları Gör",
    read: "Okundu",
    unread: "Yeni",
    older: "Önceki duyurular",
    empty: "Şu anda gösterilecek aktif duyuru bulunmuyor.",
    error:
      "Duyuru özeti şu anda alınamıyor. Tüm duyurular sayfasını yine de açabilirsin.",
    priorities: {
      normal: "Bilgi",
      important: "Önemli",
      urgent: "Acil",
    },
  },
  de: {
    eyebrow: "KOMMUNIKATION",
    title: "Letzte Mitteilungen",
    description:
      "Aktuelle Mitteilungen für dich und die Klassen deiner Kinder.",
    viewAll: "Alle Mitteilungen anzeigen",
    read: "Gelesen",
    unread: "Neu",
    older: "Frühere Mitteilungen",
    empty:
      "Zurzeit gibt es keine aktiven Mitteilungen.",
    error:
      "Die Mitteilungsübersicht kann derzeit nicht geladen werden. Die vollständige Mitteilungsseite ist weiterhin verfügbar.",
    priorities: {
      normal: "Info",
      important: "Wichtig",
      urgent: "Dringend",
    },
  },
} as const;

function formatDateTime(
  value: string | null,
  locale: AppLocale,
) {
  if (!value) {
    return null;
  }

  const parsed = new Date(value);

  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  return new Intl.DateTimeFormat(
    locale === "de" ? "de-DE" : "tr-TR",
    {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Europe/Berlin",
    },
  ).format(parsed);
}

function priorityClasses(
  priority: ParentAnnouncementPriority,
) {
  const classes: Record<
    ParentAnnouncementPriority,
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

function AnnouncementCard({
  item,
  locale,
  compact = false,
}: {
  item: ParentAnnouncementSummaryItem;
  locale: AppLocale;
  compact?: boolean;
}) {
  const t = copy[locale];
  const classes = priorityClasses(item.priority);
  const publishedLabel = formatDateTime(
    item.publishAt,
    locale,
  );

  return (
    <Link
      href={`/duyurular/${item.id}`}
      className={`group block rounded-xl border transition ${classes.card} ${
        compact ? "p-3" : "p-4"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <span
          className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-black ${classes.badge}`}
        >
          <span
            className={`h-2 w-2 rounded-full ${classes.dot}`}
          />
          {t.priorities[item.priority]}
        </span>

        <span
          className={`rounded-full px-2.5 py-1 text-xs font-black ${
            item.isRead
              ? "bg-white/80 text-slate-500"
              : "bg-violet-600 text-white"
          }`}
        >
          {item.isRead ? t.read : t.unread}
        </span>
      </div>

      <h3
        className={`font-black leading-6 text-slate-950 group-hover:text-violet-700 ${
          compact ? "mt-2 text-sm" : "mt-3"
        }`}
      >
        {item.title}
      </h3>

      {!compact && item.excerpt && (
        <p className="mt-2 text-sm font-medium leading-6 text-slate-600">
          {item.excerpt}
        </p>
      )}

      {publishedLabel && (
        <p className="mt-2 text-xs font-semibold text-slate-500">
          {publishedLabel}
        </p>
      )}
    </Link>
  );
}

export default function ParentAnnouncementsPanel({
  locale,
  summary,
}: {
  locale: AppLocale;
  summary: ParentAnnouncementSummary;
}) {
  const t = copy[locale];

  const visibleItems = summary.items.slice(
    0,
    VISIBLE_ANNOUNCEMENT_COUNT,
  );

  const olderItems = summary.items.slice(
    VISIBLE_ANNOUNCEMENT_COUNT,
  );

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-black tracking-[0.12em] text-violet-600">
            {t.eyebrow}
          </p>

          <h2 className="mt-1 text-lg font-black text-slate-950">
            {t.title}
          </h2>

          <p className="mt-1 text-sm font-medium leading-6 text-slate-500">
            {t.description}
          </p>
        </div>

        <Link
          href="/duyurular"
          className="inline-flex min-h-10 items-center justify-center rounded-xl border border-violet-200 bg-violet-50 px-4 py-2 text-xs font-black text-violet-700 transition hover:bg-violet-100"
        >
          {t.viewAll}
        </Link>
      </div>

      {summary.error && summary.items.length === 0 ? (
        <p className="mt-4 rounded-xl border border-dashed border-amber-200 bg-amber-50 p-4 text-sm font-semibold text-amber-900">
          {t.error}
        </p>
      ) : summary.items.length === 0 ? (
        <p className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-sm font-semibold text-slate-600">
          {t.empty}
        </p>
      ) : (
        <>
          <div className="mt-4 grid gap-3 lg:grid-cols-3">
            {visibleItems.map((item) => (
              <AnnouncementCard
                key={item.id}
                item={item}
                locale={locale}
              />
            ))}
          </div>

          {olderItems.length > 0 && (
            <details className="group mt-4 rounded-xl border border-slate-200 bg-slate-50">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-black text-slate-700">
                <span>
                  {t.older} ({olderItems.length})
                </span>

                <svg
                  aria-hidden="true"
                  viewBox="0 0 20 20"
                  fill="none"
                  className="h-5 w-5 transition-transform group-open:rotate-180"
                >
                  <path
                    d="m5 7.5 5 5 5-5"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </summary>

              <div className="grid gap-2 border-t border-slate-200 p-3 sm:grid-cols-2">
                {olderItems.map((item) => (
                  <AnnouncementCard
                    key={item.id}
                    item={item}
                    locale={locale}
                    compact
                  />
                ))}
              </div>
            </details>
          )}
        </>
      )}
    </section>
  );
}