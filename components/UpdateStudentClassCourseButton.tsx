"use client";

import { useTranslations } from "next-intl";
import { useFormStatus } from "react-dom";
import { buttonClass } from "@/lib/ui/button-class";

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
      className={buttonClass({ variant: "primary" })}
    >
      {pending
        ? t("pending")
        : buttonLabel}
    </button>
  );
}