"use client";

import { useRef } from "react";
import { useFormStatus } from "react-dom";
import { saveCurriculumWeekProgress } from "@/app/siniflar/[id]/mufredat/actions";

type CurriculumWeekProgressFormProps = {
  classId: string;
  assignmentId: string;
  curriculumWeekId: string;
  isCompleted: boolean;
  teacherNote: string | null;
  completionLabel: string;
  completedHelp: string;
  plannedHelp: string;
  noteLabel: string;
  noteToggle: string;
  notePlaceholder: string;
  saveLabel: string;
  savingLabel: string;
};

function SaveButton({
  saveLabel,
  savingLabel,
}: {
  saveLabel: string;
  savingLabel: string;
}) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-gradient-to-r from-[#264253] to-[#31596f] px-5 py-2.5 text-sm font-black text-white shadow-sm shadow-[#264253]/20 transition hover:from-[#1d3542] hover:to-[#264253] hover:shadow-md focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/20 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
    >
      {pending ? savingLabel : saveLabel}
    </button>
  );
}

export default function CurriculumWeekProgressForm({
  classId,
  assignmentId,
  curriculumWeekId,
  isCompleted,
  teacherNote,
  completionLabel,
  completedHelp,
  plannedHelp,
  noteLabel,
  noteToggle,
  notePlaceholder,
  saveLabel,
  savingLabel,
}: CurriculumWeekProgressFormProps) {
  const formRef = useRef<HTMLFormElement | null>(null);

  return (
    <form
      ref={formRef}
      action={saveCurriculumWeekProgress}
      className="rounded-2xl border border-slate-300 bg-slate-50/80 p-3.5 shadow-sm sm:p-4"
    >
      <input type="hidden" name="classId" value={classId} />
      <input type="hidden" name="assignmentId" value={assignmentId} />
      <input
        type="hidden"
        name="curriculumWeekId"
        value={curriculumWeekId}
      />

      <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-300 bg-white p-3.5 shadow-sm transition hover:border-emerald-400 hover:bg-emerald-50/50 focus-within:ring-4 focus-within:ring-[#264253]/10">
        <input
          type="checkbox"
          name="completed"
          value="1"
          defaultChecked={isCompleted}
          onChange={() => formRef.current?.requestSubmit()}
          className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer rounded border-slate-400 text-emerald-600 focus:ring-emerald-500"
        />

        <span className="min-w-0">
          <span className="block text-sm font-black text-slate-950">
            {completionLabel}
          </span>
          <span className="mt-1 block text-xs font-semibold leading-5 text-slate-500">
            {isCompleted ? completedHelp : plannedHelp}
          </span>
        </span>
      </label>

      <details
        className="mt-3 rounded-xl border border-slate-300 bg-white shadow-sm"
        open={Boolean(teacherNote)}
      >
        <summary className="cursor-pointer list-none px-4 py-3 text-sm font-black text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/10">
          <span className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2">
              <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M4 4h16v16H4z" />
                <path d="M8 8h8M8 12h8M8 16h5" />
              </svg>
              <span>{noteToggle}</span>
            </span>
            <span aria-hidden="true" className="text-xs">
              ▼
            </span>
          </span>
        </summary>

        <div className="border-t border-slate-300 p-4">
          <label
            htmlFor={`teacher-note-${curriculumWeekId}`}
            className="block text-xs font-black tracking-[0.1em] text-slate-500"
          >
            {noteLabel}
          </label>

          <textarea
            id={`teacher-note-${curriculumWeekId}`}
            name="teacherNote"
            defaultValue={teacherNote ?? ""}
            maxLength={1000}
            rows={3}
            placeholder={notePlaceholder}
            className="mt-2 w-full resize-y rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm leading-6 text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
          />

          <div className="mt-3 flex justify-end">
            <SaveButton saveLabel={saveLabel} savingLabel={savingLabel} />
          </div>
        </div>
      </details>
    </form>
  );
}
