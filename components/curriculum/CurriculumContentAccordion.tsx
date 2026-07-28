"use client";

import { useMemo, useState } from "react";

type CurriculumWeekItem = {
  id: string;
  weekNumber: number;
  weekLabel: string;
  mainTheme: string;
  itikatContent: string;
  siyerContent: string;
  ahlakContent: string;
  ibadetContent: string;
  weeklyHadith: string | null;
  atlasiaContent: string;
  sourceReference: string | null;
};

type CurriculumContentAccordionProps = {
  totalWeeks: number;
  initialOpenWeekId: string | null;
  usesPreviousYearAtlasia: boolean;
  weeks: CurriculumWeekItem[];
  labels: {
    navigatorEyebrow: string;
    navigatorTitle: string;
    navigatorDescription: string;
    navigatorAriaLabel: string;
    weekWord: string;
    notDefined: string;
    open: string;
    close: string;
    subjects: {
      itikat: string;
      siyer: string;
      ahlak: string;
      ibadet: string;
    };
    auxiliaryResources: string;
    weeklyHadith: string;
    atlasia: string;
    previousYearAtlasia: string;
    source: string;
    unspecified: string;
  };
};

function navigatorButtonClass(
  week: CurriculumWeekItem | undefined,
  open: boolean,
) {
  if (!week) {
    return "cursor-not-allowed border-slate-100 bg-slate-50 text-slate-300";
  }

  return open
    ? "border-[#264253] bg-[#264253] text-white ring-2 ring-[#264253]/15"
    : "border-slate-200 bg-white text-slate-700 hover:border-[#264253]/30 hover:bg-slate-50";
}

export default function CurriculumContentAccordion({
  totalWeeks,
  initialOpenWeekId,
  usesPreviousYearAtlasia,
  weeks,
  labels,
}: CurriculumContentAccordionProps) {
  const [openWeekId, setOpenWeekId] = useState<string | null>(
    initialOpenWeekId,
  );

  const weekByNumber = useMemo(
    () => new Map(weeks.map((week) => [week.weekNumber, week])),
    [weeks],
  );

  function openWeek(week: CurriculumWeekItem) {
    setOpenWeekId(week.id);

    window.requestAnimationFrame(() => {
      document
        .getElementById(`curriculum-week-${week.weekNumber}`)
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-5">
        <p className="text-xs font-black tracking-[0.12em] text-[#264253]">
          {labels.navigatorEyebrow}
        </p>

        <h2 className="mt-2 text-lg font-black text-slate-950">
          {labels.navigatorTitle}
        </h2>

        <p className="mt-1 text-sm leading-6 text-slate-500">
          {labels.navigatorDescription}
        </p>

        <div
          className="mt-4 grid grid-cols-5 gap-2 sm:grid-cols-8 lg:grid-cols-10"
          aria-label={labels.navigatorAriaLabel}
        >
          {Array.from({ length: totalWeeks }, (_, index) => {
            const weekNumber = index + 1;
            const week = weekByNumber.get(weekNumber);
            const open = week?.id === openWeekId;

            return (
              <button
                key={weekNumber}
                type="button"
                disabled={!week}
                onClick={() => week && openWeek(week)}
                title={
                  week
                    ? `${week.weekLabel} — ${week.mainTheme}`
                    : `${weekNumber}. ${labels.weekWord} — ${labels.notDefined}`
                }
                aria-label={
                  week
                    ? `${week.weekLabel}: ${week.mainTheme}`
                    : `${weekNumber}. ${labels.weekWord}: ${labels.notDefined}`
                }
                aria-pressed={open}
                className={`inline-flex min-h-10 items-center justify-center rounded-xl border px-2 text-xs font-black transition ${navigatorButtonClass(
                  week,
                  open,
                )}`}
              >
                {String(weekNumber).padStart(2, "0")}
              </button>
            );
          })}
        </div>
      </section>

      <div className="space-y-3">
        {weeks.map((week) => {
          const open = week.id === openWeekId;

          return (
            <article
              id={`curriculum-week-${week.weekNumber}`}
              key={week.id}
              className={`scroll-mt-28 overflow-hidden rounded-2xl border transition ${
                open
                  ? "border-[#264253]/30 bg-white shadow-sm"
                  : "border-slate-200 bg-white"
              }`}
            >
              <button
                type="button"
                onClick={() => setOpenWeekId(open ? null : week.id)}
                aria-expanded={open}
                aria-controls={`curriculum-week-content-${week.id}`}
                aria-label={`${week.weekLabel}: ${week.mainTheme} — ${
                  open ? labels.close : labels.open
                }`}
                className="flex min-h-[68px] w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-slate-50 sm:px-5"
              >
                <span
                  className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl text-sm font-black ${
                    open
                      ? "bg-[#264253] text-white"
                      : "bg-slate-100 text-slate-700"
                  }`}
                >
                  {week.weekNumber}
                </span>

                <span className="min-w-0 flex-1">
                  <span className="block text-[11px] font-black tracking-[0.12em] text-slate-500">
                    {week.weekLabel}
                  </span>
                  <span className="mt-1 block truncate text-sm font-black text-slate-950 sm:text-base">
                    {week.mainTheme}
                  </span>
                </span>


                <span
                  aria-hidden="true"
                  className={`shrink-0 text-sm font-black text-slate-400 transition ${
                    open ? "rotate-180" : ""
                  }`}
                >
                  ▼
                </span>
              </button>

              {open && (
                <div
                  id={`curriculum-week-content-${week.id}`}
                  className="border-t border-slate-200 bg-white p-4 sm:p-5"
                >
                  {week.sourceReference && (
                    <p className="mb-4 text-xs font-semibold leading-5 text-slate-500">
                      {labels.source}: {week.sourceReference}
                    </p>
                  )}

                  <div className="grid gap-3 md:grid-cols-2">
                    <section className="rounded-xl border border-sky-100 bg-sky-50/70 p-3.5">
                      <h3 className="text-xs font-black tracking-[0.1em] text-sky-800">
                        {labels.subjects.itikat}
                      </h3>
                      <p className="mt-2 whitespace-pre-line text-sm font-semibold leading-6 text-slate-800">
                        {week.itikatContent}
                      </p>
                    </section>

                    <section className="rounded-xl border border-emerald-100 bg-emerald-50/70 p-3.5">
                      <h3 className="text-xs font-black tracking-[0.1em] text-emerald-800">
                        {labels.subjects.siyer}
                      </h3>
                      <p className="mt-2 whitespace-pre-line text-sm font-semibold leading-6 text-slate-800">
                        {week.siyerContent}
                      </p>
                    </section>

                    <section className="rounded-xl border border-amber-100 bg-amber-50/70 p-3.5">
                      <h3 className="text-xs font-black tracking-[0.1em] text-amber-800">
                        {labels.subjects.ahlak}
                      </h3>
                      <p className="mt-2 whitespace-pre-line text-sm font-semibold leading-6 text-slate-800">
                        {week.ahlakContent}
                      </p>
                    </section>

                    <section className="rounded-xl border border-violet-100 bg-violet-50/70 p-3.5">
                      <h3 className="text-xs font-black tracking-[0.1em] text-violet-800">
                        {labels.subjects.ibadet}
                      </h3>
                      <p className="mt-2 whitespace-pre-line text-sm font-semibold leading-6 text-slate-800">
                        {week.ibadetContent}
                      </p>
                    </section>
                  </div>

                  <details className="mt-3 rounded-xl border border-slate-200 bg-slate-50">
                    <summary className="cursor-pointer list-none px-4 py-3 text-sm font-black text-slate-700 transition hover:bg-slate-100/80">
                      <span className="flex items-center justify-between gap-3">
                        <span>{labels.auxiliaryResources}</span>
                        <span aria-hidden="true" className="text-xs">
                          ▼
                        </span>
                      </span>
                    </summary>

                    <div className="grid gap-4 border-t border-slate-200 p-4 lg:grid-cols-2">
                      <section>
                        <h3 className="text-xs font-black tracking-[0.1em] text-rose-800">
                          {labels.weeklyHadith}
                        </h3>
                        <p className="mt-2 text-sm font-semibold leading-6 text-slate-700">
                          {week.weeklyHadith ?? labels.unspecified}
                        </p>
                      </section>

                      <section>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-xs font-black tracking-[0.1em] text-indigo-800">
                            {labels.atlasia}
                          </h3>

                          {usesPreviousYearAtlasia && (
                            <span className="inline-flex rounded-full bg-violet-100 px-2.5 py-1 text-[11px] font-black text-violet-800">
                              {labels.previousYearAtlasia}
                            </span>
                          )}
                        </div>

                        <p className="mt-2 text-sm font-semibold leading-6 text-slate-700">
                          {week.atlasiaContent}
                        </p>
                      </section>
                    </div>
                  </details>

                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}