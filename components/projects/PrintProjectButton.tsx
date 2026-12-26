"use client";

import { buttonClass } from "@/lib/ui/button-class";

type Props = {
  label: string;
};

export default function PrintProjectButton({ label }: Props) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className={buttonClass({ variant: "primary", className: "w-full sm:w-auto print:hidden" })}
    >
      {label}
    </button>
  );
}