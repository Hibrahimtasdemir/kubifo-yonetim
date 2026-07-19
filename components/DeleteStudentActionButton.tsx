"use client";

import { useTranslations } from "next-intl";
import { useFormStatus } from "react-dom";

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
      className={`inline-flex min-h-12 items-center justify-center rounded-xl px-6 py-3 text-sm font-black text-white transition disabled:cursor-not-allowed ${
        mode === "delete"
          ? "bg-red-700 hover:bg-red-800 disabled:bg-red-300"
          : "bg-amber-600 hover:bg-amber-700 disabled:bg-amber-300"
      }`}
    >
      {pending
        ? pendingLabel
        : defaultLabel}
    </button>
  );
}