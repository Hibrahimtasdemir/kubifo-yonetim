"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import type {
  CalendarItem,
  CalendarItemSource,
} from "@/lib/calendar/service";

type Locale = "tr" | "de";

type Props = {
  items: CalendarItem[];
  locale: Locale;
  year: number;
  month: number;
  showBirthdays: boolean;
};

const sourceLabels: Record<
  Locale,
  Record<CalendarItemSource, string>
> = {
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

const ALL_SOURCES: CalendarItemSource[] = [
  "manual",
  "class_schedule",
  "campaign",
  "birthday",
];

function keyForDate(
  year: number,
  month: number,
  day: number,
) {
  return `${year}-${String(month).padStart(
    2,
    "0",
  )}-${String(day).padStart(2, "0")}`;
}

function itemDateKey(item: CalendarItem) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(item.startsAt));
}

function itemTime(
  item: CalendarItem,
  locale: Locale,
) {
  if (item.isAllDay) {
    return locale === "de"
      ? "Ganztägig"
      : "Tüm gün";
  }

  return new Intl.DateTimeFormat(
    locale === "de" ? "de-DE" : "tr-TR",
    {
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      timeZone: "Europe/Berlin",
    },
  ).format(new Date(item.startsAt));
}

function sourceClasses(
  source: CalendarItemSource,
) {
  if (source === "class_schedule") {
    return "border-sky-200 bg-sky-50 text-sky-800";
  }

  if (source === "campaign") {
    return "border-violet-200 bg-violet-50 text-violet-800";
  }

  if (source === "birthday") {
    return "border-pink-200 bg-pink-50 text-pink-800";
  }

  return "border-emerald-200 bg-emerald-50 text-emerald-800";
}

function sourceDot(
  source: CalendarItemSource,
) {
  if (source === "class_schedule") {
    return "bg-sky-500";
  }

  if (source === "campaign") {
    return "bg-violet-500";
  }

  if (source === "birthday") {
    return "bg-pink-500";
  }

  return "bg-emerald-500";
}

function formatSelectedDate(
  dateKey: string,
  locale: Locale,
) {
  return new Intl.DateTimeFormat(
    locale === "de" ? "de-DE" : "tr-TR",
    {
      weekday: "long",
      day: "2-digit",
      month: "long",
      year: "numeric",
      timeZone: "Europe/Berlin",
    },
  ).format(
    new Date(`${dateKey}T12:00:00Z`),
  );
}

export default function CalendarMonthGrid({
  items,
  locale,
  year,
  month,
  showBirthdays,
}: Props) {
  const [activeSources, setActiveSources] =
    useState<CalendarItemSource[]>([
      ...ALL_SOURCES,
    ]);

  const todayKey =
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Berlin",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

  const currentMonthKey = `${year}-${String(
    month,
  ).padStart(2, "0")}`;

  const [selectedDate, setSelectedDate] =
    useState<string | null>(
      todayKey.startsWith(currentMonthKey)
        ? todayKey
        : null,
    );

  const calendarRef = useRef<HTMLDivElement>(null);
  const detailRef = useRef<HTMLElement>(null);

  const filteredItems = useMemo(
    () =>
      items.filter((item) =>
        activeSources.includes(item.source),
      ),
    [items, activeSources],
  );

  const firstDay = new Date(
    Date.UTC(year, month - 1, 1, 12),
  );
  const daysInMonth = new Date(
    Date.UTC(year, month, 0, 12),
  ).getUTCDate();

  const firstWeekday =
    (firstDay.getUTCDay() + 6) % 7;

  const weekdayLabels =
    locale === "de"
      ? ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"]
      : [
          "Pzt",
          "Sal",
          "Çar",
          "Per",
          "Cum",
          "Cmt",
          "Paz",
        ];

  const grouped = new Map<
    string,
    CalendarItem[]
  >();

  for (const item of filteredItems) {
    const key = itemDateKey(item);

    grouped.set(key, [
      ...(grouped.get(key) ?? []),
      item,
    ]);
  }

  const cells: Array<
    | {
        type: "empty";
        key: string;
      }
    | {
        type: "day";
        key: string;
        day: number;
        items: CalendarItem[];
      }
  > = [];

  for (
    let index = 0;
    index < firstWeekday;
    index += 1
  ) {
    cells.push({
      type: "empty",
      key: `start-${index}`,
    });
  }

  for (
    let day = 1;
    day <= daysInMonth;
    day += 1
  ) {
    const key = keyForDate(
      year,
      month,
      day,
    );

    cells.push({
      type: "day",
      key,
      day,
      items: (grouped.get(key) ?? []).sort(
        (a, b) =>
          a.startsAt.localeCompare(
            b.startsAt,
          ),
      ),
    });
  }

  while (cells.length % 7 !== 0) {
    cells.push({
      type: "empty",
      key: `end-${cells.length}`,
    });
  }

  const selectedItems = selectedDate
    ? (grouped.get(selectedDate) ?? [])
    : [];

  const filters: Array<{
    source: CalendarItemSource;
    label: string;
  }> = [
    {
      source: "manual",
      label: sourceLabels[locale].manual,
    },
    {
      source: "class_schedule",
      label:
        sourceLabels[locale].class_schedule,
    },
    {
      source: "campaign",
      label: sourceLabels[locale].campaign,
    },
    ...(showBirthdays
      ? [
          {
            source: "birthday" as const,
            label: sourceLabels[locale].birthday,
          },
        ]
      : []),
  ];

  function openDayDetail(dateKey: string) {
    setSelectedDate(dateKey);

    // Detay alanı takvimin altında kaldığı için seçimden sonra görünür yapılır.
    requestAnimationFrame(() => {
      const reduceMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;

      detailRef.current?.focus({ preventScroll: true });
      detailRef.current?.scrollIntoView({
        behavior: reduceMotion ? "auto" : "smooth",
        block: "start",
      });
    });
  }

  function returnToCalendar() {
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    calendarRef.current?.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "start",
    });
  }

  function toggleSource(
    source: CalendarItemSource,
  ) {
    setActiveSources((current) =>
      current.includes(source)
        ? current.filter(
            (item) => item !== source,
          )
        : [...current, source],
    );
  }

  return (
    <>
      <div className="mb-5 rounded-2xl border border-slate-200 bg-slate-50 p-3 sm:p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.14em] text-slate-500">
              {locale === "de"
                ? "FILTER"
                : "FİLTRELER"}
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-600">
              {locale === "de"
                ? "Kalenderquellen ein- oder ausblenden."
                : "Takvim kaynaklarını göster veya gizle."}
            </p>
          </div>

          {activeSources.length < ALL_SOURCES.length && (
            <button
              type="button"
              onClick={() =>
                setActiveSources([
                  ...ALL_SOURCES,
                ])
              }
              className="text-left text-xs font-black text-[#264253] underline decoration-[#264253]/30 underline-offset-4 sm:text-right"
            >
              {locale === "de"
                ? "Alle anzeigen"
                : "Tümünü göster"}
            </button>
          )}
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {filters.map((filter) => {
            const active =
              activeSources.includes(
                filter.source,
              );

            return (
              <button
                key={filter.source}
                type="button"
                onClick={() =>
                  toggleSource(filter.source)
                }
                aria-pressed={active}
                className={`inline-flex min-h-9 items-center gap-2 rounded-full border px-3 text-xs font-black transition ${
                  active
                    ? sourceClasses(
                        filter.source,
                      )
                    : "border-slate-200 bg-white text-slate-500"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 rounded-full ${
                    active
                      ? sourceDot(
                          filter.source,
                        )
                      : "bg-slate-300"
                  }`}
                />
                {filter.label}
              </button>
            );
          })}
        </div>
      </div>

      <div
        ref={calendarRef}
        className="hidden scroll-mt-24 overflow-hidden rounded-2xl border border-slate-200 bg-white md:block"
      >
        <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50">
          {weekdayLabels.map((label) => (
            <div
              key={label}
              className="px-2 py-3 text-center text-xs font-black uppercase text-slate-500"
            >
              {label}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7">
          {cells.map((cell) => {
            if (cell.type === "empty") {
              return (
                <div
                  key={cell.key}
                  className="min-h-32 border-b border-r border-slate-100 bg-slate-50/40 lg:min-h-36"
                />
              );
            }

            const visibleItems =
              cell.items.slice(0, 3);
            const extraCount =
              cell.items.length -
              visibleItems.length;

            const isToday =
              cell.key === todayKey;

            const isSelected =
              cell.key === selectedDate;

            return (
              <div
                key={cell.key}
                className={`min-h-32 border-b border-r border-slate-100 p-2 transition lg:min-h-36 ${
                  isSelected
                    ? "bg-[#edf4f7]"
                    : isToday
                      ? "bg-amber-50/60"
                      : "bg-white"
                }`}
              >
                <div className="mb-2 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() =>
                      openDayDetail(cell.key)
                    }
                    className={`inline-flex h-7 min-w-7 items-center justify-center rounded-full px-1 text-xs font-black transition ${
                      isSelected ||
                      isToday
                        ? "bg-[#264253] text-white"
                        : "text-slate-700 hover:bg-slate-100"
                    }`}
                    aria-label={
                      locale === "de"
                        ? `Tag ${cell.day} öffnen`
                        : `${cell.day}. günü aç`
                    }
                  >
                    {cell.day}
                  </button>

                  {cell.items.length > 0 && (
                    <span className="text-[11px] font-black text-slate-500">
                      {cell.items.length}
                    </span>
                  )}
                </div>

                <div className="space-y-1.5">
                  {visibleItems.map(
                    (item) => {
                      const content = (
                        <div
                          className={`rounded-lg border px-2 py-1.5 ${sourceClasses(
                            item.source,
                          )}`}
                        >
                          <div className="truncate text-[11px] font-black uppercase opacity-70">
                            {
                              sourceLabels[
                                locale
                              ][item.source]
                            }{" "}
                            ·{" "}
                            {itemTime(
                              item,
                              locale,
                            )}
                          </div>

                          <div className="mt-0.5 line-clamp-2 text-[11px] font-black leading-4">
                            {item.title}
                          </div>
                        </div>
                      );

                      return item.href ? (
                        <Link
                          key={item.id}
                          href={item.href}
                          className="block transition hover:opacity-80"
                        >
                          {content}
                        </Link>
                      ) : (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() =>
                            openDayDetail(cell.key)
                          }
                          className="block w-full text-left"
                        >
                          {content}
                        </button>
                      );
                    },
                  )}

                  {extraCount > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        openDayDetail(cell.key)
                      }
                      className="px-1 text-left text-[11px] font-black text-slate-500 hover:underline"
                    >
                      +{extraCount}{" "}
                      {locale === "de"
                        ? "weitere"
                        : "daha"}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1.5 md:hidden">
        {weekdayLabels.map((label) => (
          <div
            key={label}
            className="pb-1 text-center text-[11px] font-black uppercase text-slate-500"
          >
            {label}
          </div>
        ))}

        {cells.map((cell) => {
          if (cell.type === "empty") {
            return (
              <div
                key={cell.key}
                className="aspect-square rounded-xl bg-slate-50"
              />
            );
          }

          const isToday =
            cell.key === todayKey;

          const isSelected =
            cell.key === selectedDate;

          const sources = Array.from(
            new Set(
              cell.items.map(
                (item) => item.source,
              ),
            ),
          );

          return (
            <button
              key={cell.key}
              type="button"
              onClick={() =>
                setSelectedDate(cell.key)
              }
              className={`aspect-square min-w-0 rounded-xl border p-1.5 text-left transition ${
                isSelected
                  ? "border-[#264253] bg-[#edf4f7] ring-2 ring-[#264253]/10"
                  : isToday
                    ? "border-amber-300 bg-amber-50"
                    : cell.items.length > 0
                      ? "border-slate-200 bg-white"
                      : "border-slate-100 bg-slate-50/60"
              }`}
            >
              <div
                className={`text-xs font-black ${
                  isSelected
                    ? "text-[#264253]"
                    : "text-slate-700"
                }`}
              >
                {cell.day}
              </div>

              {cell.items.length > 0 && (
                <div className="mt-1 flex flex-wrap gap-0.5">
                  {sources
                    .slice(0, 3)
                    .map((source) => (
                      <span
                        key={source}
                        className={`h-1.5 w-1.5 rounded-full ${sourceDot(
                          source,
                        )}`}
                      />
                    ))}
                </div>
              )}

              {cell.items.length > 1 && (
                <div className="mt-1 text-[10px] font-black text-slate-500">
                  {cell.items.length}
                </div>
              )}
            </button>
          );
        })}
      </div>

      <section
        ref={detailRef}
        tabIndex={-1}
        aria-label={locale === "de" ? "Tagesdetail" : "Gün detayı"}
        className="mt-5 scroll-mt-24 overflow-hidden rounded-2xl border border-slate-200 bg-white outline-none"
      >
        <div className="border-b border-slate-200 bg-slate-50 px-4 py-4 sm:px-5">
          <p className="text-xs font-black uppercase tracking-[0.14em] text-violet-600">
            {locale === "de"
              ? "TAGESDETAIL"
              : "GÜN DETAYI"}
          </p>

          <h3 className="mt-1 text-lg font-black capitalize text-slate-950">
            {selectedDate
              ? formatSelectedDate(
                  selectedDate,
                  locale,
                )
              : locale === "de"
                ? "Tag auswählen"
                : "Bir gün seç"}
          </h3>

          <p className="mt-1 text-sm font-semibold text-slate-500">
            {selectedDate
              ? locale === "de"
                ? `${selectedItems.length} sichtbare Einträge`
                : `${selectedItems.length} görünür kayıt`
              : locale === "de"
                ? "Wähle einen Tag im Kalender aus."
                : "Takvimden bir güne dokun veya tıkla."}
          </p>

          <button
            type="button"
            onClick={returnToCalendar}
            className="mt-3 hidden min-h-10 items-center rounded-xl border border-[#264253]/20 bg-white px-4 text-sm font-black text-[#264253] transition hover:bg-[#edf4f7] md:inline-flex"
          >
            {locale === "de"
              ? "↑ Zurück zum Kalender"
              : "↑ Takvime dön"}
          </button>
        </div>

        {selectedDate ? (
          selectedItems.length > 0 ? (
            <div className="divide-y divide-slate-100">
              {selectedItems.map((item) => {
                const content = (
                  <div className="flex min-w-0 items-start gap-3 p-4 sm:p-5">
                    <span
                      className={`mt-0.5 shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-black uppercase tracking-wide ${sourceClasses(
                        item.source,
                      )}`}
                    >
                      {
                        sourceLabels[locale][
                          item.source
                        ]
                      }
                    </span>

                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-black text-slate-500">
                        {itemTime(
                          item,
                          locale,
                        )}
                      </p>

                      <h4 className="mt-1 break-words font-black text-slate-950">
                        {item.title}
                      </h4>

                      {item.description && (
                        <p className="mt-2 line-clamp-3 text-sm font-semibold leading-6 text-slate-600">
                          {item.description}
                        </p>
                      )}

                      {item.location && (
                        <p className="mt-2 text-xs font-bold text-slate-500">
                          {locale === "de"
                            ? "Ort"
                            : "Yer"}
                          : {item.location}
                        </p>
                      )}
                    </div>

                    {item.href && (
                      <span
                        aria-hidden="true"
                        className="shrink-0 text-lg font-black text-slate-500"
                      >
                        →
                      </span>
                    )}
                  </div>
                );

                return item.href ? (
                  <Link
                    key={item.id}
                    href={item.href}
                    className="block transition hover:bg-slate-50"
                  >
                    {content}
                  </Link>
                ) : (
                  <article key={item.id}>
                    {content}
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="p-6 text-center">
              <p className="font-black text-slate-700">
                {locale === "de"
                  ? "Keine Einträge"
                  : "Kayıt bulunmuyor"}
              </p>

              <p className="mt-1 text-sm font-semibold text-slate-500">
                {locale === "de"
                  ? "Für diesen Tag gibt es mit den aktuellen Filtern keine Einträge."
                  : "Bu gün için mevcut filtrelerle gösterilecek kayıt yok."}
              </p>
            </div>
          )
        ) : (
          <div className="p-6 text-center text-sm font-semibold text-slate-500">
            {locale === "de"
              ? "Ein Tag im Monatskalender öffnet hier die Details."
              : "Aylık takvimden bir gün seçtiğinde detayları burada göreceksin."}
          </div>
        )}
      </section>
    </>
  );
}