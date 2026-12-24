import Link from "next/link";
import type { AppUser } from "@/lib/auth";
import {
  getVisibleCalendarItems,
  type CalendarItem,
  type CalendarItemSource,
} from "@/lib/calendar/service";

type Locale = "tr" | "de";

function berlinDateKey(value: Date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(value);
}

function berlinRangeStart() {
  const today = berlinDateKey(new Date());
  return new Date(`${today}T00:00:00Z`).toISOString();
}

function berlinRangeEnd() {
  const now = new Date();
  const future = new Date(now);
  future.setUTCDate(future.getUTCDate() + 30);

  const date = berlinDateKey(future);
  return new Date(`${date}T23:59:59Z`).toISOString();
}

function sourceLabel(
  source: CalendarItemSource,
  locale: Locale,
) {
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

function sourceClasses(
  source: CalendarItemSource,
) {
  if (source === "class_schedule") {
    return "bg-sky-50 text-sky-700";
  }

  if (source === "campaign") {
    return "bg-violet-50 text-violet-700";
  }

  if (source === "birthday") {
    return "bg-pink-50 text-pink-700";
  }

  return "bg-emerald-50 text-emerald-700";
}

function formatItemDate(
  item: CalendarItem,
  locale: Locale,
) {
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

export default async function DashboardCalendarPanel({
  currentUser,
  locale,
}: {
  currentUser: AppUser;
  locale: Locale;
}) {
  const items = await getVisibleCalendarItems({
    user: currentUser,
    locale,
    rangeStart: berlinRangeStart(),
    rangeEnd: berlinRangeEnd(),
  });

  const today = berlinDateKey(new Date());

  const upcoming = items
    .filter(
      (item) =>
        item.source !== "birthday" &&
        berlinDateKey(new Date(item.startsAt)) >= today,
    )
    .sort((a, b) =>
      a.startsAt.localeCompare(b.startsAt),
    )
    .slice(0, 4);

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-black uppercase tracking-[0.1em] text-violet-600">
            {locale === "de"
              ? "KALENDER"
              : "TAKVİM"}
          </p>

          <h2 className="mt-1 text-lg font-black text-slate-950">
            {locale === "de"
              ? "Nächste Termine"
              : "Yaklaşan Etkinlikler"}
          </h2>

          <p className="mt-1 text-xs font-semibold leading-5 text-slate-500">
            {locale === "de"
              ? "Die nächsten Einträge aus deinem sichtbaren Kalender."
              : "Görebildiğin takvimdeki sıradaki kayıtlar."}
          </p>
        </div>

        <Link
          href="/takvim"
          className="shrink-0 text-xs font-black text-[#264253] underline decoration-[#264253]/30 underline-offset-4"
        >
          {locale === "de"
            ? "Kalender"
            : "Tümü"}
        </Link>
      </div>

      {upcoming.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4">
          <p className="text-sm font-black text-slate-700">
            {locale === "de"
              ? "Keine anstehenden Termine"
              : "Yaklaşan kayıt yok"}
          </p>
          <p className="mt-1 text-xs font-semibold leading-5 text-slate-500">
            {locale === "de"
              ? "In den nächsten 30 Tagen gibt es keine sichtbaren Kalendereinträge."
              : "Önümüzdeki 30 gün içinde görünür bir takvim kaydı bulunmuyor."}
          </p>
        </div>
      ) : (
        <div className="mt-4 space-y-2">
          {upcoming.map((item) => {
            const content = (
              <div className="flex min-w-0 items-start gap-3 rounded-xl border border-slate-200 bg-white p-3 transition hover:bg-slate-50">
                <span
                  className={`mt-0.5 shrink-0 rounded-full px-2 py-1 text-[11px] font-black uppercase tracking-wide ${sourceClasses(
                    item.source,
                  )}`}
                >
                  {sourceLabel(
                    item.source,
                    locale,
                  )}
                </span>

                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-black text-slate-500">
                    {formatItemDate(
                      item,
                      locale,
                    )}
                  </p>

                  <p className="mt-1 line-clamp-2 text-sm font-black leading-5 text-slate-900">
                    {item.title}
                  </p>

                  {item.status === "draft" && (
                    <span className="mt-2 inline-flex rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-black text-amber-700">
                      {locale === "de"
                        ? "Entwurf"
                        : "Taslak"}
                    </span>
                  )}
                </div>

                <span
                  aria-hidden="true"
                  className="shrink-0 text-base font-black text-slate-500"
                >
                  →
                </span>
              </div>
            );

            return (
              <Link
                key={item.id}
                href={item.href ?? "/takvim"}
                className="block"
              >
                {content}
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}