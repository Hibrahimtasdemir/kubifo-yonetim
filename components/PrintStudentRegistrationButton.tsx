"use client";

import { useTranslations } from "next-intl";
import { buttonClass } from "@/lib/ui/button-class";

function PrinterIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4 shrink-0"
    >
      <path d="M6 9V3h12v6" />
      <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
      <path d="M6 14h12v7H6z" />
      <path d="M18 12h.01" />
    </svg>
  );
}

export default function PrintStudentRegistrationButton() {
  const t = useTranslations("Students.registrationForm.print");
  const label = t("label");
  const title = t("title");

  return (
    <button
      type="button"
      onClick={() => window.print()}
      title={title}
      aria-label={title}
      className={buttonClass({ variant: "secondary" })}
    >
      <PrinterIcon />
      <span>{label}</span>
    </button>
  );
}