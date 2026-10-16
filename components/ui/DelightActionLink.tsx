import Link from "next/link";
import type { ReactNode } from "react";

type DelightActionLinkVariant =
  | "primary"
  | "secondary";

type DelightActionLinkSize =
  | "md"
  | "lg";

type DelightActionLinkProps = {
  href: string;
  children: ReactNode;
  variant?: DelightActionLinkVariant;
  size?: DelightActionLinkSize;
  showArrow?: boolean;
  className?: string;
};

const primarySizeClasses: Record<
  DelightActionLinkSize,
  {
    outer: string;
    inner: string;
  }
> = {
  md: {
    outer: "rounded-xl",
    inner:
      "min-h-11 rounded-[10px] px-4 py-2.5 text-sm",
  },
  lg: {
    outer: "rounded-2xl",
    inner:
      "min-h-12 rounded-[14px] px-5 py-3 text-[14px]",
  },
};

const secondarySizeClasses: Record<
  DelightActionLinkSize,
  string
> = {
  md: "min-h-11 rounded-xl px-4 py-2.5 text-sm",
  lg: "min-h-12 rounded-2xl px-5 py-3 text-[14px]",
};

export default function DelightActionLink({
  href,
  children,
  variant = "primary",
  size = "md",
  showArrow = false,
  className = "",
}: DelightActionLinkProps) {
  if (variant === "secondary") {
    return (
      <Link
        href={href}
        className={`group inline-flex items-center justify-center border border-[#b8cbd6] bg-gradient-to-br from-white via-white to-[#edf4f7] font-black text-[#264253] shadow-[0_8px_22px_-14px_rgba(38,66,83,0.45)] transition duration-200 hover:-translate-y-0.5 hover:border-[#829eae] hover:shadow-[0_13px_28px_-14px_rgba(38,66,83,0.55)] active:translate-y-0 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/20 focus-visible:ring-offset-2 motion-reduce:transform-none motion-reduce:transition-none ${secondarySizeClasses[size]} ${className}`}
      >
        <span className="flex min-w-0 items-center justify-center gap-2">
          {children}
        </span>

        {showArrow && (
          <span
            aria-hidden="true"
            className="ml-3 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transform-none"
          >
            →
          </span>
        )}
      </Link>
    );
  }

  const sizeClasses =
    primarySizeClasses[size];

  return (
    <Link
      href={href}
      className={`group relative isolate inline-flex bg-gradient-to-r from-violet-500 via-indigo-500 to-fuchsia-500 p-[2px] font-black transition duration-300 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-400/25 focus-visible:ring-offset-2 motion-reduce:transform-none motion-reduce:transition-none ${sizeClasses.outer} ${className}`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -inset-1 -z-20 rounded-[inherit] bg-gradient-to-r from-violet-600 via-indigo-500 to-fuchsia-500 opacity-20 blur-lg transition duration-300 group-hover:opacity-65 group-hover:blur-xl motion-reduce:transition-none"
      />

      <span
        aria-hidden="true"
        className="pointer-events-none absolute -inset-0.5 -z-10 rounded-[inherit] bg-gradient-to-r from-violet-500 via-indigo-500 to-fuchsia-500 opacity-35 blur-md transition duration-300 group-hover:opacity-75 motion-reduce:transition-none"
      />

      <span
        className={`relative z-10 flex w-full min-w-0 items-center justify-center bg-[#142433] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] transition duration-300 group-hover:bg-[#192d3e] motion-reduce:transition-none ${sizeClasses.inner}`}
      >
        <span className="flex min-w-0 items-center justify-center gap-2">
          {children}
        </span>

        {showArrow && (
          <span
            aria-hidden="true"
            className="ml-3 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/10 text-xs transition duration-300 group-hover:translate-x-0.5 group-hover:bg-white/15 motion-reduce:transform-none motion-reduce:transition-none"
          >
            →
          </span>
        )}
      </span>
    </Link>
  );
}