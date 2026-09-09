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
  }
> = {
  slate: {
    eyebrow: "text-slate-500",
    value: "text-slate-950",
    background: "bg-gradient-to-br from-white to-slate-50/90",
    border: "border-slate-300",
    accent: "bg-slate-400",
  },
  brand: {
    eyebrow: "text-[#264253]",
    value: "text-[#264253]",
    background: "bg-gradient-to-br from-white to-[#edf4f7]",
    border: "border-[#264253]/25",
    accent: "bg-[#264253]",
  },
  blue: {
    eyebrow: "text-blue-700",
    value: "text-blue-800",
    background: "bg-gradient-to-br from-white to-blue-50",
    border: "border-blue-300",
    accent: "bg-blue-500",
  },
  emerald: {
    eyebrow: "text-emerald-700",
    value: "text-emerald-800",
    background: "bg-gradient-to-br from-white to-emerald-50",
    border: "border-emerald-300",
    accent: "bg-emerald-500",
  },
  red: {
    eyebrow: "text-red-700",
    value: "text-red-800",
    background: "bg-gradient-to-br from-white to-red-50",
    border: "border-red-300",
    accent: "bg-red-500",
  },
  amber: {
    eyebrow: "text-amber-700",
    value: "text-amber-800",
    background: "bg-gradient-to-br from-white to-amber-50",
    border: "border-amber-300",
    accent: "bg-amber-500",
  },
  violet: {
    eyebrow: "text-violet-700",
    value: "text-violet-800",
    background: "bg-gradient-to-br from-white to-violet-50",
    border: "border-violet-300",
    accent: "bg-violet-500",
  },
};

export default function StatCard({
  title,
  value,
  description,
  tone = "slate",
  className = "",
}: StatCardProps) {
  const classes = toneClasses[tone];

  return (
    <article
      className={`group/stat relative flex min-w-0 flex-col overflow-hidden rounded-3xl border ${classes.border} ${classes.background} p-5 shadow-[0_18px_45px_-36px_rgba(15,23,42,0.6)] ring-1 ring-slate-200/70 transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_22px_48px_-34px_rgba(15,23,42,0.5)] motion-reduce:transform-none motion-reduce:transition-none ${className}`}
    >
      <span
        aria-hidden="true"
        className={`absolute left-5 top-0 h-1 w-12 rounded-b-full ${classes.accent}`}
      />

      <p
        className={`break-words text-xs font-black tracking-[0.14em] ${classes.eyebrow}`}
      >
        {title}
      </p>

      <div
        className={`mt-4 min-w-0 break-words text-2xl font-black leading-tight tracking-[-0.025em] tabular-nums sm:text-3xl ${classes.value}`}
      >
        {value}
      </div>

      {description && (
        <div className="mt-2 break-words text-sm leading-6 text-slate-500">
          {description}
        </div>
      )}
    </article>
  );
}
