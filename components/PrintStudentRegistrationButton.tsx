"use client";

import { useLocale } from "next-intl";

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
  const locale = useLocale() === "de" ? "de" : "tr";

  const copy =
    locale === "de"
      ? {
          label: "Drucken / PDF",
          title:
            "Druckdialog öffnen. Dort kannst du das Formular drucken oder als PDF speichern.",
        }
      : {
          label: "Yazdır / PDF",
          title:
            "Yazdırma penceresini aç. Buradan formu yazdırabilir veya PDF olarak kaydedebilirsin.",
        };

  return (
    <button
      type="button"
      onClick={() => window.print()}
      title={copy.title}
      aria-label={copy.title}
      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-5 py-3 text-sm font-bold text-blue-700 transition hover:border-blue-300 hover:bg-blue-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/20"
    >
      <PrinterIcon />
      <span>{copy.label}</span>
    </button>
  );
}