"use client";

import { useFormStatus } from "react-dom";
import { updateCurriculumWeekSchedule } from "@/app/siniflar/[id]/mufredat/actions";

type ScheduleStatus = "planned" | "cancelled" | "unscheduled";

type CurriculumWeekScheduleFormProps = {
  classId: string;
  assignmentId: string;
  curriculumWeekId: string;
  plannedDate: string | null;
  scheduleStatus: ScheduleStatus;
  adminNote: string | null;
  labels: {
    title: string;
    dateLabel: string;
    statusLabel: string;
    plannedStatus: string;
    cancelledStatus: string;
    unscheduledStatus: string;
    noteLabel: string;
    notePlaceholder: string;
    sameDateHelp: string;
    save: string;
    saving: string;
  };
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

export default function CurriculumWeekScheduleForm({
  classId,
  assignmentId,
  curriculumWeekId,
  plannedDate,
  scheduleStatus,
  adminNote,
  labels,
}: CurriculumWeekScheduleFormProps) {
  return (
    <details className="rounded-2xl border border-[#264253]/25 bg-[#edf4f7]/70 shadow-sm">
      <summary className="cursor-pointer list-none px-4 py-3 text-sm font-black text-[#264253] transition hover:bg-[#dfecef]/80 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/15">
        <span className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[#264253]/20 bg-[#264253] text-white shadow-sm">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="3" y="5" width="18" height="16" rx="2" />
                <path d="M16 3v4M8 3v4M3 10h18" />
              </svg>
            </span>
            <span>{labels.title}</span>
          </span>
          <span aria-hidden="true" className="text-xs">
            ▼
          </span>
        </span>
      </summary>

      <form
        action={updateCurriculumWeekSchedule}
        className="border-t border-[#264253]/20 bg-white/80 p-4"
      >
        <input type="hidden" name="classId" value={classId} />
        <input type="hidden" name="assignmentId" value={assignmentId} />
        <input
          type="hidden"
          name="curriculumWeekId"
          value={curriculumWeekId}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor={`schedule-date-${curriculumWeekId}`}
              className="block text-xs font-black tracking-[0.1em] text-slate-600"
            >
              {labels.dateLabel}
            </label>
            <input
              id={`schedule-date-${curriculumWeekId}`}
              name="plannedDate"
              type="date"
              defaultValue={plannedDate ?? ""}
              className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold text-slate-900 shadow-sm outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
            />
          </div>

          <div>
            <label
              htmlFor={`schedule-status-${curriculumWeekId}`}
              className="block text-xs font-black tracking-[0.1em] text-slate-600"
            >
              {labels.statusLabel}
            </label>
            <select
              id={`schedule-status-${curriculumWeekId}`}
              name="scheduleStatus"
              defaultValue={scheduleStatus}
              className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold text-slate-900 shadow-sm outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
            >
              <option value="planned">{labels.plannedStatus}</option>
              <option value="cancelled">{labels.cancelledStatus}</option>
              <option value="unscheduled">{labels.unscheduledStatus}</option>
            </select>
          </div>
        </div>

        <p className="mt-3 text-xs font-semibold leading-5 text-[#31596f]">
          {labels.sameDateHelp}
        </p>

        <div className="mt-4">
          <label
            htmlFor={`schedule-note-${curriculumWeekId}`}
            className="block text-xs font-black tracking-[0.1em] text-slate-600"
          >
            {labels.noteLabel}
          </label>
          <textarea
            id={`schedule-note-${curriculumWeekId}`}
            name="adminNote"
            defaultValue={adminNote ?? ""}
            maxLength={500}
            rows={2}
            placeholder={labels.notePlaceholder}
            className="mt-2 w-full resize-y rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm leading-6 text-slate-900 shadow-sm outline-none transition placeholder:text-slate-500 focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
          />
        </div>

        <div className="mt-4 flex justify-end">
          <SaveButton
            saveLabel={labels.save}
            savingLabel={labels.saving}
          />
        </div>
      </form>
    </details>
  );
}
