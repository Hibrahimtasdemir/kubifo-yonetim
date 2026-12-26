"use client";

import { buttonClass } from "@/lib/ui/button-class";

type PrintYearEndReportButtonProps = {
  label: string;
};

export default function PrintYearEndReportButton({
  label,
}: PrintYearEndReportButtonProps) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className={buttonClass({ variant: "secondary", className: "print:hidden" })}
    >
      {label}
    </button>
  );
}
