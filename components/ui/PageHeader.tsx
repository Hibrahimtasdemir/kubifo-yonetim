import type { ReactNode } from "react";

type PageHeaderProps = {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  actionsWidthClassName?: string;
  className?: string;
};

function hasCustomBottomMargin(
  className: string
) {
  return /(?:^|\s)mb-\S+/.test(
    className
  );
}

export default function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  actionsWidthClassName = "lg:max-w-[46%]",
  className = "",
}: PageHeaderProps) {
  const defaultMarginClass =
    hasCustomBottomMargin(className)
      ? ""
      : "mb-8";

  return (
    <header
      className={`${defaultMarginClass} overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6 lg:p-7 ${className}`}
    >
      <div className="flex min-w-0 flex-col gap-5 lg:flex-row lg:items-start lg:justify-between lg:gap-8">
        <div className="min-w-0 flex-1">
          {eyebrow && (
            <p className="break-words text-xs font-black tracking-[0.16em] text-[#264253] sm:text-sm">
              {eyebrow}
            </p>
          )}

          <div
            role="heading"
            aria-level={1}
            className={`min-w-0 break-words text-2xl font-black leading-tight tracking-tight text-slate-950 sm:text-3xl lg:text-4xl ${
              eyebrow ? "mt-2.5" : ""
            }`}
          >
            {title}
          </div>

          {description && (
            <div className="mt-3 max-w-4xl break-words text-sm leading-6 text-slate-500 sm:text-base sm:leading-7">
              {description}
            </div>
          )}
        </div>

        {actions && (
          <div className={`flex w-full min-w-0 shrink-0 flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center lg:w-auto lg:justify-end [&>*]:w-full sm:[&>*]:w-auto ${actionsWidthClassName}`}>
            {actions}
          </div>
        )}
      </div>
    </header>
  );
}