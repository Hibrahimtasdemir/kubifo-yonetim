import type { ReactNode } from "react";

type PageHeaderProps = {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
};

export default function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  className = "",
}: PageHeaderProps) {
  return (
    <header
      className={`mb-8 flex flex-col gap-6 rounded-3xl bg-white p-7 shadow-sm md:flex-row md:items-center md:justify-between ${className}`}
    >
      <div className="min-w-0">
        {eyebrow && (
          <p className="text-sm font-black tracking-widest text-[#264253]">
            {eyebrow}
          </p>
        )}

        <h1 className="mt-3 text-4xl font-black tracking-tight text-slate-950">
          {title}
        </h1>

        {description && (
          <p className="mt-3 max-w-3xl text-base leading-7 text-slate-500">
            {description}
          </p>
        )}
      </div>

      {actions && (
        <div className="flex shrink-0 flex-col gap-3 sm:flex-row sm:flex-wrap md:justify-end">
          {actions}
        </div>
      )}
    </header>
  );
}