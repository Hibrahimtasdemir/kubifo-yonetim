"use client";

import { useFormStatus } from "react-dom";
import type { ReactNode } from "react";

type SubmitButtonVariant =
  | "primary"
  | "violet"
  | "success"
  | "danger"
  | "warning"
  | "secondary";

type SubmitButtonProps = {
  children: ReactNode;
  pendingText?: string;
  variant?: SubmitButtonVariant;
  className?: string;
  disabled?: boolean;
  fullWidth?: boolean;
};

const variantClassNames: Record<SubmitButtonVariant, string> = {
  primary:
    "bg-gradient-to-r from-[#264253] to-[#31596f] text-white shadow-sm shadow-[#264253]/20 hover:from-[#1d3542] hover:to-[#264253] hover:shadow-md focus-visible:ring-[#264253]/20",
  violet:
    "bg-violet-600 text-white hover:bg-violet-700 focus-visible:ring-violet-200",
  success:
    "bg-emerald-600 text-white hover:bg-emerald-700 focus-visible:ring-emerald-200",
  danger:
    "bg-red-600 text-white hover:bg-red-700 focus-visible:ring-red-200",
  warning:
    "bg-amber-700 text-white hover:bg-amber-800 focus-visible:ring-amber-200",
  secondary:
    "border border-slate-200 bg-white text-slate-700 shadow-sm hover:border-slate-300 hover:bg-slate-50 focus-visible:ring-slate-200",
};

export default function SubmitButton({
  children,
  pendingText = "İşlem yapılıyor...",
  variant = "primary",
  className = "",
  disabled = false,
  fullWidth = false,
}: SubmitButtonProps) {
  const { pending } = useFormStatus();

  const isDisabled = pending || disabled;

  return (
    <button
      type="submit"
      disabled={isDisabled}
      aria-disabled={isDisabled}
      aria-busy={pending}
      className={[
        "inline-flex h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-black transition duration-200 hover:-translate-y-0.5 motion-reduce:transform-none",
        "focus-visible:outline-none focus-visible:ring-4",
        "disabled:cursor-not-allowed disabled:opacity-60",
        fullWidth ? "w-full" : "",
        variantClassNames[variant],
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {pending && (
        <span
          aria-hidden="true"
          className="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent"
        />
      )}

      <span>{pending ? pendingText : children}</span>
    </button>
  );
}