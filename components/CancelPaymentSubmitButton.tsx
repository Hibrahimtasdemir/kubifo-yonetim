"use client";

import { useLocale } from "next-intl";
import { useFormStatus } from "react-dom";

export default function CancelPaymentSubmitButton() {
  const isGerman = useLocale() === "de";
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      aria-disabled={pending}
      className="inline-flex min-h-12 items-center justify-center rounded-xl bg-red-600 px-6 py-3 font-bold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:bg-red-300"
    >
      {pending
        ? (isGerman ? "Zahlung wird storniert..." : "Ödeme İptal Ediliyor...")
        : (isGerman ? "Zahlung endgültig stornieren" : "Ödemeyi Kesin Olarak İptal Et")}
    </button>
  );
}