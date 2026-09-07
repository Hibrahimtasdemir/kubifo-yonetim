"use client";

import { useFormStatus } from "react-dom";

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
      className="inline-flex min-h-10 w-full items-center justify-center rounded-xl bg-[#264253] px-4 py-2 text-sm font-black text-white transition hover:bg-[#1b3140] disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
    >
      {pending ? pendingLabel : label}
    </button>
  );
}
