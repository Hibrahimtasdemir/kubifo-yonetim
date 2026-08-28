"use client";

import Link from "next/link";
import { useLocale } from "next-intl";
import { useState } from "react";
import { useFormStatus } from "react-dom";
import StatusPill from "@/components/ui/StatusPill";

type Student = {
  id: string;
  first_name: string;
  last_name: string;
};

type AssociationMember = {
  id: string;
  member_number: string | null;
  first_name: string;
  last_name: string;
};

type Donor = {
  id: string;
  donor_type: "person" | "organization";
  display_name: string;
};

type PaymentType =
  | "course_fee"
  | "membership_fee"
  | "donation"
  | "other";

type GeneralPaymentFormFieldsProps = {
  students: Student[];
  members: AssociationMember[];
  donors: Donor[];
  today: string;
  defaultPaymentType?: PaymentType;
  defaultAssociationMemberId?: string;
};

type PaymentTypeOption = {
  value: PaymentType;
  title: string;
  description: string;
  tone:
    | "info"
    | "violet"
    | "success"
    | "neutral";
  selectedClassName: string;
};

function getPaymentTypeOptions(isGerman: boolean): PaymentTypeOption[] {
  return [
  {
    value: "course_fee",
    title: isGerman ? "Bildungsbeitrag" : "Eğitim Aidatı",
    description:
      isGerman ? "Monatlicher Bildungsbeitrag eines aktiven Schülers." : "Aktif bir öğrencinin aylık eğitim aidatı.",
    tone: "info",
    selectedClassName:
      "border-blue-500 bg-blue-50 ring-2 ring-blue-100",
  },
  {
    value: "membership_fee",
    title: isGerman ? "Mitgliedsbeitrag" : "Üyelik Aidatı",
    description:
      isGerman ? "Mitgliedsbeitrag eines aktiven Vereinsmitglieds." : "Aktif dernek üyesinin üyelik aidatı.",
    tone: "violet",
    selectedClassName:
      "border-violet-500 bg-violet-50 ring-2 ring-violet-100",
  },
  {
    value: "donation",
    title: isGerman ? "Spende" : "Bağış",
    description:
      isGerman ? "Zahlung eines registrierten privaten oder institutionellen Spenders." : "Kayıtlı kişi veya kurum bağışçının ödemesi.",
    tone: "success",
    selectedClassName:
      "border-emerald-500 bg-emerald-50 ring-2 ring-emerald-100",
  },
  {
    value: "other",
    title: isGerman ? "Sonstige Einnahme" : "Diğer Gelir",
    description:
      isGerman ? "Sonstige Einnahme von einer bestimmten Person oder Organisation." : "Belirli bir kişi veya kurumdan alınan diğer gelir.",
    tone: "neutral",
    selectedClassName:
      "border-slate-500 bg-slate-50 ring-2 ring-slate-100",
  },
  ];
}

function donorTypeLabel(
  type: Donor["donor_type"],
  isGerman: boolean
) {
  return type === "organization"
    ? (isGerman ? "Organisation" : "Kurum")
    : (isGerman ? "Person" : "Kişi");
}

function SubmitPaymentButton({
  disabled,
  isGerman,
}: {
  disabled: boolean;
  isGerman: boolean;
}) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={disabled || pending}
      aria-disabled={disabled || pending}
      className="inline-flex min-h-12 items-center justify-center rounded-xl bg-emerald-600 px-6 py-3 font-bold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
    >
      {pending
        ? (isGerman ? "Zahlung wird gespeichert..." : "Ödeme Kaydediliyor...")
        : (isGerman ? "Zahlung speichern" : "Ödemeyi Kaydet")}
    </button>
  );
}

export default function GeneralPaymentFormFields({
  students,
  members = [],
  donors = [],
  today,
  defaultPaymentType = "course_fee",
  defaultAssociationMemberId = "",
}: GeneralPaymentFormFieldsProps) {
  const locale = useLocale();
  const isGerman = locale === "de";
  const paymentTypeOptions = getPaymentTypeOptions(isGerman);

  const [paymentType, setPaymentType] =
    useState<PaymentType>(defaultPaymentType);

  const validDefaultAssociationMemberId =
    members.some(
      (member) =>
        member.id === defaultAssociationMemberId
    )
      ? defaultAssociationMemberId
      : "";

  const isCourseFee =
    paymentType === "course_fee";
  const isMembershipFee =
    paymentType === "membership_fee";
  const isDonation =
    paymentType === "donation";
  const isOther = paymentType === "other";

  const hasRelatedMonth =
    isCourseFee ||
    isMembershipFee ||
    isDonation;

  const defaultMonth = today.slice(0, 7);

  const relatedMonthLabel = isDonation
    ? (isGerman ? "Spendenzeitraum / Monat *" : "Bağış Dönemi / Ayı *")
    : (isGerman ? "Beitragsmonat *" : "Aidat Ayı *");

  const relatedMonthHelpText = isDonation
    ? (isGerman
        ? "Wähle den Monat oder Zeitraum, für den die Spende erfasst wird."
        : "Bağışın hangi ay veya dönem için kaydedildiğini seç.")
    : (isGerman
        ? "Wähle den Beitragsmonat, zu dem die Zahlung gehört."
        : "Ödemenin hangi aidat ayına ait olduğunu seç.");

  const missingRequiredRelation =
    (isCourseFee && students.length === 0) ||
    (isMembershipFee && members.length === 0) ||
    (isDonation && donors.length === 0);

  return (
    <>
      <section>
        <div>
          <p className="text-xs font-black tracking-[0.16em] text-blue-600">
            {isGerman ? "SCHRITT 1" : "1. ADIM"}
          </p>

          <h2 className="mt-2 text-xl font-black text-slate-950">
            {isGerman ? "Zahlungsart wählen" : "Ödeme Türünü Seç"}
          </h2>

          <p className="mt-1 text-sm leading-6 text-slate-500">
            Seçilen ödeme türüne göre öğrenci, üye,
            bağışçı veya serbest ödeyen alanı
            gösterilir.
          </p>
        </div>

        <input
          type="hidden"
          name="paymentType"
          value={paymentType}
        />

        <div
          role="radiogroup"
          aria-label={isGerman ? "Zahlungsart" : "Ödeme türü"}
          className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
        >
          {paymentTypeOptions.map((option) => {
            const isSelected =
              paymentType === option.value;

            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() =>
                  setPaymentType(option.value)
                }
                className={`rounded-2xl border p-4 text-left transition ${
                  isSelected
                    ? option.selectedClassName
                    : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                }`}
              >
                <StatusPill tone={option.tone}>
                  {isSelected
                    ? (isGerman ? "Ausgewählt" : "Seçili")
                    : option.title}
                </StatusPill>

                <p className="mt-3 font-black text-slate-900">
                  {option.title}
                </p>

                <p className="mt-1 text-xs leading-5 text-slate-500">
                  {option.description}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      <div className="my-8 border-t border-slate-200" />

      <section>
        <div>
          <p className="text-xs font-black tracking-[0.16em] text-blue-600">
            {isGerman ? "SCHRITT 2" : "2. ADIM"}
          </p>

          <h2 className="mt-2 text-xl font-black text-slate-950">
            {isGerman ? "Zahlungsdaten eingeben" : "Tahsilat Bilgilerini Gir"}
          </h2>

          <p className="mt-1 text-sm leading-6 text-slate-500">
            Manuel banka seçeneği, bankada görülen
            hareketin yetkili kişi tarafından sisteme
            elle kaydedildiğini ifade eder.
          </p>
        </div>

        <div className="mt-6 grid gap-5 md:grid-cols-2">
          <div>
            <label
              htmlFor="paymentMethod"
              className="mb-2 block text-sm font-bold text-slate-800"
            >
              {isGerman ? "Zahlungsmethode *" : "Ödeme Yöntemi *"}
            </label>

            <select
              id="paymentMethod"
              name="paymentMethod"
              required
              defaultValue="cash"
              className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            >
              <option value="cash">
                {isGerman ? "Bar" : "Elden"}
              </option>
              <option value="manual_bank">
                {isGerman ? "Manuelle Bankzahlung" : "Manuel Banka"}
              </option>
            </select>
          </div>

          {isCourseFee && (
            <div>
              <label
                htmlFor="studentId"
                className="mb-2 block text-sm font-bold text-slate-800"
              >
                {isGerman ? "Schüler *" : "Öğrenci *"}
              </label>

              <select
                id="studentId"
                name="studentId"
                required
                defaultValue=""
                disabled={students.length === 0}
                className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-slate-100"
              >
                <option value="" disabled>
                  {students.length > 0
                    ? (isGerman ? "Schüler auswählen" : "Öğrenci seçiniz")
                    : (isGerman ? "Keine aktiven Schüler gefunden" : "Aktif öğrenci bulunamadı")}
                </option>

                {students.map((student) => (
                  <option
                    key={student.id}
                    value={student.id}
                  >
                    {student.first_name}{" "}
                    {student.last_name}
                  </option>
                ))}
              </select>

              <p className="mt-2 text-xs text-slate-500">
                Yalnızca aktif öğrenciler
                listelenir.
              </p>
            </div>
          )}

          {isMembershipFee && (
            <div>
              <label
                htmlFor="associationMemberId"
                className="mb-2 block text-sm font-bold text-slate-800"
              >
                {isGerman ? "Mitglied *" : "Üye *"}
              </label>

              <select
                id="associationMemberId"
                name="associationMemberId"
                required
                defaultValue={validDefaultAssociationMemberId}
                disabled={members.length === 0}
                className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-slate-100"
              >
                <option value="" disabled>
                  {members.length > 0
                    ? (isGerman ? "Mitglied auswählen" : "Üye seçiniz")
                    : (isGerman ? "Keine aktiven Mitglieder gefunden" : "Aktif üye bulunamadı")}
                </option>

                {members.map((member) => (
                  <option
                    key={member.id}
                    value={member.id}
                  >
                    {member.first_name}{" "}
                    {member.last_name}
                    {member.member_number
                      ? ` · ${member.member_number}`
                      : ""}
                  </option>
                ))}
              </select>

              <p className="mt-2 text-xs text-slate-500">
                Aktif ve silinmemiş üyeler
                listelenir.{" "}
                <Link
                  href="/uyeler/yeni"
                  className="font-bold text-blue-600 hover:underline"
                >
                  {isGerman ? "Neues Mitglied hinzufügen" : "Yeni üye ekle"}
                </Link>
              </p>
            </div>
          )}

          {isDonation && (
            <div>
              <label
                htmlFor="donorId"
                className="mb-2 block text-sm font-bold text-slate-800"
              >
                {isGerman ? "Spender *" : "Bağışçı *"}
              </label>

              <select
                id="donorId"
                name="donorId"
                required
                defaultValue=""
                disabled={donors.length === 0}
                className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-slate-100"
              >
                <option value="" disabled>
                  {donors.length > 0
                    ? (isGerman ? "Spender auswählen" : "Bağışçı seçiniz")
                    : (isGerman ? "Keine aktiven Spender gefunden" : "Aktif bağışçı bulunamadı")}
                </option>

                {donors.map((donor) => (
                  <option
                    key={donor.id}
                    value={donor.id}
                  >
                    {donor.display_name} ·{" "}
                    {donorTypeLabel(
                      donor.donor_type,
                      isGerman
                    )}
                  </option>
                ))}
              </select>

              <p className="mt-2 text-xs text-slate-500">
                Aktif ve silinmemiş bağışçılar
                listelenir.{" "}
                <Link
                  href="/bagiscilar/yeni"
                  className="font-bold text-blue-600 hover:underline"
                >
                  {isGerman ? "Neuen Spender hinzufügen" : "Yeni bağışçı ekle"}
                </Link>
              </p>
            </div>
          )}

          {isOther && (
            <div>
              <label
                htmlFor="payerName"
                className="mb-2 block text-sm font-bold text-slate-800"
              >
                {isGerman ? "Zahlende Person / Organisation *" : "Ödeyen Kişi / Kurum *"}
              </label>

              <input
                id="payerName"
                name="payerName"
                required
                autoComplete="name"
                placeholder={isGerman ? "z. B. Ahmet Yılmaz oder ABC GmbH" : "Örn. Ahmet Yılmaz veya ABC GmbH"}
                className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />

              <p className="mt-2 text-xs text-slate-500">
                Diğer gelir türünde ödeyen adı
                serbest olarak girilir.
              </p>
            </div>
          )}

          <div>
            <label
              htmlFor="amount"
              className="mb-2 block text-sm font-bold text-slate-800"
            >
              {isGerman ? "Betrag (€) *" : "Tutar (€) *"}
            </label>

            <input
              id="amount"
              name="amount"
              type="number"
              inputMode="decimal"
              min="0.01"
              step="0.01"
              required
              placeholder={isGerman ? "z. B. 40,00" : "Örn. 40,00"}
              className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label
              htmlFor="paymentDate"
              className="mb-2 block text-sm font-bold text-slate-800"
            >
              {isGerman ? "Zahlungsdatum *" : "Ödeme Tarihi *"}
            </label>

            <input
              id="paymentDate"
              name="paymentDate"
              type="date"
              required
              defaultValue={today}
              className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          {hasRelatedMonth && (
            <div>
              <label
                htmlFor="forMonth"
                className="mb-2 block text-sm font-bold text-slate-800"
              >
                {relatedMonthLabel}
              </label>

              <input
                key={paymentType}
                id="forMonth"
                name="forMonth"
                type="month"
                required
                defaultValue={defaultMonth}
                className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />

              <p className="mt-2 text-xs text-slate-500">
                {relatedMonthHelpText}
              </p>
            </div>
          )}
        </div>

        {missingRequiredRelation && (
          <div
            role="alert"
            className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900"
          >
            <p className="font-bold">
              Bu ödeme türü şu anda
              kaydedilemez.
            </p>

            <p className="mt-1 text-sm leading-6">
              {isCourseFee &&
                "Eğitim aidatı için önce aktif bir öğrenci bulunmalıdır."}
              {isMembershipFee &&
                "Üyelik aidatı için önce aktif bir üye oluşturmalısın."}
              {isDonation &&
                "Bağış kaydı için önce aktif bir bağışçı oluşturmalısın."}
            </p>
          </div>
        )}
      </section>

      <div className="my-8 border-t border-slate-200" />

      <section>
        <label
          htmlFor="note"
          className="mb-2 block text-sm font-bold text-slate-800"
        >
          {isGerman ? "Beschreibung / Notiz" : "Açıklama / Not"}
        </label>

        <textarea
          id="note"
          name="note"
          rows={4}
          maxLength={1000}
          placeholder={isGerman ? "z. B. Bildungsbeitrag für Juli bar erhalten." : "Örn. Temmuz eğitim aidatı elden teslim alındı."}
          className="w-full resize-y rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        />

        <p className="mt-2 text-xs text-slate-500">
          Makbuzda veya işlem geçmişinde görünmesi
          gereken kısa açıklamayı yazabilirsin.
        </p>
      </section>

      <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Link
          href="/odemeler"
          className="inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-center font-bold text-slate-700 transition hover:bg-slate-50"
        >
          {isGerman ? "Abbrechen" : "İptal"}
        </Link>

        <SubmitPaymentButton
          disabled={missingRequiredRelation}
          isGerman={isGerman}
        />
      </div>
    </>
  );
}