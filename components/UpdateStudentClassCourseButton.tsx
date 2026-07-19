"use client";

import { useTranslations } from "next-intl";
import { useFormStatus } from "react-dom";

export default function UpdateStudentClassCourseButton({
  hasExistingEnrollment,
  disabled = false,
}: {
  hasExistingEnrollment: boolean;
  disabled?: boolean;
}) {
  const t = useTranslations(
    "Students.classCourse.submit"
  );

  const { pending } = useFormStatus();

  const isDisabled =
    disabled || pending;

  const buttonLabel =
    hasExistingEnrollment
      ? t("update")
      : t("create");

  return (
    <button
      type="submit"
      disabled={isDisabled}
      aria-disabled={isDisabled}
      className="inline-flex min-h-11 items-center justify-center rounded-xl bg-blue-600 px-6 py-3 text-sm font-black text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
    >
      {pending
        ? t("pending")
        : buttonLabel}
    </button>
  );
}