import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { cancelPayment } from "./actions";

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

function formatEuro(amount: number) {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(amount);
}

function paymentTypeLabel(paymentType: string) {
  const labels: Record<string, string> = {
    course_fee: "Kurs Aidatı",
    membership_fee: "Mitgliedschaft",
    donation: "Spende / Bağış",
    other: "Diğer",
  };

  return labels[paymentType] ?? paymentType;
}

function paymentMethodLabel(paymentMethod: string) {
  const labels: Record<string, string> = {
    cash: "Elden",
    manual_bank: "Manuel Banka",
  };

  return labels[paymentMethod] ?? paymentMethod;
}

export default async function CancelPaymentPage({
  params,
  searchParams,
}: CancelPaymentPageProps) {
  await requireAnyRole("admin", "finance");

  const { id: studentId, paymentId } = await params;
  const { error: formError } = await searchParams;

  const [studentResponse, paymentResponse] = await Promise.all([
    supabaseAdmin
      .from("students")
      .select("id, first_name, last_name")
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

  const student = studentResponse.data as Student;
  const payment = paymentResponse.data as Payment;

  if (payment.status === "cancelled") {
    return (
      <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
        <div className="mx-auto max-w-3xl rounded-2xl bg-white p-8 shadow-sm">
          <h1 className="text-2xl font-bold text-red-700">
            Bu ödeme zaten iptal edilmiş
          </h1>

          <p className="mt-3 text-slate-600">
            Aynı ödeme kaydı ikinci kez iptal edilemez.
          </p>

          <Link
            href={`/ogrenciler/${student.id}`}
            className="mt-6 inline-block font-semibold text-blue-600 hover:underline"
          >
            ← Öğrenci detayına dön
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
            ← Öğrenci detayına dön
          </Link>

          <p className="mt-5 text-sm font-bold tracking-widest text-red-600">
            ÖDEME İPTALİ
          </p>

          <h1 className="mt-2 text-3xl font-bold">Ödeme Kaydını İptal Et</h1>

          <p className="mt-2 text-slate-500">
            Bu işlem ödeme kaydını silmez. Kayıt ödeme geçmişinde “İptal
            edildi” olarak kalır.
          </p>
        </header>

        {formError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">İptal işlemi yapılamadı.</p>
            <p className="mt-1 text-sm">{formError}</p>
          </div>
        )}

        <form
          action={cancelPayment}
          className="rounded-2xl bg-white p-6 shadow-sm md:p-8"
        >
          <input type="hidden" name="studentId" value={student.id} />
          <input type="hidden" name="paymentId" value={payment.id} />

          <section className="rounded-xl bg-slate-50 p-5">
            <h2 className="text-lg font-bold">İptal Edilecek Ödeme</h2>

            <dl className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-sm text-slate-500">Öğrenci</dt>
                <dd className="mt-1 font-semibold">
                  {student.first_name} {student.last_name}
                </dd>
              </div>

              <div>
                <dt className="text-sm text-slate-500">Makbuz No</dt>
                <dd className="mt-1 font-mono font-semibold">
                  {payment.receipt_number}
                </dd>
              </div>

              <div>
                <dt className="text-sm text-slate-500">Ödeme Türü</dt>
                <dd className="mt-1 font-semibold">
                  {paymentTypeLabel(payment.payment_type)}
                </dd>
              </div>

              <div>
                <dt className="text-sm text-slate-500">Yöntem</dt>
                <dd className="mt-1 font-semibold">
                  {paymentMethodLabel(payment.payment_method)}
                </dd>
              </div>

              <div>
                <dt className="text-sm text-slate-500">Tutar</dt>
                <dd className="mt-1 font-semibold">
                  {formatEuro(payment.amount)}
                </dd>
              </div>

              <div>
                <dt className="text-sm text-slate-500">Ödeme Tarihi</dt>
                <dd className="mt-1 font-semibold">
                  {payment.payment_date}
                </dd>
              </div>
            </dl>
          </section>

          <div className="mt-8">
            <label
              htmlFor="cancellationReason"
              className="mb-2 block text-sm font-semibold"
            >
              İptal Sebebi *
            </label>

            <textarea
              id="cancellationReason"
              name="cancellationReason"
              required
              rows={4}
              placeholder="Örn. Aynı ödeme yanlışlıkla iki kez kaydedildi."
              className="w-full resize-none rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-red-500"
            />

            <p className="mt-2 text-xs text-slate-500">
              Bu açıklama daha sonra ödeme geçmişinde görünür.
            </p>
          </div>

          <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Link
              href={`/ogrenciler/${student.id}`}
              className="rounded-xl border border-slate-200 px-5 py-3 text-center font-semibold text-slate-700 hover:bg-slate-50"
            >
              Vazgeç
            </Link>

            <button
              type="submit"
              className="rounded-xl bg-red-600 px-5 py-3 font-semibold text-white transition hover:bg-red-700"
            >
              Ödemeyi İptal Et
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}