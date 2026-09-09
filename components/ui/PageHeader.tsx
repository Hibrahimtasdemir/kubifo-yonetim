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
      className={`${defaultMarginClass} relative isolate overflow-hidden rounded-3xl border border-slate-300/90 bg-white/90 p-5 shadow-[0_20px_60px_-38px_rgba(15,23,42,0.5)] ring-1 ring-slate-300/60 backdrop-blur sm:p-6 lg:p-7 ${className}`}
    >
      <div
        aria-hidden="true"
        className="absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b from-[#d9695d] via-[#d9695d] to-[#264253]"
      />
      <div
        aria-hidden="true"
        className="absolute -right-16 -top-20 -z-10 h-52 w-52 rounded-full bg-[#d9695d]/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="absolute -bottom-24 left-1/3 -z-10 h-48 w-48 rounded-full bg-[#264253]/10 blur-3xl"
      />
      <div className="flex min-w-0 flex-col gap-5 lg:flex-row lg:items-start lg:justify-between lg:gap-8">
        <div className="min-w-0 flex-1">
          {eyebrow && (
            <p className="inline-flex break-words rounded-full border border-[#264253]/10 bg-[#edf4f7] px-3 py-1 text-xs font-black tracking-[0.16em] text-[#264253] sm:text-sm">
              {eyebrow}
            </p>
          )}

          <h1
            className={`min-w-0 break-words text-2xl font-black leading-tight tracking-[-0.025em] text-slate-950 sm:text-3xl lg:text-4xl ${
              eyebrow ? "mt-2.5" : ""
            }`}
          >
            {title}
          </h1>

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
