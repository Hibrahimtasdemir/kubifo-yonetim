import type { ReactNode } from "react";
import BlinkingSquaresBackground from "@/components/ui/BlinkingSquaresBackground";

type EmptyStateProps = {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
};

export default function EmptyState({
  title,
  description,
  action,
  className = "",
}: EmptyStateProps) {
  return (
    <div
      className={`relative min-w-0 overflow-hidden rounded-3xl border border-dashed border-[#264253]/40 bg-gradient-to-br from-white via-slate-50 to-[#edf4f7] p-6 text-center shadow-sm ring-1 ring-slate-200/80 sm:p-10 ${className}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-60"
      >
        <BlinkingSquaresBackground />
      </div>

      <div className="relative z-10 mx-auto flex max-w-2xl flex-col items-center">
        <div
          aria-hidden="true"
          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[#264253]/25 bg-[#264253] shadow-lg shadow-[#264253]/20 ring-4 ring-white"
        >
          <span className="grid grid-cols-2 gap-1">
            <span className="h-2 w-2 rounded-sm bg-white/55" />
            <span className="h-2 w-2 rounded-sm bg-[#d9695d]" />
            <span className="h-2 w-2 rounded-sm bg-[#d9695d]" />
            <span className="h-2 w-2 rounded-sm bg-white/55" />
          </span>
        </div>

        <p className="mt-5 break-words text-lg font-black leading-6 text-slate-950">
          {title}
        </p>

        {description && (
          <div className="mt-2 max-w-xl break-words text-sm leading-6 text-slate-500">
            {description}
          </div>
        )}

        {action && (
          <div className="mt-5 flex w-full min-w-0 flex-col items-stretch sm:w-auto sm:flex-row sm:items-center [&>*]:w-full sm:[&>*]:w-auto">
            {action}
          </div>
        )}
      </div>
    </div>
  );
}
