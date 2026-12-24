"use client";

import { useState } from "react";
import LocalizedDateInput from "@/components/ui/LocalizedDateInput";
import SectionCard from "@/components/ui/SectionCard";
import StatusPill from "@/components/ui/StatusPill";

type RegistrationPaymentMethod = "" | "cash" | "sepa";

type PaymentMethodLabels = {
  paymentEyebrow: string;
  paymentTitle: string;
  paymentDescription: string;
  cashTitle: string;
  cashDescription: string;
  cashBadge: string;
  sepaOptionTitle: string;
  sepaOptionDescription: string;
  sepaUnavailable: string;
  sepaEyebrow: string;
  sepaTitle: string;
  sepaDescription: string;
  accountHolder: string;
  accountHolderPlaceholder: string;
  iban: string;
  ibanPlaceholder: string;
  bic: string;
  bicPlaceholder: string;
  bankName: string;
  bankNamePlaceholder: string;
  mandatePlace: string;
  mandatePlacePlaceholder: string;
  mandateDate: string;
  encryptedBadge: string;
  recurringBadge: string;
  sepaConsentTitle: string;
  sepaConsentText: string;
  sepaSecurityNote: string;
};

type StudentRegistrationPaymentMethodFieldsProps = {
  locale: string;
  today: string;
  sepaEncryptionConfigured: boolean;
  labels: PaymentMethodLabels;
};

const labelClassName = "mb-2 block text-sm font-bold text-slate-800";

const controlClassName =
  "min-h-12 w-full rounded-xl border border-slate-300 bg-white/95 px-4 py-3 text-slate-950 shadow-sm outline-none transition placeholder:text-slate-500 focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10";

export default function StudentRegistrationPaymentMethodFields({
  locale,
  today,
  sepaEncryptionConfigured,
  labels,
}: StudentRegistrationPaymentMethodFieldsProps) {
  const [paymentMethod, setPaymentMethod] =
    useState<RegistrationPaymentMethod>("");

  const optionClassName = (
    value: Exclude<RegistrationPaymentMethod, "">,
    disabled = false
  ) => {
    const selected = paymentMethod === value;

    return [
      "relative flex min-h-28 items-start gap-3 rounded-2xl border p-4 shadow-sm transition duration-200 sm:p-5",
      selected
        ? "border-[#264253]/40 bg-[#edf4f7] ring-1 ring-[#264253]/10"
        : "border-slate-300 bg-white hover:border-slate-400 hover:bg-slate-50",
      disabled
        ? "cursor-not-allowed bg-slate-50 opacity-60 hover:border-slate-300 hover:bg-slate-50"
        : "cursor-pointer",
    ]
      .filter(Boolean)
      .join(" ");
  };

  return (
    <>
      <SectionCard
        eyebrow={labels.paymentEyebrow}
        title={labels.paymentTitle}
        description={labels.paymentDescription}
      >
        <fieldset>
          <legend className="sr-only">{labels.paymentTitle}</legend>

          <div className="grid gap-3 md:grid-cols-2">
            <label className={optionClassName("cash")}>
              <input
                type="radio"
                name="feePaymentMethod"
                value="cash"
                required
                checked={paymentMethod === "cash"}
                onChange={() => setPaymentMethod("cash")}
                className="mt-1 h-4 w-4 shrink-0 accent-[#264253]"
              />

              <span className="min-w-0">
                <span className="block font-black text-slate-950">
                  {labels.cashTitle}
                </span>

                <span className="mt-1 block text-sm leading-6 text-slate-600">
                  {labels.cashDescription}
                </span>

                <span className="mt-3 inline-flex rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-black text-emerald-800">
                  {labels.cashBadge}
                </span>
              </span>
            </label>

            <label className={optionClassName("sepa", !sepaEncryptionConfigured)}>
              <input
                type="radio"
                name="feePaymentMethod"
                value="sepa"
                required
                disabled={!sepaEncryptionConfigured}
                checked={paymentMethod === "sepa"}
                onChange={() => setPaymentMethod("sepa")}
                className="mt-1 h-4 w-4 shrink-0 accent-[#264253]"
              />

              <span className="min-w-0">
                <span className="block font-black text-slate-950">
                  {labels.sepaOptionTitle}
                </span>

                <span className="mt-1 block text-sm leading-6 text-slate-600">
                  {labels.sepaOptionDescription}
                </span>

                {!sepaEncryptionConfigured && (
                  <span className="mt-3 block rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold leading-5 text-amber-900">
                    {labels.sepaUnavailable}
                  </span>
                )}
              </span>
            </label>
          </div>
        </fieldset>
      </SectionCard>

      {paymentMethod === "sepa" && (
        <SectionCard
          eyebrow={labels.sepaEyebrow}
          title={labels.sepaTitle}
          description={labels.sepaDescription}
          actions={
            <div className="flex flex-wrap gap-2">
              <StatusPill tone="success">{labels.encryptedBadge}</StatusPill>
              <StatusPill tone="info">{labels.recurringBadge}</StatusPill>
            </div>
          }
        >
          <div className="grid min-w-0 gap-5 md:grid-cols-2">
            <div className="min-w-0">
              <label htmlFor="sepaAccountHolder" className={labelClassName}>
                {labels.accountHolder} *
              </label>

              <input
                id="sepaAccountHolder"
                name="sepaAccountHolder"
                required
                maxLength={150}
                autoComplete="name"
                placeholder={labels.accountHolderPlaceholder}
                className={controlClassName}
              />
            </div>

            <div className="min-w-0">
              <label htmlFor="sepaIban" className={labelClassName}>
                {labels.iban} *
              </label>

              <input
                id="sepaIban"
                name="sepaIban"
                required
                minLength={15}
                maxLength={42}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                placeholder={labels.ibanPlaceholder}
                className={`${controlClassName} font-mono uppercase tracking-wide placeholder:font-sans placeholder:normal-case placeholder:tracking-normal`}
              />
            </div>

            <div className="min-w-0">
              <label htmlFor="sepaBic" className={labelClassName}>
                {labels.bic}
              </label>

              <input
                id="sepaBic"
                name="sepaBic"
                maxLength={11}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                placeholder={labels.bicPlaceholder}
                className={`${controlClassName} font-mono uppercase tracking-wide placeholder:font-sans placeholder:normal-case placeholder:tracking-normal`}
              />
            </div>

            <div className="min-w-0">
              <label htmlFor="sepaBankName" className={labelClassName}>
                {labels.bankName}
              </label>

              <input
                id="sepaBankName"
                name="sepaBankName"
                maxLength={150}
                autoComplete="organization"
                placeholder={labels.bankNamePlaceholder}
                className={controlClassName}
              />
            </div>

            <div className="min-w-0">
              <label htmlFor="sepaMandatePlace" className={labelClassName}>
                {labels.mandatePlace} *
              </label>

              <input
                id="sepaMandatePlace"
                name="sepaMandatePlace"
                required
                maxLength={150}
                autoComplete="address-level2"
                placeholder={labels.mandatePlacePlaceholder}
                className={controlClassName}
              />
            </div>

            <LocalizedDateInput
              id="sepaMandateDate"
              name="sepaMandateDate"
              label={labels.mandateDate}
              locale={locale}
              defaultValue={today}
              max={today}
              required
            />
          </div>

          <div className="mt-5 rounded-2xl border border-[#264253]/30 bg-[#edf4f7] p-4 shadow-sm sm:p-5">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                id="sepaConsent"
                name="sepaConsent"
                type="checkbox"
                required
                className="mt-1 h-4 w-4 shrink-0 accent-[#264253]"
              />

              <span className="min-w-0">
                <span className="font-black text-slate-950">
                  {labels.sepaConsentTitle} *
                </span>

                <span className="mt-2 block break-words text-sm leading-6 text-slate-700">
                  {labels.sepaConsentText}
                </span>
              </span>
            </label>
          </div>

          <p className="mt-3 rounded-xl border border-slate-300 bg-slate-50 p-3 text-xs font-semibold leading-5 text-slate-600">
            {labels.sepaSecurityNote}
          </p>
        </SectionCard>
      )}
    </>
  );
}
