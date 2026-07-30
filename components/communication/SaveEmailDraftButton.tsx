"use client";

import { useFormStatus } from "react-dom";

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
      className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-[#264253] px-5 py-3 text-sm font-black text-white transition hover:bg-[#1b3140] disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
    >
      {pending ? pendingLabel : label}
    </button>
  );
}