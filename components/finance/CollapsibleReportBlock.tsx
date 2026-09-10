import type { ReactNode } from "react";

type ReportTone =
  | "slate"
  | "emerald"
  | "red"
  | "amber"
  | "violet"
  | "blue";

type CollapsibleReportBlockProps = {
  eyebrow: string;
  title: ReactNode;
  description?: ReactNode;
  summaryValue?: ReactNode;
  summaryLabel?: string;
  tone?: ReportTone;
  defaultOpen?: boolean;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
};

const toneClasses: Record<
  ReportTone,
  {
    eyebrow: string;
    badge: string;
    icon: string;
    accent: string;
  }
> = {
  slate: {
    eyebrow: "text-slate-600",
    badge:
      "border-slate-300 bg-slate-100 text-slate-700",
    icon: "border border-slate-300 bg-slate-100 text-slate-700",
    accent: "bg-slate-400",
  },
  emerald: {
    eyebrow: "text-emerald-700",
    badge:
      "border-emerald-300 bg-emerald-50 text-emerald-700",
    icon:
      "border border-emerald-300 bg-emerald-50 text-emerald-700",
    accent: "bg-emerald-500",
  },
  red: {
    eyebrow: "text-red-700",
    badge:
      "border-red-300 bg-red-50 text-red-700",
    icon:
      "border border-red-300 bg-red-50 text-red-700",
    accent: "bg-red-500",
  },
  amber: {
    eyebrow: "text-amber-700",
    badge:
      "border-amber-300 bg-amber-50 text-amber-700",
    icon:
      "border border-amber-300 bg-amber-50 text-amber-700",
    accent: "bg-amber-500",
  },
  violet: {
    eyebrow: "text-violet-700",
    badge:
      "border-violet-300 bg-violet-50 text-violet-700",
    icon:
      "border border-violet-300 bg-violet-50 text-violet-700",
    accent: "bg-violet-500",
  },
  blue: {
    eyebrow: "text-blue-700",
    badge:
      "border-blue-300 bg-blue-50 text-blue-700",
    icon:
      "border border-blue-300 bg-blue-50 text-blue-700",
    accent: "bg-blue-500",
  },
};

export default function CollapsibleReportBlock({
  eyebrow,
  title,
  description,
  summaryValue,
  summaryLabel,
  tone = "slate",
  defaultOpen = false,
  actions,
  children,
  className = "",
}: CollapsibleReportBlockProps) {
  const classes = toneClasses[tone];

  return (
    <details
      open={defaultOpen}
      className={`group relative min-w-0 overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-sm transition hover:border-slate-400 ${className}`}
    >
      <span
        aria-hidden="true"
        className={`absolute inset-x-0 top-0 h-1 ${classes.accent}`}
      />

      <summary className="grid cursor-pointer list-none gap-4 p-4 pt-5 outline-none transition hover:bg-slate-50/70 focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-[#264253]/10 sm:p-5 sm:pt-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start [&::-webkit-details-marker]:hidden">
        <div className="min-w-0">
          <p
            className={`break-words text-xs font-black tracking-[0.14em] sm:text-sm ${classes.eyebrow}`}
          >
            {eyebrow}
          </p>

          <div
            role="heading"
            aria-level={2}
            className="mt-2 min-w-0 break-words text-xl font-black leading-tight tracking-tight text-slate-950 sm:text-2xl"
          >
            {title}
          </div>

          {description && (
            <div className="mt-2 max-w-4xl break-words text-sm leading-6 text-slate-500">
              {description}
            </div>
          )}
        </div>

        <div className="flex min-w-0 items-center justify-between gap-3 lg:justify-end">
          {summaryValue !== undefined && (
            <div
              className={`min-w-0 max-w-full rounded-xl border px-3 py-2 text-left shadow-sm sm:px-4 lg:text-right ${classes.badge}`}
            >
              <p className="break-words text-base font-black leading-5 tabular-nums sm:text-lg">
                {summaryValue}
              </p>

              {summaryLabel && (
                <p className="mt-1 break-words text-[10px] font-bold uppercase tracking-[0.1em] opacity-75 sm:text-[11px]">
                  {summaryLabel}
                </p>
              )}
            </div>
          )}

          <span
            aria-hidden="true"
            className={`grid h-10 w-10 shrink-0 place-items-center rounded-full text-xl font-black shadow-sm transition duration-200 group-open:rotate-45 motion-reduce:transition-none ${classes.icon}`}
          >
            +
          </span>
        </div>
      </summary>

      <div className="min-w-0 border-t border-slate-300 p-4 sm:p-5">
        {actions && (
          <div className="mb-4 flex min-w-0 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end [&>*]:w-full sm:[&>*]:w-auto">
            {actions}
          </div>
        )}

        <div className="min-w-0">{children}</div>
      </div>
    </details>
  );
}
