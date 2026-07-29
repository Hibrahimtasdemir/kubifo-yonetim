import Link from "next/link";
import type { LessonPreparationStatus } from "@/lib/curriculum/lesson-preparation";

type LessonPreparationWeekLinkProps = {
  classId: string;
  weekId: string;
  status: LessonPreparationStatus | null;
  labels: {
    title: string;
    description: string;
    notStarted: string;
    draft: string;
    completed: string;
    open: string;
  };
};

function statusClasses(status: LessonPreparationStatus | null) {
  if (status === "completed") {
    return "border-emerald-200 bg-emerald-100 text-emerald-800";
  }

  return "border-slate-200 bg-white text-slate-600";
}

export default function LessonPreparationWeekLink({
  classId,
  weekId,
  status,
  labels,
}: LessonPreparationWeekLinkProps) {
  const statusLabel =
    status === "completed"
      ? labels.completed
      : status === "draft"
        ? labels.draft
        : labels.notStarted;

  return (
    <Link
      href={`/siniflar/${classId}/mufredat/${weekId}/ders-hazirligi`}
      className="group flex min-h-14 w-full items-center justify-between gap-4 rounded-2xl border border-violet-200 bg-violet-50 px-4 py-3 text-left transition hover:border-violet-300 hover:bg-violet-100"
    >
      <span className="min-w-0">
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-black text-violet-950">
            {labels.title}
          </span>
          <span
            className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-black ${statusClasses(
              status,
            )}`}
          >
            {statusLabel}
          </span>
        </span>
        <span className="mt-1 block text-xs font-semibold leading-5 text-violet-700">
          {labels.description}
        </span>
      </span>

      <span className="flex shrink-0 items-center gap-2 text-sm font-black text-violet-700">
        <span className="hidden sm:inline">{labels.open}</span>
        <span
          aria-hidden="true"
          className="text-lg transition group-hover:translate-x-0.5"
        >
          →
        </span>
      </span>
    </Link>
  );
}
