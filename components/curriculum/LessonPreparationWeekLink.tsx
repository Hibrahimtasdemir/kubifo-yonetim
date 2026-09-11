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
    return "border-emerald-300 bg-emerald-50 text-emerald-800";
  }

  if (status === "draft") {
    return "border-amber-300 bg-amber-50 text-amber-800";
  }

  return "border-slate-300 bg-white text-slate-600";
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
      className="group flex min-h-20 w-full items-center gap-4 rounded-2xl border border-[#264253]/25 bg-[#edf4f7] px-4 py-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-[#264253]/40 hover:bg-[#dfecef] hover:shadow-md focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/15 motion-reduce:transform-none motion-reduce:transition-none"
    >
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-[#264253]/20 bg-[#264253] text-white shadow-sm">
        <svg
          width="21"
          height="21"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M9 4h6" />
          <path d="M9 2h6v4H9z" />
          <path d="M6 4H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-1" />
          <path d="m8 13 2 2 5-5" />
        </svg>
      </span>

      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-black text-slate-950">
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
        <span className="mt-1 block text-xs font-semibold leading-5 text-[#31596f]">
          {labels.description}
        </span>
      </span>

      <span className="flex shrink-0 items-center gap-2 text-sm font-black text-[#264253]">
        <span className="hidden sm:inline">{labels.open}</span>
        <span
          aria-hidden="true"
          className="text-lg transition-transform group-hover:translate-x-1 motion-reduce:transform-none"
        >
          →
        </span>
      </span>
    </Link>
  );
}
