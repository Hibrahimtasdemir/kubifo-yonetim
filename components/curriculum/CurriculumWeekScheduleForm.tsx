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
      className="inline-flex min-h-10 w-full items-center justify-center rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-black text-white transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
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
    <details className="rounded-xl border border-violet-200 bg-violet-50/60">
      <summary className="cursor-pointer list-none px-4 py-3 text-sm font-black text-violet-800 transition hover:bg-violet-100/70">
        <span className="flex items-center justify-between gap-3">
          <span>{labels.title}</span>
          <span aria-hidden="true" className="text-xs">
            ▼
          </span>
        </span>
      </summary>

      <form
        action={updateCurriculumWeekSchedule}
        className="border-t border-violet-200 p-4"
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
              className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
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
              className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
            >
              <option value="planned">{labels.plannedStatus}</option>
              <option value="cancelled">{labels.cancelledStatus}</option>
              <option value="unscheduled">{labels.unscheduledStatus}</option>
            </select>
          </div>
        </div>

        <p className="mt-3 text-xs font-semibold leading-5 text-violet-800/80">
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
            className="mt-2 w-full resize-y rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm leading-6 text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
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