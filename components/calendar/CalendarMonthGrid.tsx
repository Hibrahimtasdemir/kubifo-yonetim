import Link from "next/link";
import type { CalendarItem, CalendarItemSource } from "@/lib/calendar/service";

type Locale = "tr" | "de";

type Props = {
  items: CalendarItem[];
  locale: Locale;
  year: number;
  month: number;
};

const sourceLabels: Record<Locale, Record<CalendarItemSource, string>> = {
  tr: { manual: "Etkinlik", class_schedule: "Ders", campaign: "Kampanya" },
  de: { manual: "Termin", class_schedule: "Unterricht", campaign: "Kampagne" },
};

function keyForDate(year: number, month: number, day: number) {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function itemDateKey(item: CalendarItem) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(item.startsAt));
}

function itemTime(item: CalendarItem, locale: Locale) {
  if (item.isAllDay) return locale === "de" ? "Ganztägig" : "Tüm gün";

  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "tr-TR", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "Europe/Berlin",
  }).format(new Date(item.startsAt));
}

function sourceClasses(source: CalendarItemSource) {
  if (source === "class_schedule") return "border-sky-200 bg-sky-50 text-sky-800";
  if (source === "campaign") return "border-violet-200 bg-violet-50 text-violet-800";
  return "border-emerald-200 bg-emerald-50 text-emerald-800";
}

export default function CalendarMonthGrid({ items, locale, year, month }: Props) {
  const firstDay = new Date(Date.UTC(year, month - 1, 1, 12));
  const daysInMonth = new Date(Date.UTC(year, month, 0, 12)).getUTCDate();
  const firstWeekday = (firstDay.getUTCDay() + 6) % 7;

  const weekdayLabels =
    locale === "de"
      ? ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"]
      : ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];

  const grouped = new Map<string, CalendarItem[]>();
  for (const item of items) {
    const key = itemDateKey(item);
    grouped.set(key, [...(grouped.get(key) ?? []), item]);
  }

  const todayKey = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  const cells: Array<
    | { type: "empty"; key: string }
    | { type: "day"; key: string; day: number; items: CalendarItem[] }
  > = [];

  for (let index = 0; index < firstWeekday; index += 1) {
    cells.push({ type: "empty", key: `start-${index}` });
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    const key = keyForDate(year, month, day);
    cells.push({
      type: "day",
      key,
      day,
      items: (grouped.get(key) ?? []).sort((a, b) =>
        a.startsAt.localeCompare(b.startsAt),
      ),
    });
  }

  while (cells.length % 7 !== 0) {
    cells.push({ type: "empty", key: `end-${cells.length}` });
  }

  return (
    <>
      <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white md:block">
        <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50">
          {weekdayLabels.map((label) => (
            <div key={label} className="px-2 py-3 text-center text-xs font-black uppercase text-slate-500">
              {label}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7">
          {cells.map((cell) => {
            if (cell.type === "empty") {
              return <div key={cell.key} className="min-h-32 border-b border-r border-slate-100 bg-slate-50/40 lg:min-h-36" />;
            }

            const visibleItems = cell.items.slice(0, 3);
            const extraCount = cell.items.length - visibleItems.length;
            const isToday = cell.key === todayKey;

            return (
              <div
                key={cell.key}
                className={`min-h-32 border-b border-r border-slate-100 p-2 lg:min-h-36 ${
                  isToday ? "bg-amber-50/60" : "bg-white"
                }`}
              >
                <div className="mb-2 flex items-center justify-between">
                  <span className={`inline-flex h-7 min-w-7 items-center justify-center rounded-full px-1 text-xs font-black ${
                    isToday ? "bg-[#264253] text-white" : "text-slate-700"
                  }`}>
                    {cell.day}
                  </span>
                  {cell.items.length > 0 && (
                    <span className="text-[10px] font-black text-slate-400">{cell.items.length}</span>
                  )}
                </div>

                <div className="space-y-1.5">
                  {visibleItems.map((item) => {
                    const content = (
                      <div className={`rounded-lg border px-2 py-1.5 ${sourceClasses(item.source)}`}>
                        <div className="truncate text-[10px] font-black uppercase opacity-70">
                          {sourceLabels[locale][item.source]} · {itemTime(item, locale)}
                        </div>
                        <div className="mt-0.5 line-clamp-2 text-[11px] font-black leading-4">
                          {item.title}
                        </div>
                      </div>
                    );

                    return item.href ? (
                      <Link key={item.id} href={item.href} className="block transition hover:opacity-80">
                        {content}
                      </Link>
                    ) : (
                      <div key={item.id}>{content}</div>
                    );
                  })}

                  {extraCount > 0 && (
                    <div className="px-1 text-[11px] font-black text-slate-500">
                      +{extraCount} {locale === "de" ? "weitere" : "daha"}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1.5 md:hidden">
        {weekdayLabels.map((label) => (
          <div key={label} className="pb-1 text-center text-[10px] font-black uppercase text-slate-400">
            {label}
          </div>
        ))}

        {cells.map((cell) => {
          if (cell.type === "empty") {
            return <div key={cell.key} className="aspect-square rounded-xl bg-slate-50" />;
          }

          const isToday = cell.key === todayKey;
          const sources = Array.from(new Set(cell.items.map((item) => item.source)));

          return (
            <div
              key={cell.key}
              className={`aspect-square min-w-0 rounded-xl border p-1.5 ${
                isToday
                  ? "border-[#264253] bg-[#edf4f7]"
                  : cell.items.length > 0
                    ? "border-slate-200 bg-white"
                    : "border-slate-100 bg-slate-50/60"
              }`}
            >
              <div className={`text-xs font-black ${isToday ? "text-[#264253]" : "text-slate-700"}`}>
                {cell.day}
              </div>

              {cell.items.length > 0 && (
                <div className="mt-1 flex flex-wrap gap-0.5">
                  {sources.slice(0, 3).map((source) => (
                    <span
                      key={source}
                      className={`h-1.5 w-1.5 rounded-full ${
                        source === "class_schedule"
                          ? "bg-sky-500"
                          : source === "campaign"
                            ? "bg-violet-500"
                            : "bg-emerald-500"
                      }`}
                    />
                  ))}
                </div>
              )}

              {cell.items.length > 1 && (
                <div className="mt-1 text-[9px] font-black text-slate-400">{cell.items.length}</div>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}