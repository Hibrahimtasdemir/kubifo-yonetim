"use client";

import { useState } from "react";

type SubjectArea = "itikat" | "siyer" | "ahlak" | "ibadet";
type AssessmentStatus = "developing" | "achieved" | "review_needed";

type HistorySubject = {
  id: string;
  subjectArea: SubjectArea;
  topic: string;
  status: AssessmentStatus;
  teacherNote: string | null;
  assessedByName: string;
  assessedAtLabel: string;
};

type HistoryGroup = {
  key: string;
  weekNumber: number;
  className: string;
  curriculumTitle: string;
  academicYear: string;
  latestAssessedAtLabel: string;
  subjects: HistorySubject[];
};

type StudentProgressHistoryAccordionProps = {
  groups: HistoryGroup[];
  initialOpenKey: string | null;
  labels: {
    week: string;
    assessmentCount: string;
    open: string;
    close: string;
    subjects: Record<SubjectArea, string>;
    statuses: {
      developing: string;
      achieved: string;
      reviewNeeded: string;
    };
    topic: string;
    teacherNote: string;
    noTeacherNote: string;
    assessedBy: string;
    assessedAt: string;
  };
};

function statusClassName(status: AssessmentStatus) {
  if (status === "achieved") {
    return "border-emerald-200 bg-emerald-100 text-emerald-800";
  }

  if (status === "developing") {
    return "border-sky-200 bg-sky-100 text-sky-800";
  }

  return "border-amber-200 bg-amber-100 text-amber-800";
}

function subjectCardClassName(status: AssessmentStatus) {
  if (status === "achieved") {
    return "border-emerald-200 bg-emerald-50/70";
  }

  if (status === "developing") {
    return "border-sky-200 bg-sky-50/70";
  }

  return "border-amber-200 bg-amber-50/70";
}

export default function StudentProgressHistoryAccordion({
  groups,
  initialOpenKey,
  labels,
}: StudentProgressHistoryAccordionProps) {
  const [openKey, setOpenKey] = useState<string | null>(initialOpenKey);

  function statusLabel(status: AssessmentStatus) {
    if (status === "achieved") {
      return labels.statuses.achieved;
    }

    if (status === "developing") {
      return labels.statuses.developing;
    }

    return labels.statuses.reviewNeeded;
  }

  return (
    <div className="space-y-3">
      {groups.map((group) => {
        const open = group.key === openKey;
        const achievedCount = group.subjects.filter(
          (subject) => subject.status === "achieved",
        ).length;
        const developingCount = group.subjects.filter(
          (subject) => subject.status === "developing",
        ).length;
        const reviewNeededCount = group.subjects.filter(
          (subject) => subject.status === "review_needed",
        ).length;

        return (
          <article
            key={group.key}
            className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
          >
            <button
              type="button"
              onClick={() => setOpenKey(open ? null : group.key)}
              aria-expanded={open}
              aria-controls={`history-group-${group.key}`}
              className="flex min-h-[78px] w-full items-center gap-3 px-4 py-4 text-left transition hover:bg-slate-50 sm:px-5"
            >
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#264253] text-sm font-black text-white">
                {group.weekNumber}
              </span>

              <span className="min-w-0 flex-1">
                <span className="block text-xs font-black tracking-[0.1em] text-slate-500">
                  {labels.week.replace(
                    "{number}",
                    String(group.weekNumber),
                  )}
                </span>
                <span className="mt-1 block break-words text-sm font-black text-slate-950 sm:text-base">
                  {group.className} · {group.academicYear}
                </span>
                <span className="mt-1 block break-words text-xs font-semibold text-slate-500">
                  {group.curriculumTitle} · {group.latestAssessedAtLabel}
                </span>
              </span>

              <span className="hidden flex-wrap justify-end gap-1.5 lg:flex">
                {achievedCount > 0 && (
                  <span className="rounded-full border border-emerald-200 bg-emerald-100 px-2.5 py-1 text-[11px] font-black text-emerald-800">
                    {labels.statuses.achieved}: {achievedCount}
                  </span>
                )}
                {developingCount > 0 && (
                  <span className="rounded-full border border-sky-200 bg-sky-100 px-2.5 py-1 text-[11px] font-black text-sky-800">
                    {labels.statuses.developing}: {developingCount}
                  </span>
                )}
                {reviewNeededCount > 0 && (
                  <span className="rounded-full border border-amber-200 bg-amber-100 px-2.5 py-1 text-[11px] font-black text-amber-800">
                    {labels.statuses.reviewNeeded}: {reviewNeededCount}
                  </span>
                )}
              </span>

              <span
                aria-hidden="true"
                className={`shrink-0 text-sm font-black text-slate-500 transition ${
                  open ? "rotate-180" : ""
                }`}
              >
                ▼
              </span>

              <span className="sr-only">
                {open ? labels.close : labels.open}
              </span>
            </button>

            {open && (
              <div
                id={`history-group-${group.key}`}
                className="border-t border-slate-200 bg-slate-50 p-4 sm:p-5"
              >
                <div className="mb-4 flex flex-wrap gap-2 lg:hidden">
                  <span className="rounded-full bg-slate-200 px-3 py-1 text-xs font-black text-slate-700">
                    {labels.assessmentCount.replace(
                      "{count}",
                      String(group.subjects.length),
                    )}
                  </span>
                  {achievedCount > 0 && (
                    <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-black text-emerald-800">
                      {labels.statuses.achieved}: {achievedCount}
                    </span>
                  )}
                  {developingCount > 0 && (
                    <span className="rounded-full bg-sky-100 px-3 py-1 text-xs font-black text-sky-800">
                      {labels.statuses.developing}: {developingCount}
                    </span>
                  )}
                  {reviewNeededCount > 0 && (
                    <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-black text-amber-800">
                      {labels.statuses.reviewNeeded}: {reviewNeededCount}
                    </span>
                  )}
                </div>

                <div className="grid gap-3 lg:grid-cols-2">
                  {group.subjects.map((subject) => (
                    <section
                      key={subject.id}
                      className={`rounded-2xl border p-4 ${subjectCardClassName(
                        subject.status,
                      )}`}
                    >
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                        <h3 className="text-xs font-black tracking-[0.1em] text-slate-700">
                          {labels.subjects[subject.subjectArea]}
                        </h3>

                        <span
                          className={`inline-flex w-fit rounded-full border px-3 py-1 text-xs font-black ${statusClassName(
                            subject.status,
                          )}`}
                        >
                          {statusLabel(subject.status)}
                        </span>
                      </div>

                      <div className="mt-4">
                        <p className="text-xs font-black tracking-[0.1em] text-slate-500">
                          {labels.topic}
                        </p>
                        <p className="mt-2 whitespace-pre-line text-sm font-semibold leading-6 text-slate-800">
                          {subject.topic}
                        </p>
                      </div>

                      <div className="mt-4 rounded-xl border border-white/80 bg-white/80 p-3">
                        <p className="text-xs font-black tracking-[0.1em] text-slate-500">
                          {labels.teacherNote}
                        </p>
                        <p className="mt-2 whitespace-pre-line text-sm font-semibold leading-6 text-slate-700">
                          {subject.teacherNote || labels.noTeacherNote}
                        </p>
                      </div>

                      <dl className="mt-4 grid gap-3 text-xs sm:grid-cols-2">
                        <div>
                          <dt className="font-black text-slate-500">
                            {labels.assessedBy}
                          </dt>
                          <dd className="mt-1 break-words font-bold text-slate-800">
                            {subject.assessedByName}
                          </dd>
                        </div>

                        <div>
                          <dt className="font-black text-slate-500">
                            {labels.assessedAt}
                          </dt>
                          <dd className="mt-1 font-bold text-slate-800">
                            {subject.assessedAtLabel}
                          </dd>
                        </div>
                      </dl>
                    </section>
                  ))}
                </div>
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}