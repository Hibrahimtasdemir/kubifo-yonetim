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
    },
    de: {
      manual: "Termin",
      class_schedule: "Unterricht",
      campaign: "Kampagne",
    },
  };

  return labels[locale][source];
}

function sourceTone(source: CalendarItemSource) {
  if (source === "class_schedule") return "bg-sky-50 text-sky-700";
  if (source === "campaign") return "bg-violet-50 text-violet-700";
  return "bg-emerald-50 text-emerald-700";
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
    <main className="min-h-screen overflow-x-clip bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1400px]">
        <PageHeader
          className="mb-6"
          eyebrow={locale === "de" ? "KALENDER" : "TAKVİM"}
          title={locale === "de" ? "KUBIFO Kalender" : "KUBIFO Takvimi"}
          description={
            locale === "de"
              ? "Unterricht, Kampagnen und Vereinstermine in einer echten Monatsübersicht."
              : "Dersleri, kampanyaları ve dernek etkinliklerini gerçek bir aylık görünümde takip et."
          }
          actions={
            canCreate ? (
              <Link
                href="/takvim/yeni"
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-5 py-2 text-sm font-black text-white transition hover:bg-[#1b3140]"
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

        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.16em] text-violet-600">
                {locale === "de" ? "MONATSÜBERSICHT" : "AYLIK GÖRÜNÜM"}
              </p>
              <h2 className="mt-1 text-xl font-black capitalize text-slate-950 sm:text-2xl">
                {formatMonthTitle(range.year, range.month, locale)}
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <Link
                href={`/takvim?month=${previousMonth}`}
                className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-3 text-sm font-black text-slate-700 transition hover:bg-slate-50"
              >
                ← <span className="ml-1 hidden sm:inline">{locale === "de" ? "Zurück" : "Önceki"}</span>
              </Link>

              <Link
                href="/takvim"
                className="inline-flex min-h-10 items-center justify-center rounded-xl border border-[#264253]/20 bg-[#edf4f7] px-3 text-sm font-black text-[#264253]"
              >
                {locale === "de" ? "Heute" : "Bugün"}
              </Link>

              <Link
                href={`/takvim?month=${nextMonth}`}
                className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-3 text-sm font-black text-slate-700 transition hover:bg-slate-50"
              >
                <span className="mr-1 hidden sm:inline">{locale === "de" ? "Weiter" : "Sonraki"}</span> →
              </Link>
            </div>
          </div>

          <div className="mb-4 flex flex-wrap gap-2">
            <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-black text-emerald-700">
              {locale === "de" ? "Termin" : "Etkinlik"}
            </span>
            <span className="rounded-full bg-sky-50 px-3 py-1.5 text-xs font-black text-sky-700">
              {locale === "de" ? "Unterricht" : "Ders"}
            </span>
            <span className="rounded-full bg-violet-50 px-3 py-1.5 text-xs font-black text-violet-700">
              {locale === "de" ? "Kampagne" : "Kampanya"}
            </span>
          </div>

          <CalendarMonthGrid
            items={items}
            locale={locale}
            year={range.year}
            month={range.month}
          />

          <p className="mt-3 text-xs font-semibold leading-5 text-slate-500 md:hidden">
            {locale === "de"
              ? "Punkte markieren Tage mit Einträgen. Die nächsten Termine stehen direkt darunter."
              : "Noktalar kayıt bulunan günleri gösterir. Yakın tarihlerin detayları hemen aşağıdadır."}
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
            <div className="grid gap-3 lg:grid-cols-2">
              {upcoming.map((item) => {
                const body = (
                  <div className="flex min-w-0 items-start gap-3">
                    <span
                      className={`mt-0.5 shrink-0 rounded-full px-2.5 py-1 text-[10px] font-black uppercase tracking-wide ${sourceTone(item.source)}`}
                    >
                      {sourceLabel(item.source, locale)}
                    </span>

                    <div className="min-w-0">
                      <p className="text-xs font-black text-slate-500">
                        {formatDateTime(item, locale)}
                      </p>
                      <h3 className="mt-1 break-words text-sm font-black text-slate-950">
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
                    className="rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-slate-300 hover:shadow-sm"
                  >
                    {body}
                  </Link>
                ) : (
                  <article
                    key={item.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4"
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