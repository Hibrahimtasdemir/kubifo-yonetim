import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { cancelPaymentFromOverview } from "../actions";

type Payment = {
  id: string;
  receipt_number: string;
  amount: number;
  status: string;
};

type CancelPaymentPageProps = {
  params: Promise<{
    id: string;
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

export default async function CancelPaymentPage({
  params,
  searchParams,
}: CancelPaymentPageProps) {
  await requireAnyRole("admin", "finance");

  const { id } = await params;
  const { error: formError } = await searchParams;

  const { data, error } = await supabaseAdmin
    .from("payments")
    .select("id, receipt_number, amount, status")
    .eq("id", id)
    .maybeSingle();

  if (error || !data) {
    notFound();
  }

  const payment = data as Payment;

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-2xl">
        <header className="mb-8 rounded-2xl bg-white p-6 shadow-sm">
          <Link
            href={`/odemeler/${payment.id}`}
            className="text-sm font-semibold text-blue-600 hover:underline"
          >
            ← Makbuz detayına dön
          </Link>

          <p className="mt-5 text-sm font-bold tracking-widest text-red-600">
            ÖDEME İPTALİ
          </p>

          <h1 className="mt-2 text-3xl font-bold">
            {payment.receipt_number}
          </h1>

          <p className="mt-2 text-slate-500">
            Tutar:{" "}
            <span className="font-semibold text-slate-700">
              {formatEuro(Number(payment.amount))}
            </span>
          </p>
        </header>

        {formError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">Ödeme iptal edilemedi.</p>
            <p className="mt-1 text-sm">{formError}</p>
          </div>
        )}

        {payment.status === "cancelled" ? (
          <section className="rounded-2xl border border-amber-200 bg-amber-50 p-6">
            <p className="font-bold text-amber-800">
              Bu ödeme zaten iptal edilmiş.
            </p>

            <Link
              href={`/odemeler/${payment.id}`}
              className="mt-5 inline-block rounded-xl bg-slate-800 px-5 py-3 font-semibold text-white"
            >
              Makbuz Detayına Dön
            </Link>
          </section>
        ) : (
          <form
            action={cancelPaymentFromOverview}
            className="rounded-2xl bg-white p-6 shadow-sm md:p-8"
          >
            <input type="hidden" name="paymentId" value={payment.id} />

            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
              <p className="font-bold">Dikkat</p>
              <p className="mt-1 text-sm leading-6">
                Ödeme silinmez. Makbuz kaydı geçmiş için korunur, ancak aidat
                ve tahsilat hesaplarına artık dahil edilmez.
              </p>
            </div>

            <label
              htmlFor="cancellationReason"
              className="mt-6 mb-2 block text-sm font-semibold"
            >
              İptal Sebebi *
            </label>

            <textarea
              id="cancellationReason"
              name="cancellationReason"
              rows={4}
              required
              placeholder="Örn. Tutar yanlış girildi, ödeme tekrar kaydedilecek."
              className="w-full resize-none rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-red-500"
            />

            <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <Link
                href={`/odemeler/${payment.id}`}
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
        )}
      </div>
    </main>
  );
}