import Link from "next/link";
import type { ReactNode } from "react";

type DelightActionTileProps = {
  href: string;
  title: ReactNode;
  description?: ReactNode;
  compact?: boolean;
  className?: string;
};

export default function DelightActionTile({
  href,
  title,
  description,
  compact = false,
  className = "",
}: DelightActionTileProps) {
  return (
    <Link
      href={href}
      className={`group/action-tile relative isolate min-w-0 overflow-hidden border transition duration-300 ease-out hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-18px_rgba(38,66,83,0.52)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-400/20 focus-visible:ring-offset-2 motion-reduce:transform-none motion-reduce:transition-none ${
        compact
          ? "flex min-h-11 items-center rounded-xl px-4 py-2.5"
          : "block rounded-2xl p-4"
      } ${className}`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-8 -top-10 -z-10 h-24 w-24 rounded-full bg-violet-400/0 blur-2xl transition duration-300 group-hover/action-tile:bg-violet-400/15 motion-reduce:transition-none"
      />

      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-violet-400/70 to-transparent opacity-0 transition duration-300 group-hover/action-tile:opacity-100 motion-reduce:transition-none"
      />

      {compact ? (
        <>
          <span className="relative z-10 min-w-0 flex-1 break-words font-black">
            {title}
          </span>

          <span
            aria-hidden="true"
            className="relative z-10 ml-3 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-current/0 text-lg font-black opacity-45 transition duration-300 group-hover/action-tile:translate-x-0.5 group-hover/action-tile:opacity-100 motion-reduce:transform-none motion-reduce:transition-none"
          >
            →
          </span>
        </>
      ) : (
        <div className="relative z-10 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="break-words font-black leading-5">
              {title}
            </p>

            {description && (
              <p className="mt-1 text-xs leading-5 opacity-75">
                {description}
              </p>
            )}
          </div>

          <span
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/40 text-sm font-black opacity-55 transition duration-300 group-hover/action-tile:translate-x-0.5 group-hover/action-tile:bg-white/70 group-hover/action-tile:opacity-100 motion-reduce:transform-none motion-reduce:transition-none"
          >
            →
          </span>
        </div>
      )}
    </Link>
  );
}