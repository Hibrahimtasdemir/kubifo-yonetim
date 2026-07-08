import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { cancelExpense } from "../../actions";

type Expense = {
  id: string;
  expense_date: string;
  amount: number | string;
  payment_method: string;
  payee_name: string;
  reference_number: string | null;
  note: string | null;
  status: "posted" | "cancelled";
  cancellation_reason: string | null;
  expense_categories: {
    name: string;
  } | null;
};

type CancelExpensePageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    error?: string;
    month?: string;
  }>;
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("tr-TR", {
    dateStyle: "medium",
  }).format(new Date(`${value}T12:00:00`));
}

function formatEuro(amount: number | string) {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(Number(amount));
}

function paymentMethodLabel(paymentMethod: string) {
  const labels: Record<string, string> = {
    cash: "Elden",
    manual_bank: "Manuel banka",
  };

  return labels[paymentMethod] ?? paymentMethod;
}

function isValidMonth(value: string | undefined): value is string {
  return (
    typeof value === "string" &&
    /^\d{4}-(0[1-9]|1[0-2])$/.test(value)
  );
}

export default async function CancelExpensePage({
  params,
  searchParams,
}: CancelExpensePageProps) {
  await requireAnyRole("admin", "finance");

  const { id } = await params;
  const { error: formError, month } = await searchParams;

  const returnMonth = isValidMonth(month) ? month : "";
  const returnUrl = returnMonth
    ? `/giderler?month=${returnMonth}`
    : "/giderler";

  const { data, error } = await supabaseAdmin
    .from("expenses")
    .select(
      "id, expense_date, amount, payment_method, payee_name, reference_number, note, status, cancellation_reason, expense_categories(name)"
    )
    .eq("id", id)
    .maybeSingle();

  if (error || !data) {
    notFound();
  }

  const expense = data as unknown as Expense;

  if (expense.status !== "posted") {
    return (
      <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
        <div className="mx-auto max-w-3xl rounded-2xl bg-white p-8 shadow-sm">
          <Link
            href={returnUrl}
            className="text-sm font-semibold text-blue-600 hover:underline"
          >
            ← Gider listesine dön
          </Link>

          <p className="mt-6 text-sm font-bold tracking-widest text-slate-500">
            GİDER İPTALİ
          </p>

          <h1 className="mt-2 text-2xl font-bold">
            Bu gider zaten iptal edilmiş
          </h1>

          <p className="mt-3 text-slate-600">
            Aynı gider ikinci kez iptal edilemez.
          </p>

          {expense.cancellation_reason && (
            <div className="mt-5 rounded-xl bg-slate-50 p-4">
              <p className="text-sm font-bold text-slate-700">
                İptal nedeni
              </p>
              <p className="mt-1 text-sm text-slate-600">
                {expense.cancellation_reason}
              </p>
            </div>
          )}
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-3xl">
        <header className="mb-8 rounded-2xl bg-white p-6 shadow-sm">
          <Link
            href={returnUrl}
            className="text-sm font-semibold text-blue-600 hover:underline"
          >
            ← Gider listesine dön
          </Link>

          <p className="mt-5 text-sm font-bold tracking-widest text-red-700">
            GİDER İPTALİ
          </p>

          <h1 className="mt-2 text-3xl font-bold">
            Gider kaydını iptal et
          </h1>

          <p className="mt-2 text-slate-500">
            Bu işlem gideri silmez. Gider geçmişte korunur ancak finans
            toplamlarından çıkarılır.
          </p>
        </header>

        {formError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">Gider iptal edilemedi.</p>
            <p className="mt-1 text-sm">{formError}</p>
          </div>
        )}

        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <div className="grid gap-5 rounded-2xl bg-slate-50 p-5 sm:grid-cols-2">
            <div>
              <p className="text-xs font-bold tracking-widest text-slate-500">
                KATEGORİ
              </p>
              <p className="mt-1 font-bold">
                {expense.expense_categories?.name ?? "Kategori yok"}
              </p>
            </div>

            <div>
              <p className="text-xs font-bold tracking-widest text-slate-500">
                TUTAR
              </p>
              <p className="mt-1 text-xl font-black text-red-700">
                {formatEuro(expense.amount)}
              </p>
            </div>

            <div>
              <p className="text-xs font-bold tracking-widest text-slate-500">
                TARİH
              </p>
              <p className="mt-1 font-semibold">
                {formatDate(expense.expense_date)}
              </p>
            </div>

            <div>
              <p className="text-xs font-bold tracking-widest text-slate-500">
                ÖDEME YAPILAN
              </p>
              <p className="mt-1 font-semibold">{expense.payee_name}</p>
            </div>

            <div>
              <p className="text-xs font-bold tracking-widest text-slate-500">
                ÖDEME YÖNTEMİ
              </p>
              <p className="mt-1 font-semibold">
                {paymentMethodLabel(expense.payment_method)}
              </p>
            </div>

            <div>
              <p className="text-xs font-bold tracking-widest text-slate-500">
                BELGE NUMARASI
              </p>
              <p className="mt-1 font-semibold">
                {expense.reference_number ?? "—"}
              </p>
            </div>
          </div>

          <form action={cancelExpense} className="mt-8">
            <input type="hidden" name="expenseId" value={expense.id} />
            <input type="hidden" name="month" value={returnMonth} />

            <label
              htmlFor="cancellationReason"
              className="mb-2 block text-sm font-semibold"
            >
              İptal Nedeni *
            </label>

            <textarea
              id="cancellationReason"
              name="cancellationReason"
              rows={4}
              required
              placeholder="Örn. Aynı gider iki kez kaydedildi."
              className="w-full resize-none rounded-xl border border-red-200 px-4 py-3 outline-none focus:border-red-500"
            />

            <p className="mt-2 text-sm text-slate-500">
              Bu açıklama işlem geçmişinde saklanır.
            </p>

            <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <Link
                href={returnUrl}
                className="rounded-xl border border-slate-200 px-5 py-3 text-center font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Vazgeç
              </Link>

              <button
                type="submit"
                className="rounded-xl bg-red-600 px-5 py-3 font-bold text-white transition hover:bg-red-700"
              >
                Gideri İptal Et
              </button>
            </div>
          </form>
        </section>
      </div>
    </main>
  );
}