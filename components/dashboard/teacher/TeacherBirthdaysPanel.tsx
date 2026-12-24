import Link from "next/link";
import { getTranslations } from "next-intl/server";

import type { TeacherBirthdayItem } from "@/lib/dashboard/teacherBirthdays";
import type { TeacherDashboardLocale } from "@/lib/dashboard/teacherDashboardData";

type TeacherBirthdaysPanelProps = {
  locale: TeacherDashboardLocale;
  items: TeacherBirthdayItem[];
  hasError: boolean;
};

const copyByLocale = {
  tr: {
    title: "Sınıfındaki doğum günleri",
    description:
      "Önümüzdeki 30 gün içindeki doğum günlerini buradan takip et.",
    today: "Bugün",
    tomorrow: "Yarın",
    daysLeft: (days: number) => `${days} gün kaldı`,
    empty:
      "Önümüzdeki 30 gün içinde doğum günü bulunmuyor.",
    error:
      "Doğum günü bilgileri şu anda alınamadı.",
    openStudent: "Öğrenci detayını aç",
  },

  de: {
    title: "Geburtstage in deinen Klassen",
    description:
      "Behalte die Geburtstage der nächsten 30 Tage im Blick.",
    today: "Heute",
    tomorrow: "Morgen",
    daysLeft: (days: number) => `in ${days} Tagen`,
    empty:
      "In den nächsten 30 Tagen steht kein Geburtstag an.",
    error:
      "Die Geburtstagsdaten konnten gerade nicht geladen werden.",
    openStudent: "Schülerdetails öffnen",
  },
} as const;

function CakeIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
    >
      <path d="M4 10h16v9H4z" />
      <path d="M4 14c1.3 0 1.3 1 2.7 1s1.3-1 2.6-1 1.3 1 2.7 1 1.3-1 2.7-1 1.3 1 2.6 1 1.3-1 2.7-1" />
      <path d="M8 10V7m4 3V5m4 5V7" />
      <path d="M8 5c.8-.9.8-1.7 0-2.5C7.2 3.3 7.2 4.1 8 5Zm4-2c.8-.9.8-1.7 0-2.5-.8.8-.8 1.6 0 2.5Zm4 2c.8-.9.8-1.7 0-2.5-.8.8-.8 1.6 0 2.5Z" />
    </svg>
  );
}

function formatBirthdayDate(
  dateValue: string,
  locale: TeacherDashboardLocale,
) {
  return new Intl.DateTimeFormat(
    locale === "de" ? "de-DE" : "tr-TR",
    {
      day: "2-digit",
      month: "long",
      timeZone: "Europe/Berlin",
    },
  ).format(
    new Date(`${dateValue}T12:00:00Z`),
  );
}

export default async function TeacherBirthdaysPanel({
  locale,
  items,
  hasError,
}: TeacherBirthdaysPanelProps) {
  const auditT = await getTranslations(
    "FinalI18nAudit10.teacherBirthdays",
  );

  const copy = {
    ...copyByLocale[locale],
    eyebrow: auditT("eyebrow"),
  };

  return (
    <section className="overflow-hidden rounded-[22px] border border-amber-300 bg-white shadow-[0_8px_24px_rgba(15,23,42,0.035)]">
      <div className="border-b border-amber-100 bg-gradient-to-br from-amber-50 via-white to-orange-50 p-5">
        <div className="flex items-start gap-4">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-amber-100 text-amber-700 ring-1 ring-amber-200">
            <CakeIcon />
          </div>

          <div className="min-w-0">
            <p className="text-[12px] font-black uppercase tracking-[0.12em] text-amber-700">
              {copy.eyebrow}
            </p>

            <h2 className="mt-2 text-xl font-black tracking-tight text-slate-950">
              {copy.title}
            </h2>

            <p className="mt-2 text-[14px] font-medium leading-6 text-slate-500">
              {copy.description}
            </p>
          </div>
        </div>
      </div>

      <div className="p-4">
        {hasError ? (
          <div
            role="alert"
            className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-[14px] font-semibold leading-6 text-amber-900"
          >
            {copy.error}
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4 text-[14px] font-semibold leading-6 text-slate-500">
            {copy.empty}
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((item) => {
              const timingLabel =
                item.daysUntil === 0
                  ? copy.today
                  : item.daysUntil === 1
                    ? copy.tomorrow
                    : copy.daysLeft(item.daysUntil);

              return (
                <Link
                  key={item.studentId}
                  href={`/ogrenciler/${item.studentId}/egitim-ozeti`}
                  title={copy.openStudent}
                  className={`group block rounded-2xl border p-4 transition hover:-translate-y-0.5 hover:shadow-sm motion-reduce:transform-none ${
                    item.daysUntil === 0
                      ? "border-amber-300 bg-amber-50"
                      : "border-slate-200 bg-white hover:border-amber-300 hover:bg-amber-50/40"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-[15px] font-black text-slate-950 group-hover:text-[#264253]">
                        {item.firstName} {item.lastName}
                      </p>

                      <p className="mt-1.5 truncate text-[13px] font-semibold text-slate-500">
                        {item.classNames.join(" · ") || "—"}
                      </p>
                    </div>

                    <span
                      className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-black ${
                        item.daysUntil === 0
                          ? "bg-amber-500 text-white"
                          : "bg-[#edf4f7] text-[#264253]"
                      }`}
                    >
                      {timingLabel}
                    </span>
                  </div>

                  <div className="mt-3 flex items-center gap-2 text-[13px] font-bold text-amber-700">
                    <CakeIcon />

                    <span>
                      {formatBirthdayDate(
                        item.nextBirthdayDate,
                        locale,
                      )}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}