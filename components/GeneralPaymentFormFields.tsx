"use client";

import Link from "next/link";
import { useState } from "react";

type Student = {
  id: string;
  first_name: string;
  last_name: string;
};

type PaymentType =
  | "course_fee"
  | "membership_fee"
  | "donation"
  | "other";

type GeneralPaymentFormFieldsProps = {
  students: Student[];
  today: string;
};

export default function GeneralPaymentFormFields({
  students,
  today,
}: GeneralPaymentFormFieldsProps) {
  const [paymentType, setPaymentType] =
    useState<PaymentType>("course_fee");

  const isCourseFee = paymentType === "course_fee";

  const paymentTypeHint = isCourseFee
    ? "Kurs aidatı için öğrenci ve aidat ayı seçmelisin."
    : paymentType === "membership_fee"
      ? "Mitgliedschaft ödemesi için ödeyen kişinin adını yazmalısın."
      : paymentType === "donation"
        ? "Bağış için ödeyen kişinin adını yazmalısın."
        : "Diğer tahsilatlar için ödeyen kişinin adını yazmalısın.";

  return (
    <>
      <section>
        <h2 className="text-xl font-bold">Ödeme Bilgileri</h2>

        <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm text-blue-900">
          <p className="font-bold">Seçili ödeme türü</p>
          <p className="mt-1 leading-6">{paymentTypeHint}</p>
        </div>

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
              required
              value={paymentType}
              onChange={(event) =>
                setPaymentType(event.target.value as PaymentType)
              }
              className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
            >
              <option value="course_fee">Kurs Aidatı</option>
              <option value="membership_fee">Mitgliedschaft</option>
              <option value="donation">Spende / Bağış</option>
              <option value="other">Diğer</option>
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

          {isCourseFee ? (
            <>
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
                  Aidatın hangi öğrenciye ait olduğunu seç.
                </p>
              </div>

              <div>
                <label
                  htmlFor="forMonth"
                  className="mb-2 block text-sm font-semibold"
                >
                  Aidat Ayı *
                </label>

                <input
                  id="forMonth"
                  name="forMonth"
                  type="month"
                  required
                  defaultValue={today.slice(0, 7)}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
                />

                <p className="mt-2 text-xs text-slate-500">
                  Örn. Temmuz 2026 aidatı.
                </p>
              </div>
            </>
          ) : (
            <div className="md:col-span-2">
              <label
                htmlFor="payerName"
                className="mb-2 block text-sm font-semibold"
              >
                Ödeyen Kişi *
              </label>

              <input
                id="payerName"
                name="payerName"
                type="text"
                required
                placeholder="Örn. Ahmet Yılmaz"
                className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
              />

              <p className="mt-2 text-xs text-slate-500">
                Bu ödeme öğrenci aidatı olmadığı için ödeyen kişinin adını
                yazmalısın.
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
              placeholder="Örn. 50"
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
        </div>
      </section>

      <div className="my-8 border-t border-slate-200" />

      <section>
        <label
          htmlFor="note"
          className="mb-2 block text-sm font-semibold"
        >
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
          className="rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white transition hover:bg-blue-700"
        >
          Ödemeyi Kaydet
        </button>
      </div>
    </>
  );
}