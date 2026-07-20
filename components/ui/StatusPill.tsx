import type { ReactNode } from "react";

type StatusPillTone =
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "violet"
  | "neutral";

type StatusPillProps = {
  children: ReactNode;
  tone?: StatusPillTone;
  shine?: boolean;
  className?: string;
};

const toneClasses: Record<
  StatusPillTone,
  string
> = {
  success:
    "border-emerald-200 bg-emerald-100 text-emerald-800 ring-emerald-500/10",
  warning:
    "border-amber-200 bg-amber-100 text-amber-800 ring-amber-500/10",
  danger:
    "border-rose-200 bg-rose-100 text-rose-800 ring-rose-500/10",
  info:
    "border-sky-200 bg-sky-100 text-sky-800 ring-sky-500/10",
  violet:
    "border-violet-200 bg-violet-100 text-violet-800 ring-violet-500/10",
  neutral:
    "border-slate-200 bg-slate-100 text-slate-700 ring-slate-500/10",
};

export default function StatusPill({
  children,
  tone = "neutral",
  shine = false,
  className = "",
}: StatusPillProps) {
  const shouldShine =
    shine && tone === "success";

  return (
    <span
      className={[
        "relative inline-flex max-w-full min-w-0 items-center justify-center overflow-hidden rounded-full border px-3 py-1",
        "text-center text-xs font-black leading-4 shadow-sm ring-1",
        "whitespace-normal break-words",
        "motion-reduce:animate-none",
        toneClasses[tone],
        shouldShine
          ? "kubifo-shiny-pill"
          : "",
        className,
      ].join(" ")}
    >
      <span className="relative z-10 min-w-0 break-words">
        {children}
      </span>
    </span>
  );
}