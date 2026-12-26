"use client";

import { buttonClass } from "@/lib/ui/button-class";

type Props = {
  label: string;
};

export default function PrintClassYearEndReportButton({
  label,
}: Props) {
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