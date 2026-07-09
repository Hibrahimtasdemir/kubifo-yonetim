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
  }
> = {
  slate: {
    eyebrow: "text-slate-500",
    value: "text-slate-950",
    background: "bg-white",
  },
  brand: {
    eyebrow: "text-[#264253]",
    value: "text-[#264253]",
    background: "bg-white",
  },
  blue: {
    eyebrow: "text-blue-700",
    value: "text-blue-800",
    background: "bg-blue-50",
  },
  emerald: {
    eyebrow: "text-emerald-700",
    value: "text-emerald-800",
    background: "bg-emerald-50",
  },
  red: {
    eyebrow: "text-red-700",
    value: "text-red-800",
    background: "bg-red-50",
  },
  amber: {
    eyebrow: "text-amber-700",
    value: "text-amber-800",
    background: "bg-amber-50",
  },
  violet: {
    eyebrow: "text-violet-700",
    value: "text-violet-800",
    background: "bg-violet-50",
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
      className={`rounded-3xl ${classes.background} p-6 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md ${className}`}
    >
      <p className={`text-sm font-black tracking-widest ${classes.eyebrow}`}>
        {title}
      </p>

      <p className={`mt-4 text-4xl font-black tracking-tight ${classes.value}`}>
        {value}
      </p>

      {description && (
        <p className="mt-3 text-sm leading-6 text-slate-500">
          {description}
        </p>
      )}
    </article>
  );
}