import Link from "next/link";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { saveOpeningBalance } from "./actions";

type FinanceAccount = {
  id: string;
  code: "cash" | "manual_bank";
  name: string;
  description: string | null;
  sort_order: number;
};

type OpeningBalance = {
  id: string;
  account_id: string;
  balance_date: string;
  amount: number | string;
  note: string | null;
};

type PaymentMovement = {
  id: string;
  payment_date: string;
  amount: number | string;
  payment_method: "cash" | "manual_bank";
};

type ExpenseMovement = {
  id: string;
  expense_date: string;
  amount: number | string;
  payment_method: "cash" | "manual_bank";
};

type AccountBalanceRow = {
  account: FinanceAccount;
  openingBalance: OpeningBalance | null;
  openingAmount: number;
  totalIncome: number;
  totalExpense: number;
  monthlyIncome: number;
  monthlyExpense: number;
  currentBalance: number;
};

type CashBankPageProps = {
  searchParams: Promise<{
    month?: string;
    success?: string;
    error?: string;
  }>;
};

function getTodayInBerlin() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  return `${year}-${month}-${day}`;
}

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

function formatDate(value: string | null) {
  if (!value) {
    return "Tanımlanmadı";
  }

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

function formatEuro(amount: number) {
  const normalizedAmount = fromCents(toCents(amount));

  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(normalizedAmount);
}

function isAfterOpeningDate(
  movementDate: string,
  openingDate: string | null
) {
  if (!openingDate) {
    return true;
  }

  return movementDate > openingDate;
}

function isInMonth(
  movementDate: string,
  monthStart: string,
  monthEnd: string
) {
  return movementDate >= monthStart && movementDate <= monthEnd;
}

export default async function CashBankPage({
  searchParams,
}: CashBankPageProps) {
  await requireAnyRole("admin", "finance");

  const { month, success, error: formError } = await searchParams;

  const selectedMonth = isValidMonth(month) ? month : getCurrentMonth();
  const { monthStart, monthEnd } = getMonthBounds(selectedMonth);
  const today = getTodayInBerlin();

  const [
    accountsResponse,
    openingBalancesResponse,
    paymentsResponse,
    expensesResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("finance_accounts")
      .select("id, code, name, description, sort_order")
      .eq("is_active", true)
      .order("sort_order")
      .order("name"),

    supabaseAdmin
      .from("finance_opening_balances")
      .select("id, account_id, balance_date, amount, note"),

    supabaseAdmin
      .from("payments")
      .select("id, payment_date, amount, payment_method")
      .eq("status", "posted")
      .in("payment_method", ["cash", "manual_bank"])
      .order("payment_date"),

    supabaseAdmin
      .from("expenses")
      .select("id, expense_date, amount, payment_method")
      .eq("status", "posted")
      .in("payment_method", ["cash", "manual_bank"])
      .order("expense_date"),
  ]);

  const databaseError =
    accountsResponse.error ||
    openingBalancesResponse.error ||
    paymentsResponse.error ||
    expensesResponse.error;

  if (databaseError) {
    console.error("[Kasa ve banka verileri alınamadı]", {
      accountsError: accountsResponse.error,
      openingBalancesError: openingBalancesResponse.error,
      paymentsError: paymentsResponse.error,
      expensesError: expensesResponse.error,
    });
  }

  const accounts =
    (accountsResponse.data ?? []) as unknown as FinanceAccount[];

  const openingBalances =
    (openingBalancesResponse.data ?? []) as unknown as OpeningBalance[];

  const payments =
    (paymentsResponse.data ?? []) as unknown as PaymentMovement[];

  const expenses =
    (expensesResponse.data ?? []) as unknown as ExpenseMovement[];

  const openingBalanceByAccountId = new Map<string, OpeningBalance>();

  openingBalances.forEach((openingBalance) => {
    openingBalanceByAccountId.set(
      openingBalance.account_id,
      openingBalance
    );
  });

  const accountRows: AccountBalanceRow[] = accounts.map((account) => {
    const openingBalance =
      openingBalanceByAccountId.get(account.id) ?? null;

    const openingDate = openingBalance?.balance_date ?? null;
    const openingAmount = toNumber(openingBalance?.amount);

    const accountPayments = payments.filter(
      (payment) =>
        payment.payment_method === account.code &&
        payment.payment_date <= today &&
        isAfterOpeningDate(payment.payment_date, openingDate)
    );

    const accountExpenses = expenses.filter(
      (expense) =>
        expense.payment_method === account.code &&
        expense.expense_date <= today &&
        isAfterOpeningDate(expense.expense_date, openingDate)
    );

    const totalIncome = fromCents(
      accountPayments.reduce(
        (total, payment) => total + toCents(payment.amount),
        0
      )
    );

    const totalExpense = fromCents(
      accountExpenses.reduce(
        (total, expense) => total + toCents(expense.amount),
        0
      )
    );

    const monthlyIncome = fromCents(
      accountPayments
        .filter((payment) =>
          isInMonth(payment.payment_date, monthStart, monthEnd)
        )
        .reduce(
          (total, payment) => total + toCents(payment.amount),
          0
        )
    );

    const monthlyExpense = fromCents(
      accountExpenses
        .filter((expense) =>
          isInMonth(expense.expense_date, monthStart, monthEnd)
        )
        .reduce(
          (total, expense) => total + toCents(expense.amount),
          0
        )
    );

    const currentBalance = fromCents(
      toCents(openingAmount) +
        toCents(totalIncome) -
        toCents(totalExpense)
    );

    return {
      account,
      openingBalance,
      openingAmount,
      totalIncome,
      totalExpense,
      monthlyIncome,
      monthlyExpense,
      currentBalance,
    };
  });

  const cashRow = accountRows.find(
    (row) => row.account.code === "cash"
  );

  const bankRow = accountRows.find(
    (row) => row.account.code === "manual_bank"
  );

  const totalRecordedBalance = fromCents(
    accountRows.reduce(
      (total, row) => total + toCents(row.currentBalance),
      0
    )
  );

  const monthlyIncomeTotal = fromCents(
    accountRows.reduce(
      (total, row) => total + toCents(row.monthlyIncome),
      0
    )
  );

  const monthlyExpenseTotal = fromCents(
    accountRows.reduce(
      (total, row) => total + toCents(row.monthlyExpense),
      0
    )
  );

  const monthlyNetTotal = fromCents(
    toCents(monthlyIncomeTotal) - toCents(monthlyExpenseTotal)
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

            <p className="mt-5 text-sm font-bold tracking-widest text-[#264253]">
              FİNANS YÖNETİMİ
            </p>

            <h1 className="mt-2 text-3xl font-bold">
              Kasa ve Banka Kayıt Bakiyesi
            </h1>

            <p className="mt-2 max-w-3xl text-slate-500">
              Bankaya bağlanmadan; uygulamaya manuel kaydedilen gelir ve
              giderlere göre kasa ve banka kayıt bakiyesini takip et.
            </p>
          </div>

          <form method="get" className="rounded-2xl bg-[#edf4f7] p-4">
            <label
              htmlFor="month"
              className="block text-xs font-bold tracking-widest text-[#264253]"
            >
              DÖNEM HAREKETLERİ
            </label>

            <div className="mt-2 flex gap-2">
              <input
                id="month"
                name="month"
                type="month"
                defaultValue={selectedMonth}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 outline-none focus:border-[#264253]"
              />

              <button
                type="submit"
                className="rounded-xl bg-[#264253] px-4 py-2 font-bold text-white transition hover:bg-[#1b3140]"
              >
                Göster
              </button>
            </div>
          </form>
        </header>

        {success === "opening-balance-saved" && (
          <div className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-800">
            <p className="font-bold">Başlangıç bakiyesi kaydedildi.</p>
            <p className="mt-1 text-sm">
              Seçilen tarihten sonraki gelir ve giderler otomatik olarak
              hesaplamaya dahil edilir.
            </p>
          </div>
        )}

        {formError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">İşlem tamamlanamadı.</p>
            <p className="mt-1 text-sm">{formError}</p>
          </div>
        )}

        {databaseError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">Kasa ve banka verileri alınamadı.</p>
            <p className="mt-1 text-sm">
              VS Code terminalindeki hata mesajını kontrol et.
            </p>
          </div>
        )}

        <section className="mb-8 grid gap-5 md:grid-cols-3">
          <article className="rounded-2xl bg-emerald-50 p-6">
            <div className="flex items-center justify-between">
              <p className="text-sm font-bold tracking-widest text-emerald-700">
                KASA
              </p>

              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-100 text-lg font-black text-emerald-700">
                €
              </span>
            </div>

            <p className="mt-4 text-4xl font-black text-emerald-800">
              {formatEuro(cashRow?.currentBalance ?? 0)}
            </p>

            <p className="mt-2 text-sm text-emerald-800">
              Elden tahsilatlar ve elden yapılan giderler
            </p>
          </article>

          <article className="rounded-2xl bg-blue-50 p-6">
            <div className="flex items-center justify-between">
              <p className="text-sm font-bold tracking-widest text-blue-700">
                BANKA
              </p>

              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-100 text-lg font-black text-blue-700">
                €
              </span>
            </div>

            <p className="mt-4 text-4xl font-black text-blue-800">
              {formatEuro(bankRow?.currentBalance ?? 0)}
            </p>

            <p className="mt-2 text-sm text-blue-800">
              Manuel banka hareketleri üzerinden hesaplanır
            </p>
          </article>

          <article className="rounded-2xl bg-[#edf4f7] p-6">
            <div className="flex items-center justify-between">
              <p className="text-sm font-bold tracking-widest text-[#264253]">
                TOPLAM KAYITLI BAKİYE
              </p>

              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-lg font-black text-[#264253]">
                €
              </span>
            </div>

            <p className="mt-4 text-4xl font-black text-[#264253]">
              {formatEuro(totalRecordedBalance)}
            </p>

            <p className="mt-2 text-sm text-[#264253]">
              Kasa + banka kayıt bakiyesi
            </p>
          </article>
        </section>

        <section className="mb-8 grid gap-5 md:grid-cols-3">
          <article className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm font-bold tracking-widest text-emerald-700">
              {formatMonth(selectedMonth).toUpperCase()} GELİRİ
            </p>

            <p className="mt-3 text-3xl font-black text-emerald-800">
              {formatEuro(monthlyIncomeTotal)}
            </p>
          </article>

          <article className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm font-bold tracking-widest text-red-700">
              {formatMonth(selectedMonth).toUpperCase()} GİDERİ
            </p>

            <p className="mt-3 text-3xl font-black text-red-800">
              {formatEuro(monthlyExpenseTotal)}
            </p>
          </article>

          <article
            className={`rounded-2xl p-5 ${
              monthlyNetTotal >= 0 ? "bg-violet-50" : "bg-amber-50"
            }`}
          >
            <p
              className={`text-sm font-bold tracking-widest ${
                monthlyNetTotal >= 0
                  ? "text-violet-700"
                  : "text-amber-700"
              }`}
            >
              DÖNEM NET HAREKETİ
            </p>

            <p
              className={`mt-3 text-3xl font-black ${
                monthlyNetTotal >= 0
                  ? "text-violet-800"
                  : "text-amber-800"
              }`}
            >
              {formatEuro(monthlyNetTotal)}
            </p>
          </article>
        </section>

        <section className="rounded-3xl bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-3 border-b border-slate-200 pb-6 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-sm font-bold tracking-widest text-[#264253]">
                HESAP DETAYLARI
              </p>

              <h2 className="mt-2 text-2xl font-bold">
                Kasa ve Banka Hesapları
              </h2>

              <p className="mt-2 max-w-3xl text-sm text-slate-500">
                Başlangıç bakiyesi, seçtiğin tarihin gün sonu bakiyesi olarak
                kabul edilir. Bu nedenle sistem yalnızca bu tarihten sonraki
                hareketleri mevcut bakiyeye ekler.
              </p>
            </div>

            <div className="flex gap-4 text-sm font-bold">
              <Link
                href="/odemeler"
                className="text-emerald-700 hover:underline"
              >
                Ödemeleri Aç →
              </Link>

              <Link
                href="/giderler"
                className="text-red-700 hover:underline"
              >
                Giderleri Aç →
              </Link>
            </div>
          </div>

          {accountRows.length > 0 ? (
            <div className="mt-6 grid gap-6 lg:grid-cols-2">
              {accountRows.map((row) => (
                <article
                  key={row.account.id}
                  className="rounded-3xl border border-slate-200 p-6"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p
                        className={`text-sm font-bold tracking-widest ${
                          row.account.code === "cash"
                            ? "text-emerald-700"
                            : "text-blue-700"
                        }`}
                      >
                        {row.account.code === "cash"
                          ? "ELDEN HAREKETLER"
                          : "MANUEL BANKA HAREKETLERİ"}
                      </p>

                      <h3 className="mt-2 text-2xl font-black">
                        {row.account.name}
                      </h3>

                      {row.account.description && (
                        <p className="mt-2 text-sm text-slate-500">
                          {row.account.description}
                        </p>
                      )}
                    </div>

                    <span
                      className={`flex h-10 w-10 items-center justify-center rounded-full text-lg font-black ${
                        row.account.code === "cash"
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-blue-100 text-blue-700"
                      }`}
                    >
                      €
                    </span>
                  </div>

                  <div className="mt-6">
  <p className="text-xs font-bold tracking-widest text-slate-500">
    BAKİYE HESAPLAMA DETAYI
  </p>

  <div className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
    <div className="rounded-2xl bg-slate-50 p-4">
      <p className="text-xs font-bold tracking-widest text-slate-500">
        BAŞLANGIÇ BAKİYESİ
      </p>

      <p className="mt-2 text-xl font-black text-slate-900">
        {formatEuro(row.openingAmount)}
      </p>

      <p className="mt-2 text-xs text-slate-500">
        Tarih:{" "}
        {formatDate(row.openingBalance?.balance_date ?? null)}
      </p>
    </div>

    <div className="rounded-2xl bg-emerald-50 p-4">
      <p className="text-xs font-bold tracking-widest text-emerald-700">
        SONRAKİ GELİRLER
      </p>

      <p className="mt-2 text-xl font-black text-emerald-800">
        + {formatEuro(row.totalIncome)}
      </p>

      <p className="mt-2 text-xs text-emerald-800">
        Başlangıç tarihinden sonraki tüm girişler
      </p>
    </div>

    <div className="rounded-2xl bg-red-50 p-4">
      <p className="text-xs font-bold tracking-widest text-red-700">
        SONRAKİ GİDERLER
      </p>

      <p className="mt-2 text-xl font-black text-red-800">
        − {formatEuro(row.totalExpense)}
      </p>

      <p className="mt-2 text-xs text-red-800">
        Başlangıç tarihinden sonraki tüm çıkışlar
      </p>
    </div>

    <div className="rounded-2xl bg-[#edf4f7] p-4">
      <p className="text-xs font-bold tracking-widest text-[#264253]">
        GÜNCEL KAYITLI BAKİYE
      </p>

      <p className="mt-2 text-xl font-black text-[#264253]">
        {formatEuro(row.currentBalance)}
      </p>

      <p className="mt-2 text-xs text-[#264253]">
        Başlangıç + gelir − gider
      </p>
    </div>
  </div>
</div>

<div className="mt-5 rounded-2xl border border-slate-200 bg-white p-4">
  <p className="text-xs font-bold tracking-widest text-violet-700">
    {formatMonth(selectedMonth).toUpperCase()} DÖNEM HAREKETİ
  </p>

  <div className="mt-4 grid gap-4 sm:grid-cols-3">
    <div>
      <p className="text-xs font-semibold text-slate-500">
        Bu ay gelir
      </p>

      <p className="mt-1 text-lg font-black text-emerald-700">
        + {formatEuro(row.monthlyIncome)}
      </p>
    </div>

    <div>
      <p className="text-xs font-semibold text-slate-500">
        Bu ay gider
      </p>

      <p className="mt-1 text-lg font-black text-red-700">
        − {formatEuro(row.monthlyExpense)}
      </p>
    </div>

    <div>
      <p className="text-xs font-semibold text-slate-500">
        Bu ay net hareket
      </p>

      <p
        className={`mt-1 text-lg font-black ${
          row.monthlyIncome - row.monthlyExpense >= 0
            ? "text-violet-700"
            : "text-amber-700"
        }`}
      >
        {formatEuro(row.monthlyIncome - row.monthlyExpense)}
      </p>
    </div>
  </div>
</div>

                  {row.openingBalance?.note && (
                    <div className="mt-5 rounded-2xl bg-amber-50 p-4">
                      <p className="text-xs font-bold tracking-widest text-amber-700">
                        BAŞLANGIÇ NOTU
                      </p>

                      <p className="mt-2 text-sm text-amber-900">
                        {row.openingBalance.note}
                      </p>
                    </div>
                  )}

                  <details className="mt-6 rounded-2xl border border-slate-200 p-4">
                    <summary className="cursor-pointer font-bold text-slate-800">
                      {row.openingBalance
                        ? "Başlangıç bakiyesini güncelle"
                        : "Başlangıç bakiyesi tanımla"}
                    </summary>

                    <form action={saveOpeningBalance} className="mt-5 space-y-4">
                      <input
                        type="hidden"
                        name="accountId"
                        value={row.account.id}
                      />

                      <div>
                        <label
                          htmlFor={`balanceDate-${row.account.id}`}
                          className="mb-2 block text-sm font-bold"
                        >
                          Bakiye Tarihi *
                        </label>

                        <input
                          id={`balanceDate-${row.account.id}`}
                          name="balanceDate"
                          type="date"
                          required
                          defaultValue={
                            row.openingBalance?.balance_date ?? today
                          }
                          className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-[#264253]"
                        />

                        <p className="mt-2 text-xs text-slate-500">
                          Bu tarih dahilindeki tüm eski hareketler başlangıç
                          bakiyesine dahil kabul edilir.
                        </p>
                      </div>

                      <div>
                        <label
                          htmlFor={`amount-${row.account.id}`}
                          className="mb-2 block text-sm font-bold"
                        >
                          Başlangıç Bakiyesi (€) *
                        </label>

                        <input
                          id={`amount-${row.account.id}`}
                          name="amount"
                          type="number"
                          step="0.01"
                          required
                          defaultValue={String(row.openingAmount)}
                          className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-[#264253]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`note-${row.account.id}`}
                          className="mb-2 block text-sm font-bold"
                        >
                          Not
                        </label>

                        <textarea
                          id={`note-${row.account.id}`}
                          name="note"
                          rows={3}
                          defaultValue={row.openingBalance?.note ?? ""}
                          placeholder="Örn. 31 Temmuz banka ekstresi kapanış bakiyesi."
                          className="w-full resize-y rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-[#264253]"
                        />
                      </div>

                      <button
                        type="submit"
                        className={`w-full rounded-xl px-5 py-3 font-bold text-white transition ${
                          row.account.code === "cash"
                            ? "bg-emerald-600 hover:bg-emerald-700"
                            : "bg-blue-600 hover:bg-blue-700"
                        }`}
                      >
                        Başlangıç Bakiyesini Kaydet
                      </button>
                    </form>
                  </details>
                </article>
              ))}
            </div>
          ) : (
            <div className="mt-6 rounded-2xl border border-dashed border-red-300 bg-red-50 p-8 text-center text-red-800">
              Kasa ve banka hesapları bulunamadı. Supabase tarafındaki
              başlangıç SQL sorgusunu kontrol et.
            </div>
          )}
        </section>
      </div>
    </main>
  );
}