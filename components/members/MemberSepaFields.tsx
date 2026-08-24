"use client";

import { useState } from "react";

type Props = {
  today: string;
};

export default function MemberSepaFields({
  today,
}: Props) {
  const [enabled, setEnabled] =
    useState(false);

  return (
    <section>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-xl font-bold">
            SEPA / Banka Bilgileri
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
            Üyelik aidatı otomatik tahsilat ile
            alınacaksa banka bilgilerini güvenli
            biçimde kaydet. Tam IBAN şifreli
            saklanır.
          </p>
        </div>

        <label className="inline-flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-black text-slate-700">
          <input
            type="checkbox"
            name="useSepa"
            checked={enabled}
            onChange={(event) =>
              setEnabled(
                event.target.checked,
              )
            }
            className="h-4 w-4"
          />
          SEPA kullanılacak
        </label>
      </div>

      {!enabled ? (
        <div className="mt-5 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4 text-sm font-semibold leading-6 text-slate-500">
          Bu üye için SEPA otomatik tahsilat
          kullanılmayacak. Banka bilgisi
          kaydedilmeyecek.
        </div>
      ) : (
        <div className="mt-5 grid gap-5 md:grid-cols-2">
          <div>
            <label
              htmlFor="sepaAccountHolder"
              className="mb-2 block text-sm font-semibold"
            >
              Hesap Sahibi *
            </label>
            <input
              id="sepaAccountHolder"
              name="sepaAccountHolder"
              required
              autoComplete="name"
              className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-[#264253]"
            />
          </div>

          <div>
            <label
              htmlFor="sepaIban"
              className="mb-2 block text-sm font-semibold"
            >
              IBAN *
            </label>
            <input
              id="sepaIban"
              name="sepaIban"
              required
              autoComplete="off"
              spellCheck={false}
              placeholder="DE00 0000 0000 0000 0000 00"
              className="w-full rounded-xl border border-slate-200 px-4 py-3 font-mono uppercase outline-none focus:border-[#264253]"
            />
          </div>

          <div>
            <label
              htmlFor="sepaBic"
              className="mb-2 block text-sm font-semibold"
            >
              BIC
            </label>
            <input
              id="sepaBic"
              name="sepaBic"
              autoComplete="off"
              spellCheck={false}
              className="w-full rounded-xl border border-slate-200 px-4 py-3 font-mono uppercase outline-none focus:border-[#264253]"
            />
          </div>

          <div>
            <label
              htmlFor="sepaBankName"
              className="mb-2 block text-sm font-semibold"
            >
              Banka
            </label>
            <input
              id="sepaBankName"
              name="sepaBankName"
              className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-[#264253]"
            />
          </div>

          <div>
            <label
              htmlFor="sepaMandatePlace"
              className="mb-2 block text-sm font-semibold"
            >
              Talimatın Verildiği Yer *
            </label>
            <input
              id="sepaMandatePlace"
              name="sepaMandatePlace"
              required
              placeholder="Bad Honnef"
              className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-[#264253]"
            />
          </div>

          <div>
            <label
              htmlFor="sepaMandateDate"
              className="mb-2 block text-sm font-semibold"
            >
              Talimat Tarihi *
            </label>
            <input
              id="sepaMandateDate"
              name="sepaMandateDate"
              type="date"
              required
              max={today}
              defaultValue={today}
              className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-[#264253]"
            />
          </div>

          <div>
            <label
              htmlFor="sepaCollectionDay"
              className="mb-2 block text-sm font-semibold"
            >
              Planlanan Tahsilat Günü *
            </label>
            <input
              id="sepaCollectionDay"
              name="sepaCollectionDay"
              type="number"
              min={1}
              max={28}
              required
              defaultValue={5}
              className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-[#264253]"
            />
          </div>

          <label className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold leading-6 text-emerald-950 md:col-span-2">
            <input
              type="checkbox"
              name="sepaConsent"
              required
              className="mt-1 h-4 w-4 shrink-0"
            />
            <span>
              Üye tarafından SEPA otomatik
              tahsilat yetkisinin verildiğini
              ve banka bilgilerinin bu amaçla
              kaydedilmesini onaylıyorum.
            </span>
          </label>

          <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm leading-6 text-blue-900 md:col-span-2">
            <strong>Veri güvenliği:</strong>{" "}
            Tam IBAN uygulamada açık metin
            olarak tutulmaz. AES-256-GCM ile
            şifrelenerek saklanır.
          </div>
        </div>
      )}
    </section>
  );
}