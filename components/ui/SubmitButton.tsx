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
    "bg-blue-600 text-white hover:bg-blue-700 focus-visible:ring-blue-200",
  violet:
    "bg-violet-600 text-white hover:bg-violet-700 focus-visible:ring-violet-200",
  success:
    "bg-emerald-600 text-white hover:bg-emerald-700 focus-visible:ring-emerald-200",
  danger:
    "bg-red-600 text-white hover:bg-red-700 focus-visible:ring-red-200",
  warning:
    "bg-amber-600 text-white hover:bg-amber-700 focus-visible:ring-amber-200",
  secondary:
    "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 focus-visible:ring-slate-200",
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
        "inline-flex h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold transition",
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