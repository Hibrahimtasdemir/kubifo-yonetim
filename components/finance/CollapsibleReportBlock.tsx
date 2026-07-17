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
  }
> = {
  slate: {
    eyebrow: "text-slate-600",
    badge:
      "border-slate-200 bg-slate-100 text-slate-700",
    icon: "bg-slate-100 text-slate-700",
  },
  emerald: {
    eyebrow: "text-emerald-700",
    badge:
      "border-emerald-200 bg-emerald-50 text-emerald-700",
    icon: "bg-emerald-50 text-emerald-700",
  },
  red: {
    eyebrow: "text-red-700",
    badge: "border-red-200 bg-red-50 text-red-700",
    icon: "bg-red-50 text-red-700",
  },
  amber: {
    eyebrow: "text-amber-700",
    badge:
      "border-amber-200 bg-amber-50 text-amber-700",
    icon: "bg-amber-50 text-amber-700",
  },
  violet: {
    eyebrow: "text-violet-700",
    badge:
      "border-violet-200 bg-violet-50 text-violet-700",
    icon: "bg-violet-50 text-violet-700",
  },
  blue: {
    eyebrow: "text-blue-700",
    badge:
      "border-blue-200 bg-blue-50 text-blue-700",
    icon: "bg-blue-50 text-blue-700",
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
      className={`group mb-8 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm ${className}`}
    >
      <summary className="flex cursor-pointer list-none items-start justify-between gap-5 p-6">
        <div className="min-w-0">
          <p
            className={`text-sm font-black tracking-widest ${classes.eyebrow}`}
          >
            {eyebrow}
          </p>

          <h2 className="mt-2 text-2xl font-black tracking-tight text-slate-950">
            {title}
          </h2>

          {description && (
            <div className="mt-2 max-w-3xl text-sm leading-6 text-slate-500">
              {description}
            </div>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-3">
          {summaryValue !== undefined && (
            <div
              className={`hidden rounded-2xl border px-4 py-2 text-right sm:block ${classes.badge}`}
            >
              <p className="text-lg font-black">
                {summaryValue}
              </p>

              {summaryLabel && (
                <p className="mt-0.5 text-[11px] font-bold uppercase tracking-wider opacity-75">
                  {summaryLabel}
                </p>
              )}
            </div>
          )}

          <span
            aria-hidden="true"
            className={`grid h-10 w-10 place-items-center rounded-full text-xl font-black transition duration-200 group-open:rotate-45 ${classes.icon}`}
          >
            +
          </span>
        </div>
      </summary>

      <div className="border-t border-slate-200 p-6">
        {actions && (
          <div className="mb-5 flex flex-wrap justify-end gap-3">
            {actions}
          </div>
        )}

        {children}
      </div>
    </details>
  );
}