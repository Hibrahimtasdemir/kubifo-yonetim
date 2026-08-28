"use client";

import { useLocale } from "next-intl";

export default function PrintReceiptButton() {
  const isGerman = useLocale() === "de";

  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="rounded-xl border border-blue-200 bg-blue-50 px-5 py-3 text-center font-semibold text-blue-700 transition hover:bg-blue-100"
    >
      {isGerman ? "Drucken" : "Yazdır"}
    </button>
  );
}