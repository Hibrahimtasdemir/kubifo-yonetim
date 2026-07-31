"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import CurriculumWeekProgressForm from "@/components/curriculum/CurriculumWeekProgressForm";
import CurriculumWeekScheduleForm from "@/components/curriculum/CurriculumWeekScheduleForm";
import LessonPreparationWeekLink from "@/components/curriculum/LessonPreparationWeekLink";
import type { LessonPreparationStatus } from "@/lib/curriculum/lesson-preparation";

type ScheduleStatus = "planned" | "cancelled" | "unscheduled";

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
  isCompleted: boolean;
  isNextWeek: boolean;
  completedMeta: string | null;
  teacherNote: string | null;
  plannedDate: string | null;
  plannedDateLabel: string | null;
  scheduleStatus: ScheduleStatus;
  scheduleIsManual: boolean;
  scheduleNote: string | null;
  preparationStatus: LessonPreparationStatus | null;
};

type ClassCurriculumAccordionProps = {
  classId: string;
  assignmentId: string;
  totalWeeks: number;
  initialOpenWeekId: string | null;
  canManageSchedule: boolean;
  weeks: CurriculumWeekItem[];
  labels: {
    navigatorEyebrow: string;
    navigatorTitle: string;
    navigatorDescription: string;
    navigatorAriaLabel: string;
    weekWord: string;
    notDefined: string;
    completed: string;
    next: string;
    planned: string;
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
    unspecified: string;
    completionLabel: string;
    completedHelp: string;
    plannedHelp: string;
    noteLabel: string;
    noteToggle: string;
    notePlaceholder: string;
    saveLabel: string;
    savingLabel: string;
    lessonPreparation: {
      title: string;
      description: string;
      notStarted: string;
      draft: string;
      completed: string;
      open: string;
    };
    studentAssessments: {
      title: string;
      description: string;
      open: string;
    };
    schedule: {
      dateLabel: string;
      planned: string;
      cancelled: string;
      unscheduled: string;
      manual: string;
      noteLabel: string;
      manageTitle: string;
      formDateLabel: string;
      formStatusLabel: string;
      formPlannedStatus: string;
      formCancelledStatus: string;
      formUnscheduledStatus: string;
      formNoteLabel: string;
      formNotePlaceholder: string;
      sameDateHelp: string;
      formSave: string;
      formSaving: string;
    };
  };
};

function weekStatusClass(week: CurriculumWeekItem) {
  if (week.isCompleted) {
    return {
      container: "border-emerald-200 bg-emerald-50/60",
      number: "bg-emerald-600 text-white",
      badge: "bg-emerald-100 text-emerald-800",
      label: "✓",
    };
  }

  if (week.isNextWeek) {
    return {
      container: "border-amber-300 bg-amber-50/70",
      number: "bg-amber-500 text-white",
      badge: "bg-amber-100 text-amber-800",
      label: "●",
    };
  }

  return {
    container: "border-slate-200 bg-white",
    number: "bg-slate-100 text-slate-700",
    badge: "bg-slate-100 text-slate-600",
    label: "○",
  };
}

function navigatorButtonClass(
  week: CurriculumWeekItem | undefined,
  open: boolean,
) {
  if (!week) {
    return "cursor-not-allowed border-slate-100 bg-slate-50 text-slate-300";
  }

  if (week.isCompleted) {
    return open
      ? "border-emerald-700 bg-emerald-700 text-white ring-2 ring-emerald-200"
      : "border-emerald-200 bg-emerald-100 text-emerald-800 hover:bg-emerald-200";
  }

  if (week.isNextWeek) {
    return open
      ? "border-amber-600 bg-amber-500 text-white ring-2 ring-amber-200"
      : "border-amber-300 bg-amber-100 text-amber-800 hover:bg-amber-200";
  }

  return open
    ? "border-[#264253] bg-[#264253] text-white ring-2 ring-[#264253]/15"
    : "border-slate-200 bg-white text-slate-700 hover:border-[#264253]/30 hover:bg-slate-50";
}


function scheduleStatusClass(status: ScheduleStatus) {
  if (status === "planned") {
    return "border-sky-200 bg-sky-50 text-sky-800";
  }

  if (status === "cancelled") {
    return "border-red-200 bg-red-50 text-red-800";
  }

  return "border-amber-200 bg-amber-50 text-amber-800";
}

export default function ClassCurriculumAccordion({
  classId,
  assignmentId,
  totalWeeks,
  initialOpenWeekId,
  canManageSchedule,
  weeks,
  labels,
}: ClassCurriculumAccordionProps) {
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
        .getElementById(`week-${week.weekNumber}`)
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-5">
        <p className="text-xs font-black tracking-[0.12em] text-[#264253]">
          {labels.navigatorEyebrow}
        </p>

        <div className="mt-2 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-lg font-black text-slate-950">
              {labels.navigatorTitle}
            </h2>
            <p className="mt-1 text-sm leading-6 text-slate-500">
              {labels.navigatorDescription}
            </p>
          </div>
        </div>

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
          const status = weekStatusClass(week);
          const statusLabel = week.isCompleted
            ? labels.completed
            : week.isNextWeek
              ? labels.next
              : labels.planned;
          const lessonDateStatusLabel =
            week.scheduleStatus === "planned"
              ? labels.schedule.planned
              : week.scheduleStatus === "cancelled"
                ? labels.schedule.cancelled
                : labels.schedule.unscheduled;

          return (
            <article
              id={`week-${week.weekNumber}`}
              key={week.id}
              className={`scroll-mt-28 overflow-hidden rounded-2xl border transition ${status.container}`}
            >
              <button
                type="button"
                onClick={() => setOpenWeekId(open ? null : week.id)}
                aria-expanded={open}
                aria-controls={`week-content-${week.id}`}
                aria-label={`${week.weekLabel}: ${week.mainTheme} — ${
                  open ? labels.close : labels.open
                }`}
                className="flex min-h-[68px] w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-white/70 sm:px-5"
              >
                <span
                  className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl text-sm font-black ${status.number}`}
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
                  <span className="mt-1 block truncate text-xs font-semibold text-slate-500">
                    {week.plannedDateLabel
                      ? `${labels.schedule.dateLabel}: ${week.plannedDateLabel}`
                      : labels.schedule.unscheduled}
                  </span>
                </span>

                <span
                  className={`hidden shrink-0 rounded-full px-3 py-1 text-xs font-black sm:inline-flex ${status.badge}`}
                >
                  {status.label} {statusLabel}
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
                  id={`week-content-${week.id}`}
                  className="border-t border-slate-200/80 bg-white p-4 sm:p-5"
                >
                  <div className="mb-4 flex flex-wrap items-center gap-2 sm:hidden">
                    <span
                      className={`inline-flex rounded-full px-3 py-1 text-xs font-black ${status.badge}`}
                    >
                      {status.label} {statusLabel}
                    </span>

                    {week.completedMeta && (
                      <span className="text-xs font-semibold text-emerald-700">
                        {week.completedMeta}
                      </span>
                    )}
                  </div>

                  {week.completedMeta && (
                    <p className="mb-4 hidden text-xs font-semibold text-emerald-700 sm:block">
                      {week.completedMeta}
                    </p>
                  )}

                  <section
                    className={`mb-4 rounded-xl border p-3.5 ${scheduleStatusClass(
                      week.scheduleStatus,
                    )}`}
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <p className="text-xs font-black tracking-[0.1em]">
                          {labels.schedule.dateLabel}
                        </p>
                        <p className="mt-1 text-sm font-black">
                          {week.plannedDateLabel ??
                            labels.schedule.unscheduled}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <span className="inline-flex rounded-full border border-current/15 px-3 py-1 text-xs font-black">
                          {lessonDateStatusLabel}
                        </span>

                        {week.scheduleIsManual && (
                          <span className="inline-flex rounded-full border border-violet-200 bg-violet-100 px-3 py-1 text-xs font-black text-violet-800">
                            {labels.schedule.manual}
                          </span>
                        )}
                      </div>
                    </div>

                    {week.scheduleNote && (
                      <p className="mt-3 text-sm font-semibold leading-6">
                        <span className="font-black">
                          {labels.schedule.noteLabel}:
                        </span>{" "}
                        {week.scheduleNote}
                      </p>
                    )}
                  </section>

                  {canManageSchedule && (
                    <div className="mb-4">
                      <CurriculumWeekScheduleForm
                        classId={classId}
                        assignmentId={assignmentId}
                        curriculumWeekId={week.id}
                        plannedDate={week.plannedDate}
                        scheduleStatus={week.scheduleStatus}
                        adminNote={week.scheduleNote}
                        labels={{
                          title: labels.schedule.manageTitle,
                          dateLabel: labels.schedule.formDateLabel,
                          statusLabel: labels.schedule.formStatusLabel,
                          plannedStatus:
                            labels.schedule.formPlannedStatus,
                          cancelledStatus:
                            labels.schedule.formCancelledStatus,
                          unscheduledStatus:
                            labels.schedule.formUnscheduledStatus,
                          noteLabel: labels.schedule.formNoteLabel,
                          notePlaceholder:
                            labels.schedule.formNotePlaceholder,
                          sameDateHelp: labels.schedule.sameDateHelp,
                          save: labels.schedule.formSave,
                          saving: labels.schedule.formSaving,
                        }}
                      />
                    </div>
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

                    <div className="grid gap-3 border-t border-slate-200 p-4 lg:grid-cols-2">
                      <section>
                        <h3 className="text-xs font-black tracking-[0.1em] text-rose-800">
                          {labels.weeklyHadith}
                        </h3>
                        <p className="mt-2 text-sm font-semibold leading-6 text-slate-700">
                          {week.weeklyHadith ?? labels.unspecified}
                        </p>
                      </section>

                      <section>
                        <h3 className="text-xs font-black tracking-[0.1em] text-indigo-800">
                          {labels.atlasia}
                        </h3>
                        <p className="mt-2 text-sm font-semibold leading-6 text-slate-700">
                          {week.atlasiaContent}
                        </p>
                      </section>
                    </div>
                  </details>

                  <div className="mt-4 grid gap-3 lg:grid-cols-2">
                    <LessonPreparationWeekLink
                      classId={classId}
                      weekId={week.id}
                      status={week.preparationStatus}
                      labels={labels.lessonPreparation}
                    />

                    <section className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                      <p className="text-sm font-black text-emerald-950">
                        {labels.studentAssessments.title}
                      </p>
                      <p className="mt-1 text-sm font-semibold leading-6 text-emerald-900/80">
                        {labels.studentAssessments.description}
                      </p>
                      <Link
                        href={`/siniflar/${classId}/mufredat/${week.id}/degerlendirmeler`}
                        className="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-emerald-600 px-4 py-2 text-sm font-black text-white transition hover:bg-emerald-700 sm:w-auto"
                      >
                        {labels.studentAssessments.open}
                      </Link>
                    </section>
                  </div>

                  <div className="mt-4">
                    <CurriculumWeekProgressForm
                      classId={classId}
                      assignmentId={assignmentId}
                      curriculumWeekId={week.id}
                      isCompleted={week.isCompleted}
                      teacherNote={week.teacherNote}
                      completionLabel={labels.completionLabel}
                      completedHelp={labels.completedHelp}
                      plannedHelp={labels.plannedHelp}
                      noteLabel={labels.noteLabel}
                      noteToggle={labels.noteToggle}
                      notePlaceholder={labels.notePlaceholder}
                      saveLabel={labels.saveLabel}
                      savingLabel={labels.savingLabel}
                    />
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}