"use client";

import Link from "next/link";
import { useLocale } from "next-intl";
import { useState, useTransition } from "react";
import { revealAssociationMemberIban } from "@/app/uyeler/[id]/actions";
import { buttonClass } from "@/lib/ui/button-class";

type Props = {
  memberId: string;
  maskedIban: string;
};

export default function MemberIbanReveal({
  memberId,
  maskedIban,
}: Props) {
  const isGerman = useLocale() === "de";
  const [revealedIban, setRevealedIban] =
    useState<string | null>(null);
  const [message, setMessage] =
    useState<string | null>(null);
  const [isPending, startTransition] =
    useTransition();

  function reveal() {
    setMessage(null);

    startTransition(async () => {
      const result =
        await revealAssociationMemberIban(
          memberId,
        );

      if (!result.ok) {
        setMessage(
          isGerman ? "IBAN kann derzeit nicht angezeigt werden." : "IBAN şu anda görüntülenemedi.",
        );
        return;
      }

      setRevealedIban(result.iban);
    });
  }

  async function copyIban() {
    if (!revealedIban) {
      return;
    }

    try {
      await navigator.clipboard.writeText(
        revealedIban,
      );
      setMessage(isGerman ? "IBAN wurde kopiert." : "IBAN kopyalandı.");
    } catch {
      setMessage(
        isGerman ? "IBAN konnte nicht automatisch kopiert werden." : "IBAN otomatik kopyalanamadı.",
      );
    }
  }

  return (
    <div>
      <p className="break-all font-mono text-sm font-black tracking-wide text-slate-900">
        {revealedIban ?? maskedIban}
      </p>

      <div className="mt-3 flex flex-wrap gap-2">
        {!revealedIban ? (
          <button
            type="button"
            disabled={isPending}
            onClick={reveal}
            className={buttonClass({ variant: "soft", size: "sm" })}
          >
            {isPending
              ? isGerman ? "Wird geöffnet…" : "Açılıyor…"
              : isGerman ? "IBAN anzeigen" : "IBAN'ı Göster"}
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={copyIban}
              className={buttonClass({ variant: "secondary", size: "sm" })}
            >
              {isGerman ? "Kopieren" : "Kopyala"}
            </button>

            <button
              type="button"
              onClick={() => {
                setRevealedIban(null);
                setMessage(null);
              }}
              className={buttonClass({ variant: "secondary", size: "sm" })}
            >
              {isGerman ? "Ausblenden" : "Gizle"}
            </button>
          </>
        )}

        <Link
          href={`/uyeler/${memberId}/sepa`}
          className={buttonClass({ variant: "secondary", size: "sm" })}
        >
          {isGerman ? "SEPA-Daten verwalten" : "SEPA Bilgisini Yönet"}
        </Link>
      </div>

      {message && (
        <p className="mt-2 text-xs font-semibold text-slate-500">
          {message}
        </p>
      )}
    </div>
  );
}