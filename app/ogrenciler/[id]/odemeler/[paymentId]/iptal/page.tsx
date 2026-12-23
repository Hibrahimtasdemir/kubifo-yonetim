import Link from "next/link";
import {
  getLocale,
  getTranslations,
} from "next-intl/server";
import { notFound } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getBankPaymentOrigin } from "@/lib/bank-import/get-bank-payment-origin";
import BankPaymentOriginNotice from "@/components/BankPaymentOriginNotice";
import { cancelPayment } from "./actions";
import SubmitButton from "@/components/ui/SubmitButton";

type Student = {
  id: string;
  first_name: string;
  last_name: string;
};

type Payment = {
  id: string;
  payment_type: string;
  payment_method: string;
  amount: number;
  payment_date: string;
  for_month: string | null;
  receipt_number: string;
  status: string;
};

type CancelPaymentPageProps = {
  params: Promise<{
    id: string;
    paymentId: string;
  }>;
  searchParams: Promise<{
    error?: string;
  }>;
};

function getIntlLocale(locale: string) {
  return locale === "de"
    ? "de-DE"
    : "tr-TR";
}

function formatEuro(
  amount: number,
  locale: string
) {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "EUR",
  }).format(amount);
}

function formatDate(
  dateValue: string,
  locale: string
) {
  const date = new Date(
    `${dateValue.slice(0, 10)}T12:00:00`
  );

  if (Number.isNaN(date.getTime())) {
    return dateValue;
  }

  return new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(date);
}

export default async function CancelPaymentPage({
  params,
  searchParams,
}: CancelPaymentPageProps) {
  const [, locale, t] =
    await Promise.all([
      requireAnyRole(
        "admin",
        "finance"
      ),
      getLocale(),
      getTranslations(
        "Students.paymentCancel"
      ),
    ]);

  const {
    id: studentId,
    paymentId,
  } = await params;

  const { error: formError } =
    await searchParams;

  const [
    studentResponse,
    paymentResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("students")
      .select(
        "id, first_name, last_name"
      )
      .eq("id", studentId)
      .maybeSingle(),

    supabaseAdmin
      .from("payments")
      .select(
        "id, payment_type, payment_method, amount, payment_date, for_month, receipt_number, status"
      )
      .eq("id", paymentId)
      .eq("student_id", studentId)
      .maybeSingle(),
  ]);

  if (
    studentResponse.error ||
    !studentResponse.data ||
    paymentResponse.error ||
    !paymentResponse.data
  ) {
    notFound();
  }

  const student =
    studentResponse.data as Student;

  const payment =
    paymentResponse.data as Payment;

  const bankOrigin = await getBankPaymentOrigin(
    payment.id,
    payment.status
  );

  const studentFullName =
    `${student.first_name} ${student.last_name}`.trim();

  const intlLocale =
    getIntlLocale(locale);

  const paymentTypeLabels: Record<
    string,
    string
  > = {
    course_fee: t(
      "paymentTypes.courseFee"
    ),
    membership_fee: t(
      "paymentTypes.membershipFee"
    ),
    donation: t(
      "paymentTypes.donation"
    ),
    other: t(
      "paymentTypes.other"
    ),
  };

  const paymentMethodLabels: Record<
    string,
    string
  > = {
    cash: t(
      "paymentMethods.cash"
    ),
    manual_bank: t(
      "paymentMethods.manualBank"
    ),
  };

  if (
    payment.status !== "cancelled" &&
    bankOrigin.kind !== "none"
  ) {
    return (
      <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
        <div className="mx-auto max-w-3xl space-y-6">
          <Link
            href={`/ogrenciler/${student.id}`}
            className="inline-block font-semibold text-blue-600 hover:underline"
          >
            {t("actions.backToDetail")}
          </Link>

          <BankPaymentOriginNotice
            origin={bankOrigin}
            german={locale === "de"}
          />
        </div>
      </main>
    );
  }

  if (payment.status === "cancelled") {
    return (
      <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
        <div className="mx-auto max-w-3xl rounded-2xl bg-white p-8 shadow-sm">
          <h1 className="text-2xl font-bold text-red-700">
            {t(
              "alreadyCancelled.title"
            )}
          </h1>

          <p className="mt-3 text-slate-600">
            {t(
              "alreadyCancelled.description"
            )}
          </p>

          {bankOrigin.kind !== "none" && (
            <div className="mt-6">
              <BankPaymentOriginNotice
                origin={bankOrigin}
                german={locale === "de"}
              />
            </div>
          )}

          <Link
            href={`/ogrenciler/${student.id}`}
            className="mt-6 inline-block font-semibold text-blue-600 hover:underline"
          >
            ← {t("actions.backToDetail")}
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-3xl">
        <header className="mb-8 rounded-2xl bg-white p-6 shadow-sm">
          <Link
            href={`/ogrenciler/${student.id}`}
            className="text-sm font-semibold text-blue-600 hover:underline"
          >
            ← {t("actions.backToDetail")}
          </Link>

          <p className="mt-5 text-sm font-bold tracking-widest text-red-600">
            {t("header.eyebrow")}
          </p>

          <h1 className="mt-2 text-3xl font-bold">
            {t("header.title")}
          </h1>

          <p className="mt-2 text-slate-500">
            {t("header.description")}
          </p>
        </header>

        {formError && (
          <div
            role="alert"
            className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800"
          >
            <p className="font-bold">
              {t("errors.formTitle")}
            </p>

            <p className="mt-1 text-sm">
              {formError}
            </p>
          </div>
        )}

        <form
          action={cancelPayment}
          className="rounded-2xl bg-white p-6 shadow-sm md:p-8"
        >
          <input
            type="hidden"
            name="studentId"
            value={student.id}
          />

          <input
            type="hidden"
            name="paymentId"
            value={payment.id}
          />

          <section className="rounded-xl bg-slate-50 p-5">
            <h2 className="text-lg font-bold">
              {t("summary.title")}
            </h2>

            <dl className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-sm text-slate-500">
                  {t(
                    "summary.student"
                  )}
                </dt>

                <dd className="mt-1 font-semibold">
                  {studentFullName}
                </dd>
              </div>

              <div>
                <dt className="text-sm text-slate-500">
                  {t(
                    "summary.receiptNumber"
                  )}
                </dt>

                <dd className="mt-1 font-mono font-semibold">
                  {payment.receipt_number}
                </dd>
              </div>

              <div>
                <dt className="text-sm text-slate-500">
                  {t(
                    "summary.paymentType"
                  )}
                </dt>

                <dd className="mt-1 font-semibold">
                  {paymentTypeLabels[
                    payment.payment_type
                  ] ?? payment.payment_type}
                </dd>
              </div>

              <div>
                <dt className="text-sm text-slate-500">
                  {t(
                    "summary.paymentMethod"
                  )}
                </dt>

                <dd className="mt-1 font-semibold">
                  {paymentMethodLabels[
                    payment.payment_method
                  ] ??
                    payment.payment_method}
                </dd>
              </div>

              <div>
                <dt className="text-sm text-slate-500">
                  {t("summary.amount")}
                </dt>

                <dd className="mt-1 font-semibold">
                  {formatEuro(
                    payment.amount,
                    intlLocale
                  )}
                </dd>
              </div>

              <div>
                <dt className="text-sm text-slate-500">
                  {t(
                    "summary.paymentDate"
                  )}
                </dt>

                <dd className="mt-1 font-semibold">
                  {formatDate(
                    payment.payment_date,
                    intlLocale
                  )}
                </dd>
              </div>
            </dl>
          </section>

          <div className="mt-8">
            <label
              htmlFor="cancellationReason"
              className="mb-2 block text-sm font-semibold"
            >
              {t("form.reasonLabel")} *
            </label>

            <textarea
              id="cancellationReason"
              name="cancellationReason"
              required
              minLength={10}
              maxLength={500}
              rows={4}
              placeholder={t(
                "form.reasonPlaceholder"
              )}
              className="w-full resize-none rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-red-500"
            />

            <p className="mt-2 text-xs text-slate-500">
              {t("form.reasonHelp")}
            </p>
          </div>

          <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Link
              href={`/ogrenciler/${student.id}`}
              className="rounded-xl border border-slate-200 px-5 py-3 text-center font-semibold text-slate-700 hover:bg-slate-50"
            >
              {t("actions.cancel")}
            </Link>

            <SubmitButton
              variant="danger"
              pendingText={t(
                "submit.pending"
              )}
            >
              {t("submit.label")}
            </SubmitButton>
          </div>
        </form>
      </div>
    </main>
  );
}
