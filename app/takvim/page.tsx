import Link from "next/link";
import { getLocale } from "next-intl/server";
import { requireAnyPermission } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import {
  getVisibleCalendarItems,
  type CalendarItem,
  type CalendarItemSource,
} from "@/lib/calendar/service";
import CalendarMonthGrid from "@/components/calendar/CalendarMonthGrid";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";
import ToastNotification from "@/components/ui/ToastNotification";

type Props = {
  searchParams: Promise<{
    success?: string;
    month?: string;
  }>;
};

type Locale = "tr" | "de";

function CalendarIcon({
  type,
}: {
  type: "calendar" | CalendarItemSource;
}) {
  const common = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className: "h-4 w-4",
    "aria-hidden": true,
  };

  if (type === "class_schedule") {
    return (
      <svg {...common}>
        <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H11v17H6.5A2.5 2.5 0 0 0 4 22Z" />
        <path d="M20 5.5A2.5 2.5 0 0 0 17.5 3H13v17h4.5A2.5 2.5 0 0 1 20 22Z" />
      </svg>
    );
  }

  if (type === "campaign") {
    return (
      <svg {...common}>
        <path d="M4 13v-2l11-4v10Z" />
        <path d="M15 10l4-2v8l-4-2" />
        <path d="M6 13l1 6h3l-1-6" />
      </svg>
    );
  }

  if (type === "birthday") {
    return (
      <svg {...common}>
        <path d="M5 12h14v8H5z" />
        <path d="M7 12V9h10v3" />
        <path d="M9 9V6M12 9V5M15 9V6" />
        <path d="M9 6c-.8-.7-.8-1.4 0-2M12 5c-.8-.7-.8-1.4 0-2M15 6c-.8-.7-.8-1.4 0-2" />
      </svg>
    );
  }

  if (type === "manual") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </svg>
    );
  }

  return (
    <svg {...common}>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M16 3v4M8 3v4M3 10h18" />
      <path d="M8 14h3M13 14h3M8 17h3" />
    </svg>
  );
}

function validMonth(value?: string) {
  return Boolean(value && /^\d{4}-(0[1-9]|1[0-2])$/.test(value));
}

function berlinCurrentMonth() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());

  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "";

  return `${get("year")}-${get("month")}`;
}

function shiftMonth(monthValue: string, amount: number) {
  const [year, month] = monthValue.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1 + amount, 1, 12));

  return `${date.getUTCFullYear()}-${String(
    date.getUTCMonth() + 1,
  ).padStart(2, "0")}`;
}

function monthRange(monthValue: string) {
  const [year, month] = monthValue.split("-").map(Number);

  const first = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0));
  const last = new Date(Date.UTC(year, month, 0, 23, 59, 59));

  first.setUTCDate(first.getUTCDate() - 1);
  last.setUTCDate(last.getUTCDate() + 1);

  return {
    year,
    month,
    start: first.toISOString(),
    end: last.toISOString(),
  };
}

function formatMonthTitle(year: number, month: number, locale: Locale) {
  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "tr-TR", {
    month: "long",
    year: "numeric",
    timeZone: "Europe/Berlin",
  }).format(new Date(Date.UTC(year, month - 1, 15, 12)));
}

function itemDateKey(item: CalendarItem) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(item.startsAt));
}

function todayKey() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function formatDateTime(item: CalendarItem, locale: Locale) {
  const date = new Date(item.startsAt);

  const dateLabel = new Intl.DateTimeFormat(
    locale === "de" ? "de-DE" : "tr-TR",
    {
      weekday: "short",
      day: "2-digit",
      month: "short",
      timeZone: "Europe/Berlin",
    },
  ).format(date);

  if (item.isAllDay) {
    return `${dateLabel} · ${
      locale === "de" ? "Ganztägig" : "Tüm gün"
    }`;
  }

  const time = new Intl.DateTimeFormat(
    locale === "de" ? "de-DE" : "tr-TR",
    {
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      timeZone: "Europe/Berlin",
    },
  ).format(date);

  return `${dateLabel} · ${time}`;
}

function sourceLabel(source: CalendarItemSource, locale: Locale) {
  const labels = {
    tr: {
      manual: "Etkinlik",
      class_schedule: "Ders",
      campaign: "Kampanya",
      birthday: "Doğum günü",
    },
    de: {
      manual: "Termin",
      class_schedule: "Unterricht",
      campaign: "Kampagne",
      birthday: "Geburtstag",
    },
  };

  return labels[locale][source];
}

function sourceTone(source: CalendarItemSource) {
  if (source === "class_schedule") {
    return "border-sky-200 bg-sky-50 text-sky-700";
  }
  if (source === "campaign") {
    return "border-amber-200 bg-amber-50 text-amber-800";
  }
  if (source === "birthday") {
    return "border-pink-200 bg-pink-50 text-pink-800";
  }
  return "border-emerald-200 bg-emerald-50 text-emerald-700";
}

function upcomingItems(items: CalendarItem[], selectedMonth: string) {
  const currentMonth = berlinCurrentMonth();

  if (selectedMonth !== currentMonth) {
    return items.slice(0, 8);
  }

  const today = todayKey();

  return items
    .filter((item) => itemDateKey(item) >= today)
    .slice(0, 8);
}

export default async function CalendarPage({ searchParams }: Props) {
  const [user, localeValue, query] = await Promise.all([
    requireAnyPermission(
      "education.calendar.viewAll",
      "education.calendar.viewAssigned",
      "education.calendar.viewOwnFamily",
    ),
    getLocale(),
    searchParams,
  ]);

  const locale: Locale = localeValue === "de" ? "de" : "tr";

  const selectedMonth = validMonth(query.month)
    ? query.month!
    : berlinCurrentMonth();

  const range = monthRange(selectedMonth);

  const items = await getVisibleCalendarItems({
    user,
    locale,
    rangeStart: range.start,
    rangeEnd: range.end,
  });

  const showBirthdays =
    user.role === "admin" || user.role === "teacher";

  const canCreate =
    hasPermission(user.role, "education.calendar.manageAll") ||
    hasPermission(user.role, "education.calendar.manageAssigned");

  const success =
    query.success === "published"
      ? locale === "de"
        ? "Termin wurde veröffentlicht."
        : "Etkinlik yayınlandı."
      : query.success === "draft-created"
        ? locale === "de"
          ? "Entwurf wurde gespeichert."
          : "Etkinlik taslak olarak kaydedildi."
        : null;

  const previousMonth = shiftMonth(selectedMonth, -1);
  const nextMonth = shiftMonth(selectedMonth, 1);
  const upcoming = upcomingItems(items, selectedMonth);

  return (
    <main className="min-h-screen overflow-x-clip bg-transparent p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1320px]">
        <PageHeader
          className="mb-6"
          eyebrow={locale === "de" ? "KALENDER" : "TAKVİM"}
          title={locale === "de" ? "KUBIFO Kalender" : "KUBIFO Takvimi"}
          description={
            showBirthdays
              ? locale === "de"
                ? "Unterricht, Kampagnen, Geburtstage und Vereinstermine in einer echten Monatsübersicht."
                : "Dersleri, kampanyaları, doğum günlerini ve dernek etkinliklerini gerçek bir aylık görünümde takip et."
              : locale === "de"
                ? "Unterricht, Kampagnen und Vereinstermine in einer Monatsübersicht."
                : "Dersleri, kampanyaları ve dernek etkinliklerini aylık görünümde takip et."
          }
          actions={
            canCreate ? (
              <Link
                href="/takvim/yeni"
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-gradient-to-r from-[#264253] to-[#31596f] px-5 py-2 text-sm font-black text-white shadow-sm shadow-[#264253]/20 transition hover:from-[#1d3542] hover:to-[#264253] hover:shadow-md focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/20"
              >
                + {locale === "de" ? "Neuer Termin" : "Yeni Etkinlik"}
              </Link>
            ) : undefined
          }
        />

        {success && (
          <ToastNotification
            type="success"
            title={locale === "de" ? "Kalender aktualisiert" : "Takvim güncellendi"}
            description={success}
          />
        )}

        <section className="rounded-3xl border border-slate-300 bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-[#264253]/20 bg-[#edf4f7] text-[#264253] shadow-sm">
                <CalendarIcon type="calendar" />
              </span>
              <div>
                <p className="text-xs font-black uppercase tracking-[0.14em] text-[#264253]">
                  {locale === "de" ? "MONATSÜBERSICHT" : "AYLIK GÖRÜNÜM"}
                </p>
                <h2 className="mt-1 text-xl font-black capitalize text-slate-950 sm:text-2xl">
                  {formatMonthTitle(range.year, range.month, locale)}
                </h2>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/takvim?month=${previousMonth}`}
                className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-300 bg-white px-3 text-sm font-black text-slate-700 shadow-sm transition hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/10"
              >
                ← <span className="ml-1 hidden sm:inline">{locale === "de" ? "Zurück" : "Önceki"}</span>
              </Link>

              <Link
                href="/takvim"
                className="inline-flex min-h-10 items-center justify-center rounded-xl border border-[#264253]/25 bg-[#edf4f7] px-3 text-sm font-black text-[#264253] shadow-sm transition hover:border-[#264253]/40 hover:bg-[#dfecef] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/15"
              >
                {locale === "de" ? "Heute" : "Bugün"}
              </Link>

              <Link
                href={`/takvim?month=${nextMonth}`}
                className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-300 bg-white px-3 text-sm font-black text-slate-700 shadow-sm transition hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/10"
              >
                <span className="mr-1 hidden sm:inline">{locale === "de" ? "Weiter" : "Sonraki"}</span> →
              </Link>
            </div>
          </div>

          <CalendarMonthGrid
            items={items}
            locale={locale}
            year={range.year}
            month={range.month}
            // Doğum günleri yalnızca yönetici ve öğretmene gösterilir.
            showBirthdays={showBirthdays}
          />

          <p className="mt-3 text-xs font-semibold leading-5 text-slate-500 md:hidden">
            {locale === "de"
              ? "Tippe auf einen Tag, um die Einträge direkt im Tagesdetail zu sehen."
              : "Bir güne dokunarak kayıtları hemen gün detayında görebilirsin."}
          </p>
        </section>

        <SectionCard
          className="mt-6"
          eyebrow={locale === "de" ? "NÄCHSTE TERMINE" : "YAKIN TARİHLER"}
          title={locale === "de" ? "Auf einen Blick" : "Kısa Ajanda"}
          description={
            locale === "de"
              ? "Nur die nächsten Einträge – keine endlose Liste."
              : "Sadece sıradaki kayıtlar; artık sonsuz bir liste yok."
          }
        >
          {upcoming.length === 0 ? (
            <EmptyState
              title={locale === "de" ? "Keine weiteren Termine" : "Yaklaşan kayıt yok"}
              description={
                locale === "de"
                  ? "In diesem Monat liegen keine weiteren Kalendereinträge vor."
                  : "Bu ay içinde gösterilecek başka bir takvim kaydı bulunmuyor."
              }
            />
          ) : (
            <div className="grid items-stretch gap-3 lg:grid-cols-2">
              {upcoming.map((item) => {
                const body = (
                  <div className="flex min-w-0 items-start gap-3">
                    <span
                      className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl border shadow-sm ${sourceTone(item.source)}`}
                    >
                      <CalendarIcon type={item.source} />
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full border px-2.5 py-1 text-[11px] font-black uppercase tracking-wide ${sourceTone(item.source)}`}
                        >
                          {sourceLabel(item.source, locale)}
                        </span>
                        <p className="text-xs font-black text-slate-500">
                          {formatDateTime(item, locale)}
                        </p>
                      </div>
                      <h3 className="mt-2 break-words text-sm font-black text-slate-950">
                        {item.title}
                      </h3>
                      {item.location && (
                        <p className="mt-1 text-xs font-semibold text-slate-500">
                          {item.location}
                        </p>
                      )}
                    </div>
                  </div>
                );

                return item.href ? (
                  <Link
                    key={item.id}
                    href={item.href}
                    className="h-full rounded-2xl border border-slate-300 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-slate-400 hover:shadow-md focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/10 motion-reduce:transform-none"
                  >
                    {body}
                  </Link>
                ) : (
                  <article
                    key={item.id}
                    className="h-full rounded-2xl border border-slate-300 bg-white p-4 shadow-sm"
                  >
                    {body}
                  </article>
                );
              })}
            </div>
          )}
        </SectionCard>
      </div>
    </main>
  );
}
