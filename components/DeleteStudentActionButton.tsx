"use client";

import { useTranslations } from "next-intl";
import { useFormStatus } from "react-dom";
import { buttonClass } from "@/lib/ui/button-class";

export default function DeleteStudentActionButton({
  mode,
}: {
  mode: "delete" | "archive";
}) {
  const t = useTranslations(
    "Students.delete.submit"
  );

  const { pending } = useFormStatus();

  const defaultLabel =
    mode === "delete"
      ? t("deleteLabel")
      : t("archiveLabel");

  const pendingLabel =
    mode === "delete"
      ? t("deletePending")
      : t("archivePending");

  return (
    <button
      type="submit"
      disabled={pending}
      aria-disabled={pending}
      className={buttonClass({
        variant: mode === "delete" ? "danger" : "warning",
      })}
    >
      {pending
        ? pendingLabel
        : defaultLabel}
    </button>
  );
}