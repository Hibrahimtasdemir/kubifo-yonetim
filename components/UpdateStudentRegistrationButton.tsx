"use client";

import { useTranslations } from "next-intl";
import { useFormStatus } from "react-dom";

export default function UpdateStudentRegistrationButton({
  disabled = false,
}: {
  disabled?: boolean;
}) {
  const t = useTranslations(
    "Students.edit.submit"
  );

  const { pending } = useFormStatus();

  const isDisabled =
    disabled || pending;

  return (
    <button
      type="submit"
      disabled={isDisabled}
      aria-disabled={isDisabled}
      className="inline-flex min-h-12 items-center justify-center rounded-xl bg-blue-600 px-6 py-3 font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
    >
      {pending
        ? t("pending")
        : t("label")}
    </button>
  );
}