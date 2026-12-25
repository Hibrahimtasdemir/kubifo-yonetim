import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { NotificationCenterItem } from "@/lib/notifications/announcementNotifications";

type AppLocale = "tr" | "de";

const copy = {
  tr: {
    title: "Son bildirimler",
    openAll: "Bildirim Merkezini Aç",
    empty: "Şu anda yeni bildirim bulunmuyor.",
    error: "Bildirimler şu anda alınamadı.",
  },
  de: {
    title: "Letzte Benachrichtigungen",
    openAll: "Benachrichtigungszentrum öffnen",
    empty: "Zurzeit gibt es keine neuen Benachrichtigungen.",
    error: "Benachrichtigungen konnten derzeit nicht geladen werden.",
  },
} as const;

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
      timeZone: "Europe/Berlin",
    },
  ).format(parsed);
}

function AnnouncementRow({
  item,
  locale,
}: {
  item: NotificationCenterItem;
  locale: AppLocale;
}) {
  const publishedLabel = formatDateTime(
    item.publishedAt,
    locale,
  );

  const tone =
    item.priority === "urgent"
      ? "bg-rose-50 text-rose-600"
      : item.priority === "important"
        ? "bg-amber-50 text-amber-600"
        : "bg-sky-50 text-sky-600";

  return (
    <Link
      href={item.href}
      // Bildirim linki açılınca okundu sayılır; önceden yüklenmemeli.
      prefetch={false}
      className="group flex min-w-0 items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 transition hover:border-violet-200 hover:bg-violet-50/30"
    >
      <span
        aria-hidden="true"
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-black ${tone}`}
      >
        i
      </span>

      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="truncate text-sm font-black text-slate-900">
            {item.title}
          </span>
          {!item.isRead && (
            <span className="h-2 w-2 shrink-0 rounded-full bg-violet-600" />
          )}
        </span>
        <span className="mt-0.5 block truncate text-xs font-medium text-slate-500">
          {item.excerpt}
        </span>
        {publishedLabel && (
          <span className="mt-0.5 block text-xs font-semibold text-slate-500">
            {publishedLabel}
          </span>
        )}
      </span>

      <span
        aria-hidden="true"
        className="text-lg font-black text-slate-500 transition group-hover:text-violet-600"
      >
        ›
      </span>
    </Link>
  );
}

export default async function ParentAnnouncementsPanel({
  locale,
  items,
  hasError,
}: {
  locale: AppLocale;
  items: NotificationCenterItem[];
  hasError: boolean;
}) {
  const auditT = await getTranslations("FinalI18nAudit10.parentAnnouncements");
  const t = {
    ...copy[locale],
    eyebrow: auditT("eyebrow"),
  };

  // Okunmamışlar önce gelir; her grup kendi içinde yeniden eskiye sıralıdır.
  const latestItems = [
    ...items.filter((item) => !item.isRead),
    ...items.filter((item) => item.isRead),
  ].slice(0, 3);

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4">
      <p className="text-[11px] font-black uppercase tracking-[0.1em] text-violet-600">
        {t.eyebrow}
      </p>
      <h2 className="mt-1 text-lg font-black text-slate-950">
        {t.title}
      </h2>

      {hasError && items.length === 0 ? (
        <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-bold text-amber-800">
          {t.error}
        </p>
      ) : items.length === 0 ? (
        <p className="mt-3 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-sm font-semibold text-slate-500">
          {t.empty}
        </p>
      ) : (
        <div className="mt-3 space-y-2">
          {latestItems.map((item) => (
            <AnnouncementRow
              key={`${item.notificationType}:${item.id}`}
              item={item}
              locale={locale}
            />
          ))}
        </div>
      )}

      <Link
        href="/bildirimler"
        className="mt-3 inline-flex min-h-10 w-full items-center justify-center rounded-xl border border-slate-200 bg-white px-3 text-xs font-black text-[#264253] transition hover:bg-slate-50"
      >
        {t.openAll}
      </Link>
    </section>
  );
}