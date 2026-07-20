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
      className={`relative min-w-0 overflow-hidden rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center sm:p-8 ${className}`}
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
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-violet-200 bg-white/90 shadow-sm"
        >
          <span className="grid grid-cols-2 gap-1">
            <span className="h-2 w-2 rounded-sm bg-violet-300" />
            <span className="h-2 w-2 rounded-sm bg-violet-500" />
            <span className="h-2 w-2 rounded-sm bg-violet-500" />
            <span className="h-2 w-2 rounded-sm bg-violet-300" />
          </span>
        </div>

        <p className="mt-4 break-words text-lg font-black leading-6 text-slate-950">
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