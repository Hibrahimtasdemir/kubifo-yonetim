import type { ReactNode } from "react";

type SectionCardProps = {
  eyebrow?: string;
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
};

export default function SectionCard({
  eyebrow,
  title,
  description,
  actions,
  children,
  className = "",
  contentClassName = "",
}: SectionCardProps) {
  const hasHeader = eyebrow || title || description || actions;

  return (
    <section className={`rounded-3xl bg-white p-6 shadow-sm ${className}`}>
      {hasHeader && (
        <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 md:flex-row md:items-end md:justify-between">
          <div className="min-w-0">
            {eyebrow && (
              <p className="text-sm font-black tracking-widest text-[#264253]">
                {eyebrow}
              </p>
            )}

            {title && (
              <h2 className="mt-2 text-2xl font-black tracking-tight text-slate-950">
                {title}
              </h2>
            )}

            {description && (
              <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500">
                {description}
              </p>
            )}
          </div>

          {actions && <div className="shrink-0">{actions}</div>}
        </div>
      )}

      <div className={hasHeader ? `mt-6 ${contentClassName}` : contentClassName}>
        {children}
      </div>
    </section>
  );
}