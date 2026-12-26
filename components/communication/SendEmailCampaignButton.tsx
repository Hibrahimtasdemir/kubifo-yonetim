"use client";

import { useFormStatus } from "react-dom";
import { buttonClass } from "@/lib/ui/button-class";

type SendEmailCampaignButtonProps = {
  label: string;
  pendingLabel: string;
  confirmation: string;
  disabled?: boolean;
};

export default function SendEmailCampaignButton({
  label,
  pendingLabel,
  confirmation,
  disabled = false,
}: SendEmailCampaignButtonProps) {
  const { pending } = useFormStatus();
  const isDisabled = disabled || pending;

  return (
    <button
      type="submit"
      disabled={isDisabled}
      onClick={(event) => {
        if (!isDisabled && !window.confirm(confirmation)) {
          event.preventDefault();
        }
      }}
      className={buttonClass({ variant: "primary", size: "sm", className: "w-full" })}
    >
      {pending ? pendingLabel : label}
    </button>
  );
}
