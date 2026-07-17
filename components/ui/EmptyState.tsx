import type { ReactNode } from "react";
import BlinkingSquaresBackground from "@/components/ui/BlinkingSquaresBackground";

type EmptyStateProps = {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
};

export default function EmptyState({
  title,
  description,
  action,
}: EmptyStateProps) {
  return (
    <div className="relative overflow-hidden rounded-3xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
      <BlinkingSquaresBackground />

      <div className="relative z-10">
        <div
          aria-hidden="true"
          className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-violet-200 bg-white/90 shadow-sm"
        >
          <span className="grid grid-cols-2 gap-1">
            <span className="h-2 w-2 rounded-sm bg-violet-300" />
            <span className="h-2 w-2 rounded-sm bg-violet-500" />
            <span className="h-2 w-2 rounded-sm bg-violet-500" />
            <span className="h-2 w-2 rounded-sm bg-violet-300" />
          </span>
        </div>

        <p className="mt-4 text-lg font-black text-slate-900">
          {title}
        </p>

        {description && (
          <div className="mx-auto mt-2 max-w-xl text-sm leading-6 text-slate-500">
            {description}
          </div>
        )}

        {action && <div className="mt-5">{action}</div>}
      </div>
    </div>
  );
}