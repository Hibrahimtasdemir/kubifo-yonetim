"use client";

import { useLocale } from "next-intl";
import { buttonClass } from "@/lib/ui/button-class";

export default function PrintReceiptButton() {
  const isGerman = useLocale() === "de";

  return (
    <button
      type="button"
      onClick={() => window.print()}
      className={buttonClass({ variant: "secondary" })}
    >
      {isGerman ? "Drucken" : "Yazdır"}
    </button>
  );
}