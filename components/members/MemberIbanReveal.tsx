"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { revealAssociationMemberIban } from "@/app/uyeler/[id]/actions";

type Props = {
  memberId: string;
  maskedIban: string;
};

export default function MemberIbanReveal({
  memberId,
  maskedIban,
}: Props) {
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
          "IBAN şu anda görüntülenemedi.",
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
      setMessage("IBAN kopyalandı.");
    } catch {
      setMessage(
        "IBAN otomatik kopyalanamadı.",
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
            className="inline-flex min-h-10 items-center justify-center rounded-xl bg-[#264253] px-4 py-2 text-xs font-black text-white transition hover:bg-[#1b3140] disabled:opacity-60"
          >
            {isPending
              ? "Açılıyor…"
              : "IBAN'ı Göster"}
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={copyIban}
              className="inline-flex min-h-10 items-center justify-center rounded-xl bg-emerald-600 px-4 py-2 text-xs font-black text-white transition hover:bg-emerald-700"
            >
              Kopyala
            </button>

            <button
              type="button"
              onClick={() => {
                setRevealedIban(null);
                setMessage(null);
              }}
              className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-black text-slate-700 transition hover:bg-slate-50"
            >
              Gizle
            </button>
          </>
        )}

        <Link
          href={`/uyeler/${memberId}/sepa`}
          className="inline-flex min-h-10 items-center justify-center rounded-xl border border-violet-200 bg-violet-50 px-4 py-2 text-xs font-black text-violet-700 transition hover:bg-violet-100"
        >
          SEPA Bilgisini Yönet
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