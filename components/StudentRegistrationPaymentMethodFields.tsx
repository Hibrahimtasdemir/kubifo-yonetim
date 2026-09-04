"use client";

import { useState } from "react";
import LocalizedDateInput from "@/components/ui/LocalizedDateInput";
import SectionCard from "@/components/ui/SectionCard";
import StatusPill from "@/components/ui/StatusPill";

type RegistrationPaymentMethod =
  | ""
  | "cash"
  | "sepa";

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

export default function StudentRegistrationPaymentMethodFields({
  locale,
  today,
  sepaEncryptionConfigured,
  labels,
}: StudentRegistrationPaymentMethodFieldsProps) {
  const [
    paymentMethod,
    setPaymentMethod,
  ] = useState<RegistrationPaymentMethod>("");

  const optionClassName = (
    value: Exclude<
      RegistrationPaymentMethod,
      ""
    >,
    disabled = false,
  ) => {
    const selected =
      paymentMethod === value;

    return [
      "relative flex min-h-28 cursor-pointer items-start gap-3 rounded-2xl border p-4 transition sm:p-5",
      selected
        ? "border-violet-400 bg-violet-50 ring-4 ring-violet-500/10"
        : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50",
      disabled
        ? "cursor-not-allowed opacity-60 hover:border-slate-200 hover:bg-white"
        : "",
    ]
      .filter(Boolean)
      .join(" ");
  };

  return (
    <>
      <SectionCard
        eyebrow={
          labels.paymentEyebrow
        }
        title={
          labels.paymentTitle
        }
        description={
          labels.paymentDescription
        }
      >
        <fieldset>
          <legend className="sr-only">
            {labels.paymentTitle}
          </legend>

          <div className="grid gap-3 md:grid-cols-2">
            <label
              className={optionClassName(
                "cash",
              )}
            >
              <input
                type="radio"
                name="feePaymentMethod"
                value="cash"
                required
                checked={
                  paymentMethod ===
                  "cash"
                }
                onChange={() =>
                  setPaymentMethod(
                    "cash",
                  )
                }
                className="mt-1 h-4 w-4 shrink-0 accent-violet-600"
              />

              <span className="min-w-0">
                <span className="block font-black text-slate-950">
                  {
                    labels.cashTitle
                  }
                </span>

                <span className="mt-1 block text-sm leading-6 text-slate-600">
                  {
                    labels.cashDescription
                  }
                </span>

                <span className="mt-3 inline-flex rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-black text-emerald-800">
                  {
                    labels.cashBadge
                  }
                </span>
              </span>
            </label>

            <label
              className={optionClassName(
                "sepa",
                !sepaEncryptionConfigured,
              )}
            >
              <input
                type="radio"
                name="feePaymentMethod"
                value="sepa"
                required
                disabled={
                  !sepaEncryptionConfigured
                }
                checked={
                  paymentMethod ===
                  "sepa"
                }
                onChange={() =>
                  setPaymentMethod(
                    "sepa",
                  )
                }
                className="mt-1 h-4 w-4 shrink-0 accent-violet-600"
              />

              <span className="min-w-0">
                <span className="block font-black text-slate-950">
                  {
                    labels.sepaOptionTitle
                  }
                </span>

                <span className="mt-1 block text-sm leading-6 text-slate-600">
                  {
                    labels.sepaOptionDescription
                  }
                </span>

                {!sepaEncryptionConfigured && (
                  <span className="mt-3 block rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold leading-5 text-amber-900">
                    {
                      labels.sepaUnavailable
                    }
                  </span>
                )}
              </span>
            </label>
          </div>
        </fieldset>
      </SectionCard>

      {paymentMethod ===
        "sepa" && (
        <SectionCard
          eyebrow={
            labels.sepaEyebrow
          }
          title={
            labels.sepaTitle
          }
          description={
            labels.sepaDescription
          }
          actions={
            <div className="flex flex-wrap gap-2">
              <StatusPill tone="success">
                {
                  labels.encryptedBadge
                }
              </StatusPill>

              <StatusPill tone="info">
                {
                  labels.recurringBadge
                }
              </StatusPill>
            </div>
          }
        >
          <div className="grid min-w-0 gap-4 md:grid-cols-2">
            <div className="min-w-0">
              <label
                htmlFor="sepaAccountHolder"
                className="mb-2 block text-sm font-semibold"
              >
                {
                  labels.accountHolder
                }{" "}
                *
              </label>

              <input
                id="sepaAccountHolder"
                name="sepaAccountHolder"
                required
                maxLength={150}
                autoComplete="name"
                placeholder={
                  labels.accountHolderPlaceholder
                }
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
              />
            </div>

            <div className="min-w-0">
              <label
                htmlFor="sepaIban"
                className="mb-2 block text-sm font-semibold"
              >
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
                placeholder={
                  labels.ibanPlaceholder
                }
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 font-mono uppercase tracking-wide outline-none transition placeholder:font-sans placeholder:normal-case placeholder:tracking-normal focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
              />
            </div>

            <div className="min-w-0">
              <label
                htmlFor="sepaBic"
                className="mb-2 block text-sm font-semibold"
              >
                {labels.bic}
              </label>

              <input
                id="sepaBic"
                name="sepaBic"
                maxLength={11}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                placeholder={
                  labels.bicPlaceholder
                }
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 font-mono uppercase tracking-wide outline-none transition placeholder:font-sans placeholder:normal-case placeholder:tracking-normal focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
              />
            </div>

            <div className="min-w-0">
              <label
                htmlFor="sepaBankName"
                className="mb-2 block text-sm font-semibold"
              >
                {labels.bankName}
              </label>

              <input
                id="sepaBankName"
                name="sepaBankName"
                maxLength={150}
                autoComplete="organization"
                placeholder={
                  labels.bankNamePlaceholder
                }
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
              />
            </div>

            <div className="min-w-0">
              <label
                htmlFor="sepaMandatePlace"
                className="mb-2 block text-sm font-semibold"
              >
                {
                  labels.mandatePlace
                }{" "}
                *
              </label>

              <input
                id="sepaMandatePlace"
                name="sepaMandatePlace"
                required
                maxLength={150}
                autoComplete="address-level2"
                placeholder={
                  labels.mandatePlacePlaceholder
                }
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
              />
            </div>

            <LocalizedDateInput
              id="sepaMandateDate"
              name="sepaMandateDate"
              label={
                labels.mandateDate
              }
              locale={locale}
              defaultValue={today}
              max={today}
              required
            />
          </div>

          <div className="mt-5 rounded-2xl border border-blue-200 bg-blue-50 p-4 sm:p-5">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                id="sepaConsent"
                name="sepaConsent"
                type="checkbox"
                required
                className="mt-1 h-4 w-4 shrink-0 accent-blue-700"
              />

              <span className="min-w-0">
                <span className="font-black text-blue-950">
                  {
                    labels.sepaConsentTitle
                  }{" "}
                  *
                </span>

                <span className="mt-2 block break-words text-sm leading-6 text-blue-900">
                  {
                    labels.sepaConsentText
                  }
                </span>
              </span>
            </label>
          </div>

          <p className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs font-semibold leading-5 text-slate-600">
            {
              labels.sepaSecurityNote
            }
          </p>
        </SectionCard>
      )}
    </>
  );
}
