"use client";

import { useFormStatus } from "react-dom";
import { buttonClass } from "@/lib/ui/button-class";

type SaveEmailDraftButtonProps = {
  label: string;
  pendingLabel: string;
  disabled?: boolean;
};

export default function SaveEmailDraftButton({
  label,
  pendingLabel,
  disabled = false,
}: SaveEmailDraftButtonProps) {
  const { pending } = useFormStatus();
  const isDisabled = disabled || pending;

  return (
    <button
      type="submit"
      disabled={isDisabled}
      className={buttonClass({ variant: "primary", className: "shrink-0" })}
    >
      {pending ? pendingLabel : label}
    </button>
  );
}