import Link from "next/link";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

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

type ExpensesPageProps = {
  searchParams: Promise<{
    month?: string;
    success?: string;
  }>;
};

function getCurrentMonth() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;

  return `${year}-${month}`;
}

function isValidMonth(value: string | undefined): value is string {
  return (
    typeof value === "string" &&
    /^\d{4}-(0[1-9]|1[0-2])$/.test(value)
  );
}

function getMonthBounds(monthValue: string) {
  const [yearText, monthText] = monthValue.split("-");
  const year = Number(yearText);
  const month = Number(monthText);

  const firstDay = new Date(Date.UTC(year, month - 1, 1));
  const lastDay = new Date(Date.UTC(year, month, 0));

  return {
    monthStart: firstDay.toISOString().slice(0, 10),
    monthEnd: lastDay.toISOString().slice(0, 10),
  };
}

function formatMonth(monthValue: string) {
  return new Intl.DateTimeFormat("tr-TR", {
    month: "long",
    year: "numeric",
  }).format(new Date(`${monthValue}-01T12:00:00`));
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("tr-TR", {
    dateStyle: "medium",
  }).format(new Date(`${value}T12:00:00`));
}

function toNumber(value: number | string | null | undefined) {
  const numberValue = Number(value ?? 0);

  return Number.isFinite(numberValue) ? numberValue : 0;
}

function toCents(value: number | string | null | undefined) {
  return Math.round(toNumber(value) * 100);
}

function fromCents(value: number) {
  return value / 100;
}

function formatEuro(amount: number | string) {
  const normalizedAmount = fromCents(toCents(amount));

  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(normalizedAmount);
}

function paymentMethodLabel(paymentMethod: string) {
  const labels: Record<string, string> = {
    cash: "Elden",
    manual_bank: "Manuel banka",
  };

  return labels[paymentMethod] ?? paymentMethod;
}

export default async function ExpensesPage({
  searchParams,
}: ExpensesPageProps) {
  await requireAnyRole("admin", "finance");

  const { month, success } = await searchParams;

  const selectedMonth = isValidMonth(month) ? month : getCurrentMonth();
  const { monthStart, monthEnd } = getMonthBounds(selectedMonth);

  const { data, error } = await supabaseAdmin
    .from("expenses")
    .select(
      "id, expense_date, amount, payment_method, payee_name, reference_number, note, status, cancellation_reason, expense_categories(name)"
    )
    .gte("expense_date", monthStart)
    .lte("expense_date", monthEnd)
    .order("expense_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    console.error("[Gider listesi alınamadı]", error);
  }

  const expenses = (data ?? []) as unknown as Expense[];

  const postedExpenses = expenses.filter(
    (expense) => expense.status === "posted"
  );

  const totalExpense = fromCents(
    postedExpenses.reduce(
      (total, expense) => total + toCents(expense.amount),
      0
    )
  );

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-7xl">
        <header className="mb-8 flex flex-col gap-5 rounded-3xl bg-white p-6 shadow-sm md:flex-row md:items-center md:justify-between">
          <div>
            <Link
              href="/"
              className="text-sm font-semibold text-blue-600 hover:underline"
            >
              ← Ana sayfaya dön
            </Link>

            <p className="mt-5 text-sm font-bold tracking-widest text-red-700">
              FİNANS YÖNETİMİ
            </p>

            <h1 className="mt-2 text-3xl font-bold">Gider Yönetimi</h1>

            <p className="mt-2 max-w-3xl text-slate-500">
              Dernek giderlerini kategori, ödeme yöntemi ve belge bilgileri
              ile takip et.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <form method="get" className="rounded-2xl bg-[#fff4f3] p-4">
              <label
                htmlFor="month"
                className="block text-xs font-bold tracking-widest text-red-700"
              >
                GİDER DÖNEMİ
              </label>

              <div className="mt-2 flex gap-2">
                <input
                  id="month"
                  name="month"
                  type="month"
                  defaultValue={selectedMonth}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 outline-none focus:border-red-500"
                />

                <button
                  type="submit"
                  className="rounded-xl bg-[#264253] px-4 py-2 font-bold text-white transition hover:bg-[#1b3140]"
                >
                  Göster
                </button>
              </div>
            </form>

            <div className="flex flex-col gap-3 sm:flex-row">
              <Link
                href="/giderler/kategoriler"
                className="rounded-xl border border-violet-200 bg-violet-50 px-5 py-3 text-center font-bold text-violet-700 transition hover:bg-violet-100"
              >
                Kategoriler
              </Link>

              <Link
                href="/giderler/yeni"
                className="rounded-xl bg-red-600 px-5 py-3 text-center font-bold text-white transition hover:bg-red-700"
              >
                + Yeni Gider Ekle
              </Link>
            </div>
          </div>
        </header>

        {success === "expense-created" && (
          <div className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-800">
            <p className="font-bold">Gider başarıyla kaydedildi.</p>
          </div>
        )}

        {success === "expense-cancelled" && (
          <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
            <p className="font-bold">Gider iptal edildi.</p>
            <p className="mt-1 text-sm">
              Kayıt silinmedi; işlem geçmişi korunarak finans toplamlarından
              çıkarıldı.
            </p>
          </div>
        )}

        {error && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">Gider listesi alınamadı.</p>
            <p className="mt-1 text-sm">
              VS Code terminalindeki hata mesajını kontrol et.
            </p>
          </div>
        )}

        <section className="mb-8 grid gap-5 md:grid-cols-2">
          <article className="rounded-2xl bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm font-bold tracking-widest text-slate-500">
                TOPLAM GİDER
              </p>

              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-red-100 text-lg font-black text-red-700">
                €
              </span>
            </div>

            <p className="mt-3 text-4xl font-black text-red-700">
              {formatEuro(totalExpense)}
            </p>

            <p className="mt-2 text-sm text-slate-500">
              {formatMonth(selectedMonth)} dönemi, iptal edilmemiş giderler
            </p>
          </article>

          <article className="rounded-2xl bg-white p-6 shadow-sm">
            <p className="text-sm font-bold tracking-widest text-slate-500">
              GİDER KAYDI
            </p>

            <p className="mt-3 text-4xl font-black text-slate-900">
              {postedExpenses.length}
            </p>

            <p className="mt-2 text-sm text-slate-500">
              Seçilen ayda kaydedilen geçerli gider adedi
            </p>
          </article>
        </section>

        <section className="rounded-3xl bg-white p-6 shadow-sm">
          <div className="border-b border-slate-200 pb-6">
            <p className="text-sm font-bold tracking-widest text-red-700">
              GİDER LİSTESİ
            </p>

            <h2 className="mt-2 text-2xl font-bold">
              {formatMonth(selectedMonth)} Giderleri
            </h2>
          </div>

          {expenses.length > 0 ? (
            <div className="mt-6 overflow-x-auto">
              <table className="min-w-[1260px] w-full text-left">
                <thead className="border-b border-slate-200 text-sm text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-bold">Tarih</th>
                    <th className="px-4 py-3 font-bold">Kategori</th>
                    <th className="px-4 py-3 font-bold">Ödeme Yapılan</th>
                    <th className="px-4 py-3 font-bold">Yöntem</th>
                    <th className="px-4 py-3 font-bold">Belge No</th>
                    <th className="px-4 py-3 font-bold">Not</th>
                    <th className="px-4 py-3 text-right font-bold">Tutar</th>
                    <th className="px-4 py-3 font-bold">Durum</th>
                    <th className="px-4 py-3 text-right font-bold">İşlem</th>
                  </tr>
                </thead>

                <tbody>
                  {expenses.map((expense) => (
                    <tr
                      key={expense.id}
                      className="border-b border-slate-100 last:border-0"
                    >
                      <td className="px-4 py-4 text-slate-700">
                        {formatDate(expense.expense_date)}
                      </td>

                      <td className="px-4 py-4 font-semibold">
                        {expense.expense_categories?.name ?? "Kategori yok"}
                      </td>

                      <td className="px-4 py-4">{expense.payee_name}</td>

                      <td className="px-4 py-4 text-slate-600">
                        {paymentMethodLabel(expense.payment_method)}
                      </td>

                      <td className="px-4 py-4 text-slate-600">
                        {expense.reference_number ?? "—"}
                      </td>

                      <td className="max-w-xs px-4 py-4 text-sm text-slate-600">
                        {expense.note ?? "—"}
                      </td>

                      <td className="px-4 py-4 text-right text-lg font-bold text-red-700">
                        {formatEuro(expense.amount)}
                      </td>

                      <td className="px-4 py-4">
                        {expense.status === "posted" ? (
                          <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                            Geçerli
                          </span>
                        ) : (
                          <div>
                            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">
                              İptal edildi
                            </span>

                            {expense.cancellation_reason && (
                              <p className="mt-2 max-w-48 text-xs text-slate-500">
                                {expense.cancellation_reason}
                              </p>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-4 text-right">
                        <div className="flex justify-end gap-4">
                          <Link
                            href={`/giderler/${expense.id}?month=${selectedMonth}`}
                            className="text-sm font-bold text-blue-600 hover:underline"
                          >
                            Detayı Aç
                          </Link>

                          {expense.status === "posted" ? (
                            <Link
                              href={`/giderler/${expense.id}/iptal?month=${selectedMonth}`}
                              className="text-sm font-bold text-red-700 hover:underline"
                            >
                              İptal Et
                            </Link>
                          ) : (
                            <span className="text-sm font-semibold text-slate-400">
                              İşlem yok
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-10 text-center text-slate-500">
              Bu ay için henüz gider kaydı bulunmuyor.
            </div>
          )}
        </section>
      </div>
    </main>
  );
}