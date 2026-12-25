"use client";

import { useLocale } from "next-intl";
import { useFormStatus } from "react-dom";
import { buttonClass } from "@/lib/ui/button-class";

export default function CancelPaymentSubmitButton() {
  const isGerman = useLocale() === "de";
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      aria-disabled={pending}
      className={buttonClass({ variant: "danger" })}
    >
      {pending
        ? (isGerman ? "Zahlung wird storniert..." : "Ödeme İptal Ediliyor...")
        : (isGerman ? "Zahlung endgültig stornieren" : "Ödemeyi Kesin Olarak İptal Et")}
    </button>
  );
}