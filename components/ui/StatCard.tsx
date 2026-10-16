import type { ReactNode } from "react";

type StatCardTone =
  | "slate"
  | "brand"
  | "blue"
  | "emerald"
  | "red"
  | "amber"
  | "violet";

type StatCardProps = {
  title: string;
  value: ReactNode;
  description?: ReactNode;
  tone?: StatCardTone;
  icon?: ReactNode;
  className?: string;
};

const toneClasses: Record<
  StatCardTone,
  {
    eyebrow: string;
    value: string;
    background: string;
    border: string;
    accent: string;
    icon: string;
    glow: string;
  }
> = {
  slate: {
    eyebrow: "text-slate-500",
    value: "text-slate-950",
    background:
      "bg-gradient-to-br from-white to-slate-50/90",
    border: "border-slate-300",
    accent: "bg-slate-400",
    icon: "border-slate-200 bg-white text-slate-600",
    glow: "bg-slate-400/10",
  },

  brand: {
    eyebrow: "text-[#264253]",
    value: "text-[#264253]",
    background:
      "bg-gradient-to-br from-white to-[#edf4f7]",
    border: "border-[#264253]/25",
    accent: "bg-[#264253]",
    icon:
      "border-[#264253]/15 bg-white/90 text-[#264253]",
    glow: "bg-[#31596f]/12",
  },

  blue: {
    eyebrow: "text-blue-700",
    value: "text-blue-800",
    background:
      "bg-gradient-to-br from-white to-blue-50",
    border: "border-blue-300",
    accent: "bg-blue-500",
    icon:
      "border-blue-200 bg-white/90 text-blue-700",
    glow: "bg-blue-400/12",
  },

  emerald: {
    eyebrow: "text-emerald-700",
    value: "text-emerald-800",
    background:
      "bg-gradient-to-br from-white to-emerald-50",
    border: "border-emerald-300",
    accent: "bg-emerald-500",
    icon:
      "border-emerald-200 bg-white/90 text-emerald-700",
    glow: "bg-emerald-400/12",
  },

  red: {
    eyebrow: "text-red-700",
    value: "text-red-800",
    background:
      "bg-gradient-to-br from-white to-red-50",
    border: "border-red-300",
    accent: "bg-red-500",
    icon:
      "border-red-200 bg-white/90 text-red-700",
    glow: "bg-red-400/12",
  },

  amber: {
    eyebrow: "text-amber-700",
    value: "text-amber-800",
    background:
      "bg-gradient-to-br from-white to-amber-50",
    border: "border-amber-300",
    accent: "bg-amber-500",
    icon:
      "border-amber-200 bg-white/90 text-amber-700",
    glow: "bg-amber-400/12",
  },

  violet: {
    eyebrow: "text-violet-700",
    value: "text-violet-800",
    background:
      "bg-gradient-to-br from-white to-violet-50",
    border: "border-violet-300",
    accent: "bg-violet-500",
    icon:
      "border-violet-200 bg-white/90 text-violet-700",
    glow: "bg-violet-400/12",
  },
};

export default function StatCard({
  title,
  value,
  description,
  tone = "slate",
  icon,
  className = "",
}: StatCardProps) {
  const classes = toneClasses[tone];

  return (
    <article
      className={`group/stat relative flex min-w-0 flex-col overflow-hidden rounded-3xl border ${classes.border} ${classes.background} p-5 shadow-[0_16px_40px_-34px_rgba(15,23,42,0.55)] ring-1 ring-slate-200/60 transition duration-300 ease-out hover:-translate-y-1 hover:shadow-[0_24px_50px_-30px_rgba(15,23,42,0.48)] motion-reduce:transform-none motion-reduce:transition-none ${className}`}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute -right-10 -top-12 h-28 w-28 rounded-full ${classes.glow} opacity-0 blur-2xl transition duration-300 group-hover/stat:opacity-100 motion-reduce:transition-none`}
      />

      <span
        aria-hidden="true"
        className={`absolute left-5 top-0 h-1 w-12 rounded-b-full ${classes.accent} transition-all duration-300 group-hover/stat:w-16 motion-reduce:transition-none`}
      />

      <div className="relative z-10 flex items-start justify-between gap-4">
        <p
          className={`min-w-0 break-words text-xs font-black tracking-[0.14em] ${classes.eyebrow}`}
        >
          {title}
        </p>

        {icon && (
          <span
            aria-hidden="true"
            className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl border shadow-sm transition duration-300 group-hover/stat:scale-105 motion-reduce:transform-none motion-reduce:transition-none ${classes.icon}`}
          >
            {icon}
          </span>
        )}
      </div>

      <div
        className={`relative z-10 mt-4 min-w-0 break-words text-2xl font-black leading-tight tracking-[-0.025em] tabular-nums sm:text-3xl ${classes.value}`}
      >
        {value}
      </div>

      {description && (
        <div className="relative z-10 mt-2 break-words text-sm leading-6 text-slate-500">
          {description}
        </div>
      )}
    </article>
  );
}