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
  const hasHeader = Boolean(
    eyebrow ||
      title ||
      description ||
      actions
  );

  return (
    <section
      className={`relative min-w-0 overflow-hidden rounded-3xl border border-slate-300/90 bg-white/90 p-5 shadow-[0_18px_55px_-42px_rgba(15,23,42,0.55)] ring-1 ring-slate-300/60 sm:p-6 ${className}`}
    >
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#d9695d]/70 to-transparent"
      />
      {hasHeader && (
        <div className="flex min-w-0 flex-col gap-4 border-b border-slate-300 pb-5 lg:flex-row lg:items-start lg:justify-between lg:gap-6">
          <div className="min-w-0 flex-1">
            {eyebrow && (
              <p className="break-words text-[11px] font-extrabold tracking-[0.12em] text-[#31596f] sm:text-xs">
                {eyebrow}
              </p>
            )}

            {title && (
              <h2
                className={`min-w-0 break-words text-xl font-black leading-tight tracking-[-0.015em] text-slate-950 sm:text-2xl ${
                  eyebrow ? "mt-2" : ""
                }`}
              >
                {title}
              </h2>
            )}

            {description && (
              <div className="mt-2 max-w-4xl break-words text-sm leading-6 text-slate-500">
                {description}
              </div>
            )}
          </div>

          {actions && (
            <div className="flex w-full min-w-0 shrink-0 flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center lg:max-w-[44%] lg:justify-end [&>*]:w-full sm:[&>*]:w-auto">
              {actions}
            </div>
          )}
        </div>
      )}

      <div
        className={`min-w-0 ${
          hasHeader ? "mt-5 sm:mt-6" : ""
        } ${contentClassName}`}
      >
        {children}
      </div>
    </section>
  );
}
