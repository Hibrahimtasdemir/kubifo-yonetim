"use client";

import { useState } from "react";
import { useLocale } from "next-intl";
import LocalizedDateInput from "@/components/ui/LocalizedDateInput";

type Props = {
  today: string;
};

const labelClassName =
  "mb-2 block text-sm font-bold text-slate-800";

const controlClassName =
  "min-h-12 w-full rounded-xl border border-slate-300 bg-white/95 px-4 py-3 text-slate-950 shadow-sm outline-none transition placeholder:text-slate-500 focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500";

export default function MemberSepaFields({
  today,
}: Props) {
  const locale = useLocale();
  const isGerman = locale === "de";
  const [enabled, setEnabled] = useState(false);

  return (
    <section className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="max-w-2xl">
          <h2 className="text-xl font-black text-slate-950">
            {isGerman ? "SEPA / Bankdaten" : "SEPA / Banka Bilgileri"}
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            {isGerman
              ? "Wenn der Mitgliedsbeitrag per Lastschrift eingezogen wird, Bankdaten sicher speichern. Die vollständige IBAN wird verschlüsselt gespeichert."
              : "Üyelik aidatı otomatik tahsilat ile alınacaksa banka bilgilerini güvenli biçimde kaydet. Tam IBAN şifreli saklanır."}
          </p>
        </div>

        <label
          className={`inline-flex min-h-11 cursor-pointer items-center gap-3 self-start rounded-xl border px-4 py-3 text-sm font-black shadow-sm transition ${
            enabled
              ? "border-[#264253]/30 bg-[#edf4f7] text-[#264253] ring-1 ring-[#264253]/10"
              : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
          }`}
        >
          <input
            type="checkbox"
            name="useSepa"
            checked={enabled}
            onChange={(event) => setEnabled(event.target.checked)}
            className="h-4 w-4 accent-[#264253]"
          />
          {isGerman ? "SEPA verwenden" : "SEPA kullanılacak"}
        </label>
      </div>

      {!enabled ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/80 p-4 text-sm font-semibold leading-6 text-slate-500">
          {isGerman
            ? "Für dieses Mitglied wird kein SEPA-Lastschrifteinzug verwendet. Bankdaten werden nicht gespeichert."
            : "Bu üye için SEPA otomatik tahsilat kullanılmayacak. Banka bilgisi kaydedilmeyecek."}
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          <div>
            <label htmlFor="sepaAccountHolder" className={labelClassName}>
              {isGerman ? "Kontoinhaber *" : "Hesap Sahibi *"}
            </label>
            <input
              id="sepaAccountHolder"
              name="sepaAccountHolder"
              required
              autoComplete="name"
              className={controlClassName}
            />
          </div>

          <div>
            <label htmlFor="sepaIban" className={labelClassName}>
              IBAN *
            </label>
            <input
              id="sepaIban"
              name="sepaIban"
              required
              autoComplete="off"
              spellCheck={false}
              placeholder="DE00 0000 0000 0000 0000 00"
              className={`${controlClassName} font-mono uppercase tracking-wide`}
            />
          </div>

          <div>
            <label htmlFor="sepaBic" className={labelClassName}>
              BIC
            </label>
            <input
              id="sepaBic"
              name="sepaBic"
              autoComplete="off"
              spellCheck={false}
              className={`${controlClassName} font-mono uppercase tracking-wide`}
            />
          </div>

          <div>
            <label htmlFor="sepaBankName" className={labelClassName}>
              {isGerman ? "Bank" : "Banka"}
            </label>
            <input
              id="sepaBankName"
              name="sepaBankName"
              className={controlClassName}
            />
          </div>

          <div>
            <label htmlFor="sepaMandatePlace" className={labelClassName}>
              {isGerman
                ? "Ort der Mandatserteilung *"
                : "Talimatın Verildiği Yer *"}
            </label>
            <input
              id="sepaMandatePlace"
              name="sepaMandatePlace"
              required
              placeholder="Bad Honnef"
              className={controlClassName}
            />
          </div>

          <LocalizedDateInput
            id="sepaMandateDate"
            name="sepaMandateDate"
            label={isGerman ? "Mandatsdatum" : "Talimat Tarihi"}
            locale={locale}
            defaultValue={today}
            max={today}
            required
            className="self-start"
          />

          <div>
            <label htmlFor="sepaCollectionDay" className={labelClassName}>
              {isGerman
                ? "Geplanter Einzugstag *"
                : "Planlanan Tahsilat Günü *"}
            </label>
            <input
              id="sepaCollectionDay"
              name="sepaCollectionDay"
              type="number"
              min={1}
              max={28}
              required
              defaultValue={5}
              className={controlClassName}
            />
            <p className="mt-2 text-xs leading-5 text-slate-500">
              {isGerman
                ? "Wähle einen Tag zwischen 1 und 28, damit der Einzug in jedem Monat möglich bleibt."
                : "Her ay geçerli kalması için 1 ile 28 arasında bir gün seç."}
            </p>
          </div>

          <label className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4 text-sm font-semibold leading-6 text-emerald-950 md:col-span-2">
            <input
              type="checkbox"
              name="sepaConsent"
              required
              className="mt-1 h-4 w-4 shrink-0 accent-emerald-700"
            />
            <span>
              {isGerman
                ? "Ich bestätige, dass das Mitglied die SEPA-Lastschriftermächtigung erteilt hat und die Bankdaten zu diesem Zweck gespeichert werden dürfen."
                : "Üye tarafından SEPA otomatik tahsilat yetkisinin verildiğini ve banka bilgilerinin bu amaçla kaydedilmesini onaylıyorum."}
            </span>
          </label>

          <div className="rounded-2xl border border-[#264253]/15 bg-[#edf4f7] p-4 text-sm leading-6 text-[#264253] md:col-span-2">
            <strong>
              {isGerman ? "Datensicherheit:" : "Veri güvenliği:"}
            </strong>{" "}
            {isGerman
              ? "Die vollständige IBAN wird in der Anwendung nicht im Klartext gespeichert. Sie wird mit AES-256-GCM verschlüsselt."
              : "Tam IBAN uygulamada açık metin olarak tutulmaz. AES-256-GCM ile şifrelenerek saklanır."}
          </div>
        </div>
      )}
    </section>
  );
}
