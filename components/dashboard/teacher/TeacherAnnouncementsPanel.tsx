import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { TeacherAnnouncementSummaryItem } from "@/lib/dashboard/teacherAnnouncements";

type Props = {
  locale: "tr" | "de";
  unreadCount: number;
  items: TeacherAnnouncementSummaryItem[];
  hasError: boolean;
};

const copy = {
  tr: {
    title: "Yeni gelişmeler",
    open: "Aç",
    empty: "Yeni bildirim bulunmuyor.",
    error: "Duyurular şu anda alınamadı.",
  },
  de: {
    title: "Neue Entwicklungen",
    open: "Öffnen",
    empty: "Keine neuen Mitteilungen.",
    error: "Mitteilungen konnten nicht geladen werden.",
  },
} as const;

function formatDate(value: string | null, locale: "tr" | "de") {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "tr-TR", {
    dateStyle: "medium",
    timeZone: "Europe/Berlin",
  }).format(date);
}

export default async function TeacherAnnouncementsPanel({
  locale,
  unreadCount,
  items,
  hasError,
}: Props) {
  const auditT = await getTranslations("FinalI18nAudit10.teacherAnnouncements");
  const t = {
    ...copy[locale],
    eyebrow: auditT("eyebrow"),
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[0.1em] text-violet-600">
            {t.eyebrow}
          </p>
          <div className="mt-1 flex items-center gap-2">
            <h2 className="text-lg font-black text-slate-950">{t.title}</h2>
            {unreadCount > 0 && (
              <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-black text-amber-700">
                {unreadCount}
              </span>
            )}
          </div>
        </div>

        <Link
          href="/bildirimler"
          className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-3 text-xs font-black text-[#264253] transition hover:bg-slate-50"
        >
          {t.open}
        </Link>
      </div>

      {hasError && (
        <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-bold text-amber-800">
          {t.error}
        </p>
      )}

      <div className="mt-3 space-y-2">
        {items.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-sm font-semibold text-slate-500">
            {t.empty}
          </p>
        ) : (
          items.slice(0, 3).map((item) => (
            <Link
              key={item.id}
              href={`/duyurular/${item.id}`}
              prefetch={false}
              className="group flex min-w-0 items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 transition hover:border-violet-200 hover:bg-violet-50/30"
            >
              <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-sm font-black text-violet-600">
                i
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-black text-slate-900">
                  {item.title}
                </span>
                <span className="mt-0.5 block text-xs font-semibold text-slate-500">
                  {formatDate(item.publishAt, locale)}
                </span>
              </span>
              <span aria-hidden="true" className="text-lg font-black text-slate-400 transition group-hover:text-violet-600">
                ›
              </span>
            </Link>
          ))
        )}
      </div>
    </section>
  );
}