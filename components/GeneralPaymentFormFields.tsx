"use client";

import Link from "next/link";
import { useState } from "react";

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

type PaymentType = "course_fee" | "membership_fee" | "donation" | "other";

type GeneralPaymentFormFieldsProps = {
  students: Student[];
  members: AssociationMember[];
  donors: Donor[];
  today: string;
};

function donorTypeLabel(type: Donor["donor_type"]) {
  return type === "organization" ? "Kurum" : "Kişi";
}

export default function GeneralPaymentFormFields({
  students,
  members = [],
  donors = [],
  today,
}: GeneralPaymentFormFieldsProps) {
  const [paymentType, setPaymentType] =
    useState<PaymentType>("course_fee");

  const isCourseFee = paymentType === "course_fee";
  const isMembershipFee = paymentType === "membership_fee";
  const isDonation = paymentType === "donation";
  const isOther = paymentType === "other";
  const hasRelatedMonth = isCourseFee || isMembershipFee || isDonation;

const relatedMonthLabel = isDonation ? "Bağış Dönemi / Ayı *" : "Aidat Ayı *";

const relatedMonthHelpText = isDonation
  ? "Bağışın hangi ay/dönem için kaydedildiğini seç."
  : "Ödemenin hangi aidat ayına ait olduğunu seç.";

  return (
    <>
      <section>
        <h2 className="text-xl font-bold">Ödeme Bilgileri</h2>

        <p className="mt-1 text-sm text-slate-500">
          Banka verisi uygulamaya aktarılmaz. Manuel banka ödemesi, yetkili
          kişinin bankada gördüğü ödemeyi sisteme elle girmesi anlamına gelir.
        </p>

        <div className="mt-6 grid gap-5 md:grid-cols-2">
          <div>
            <label
              htmlFor="paymentType"
              className="mb-2 block text-sm font-semibold"
            >
              Ödeme Türü *
            </label>

            <select
              id="paymentType"
              name="paymentType"
              value={paymentType}
              onChange={(event) =>
                setPaymentType(event.target.value as PaymentType)
              }
              className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
            >
              <option value="course_fee">Kurs Aidatı</option>
              <option value="membership_fee">Üyelik Aidatı</option>
              <option value="donation">Spende / Bağış</option>
              <option value="other">Diğer Ödeme</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="paymentMethod"
              className="mb-2 block text-sm font-semibold"
            >
              Ödeme Yöntemi *
            </label>

            <select
              id="paymentMethod"
              name="paymentMethod"
              required
              defaultValue="cash"
              className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
            >
              <option value="cash">Elden</option>
              <option value="manual_bank">Manuel Banka Ödemesi</option>
            </select>
          </div>

          {isCourseFee && (
            <div>
              <label
                htmlFor="studentId"
                className="mb-2 block text-sm font-semibold"
              >
                Öğrenci *
              </label>

              <select
                id="studentId"
                name="studentId"
                required
                defaultValue=""
                className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
              >
                <option value="" disabled>
                  Öğrenci seçiniz
                </option>

                {students.map((student) => (
                  <option key={student.id} value={student.id}>
                    {student.first_name} {student.last_name}
                  </option>
                ))}
              </select>

              <p className="mt-2 text-xs text-slate-500">
                Listede yalnızca aktif öğrenciler görünür.
              </p>
            </div>
          )}

          {isMembershipFee && (
            <div>
              <label
                htmlFor="associationMemberId"
                className="mb-2 block text-sm font-semibold"
              >
                Üye *
              </label>

              <select
                id="associationMemberId"
                name="associationMemberId"
                required
                defaultValue=""
                className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
              >
                <option value="" disabled>
                  Üye seçiniz
                </option>

                {members.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.first_name} {member.last_name}
                    {member.member_number ? ` · ${member.member_number}` : ""}
                  </option>
                ))}
              </select>

              <p className="mt-2 text-xs text-slate-500">
                Listede yalnızca aktif ve silinmemiş üyeler görünür.{" "}
                <Link
                  href="/uyeler/yeni"
                  className="font-bold text-blue-600 hover:underline"
                >
                  Yeni üye ekle
                </Link>
              </p>
            </div>
          )}

          {isDonation && (
            <div>
              <label
                htmlFor="donorId"
                className="mb-2 block text-sm font-semibold"
              >
                Bağışçı *
              </label>

              <select
                id="donorId"
                name="donorId"
                required
                defaultValue=""
                className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
              >
                <option value="" disabled>
                  Bağışçı seçiniz
                </option>

                {donors.map((donor) => (
                  <option key={donor.id} value={donor.id}>
                    {donor.display_name} · {donorTypeLabel(donor.donor_type)}
                  </option>
                ))}
              </select>

              <p className="mt-2 text-xs text-slate-500">
                Listede yalnızca aktif ve silinmemiş bağışçılar görünür.{" "}
                <Link
                  href="/bagiscilar/yeni"
                  className="font-bold text-blue-600 hover:underline"
                >
                  Yeni bağışçı ekle
                </Link>
              </p>
            </div>
          )}

          {isOther && (
            <div>
              <label
                htmlFor="payerName"
                className="mb-2 block text-sm font-semibold"
              >
                Ödeyen Kişi / Kurum *
              </label>

              <input
                id="payerName"
                name="payerName"
                required
                placeholder="Örn. Ahmet Yılmaz veya ABC GmbH"
                className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
              />

              <p className="mt-2 text-xs text-slate-500">
                Diğer ödeme türünde serbest ödeyen adı girilir.
              </p>
            </div>
          )}

          <div>
            <label
              htmlFor="amount"
              className="mb-2 block text-sm font-semibold"
            >
              Tutar (€) *
            </label>

            <input
              id="amount"
              name="amount"
              type="number"
              min="0.01"
              step="0.01"
              required
              placeholder="Örn. 40"
              className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label
              htmlFor="paymentDate"
              className="mb-2 block text-sm font-semibold"
            >
              Ödeme Tarihi *
            </label>

            <input
              id="paymentDate"
              name="paymentDate"
              type="date"
              required
              defaultValue={today}
              className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
            />
          </div>

       {hasRelatedMonth && (
  <div>
    <label
      htmlFor="forMonth"
      className="mb-2 block text-sm font-semibold"
    >
      {relatedMonthLabel}
    </label>

    <input
      id="forMonth"
      name="forMonth"
      type="month"
      required
      className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
    />

    <p className="mt-2 text-xs text-slate-500">
      {relatedMonthHelpText}
    </p>
  </div>
)}
        </div>

        {isMembershipFee && members.length === 0 && (
          <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-800">
            <p className="font-bold">Henüz aktif üye kaydı yok.</p>
            <p className="mt-1 text-sm">
              Üyelik aidatı kaydedebilmek için önce bir üye oluşturmalısın.
            </p>
          </div>
        )}

        {isDonation && donors.length === 0 && (
          <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-800">
            <p className="font-bold">Henüz aktif bağışçı kaydı yok.</p>
            <p className="mt-1 text-sm">
              Bağış kaydedebilmek için önce bir bağışçı oluşturmalısın.
            </p>
          </div>
        )}
      </section>

      <div className="my-8 border-t border-slate-200" />

      <section>
        <label htmlFor="note" className="mb-2 block text-sm font-semibold">
          Not
        </label>

        <textarea
          id="note"
          name="note"
          rows={4}
          placeholder="Örn. Temmuz aidatı elden teslim alındı."
          className="w-full resize-none rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
        />
      </section>

      <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Link
          href="/odemeler"
          className="rounded-xl border border-slate-200 px-5 py-3 text-center font-semibold text-slate-700 hover:bg-slate-50"
        >
          İptal
        </Link>

        <button
          type="submit"
          className="rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white transition hover:bg-emerald-700"
        >
          Ödemeyi Kaydet
        </button>
      </div>
    </>
  );
}