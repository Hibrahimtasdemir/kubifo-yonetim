"use client";

import { useTranslations } from "next-intl";
import SubmitButton from "@/components/ui/SubmitButton";

export default function UpdateStudentRegistrationButton({
  disabled = false,
}: {
  disabled?: boolean;
}) {
  const t = useTranslations(
    "Students.edit.submit"
  );

  return (
    <SubmitButton
      disabled={disabled}
      pendingText={t("pending")}
    >
      {t("label")}
    </SubmitButton>
  );
}
