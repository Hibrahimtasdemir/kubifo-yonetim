"use client";

import {
  useEffect,
  useState,
} from "react";

type AppLocale =
  | "tr"
  | "de";

type CurriculumWeek = {
  id: string;
  weekNumber: number;
  mainTheme: string;
  itikatContent: string;
  siyerContent: string;
  ahlakContent: string;
  ibadetContent: string;
  weeklyHadith: string | null;
  isCompleted: boolean;
  completedAt: string | null;
  teacherNote: string | null;
};

type Props = {
  locale: AppLocale;
  weeks: CurriculumWeek[];
  totalWeeks: number;
};

const copy = {
  tr: {
    week: "Hafta",
    completed: "Tamamlandı",
    pending: "Bekliyor",
    completedSummary:
      "tamamlandı",
    plannedSummary:
      "toplam hafta",
    openDetails:
      "Hafta detayını aç",
    modalEyebrow:
      "MÜFREDAT HAFTASI",
    curriculumContent:
      "Müfredat İçeriği",
    itikat: "İtikat",
    siyer: "Siyer",
    ahlak: "Ahlak",
    ibadet: "İbadet",
    hadith: "Hadis",
    teacherNote:
      "Öğretmen Notu",
    completionDate:
      "Tamamlanma",
    notCompleted:
      "Bu hafta henüz tamamlandı olarak işaretlenmemiş.",
    completedInfo:
      "Bu hafta tamamlandı olarak işaretlenmiş.",
    close: "Kapat",
    printLegend:
      "✓ Tamamlandı · ○ Bekliyor",
  },

  de: {
    week: "Woche",
    completed: "Abgeschlossen",
    pending: "Offen",
    completedSummary:
      "abgeschlossen",
    plannedSummary:
      "Wochen insgesamt",
    openDetails:
      "Wochendetails öffnen",
    modalEyebrow:
      "LEHRPLANWOCHE",
    curriculumContent:
      "Lehrplaninhalt",
    itikat:
      "Glaubenslehre",
    siyer: "Sira",
    ahlak: "Ethik",
    ibadet:
      "Gottesdienstlehre",
    hadith: "Hadith",
    teacherNote:
      "Lehrkraftnotiz",
    completionDate:
      "Abgeschlossen",
    notCompleted:
      "Diese Woche wurde noch nicht als abgeschlossen markiert.",
    completedInfo:
      "Diese Woche wurde als abgeschlossen markiert.",
    close: "Schließen",
    printLegend:
      "✓ Abgeschlossen · ○ Offen",
  },
} as const;

function formatDateTime(
  value: string,
  locale: AppLocale,
) {
  return new Intl.DateTimeFormat(
    locale === "de"
      ? "de-DE"
      : "tr-TR",
    {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone:
        "Europe/Berlin",
    },
  ).format(new Date(value));
}

export default function ClassYearEndCurriculumOverview({
  locale,
  weeks,
  totalWeeks,
}: Props) {
  const t = copy[locale];

  const [
    selectedWeek,
    setSelectedWeek,
  ] =
    useState<CurriculumWeek | null>(
      null,
    );

  const completedCount =
    weeks.filter(
      (week) =>
        week.isCompleted,
    ).length;

  useEffect(() => {
    if (!selectedWeek) {
      return;
    }

    const previousOverflow =
      document.body.style
        .overflow;

    document.body.style.overflow =
      "hidden";

    function handleKeyDown(
      event: KeyboardEvent,
    ) {
      if (
        event.key ===
        "Escape"
      ) {
        setSelectedWeek(
          null,
        );
      }
    }

    window.addEventListener(
      "keydown",
      handleKeyDown,
    );

    return () => {
      document.body.style.overflow =
        previousOverflow;

      window.removeEventListener(
        "keydown",
        handleKeyDown,
      );
    };
  }, [selectedWeek]);

  if (
    weeks.length === 0
  ) {
    return null;
  }

  return (
    <>
      <div className="print:hidden">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
          <p className="text-sm font-bold text-slate-700">
            <span className="font-black text-emerald-700">
              {completedCount}
            </span>
            /
            {totalWeeks}{" "}
            {t.completedSummary}
          </p>

          <p className="text-xs font-bold text-slate-500">
            {totalWeeks}{" "}
            {t.plannedSummary}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
          {weeks.map(
            (week) => {
              const completed =
                week.isCompleted;

              return (
                <button
                  key={
                    week.id
                  }
                  type="button"
                  onClick={() =>
                    setSelectedWeek(
                      week,
                    )
                  }
                  aria-label={`${week.weekNumber}. ${t.week}: ${week.mainTheme}. ${t.openDetails}`}
                  className={`group flex min-h-[104px] min-w-0 flex-col rounded-2xl border p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/15 motion-reduce:transform-none ${
                    completed
                      ? "border-emerald-200 bg-emerald-50/70"
                      : "border-slate-200 bg-white"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p
                      className={`text-[11px] font-black uppercase tracking-[0.12em] ${
                        completed
                          ? "text-emerald-700"
                          : "text-slate-500"
                      }`}
                    >
                      {
                        week.weekNumber
                      }
                      . {t.week}
                    </p>

                    <span
                      className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-sm font-black ${
                        completed
                          ? "border-emerald-300 bg-emerald-100 text-emerald-800"
                          : "border-slate-300 bg-slate-50 text-slate-500"
                      }`}
                      aria-hidden="true"
                    >
                      {completed
                        ? "✓"
                        : "○"}
                    </span>
                  </div>

                  <p className="mt-3 line-clamp-2 text-sm font-black leading-5 text-slate-950">
                    {
                      week.mainTheme
                    }
                  </p>

                  <p
                    className={`mt-auto pt-3 text-[11px] font-black ${
                      completed
                        ? "text-emerald-700"
                        : "text-slate-500"
                    }`}
                  >
                    {completed
                      ? t.completed
                      : t.pending}
                  </p>
                </button>
              );
            },
          )}
        </div>
      </div>

      <div className="hidden print:block">
  <div className="mb-2 flex items-center justify-between gap-3">
    <p className="text-[8px] font-bold text-slate-700">
      {completedCount}/{totalWeeks}{" "}
      {t.completedSummary}
    </p>

    <p className="text-[7px] font-bold text-slate-500">
      {t.printLegend}
    </p>
  </div>

  <div className="grid grid-cols-8 gap-1">
    {weeks.map(
      (week) => (
        <div
          key={week.id}
          className="min-h-[34px] break-inside-avoid rounded border border-slate-300 bg-white p-1"
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[6px] font-black uppercase leading-none text-slate-500">
              {week.weekNumber}.{" "}
              {t.week}
            </span>

            <span
              className={`text-[7px] font-black leading-none ${
                week.isCompleted
                  ? "text-emerald-700"
                  : "text-slate-400"
              }`}
            >
              {week.isCompleted
                ? "✓"
                : "○"}
            </span>
          </div>

          <p className="mt-1 line-clamp-2 text-[6.5px] font-bold leading-[8px] text-slate-800">
            {week.mainTheme}
          </p>
        </div>
      ),
    )}
  </div>
</div>

      {selectedWeek && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm print:hidden"
          role="presentation"
          onMouseDown={(
            event,
          ) => {
            if (
              event.currentTarget ===
              event.target
            ) {
              setSelectedWeek(
                null,
              );
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="class-year-end-week-modal-title"
            className="max-h-[88vh] w-full max-w-3xl overflow-hidden rounded-3xl border border-slate-300 bg-white shadow-2xl"
          >
            <header className="flex items-start justify-between gap-4 border-b border-slate-200 bg-gradient-to-r from-[#edf4f7] via-white to-white p-5 sm:p-6">
              <div className="min-w-0">
                <p className="text-[11px] font-black tracking-[0.12em] text-[#31596f]">
                  {
                    t.modalEyebrow
                  }
                </p>

                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-[#264253]/15 bg-white px-3 py-1 text-xs font-black text-[#264253]">
                    {
                      selectedWeek.weekNumber
                    }
                    . {t.week}
                  </span>

                  <span
                    className={`rounded-full border px-3 py-1 text-xs font-black ${
                      selectedWeek.isCompleted
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : "border-slate-200 bg-slate-50 text-slate-600"
                    }`}
                  >
                    {selectedWeek.isCompleted
                      ? t.completed
                      : t.pending}
                  </span>
                </div>

                <h2
                  id="class-year-end-week-modal-title"
                  className="mt-3 text-xl font-black text-slate-950 sm:text-2xl"
                >
                  {
                    selectedWeek.mainTheme
                  }
                </h2>

                <p className="mt-2 text-sm font-semibold leading-6 text-slate-600">
                  {selectedWeek.isCompleted
                    ? t.completedInfo
                    : t.notCompleted}
                </p>
              </div>

              <button
                type="button"
                autoFocus
                aria-label={
                  t.close
                }
                onClick={() =>
                  setSelectedWeek(
                    null,
                  )
                }
                className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-slate-300 bg-white text-xl font-bold text-slate-500 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/10"
              >
                ×
              </button>
            </header>

            <div className="max-h-[62vh] overflow-y-auto p-5 sm:p-6">
              {selectedWeek.isCompleted &&
                selectedWeek.completedAt && (
                  <div className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
                    <p className="text-[10px] font-black uppercase tracking-[0.1em] text-emerald-700">
                      {
                        t.completionDate
                      }
                    </p>

                    <p className="mt-1 text-sm font-bold text-emerald-950">
                      {formatDateTime(
                        selectedWeek.completedAt,
                        locale,
                      )}
                    </p>
                  </div>
                )}

              <div className="mb-4">
                <p className="text-[11px] font-black uppercase tracking-[0.12em] text-slate-500">
                  {
                    t.curriculumContent
                  }
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  {
                    label:
                      t.itikat,
                    value:
                      selectedWeek.itikatContent,
                  },
                  {
                    label:
                      t.siyer,
                    value:
                      selectedWeek.siyerContent,
                  },
                  {
                    label:
                      t.ahlak,
                    value:
                      selectedWeek.ahlakContent,
                  },
                  {
                    label:
                      t.ibadet,
                    value:
                      selectedWeek.ibadetContent,
                  },
                ].map(
                  (item) => (
                    <article
                      key={
                        item.label
                      }
                      className="rounded-2xl border border-slate-200 bg-slate-50 p-4"
                    >
                      <p className="text-[10px] font-black uppercase tracking-[0.1em] text-slate-500">
                        {
                          item.label
                        }
                      </p>

                      <p className="mt-2 text-sm font-semibold leading-6 text-slate-800">
                        {
                          item.value
                        }
                      </p>
                    </article>
                  ),
                )}
              </div>

              {selectedWeek.weeklyHadith && (
                <article className="mt-3 rounded-2xl border border-violet-200 bg-violet-50 p-4">
                  <p className="text-[10px] font-black uppercase tracking-[0.1em] text-violet-700">
                    {
                      t.hadith
                    }
                  </p>

                  <p className="mt-2 text-sm font-semibold leading-6 text-violet-950">
                    {
                      selectedWeek.weeklyHadith
                    }
                  </p>
                </article>
              )}

              {selectedWeek.teacherNote && (
                <article className="mt-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
                  <p className="text-[10px] font-black uppercase tracking-[0.1em] text-amber-700">
                    {
                      t.teacherNote
                    }
                  </p>

                  <p className="mt-2 whitespace-pre-wrap text-sm font-semibold leading-6 text-amber-950">
                    {
                      selectedWeek.teacherNote
                    }
                  </p>
                </article>
              )}
            </div>

            <footer className="flex justify-end border-t border-slate-200 bg-slate-50 px-5 py-4 sm:px-6">
              <button
                type="button"
                onClick={() =>
                  setSelectedWeek(
                    null,
                  )
                }
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-5 py-2 text-sm font-black text-white transition hover:bg-[#1d3542] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/15"
              >
                {
                  t.close
                }
              </button>
            </footer>
          </section>
        </div>
      )}
    </>
  );
}