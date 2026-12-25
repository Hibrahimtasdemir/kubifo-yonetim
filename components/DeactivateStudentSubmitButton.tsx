"use client";

import { useTranslations } from "next-intl";
import { useFormStatus } from "react-dom";
import { buttonClass } from "@/lib/ui/button-class";

export default function DeactivateStudentSubmitButton() {
  const t = useTranslations(
    "Students.deactivate.submit"
  );

  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      aria-disabled={pending}
      className={buttonClass({ variant: "warning" })}
    >
      {pending
        ? t("pending")
        : t("label")}
    </button>
  );
}