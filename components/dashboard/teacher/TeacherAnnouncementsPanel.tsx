import Link from "next/link";
import SectionCard from "@/components/ui/SectionCard";
import StatusPill from "@/components/ui/StatusPill";
import type { TeacherAnnouncementSummaryItem } from "@/lib/dashboard/teacherAnnouncements";

type AppLocale = "tr" | "de";

type Props = {
  locale: AppLocale;
  unreadCount: number;
  items: TeacherAnnouncementSummaryItem[];
  hasError: boolean;
};

const copy = {
  tr: {
    eyebrow: "DUYURULAR",
    title: "Son duyurular",
    description:
      "Sana veya sınıflarına gönderilen güncel duyuruları buradan takip et.",
    unread: "{count} okunmamış",
    allRead: "Tümünü okudun",
    empty: "Şu anda görüntülenecek aktif duyuru yok.",
    openAll: "Tüm Duyurular",
    openDetail: "Detayı Gör",
    new: "Yeni",
    error:
      "Duyuru özeti şu anda alınamadı. Duyurular sayfasından tekrar kontrol edebilirsin.",
    priority: {
      normal: "Normal",
      important: "Önemli",
      urgent: "Acil",
    },
  },
  de: {
    eyebrow: "MITTEILUNGEN",
    title: "Aktuelle Mitteilungen",
    description:
      "Verfolge aktuelle Mitteilungen für dich oder deine Klassen.",
    unread: "{count} ungelesen",
    allRead: "Alles gelesen",
    empty: "Zurzeit gibt es keine aktiven Mitteilungen.",
    openAll: "Alle Mitteilungen",
    openDetail: "Details anzeigen",
    new: "Neu",
    error:
      "Die Mitteilungsübersicht konnte nicht geladen werden. Prüfe die Mitteilungen direkt.",
    priority: {
      normal: "Normal",
      important: "Wichtig",
      urgent: "Dringend",
    },
  },
} as const;

function formatDate(
  value: string | null,
  locale: AppLocale,
) {
  if (!value) {
    return null;
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return new Intl.DateTimeFormat(
    locale === "de" ? "de-DE" : "tr-TR",
    {
      dateStyle: "medium",
      timeZone: "Europe/Berlin",
    },
  ).format(date);
}

function priorityTone(
  priority: TeacherAnnouncementSummaryItem["priority"],
) {
  if (priority === "urgent") return "danger" as const;
  if (priority === "important") return "warning" as const;
  return "info" as const;
}

export default function TeacherAnnouncementsPanel({
  locale,
  unreadCount,
  items,
  hasError,
}: Props) {
  const t = copy[locale];

  return (
    <SectionCard
      className="mb-6"
      eyebrow={t.eyebrow}
      title={t.title}
      description={t.description}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <StatusPill tone={unreadCount > 0 ? "warning" : "success"}>
          {unreadCount > 0
            ? t.unread.replace("{count}", String(unreadCount))
            : t.allRead}
        </StatusPill>

        <Link
          href="/duyurular"
          className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-black text-slate-700 transition hover:bg-slate-50"
        >
          {t.openAll}
        </Link>
      </div>

      {hasError && (
        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold leading-6 text-amber-900">
          {t.error}
        </div>
      )}

      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm font-semibold text-slate-500">
          {t.empty}
        </div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-3">
          {items.map((item) => (
            <article
              key={item.id}
              className={[
                "rounded-2xl border bg-white p-4 transition hover:-translate-y-0.5 hover:shadow-sm motion-reduce:transform-none",
                item.isRead
                  ? "border-slate-200"
                  : "border-amber-200 ring-1 ring-amber-100",
              ].join(" ")}
            >
              <div className="flex flex-wrap items-center gap-2">
                <StatusPill tone={priorityTone(item.priority)}>
                  {t.priority[item.priority]}
                </StatusPill>

                {!item.isRead && (
                  <StatusPill tone="warning">
                    {t.new}
                  </StatusPill>
                )}
              </div>

              <h3 className="mt-3 line-clamp-2 text-base font-black leading-6 text-slate-950">
                {item.title}
              </h3>

              {formatDate(item.publishAt, locale) && (
                <p className="mt-2 text-xs font-semibold text-slate-400">
                  {formatDate(item.publishAt, locale)}
                </p>
              )}

              <Link
                href={`/duyurular/${item.id}`}
                prefetch={false}
                className="mt-4 inline-flex min-h-10 w-full items-center justify-center rounded-xl bg-[#264253] px-3 text-sm font-black text-white transition hover:bg-[#1b3140]"
              >
                {t.openDetail}
              </Link>
            </article>
          ))}
        </div>
      )}
    </SectionCard>
  );
}