"use client";

import { useFormStatus } from "react-dom";
import type { ReactNode } from "react";
import { buttonClass, type ButtonVariant } from "@/lib/ui/button-class";

type SubmitButtonVariant = Exclude<ButtonVariant, "soft" | "dangerSoft">;

type SubmitButtonProps = {
  children: ReactNode;
  pendingText?: string;
  variant?: SubmitButtonVariant;
  className?: string;
  disabled?: boolean;
  fullWidth?: boolean;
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
      className={buttonClass({
        variant,
        className: [fullWidth ? "w-full" : "", className]
          .filter(Boolean)
          .join(" "),
      })}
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