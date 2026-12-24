import Link from "next/link";
import { getTranslations } from "next-intl/server";

import type { NotificationCenterItem } from "@/lib/notifications/announcementNotifications";

type Props = {
  locale: "tr" | "de";
  unreadCount: number;
  items: NotificationCenterItem[];
  hasError: boolean;
};

const copy = {
  tr: {
    title: "Yeni gelişmeler",
    open: "Aç",
    empty: "Yeni bildirim bulunmuyor.",
    error: "Bildirimlerin bir kısmı şu anda alınamadı.",
  },

  de: {
    title: "Neue Entwicklungen",
    open: "Öffnen",
    empty: "Keine neuen Benachrichtigungen.",
    error: "Einige Benachrichtigungen konnten nicht geladen werden.",
  },
} as const;

function formatDate(
  value: string | null,
  locale: "tr" | "de",
) {
  if (!value) {
    return "";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return new Intl.DateTimeFormat(
    locale === "de" ? "de-DE" : "tr-TR",
    {
      dateStyle: "medium",
      timeZone: "Europe/Berlin",
    },
  ).format(date);
}

export default async function TeacherAnnouncementsPanel({
  locale,
  unreadCount,
  items,
  hasError,
}: Props) {
  const auditT = await getTranslations(
    "FinalI18nAudit10.teacherAnnouncements",
  );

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
    <section className="rounded-[22px] border border-slate-200 bg-white p-5 shadow-[0_8px_24px_rgba(15,23,42,0.035)]">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[12px] font-black uppercase tracking-[0.12em] text-[#264253]">
            {t.eyebrow}
          </p>

          <div className="mt-2 flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-black tracking-tight text-slate-950">
              {t.title}
            </h2>

            {unreadCount > 0 && (
              <span className="inline-flex min-h-7 items-center justify-center rounded-full bg-amber-50 px-2.5 text-[11px] font-black text-amber-800">
                {unreadCount}
              </span>
            )}
          </div>
        </div>

        <Link
          href="/bildirimler"
          className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl bg-[#264253] px-4 text-[13px] font-black text-white shadow-[0_6px_14px_rgba(38,66,83,0.16)] transition hover:bg-[#1b3140]"
        >
          {t.open}
        </Link>
      </div>

      {hasError && (
        <p
          role="alert"
          className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-[14px] font-semibold leading-6 text-amber-900"
        >
          {t.error}
        </p>
      )}

      <div className="mt-4 space-y-3">
        {items.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4 text-[14px] font-semibold leading-6 text-slate-500">
            {t.empty}
          </p>
        ) : (
          latestItems.map((item) => (
            <Link
              key={`${item.notificationType}:${item.id}`}
              href={item.href}
              prefetch={false}
              className="group flex min-w-0 items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-blue-200 hover:bg-blue-50/40"
            >
              <span
                aria-hidden="true"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[14px] font-black text-blue-700 ring-1 ring-blue-100"
              >
                i
              </span>

              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-black leading-5 text-slate-950">
                  {item.title}
                </span>

                <span className="mt-1 block truncate text-[13px] font-medium text-slate-500">
                  {item.excerpt}
                </span>

                <span className="mt-1 block text-[13px] font-semibold text-slate-500">
                  {!item.isRead && (
                    <span className="mr-2 font-black text-amber-700">
                      {locale === "de" ? "Neu" : "Yeni"}
                    </span>
                  )}
                  {formatDate(item.publishedAt, locale)}
                </span>
              </span>

              <span
                aria-hidden="true"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xl font-black text-slate-500 transition group-hover:bg-white group-hover:text-[#264253]"
              >
                ›
              </span>
            </Link>
          ))
        )}
      </div>
    </section>
  );
}