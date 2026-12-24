"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useFormStatus } from "react-dom";
import { saveStudentCurriculumAssessments } from "@/app/siniflar/[id]/mufredat/[weekId]/degerlendirmeler/actions";

type SubjectArea = "itikat" | "siyer" | "ahlak" | "ibadet";
type AssessmentStatus = "" | "developing" | "achieved" | "review_needed";

type StudentItem = {
  id: string;
  fullName: string;
};

type InitialAssessment = {
  studentId: string;
  subjectArea: SubjectArea;
  status: Exclude<AssessmentStatus, "">;
  teacherNote: string;
};

type AssessmentValue = {
  status: AssessmentStatus;
  teacherNote: string;
};

type AssessmentState = Record<string, AssessmentValue>;

type StudentAssessmentGridProps = {
  classId: string;
  assignmentId: string;
  weekId: string;
  students: StudentItem[];
  initialStudentId?: string;
  initialAssessments: InitialAssessment[];
  labels: {
    showAllStudents: string;
    subjects: Record<SubjectArea, string>;
    statuses: {
      notAssessed: string;
      developing: string;
      achieved: string;
      reviewNeeded: string;
    };
    searchLabel: string;
    searchPlaceholder: string;
    shown: string;
    subjectProgress: string;
    bulkTitle: string;
    bulkPlaceholder: string;
    bulkApply: string;
    bulkClear: string;
    noteAdd: string;
    noteEdit: string;
    noteLabel: string;
    notePlaceholder: string;
    noteHelp: string;
    selectStatusForNote: string;
    noSearchResult: string;
    openHistory: string;
    save: string;
    saving: string;
    unsavedNotice: string;
  };
};

const SUBJECT_AREAS: SubjectArea[] = ["itikat", "siyer", "ahlak", "ibadet"];

function stateKey(studentId: string, subjectArea: SubjectArea) {
  return `${studentId}:${subjectArea}`;
}

function createInitialState(
  students: StudentItem[],
  initialAssessments: InitialAssessment[],
) {
  const state: AssessmentState = {};

  for (const student of students) {
    for (const subjectArea of SUBJECT_AREAS) {
      state[stateKey(student.id, subjectArea)] = {
        status: "",
        teacherNote: "",
      };
    }
  }

  for (const assessment of initialAssessments) {
    state[stateKey(assessment.studentId, assessment.subjectArea)] = {
      status: assessment.status,
      teacherNote: assessment.teacherNote,
    };
  }

  return state;
}

function SaveButton({ labels }: { labels: { save: string; saving: string } }) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-violet-600 px-5 py-3 text-sm font-black text-white transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
    >
      {pending ? labels.saving : labels.save}
    </button>
  );
}

export default function StudentAssessmentGrid({
  classId,
  assignmentId,
  weekId,
  students,
  initialStudentId,
  initialAssessments,
  labels,
}: StudentAssessmentGridProps) {
  const [activeSubject, setActiveSubject] = useState<SubjectArea>("itikat");
  const [searchTerm, setSearchTerm] = useState("");
  const [focusedStudentId, setFocusedStudentId] = useState<string | null>(
    () =>
      initialStudentId &&
      students.some((student) => student.id === initialStudentId)
        ? initialStudentId
        : null,
  );
  const [bulkStatus, setBulkStatus] = useState<AssessmentStatus>("");
  const [assessments, setAssessments] = useState<AssessmentState>(() =>
    createInitialState(students, initialAssessments),
  );

  const normalizedSearchTerm = searchTerm.trim().toLocaleLowerCase();

  const visibleStudents = useMemo(() => {
    if (focusedStudentId) {
      return students.filter((student) => student.id === focusedStudentId);
    }

    if (!normalizedSearchTerm) {
      return students;
    }

    return students.filter((student) =>
      student.fullName.toLocaleLowerCase().includes(normalizedSearchTerm),
    );
  }, [focusedStudentId, normalizedSearchTerm, students]);

  const payload = useMemo(
    () =>
      students.flatMap((student) =>
        SUBJECT_AREAS.map((subjectArea) => {
          const value = assessments[stateKey(student.id, subjectArea)] ?? {
            status: "" as const,
            teacherNote: "",
          };

          return {
            studentId: student.id,
            subjectArea,
            status: value.status,
            teacherNote: value.teacherNote.trim(),
          };
        }),
      ),
    [assessments, students],
  );

  const assessedCount = students.filter((student) => {
    const value = assessments[stateKey(student.id, activeSubject)];

    return Boolean(value?.status);
  }).length;

  function updateAssessment(
    studentId: string,
    subjectArea: SubjectArea,
    patch: Partial<AssessmentValue>,
  ) {
    const key = stateKey(studentId, subjectArea);

    setAssessments((current) => ({
      ...current,
      [key]: {
        status: current[key]?.status ?? "",
        teacherNote: current[key]?.teacherNote ?? "",
        ...patch,
      },
    }));
  }

  function applyBulkStatus() {
    if (!bulkStatus) {
      return;
    }

    setAssessments((current) => {
      const next = { ...current };

      for (const student of visibleStudents) {
        const key = stateKey(student.id, activeSubject);

        next[key] = {
          status: bulkStatus,
          teacherNote: current[key]?.teacherNote ?? "",
        };
      }

      return next;
    });
  }

  function clearVisibleAssessments() {
    setAssessments((current) => {
      const next = { ...current };

      for (const student of visibleStudents) {
        const key = stateKey(student.id, activeSubject);

        next[key] = {
          status: "",
          teacherNote: "",
        };
      }

      return next;
    });
  }

  return (
    <form action={saveStudentCurriculumAssessments} className="space-y-5">
      <input type="hidden" name="classId" value={classId} />
      <input type="hidden" name="assignmentId" value={assignmentId} />
      <input type="hidden" name="weekId" value={weekId} />
      <input
        type="hidden"
        name="assessmentPayload"
        value={JSON.stringify(payload)}
      />

      {focusedStudentId && (
        <div
          data-testid="focused-assessment-student"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-teal-200 bg-teal-50 p-4"
        >
          <p className="text-sm font-bold text-teal-950">
            {students.find((student) => student.id === focusedStudentId)?.fullName}
          </p>
          <button
            type="button"
            onClick={() => {
              setFocusedStudentId(null);
              setSearchTerm("");
            }}
            className="min-h-11 rounded-lg border border-teal-300 bg-white px-4 py-2 text-sm font-bold text-teal-900 hover:bg-teal-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
          >
            {labels.showAllStudents}
          </button>
        </div>
      )}

      <div
        className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-2 sm:grid-cols-4"
        role="tablist"
        aria-label={labels.bulkTitle}
      >
        {SUBJECT_AREAS.map((subjectArea) => {
          const active = activeSubject === subjectArea;

          return (
            <button
              key={subjectArea}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveSubject(subjectArea)}
              className={`min-h-11 rounded-xl px-3 py-2 text-sm font-black transition ${
                active
                  ? "bg-[#264253] text-white shadow-sm"
                  : "bg-white text-slate-700 hover:bg-slate-100"
              }`}
            >
              {labels.subjects[subjectArea]}
            </button>
          );
        })}
      </div>

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        <label className="block min-w-0">
          <span className="text-sm font-black text-slate-700">
            {labels.searchLabel}
          </span>
          <input
            type="search"
            value={searchTerm}
            onChange={(event) => {
              setFocusedStudentId(null);
              setSearchTerm(event.target.value);
            }}
            placeholder={labels.searchPlaceholder}
            className="mt-2 min-h-12 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-900 outline-none transition focus:border-[#264253] focus:ring-2 focus:ring-[#264253]/10"
          />
        </label>

        <div className="flex flex-wrap gap-2 text-xs font-black text-slate-600 lg:justify-end">
          <span className="rounded-full bg-slate-100 px-3 py-2">
            {labels.shown.replace("{count}", String(visibleStudents.length))}
          </span>
          <span className="rounded-full bg-violet-100 px-3 py-2 text-violet-800">
            {labels.subjectProgress
              .replace("{assessed}", String(assessedCount))
              .replace("{total}", String(students.length))}
          </span>
        </div>
      </div>

      <section className="rounded-2xl border border-violet-200 bg-violet-50 p-4">
        <p className="text-sm font-black text-violet-950">{labels.bulkTitle}</p>

        <div className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
          <select
            value={bulkStatus}
            onChange={(event) =>
              setBulkStatus(event.target.value as AssessmentStatus)
            }
            className="min-h-11 rounded-xl border border-violet-200 bg-white px-4 py-2 text-sm font-bold text-slate-800 outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/10"
          >
            <option value="">{labels.bulkPlaceholder}</option>
            <option value="developing">{labels.statuses.developing}</option>
            <option value="achieved">{labels.statuses.achieved}</option>
            <option value="review_needed">
              {labels.statuses.reviewNeeded}
            </option>
          </select>

          <button
            type="button"
            disabled={!bulkStatus || visibleStudents.length === 0}
            onClick={applyBulkStatus}
            className="min-h-11 rounded-xl bg-violet-600 px-4 py-2 text-sm font-black text-white transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {labels.bulkApply}
          </button>

          <button
            type="button"
            disabled={visibleStudents.length === 0}
            onClick={clearVisibleAssessments}
            className="min-h-11 rounded-xl border border-violet-200 bg-white px-4 py-2 text-sm font-black text-violet-800 transition hover:bg-violet-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {labels.bulkClear}
          </button>
        </div>
      </section>

      <div className="max-h-[720px] space-y-3 overflow-y-auto rounded-2xl border border-slate-200 bg-slate-50 p-3 sm:p-4">
        {visibleStudents.length > 0 ? (
          visibleStudents.map((student, index) => {
            const key = stateKey(student.id, activeSubject);
            const value = assessments[key] ?? {
              status: "" as const,
              teacherNote: "",
            };
            const hasNote = value.teacherNote.trim().length > 0;

            return (
              <article
                key={student.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(220px,300px)] lg:items-center">
                  <div className="min-w-0">
                    <p className="text-xs font-black tracking-[0.1em] text-slate-500">
                      {String(index + 1).padStart(2, "0")}
                    </p>
                    <div className="mt-1 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                      <p className="break-words text-base font-black text-slate-950">
                        {student.fullName}
                      </p>

                      <Link
                        href={`/ogrenciler/${student.id}/gelisim`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex w-fit shrink-0 items-center text-xs font-black text-violet-700 hover:underline"
                      >
                        {labels.openHistory}
                      </Link>
                    </div>
                  </div>

                  <label className="block">
                    <span className="sr-only">
                      {student.fullName} · {labels.subjects[activeSubject]}
                    </span>
                    <select
                      value={value.status}
                      onChange={(event) => {
                        const nextStatus = event.target
                          .value as AssessmentStatus;

                        updateAssessment(student.id, activeSubject, {
                          status: nextStatus,
                          ...(nextStatus ? {} : { teacherNote: "" }),
                        });
                      }}
                      className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-800 outline-none transition focus:border-[#264253] focus:ring-2 focus:ring-[#264253]/10"
                    >
                      <option value="">{labels.statuses.notAssessed}</option>
                      <option value="developing">
                        {labels.statuses.developing}
                      </option>
                      <option value="achieved">
                        {labels.statuses.achieved}
                      </option>
                      <option value="review_needed">
                        {labels.statuses.reviewNeeded}
                      </option>
                    </select>
                  </label>
                </div>

                {value.status ? (
                  <details className="mt-3 rounded-xl border border-slate-200 bg-slate-50">
                    <summary className="cursor-pointer list-none px-4 py-3 text-sm font-black text-slate-700 transition hover:bg-slate-100">
                      <span className="flex items-center justify-between gap-3">
                        <span>{hasNote ? labels.noteEdit : labels.noteAdd}</span>
                        <span
                          aria-hidden="true"
                          className="text-xs text-slate-500"
                        >
                          ▼
                        </span>
                      </span>
                    </summary>

                    <div className="border-t border-slate-200 p-4">
                      <label className="block">
                        <span className="text-xs font-black tracking-[0.1em] text-slate-500">
                          {labels.noteLabel}
                        </span>
                        <textarea
                          value={value.teacherNote}
                          onChange={(event) =>
                            updateAssessment(student.id, activeSubject, {
                              teacherNote: event.target.value,
                            })
                          }
                          maxLength={1000}
                          rows={3}
                          placeholder={labels.notePlaceholder}
                          className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold leading-6 text-slate-800 outline-none transition focus:border-[#264253] focus:ring-2 focus:ring-[#264253]/10"
                        />
                      </label>

                      <div className="mt-2 flex flex-col gap-1 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
                        <span>{labels.noteHelp}</span>
                        <span>{value.teacherNote.length}/1000</span>
                      </div>
                    </div>
                  </details>
                ) : (
                  <p className="mt-3 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-3 text-xs font-semibold text-slate-500">
                    {labels.selectStatusForNote}
                  </p>
                )}
              </article>
            );
          })
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm font-semibold text-slate-500">
            {labels.noSearchResult}
          </div>
        )}
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm font-semibold leading-6 text-amber-900">
          {labels.unsavedNotice}
        </p>

        <SaveButton labels={{ save: labels.save, saving: labels.saving }} />
      </div>
    </form>
  );
}