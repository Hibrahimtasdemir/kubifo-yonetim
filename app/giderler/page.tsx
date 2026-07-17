import Link from "next/link";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";
import StatusPill from "@/components/ui/StatusPill";

type ExpenseStatus = "posted" | "cancelled";
type ExpenseStatusFilter = "all" | ExpenseStatus;

type Expense = {
  id: string;
  expense_date: string;
  amount: number | string;
  payment_method: string;
  payee_name: string;
  reference_number: string | null;
  note: string | null;
  status: ExpenseStatus;
  cancellation_reason: string | null;
  expense_categories: {
    name: string;
  } | null;
};

type ExpensesPageProps = {
  searchParams: Promise<{
    month?: string;
    status?: string;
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

function isValidStatusFilter(
  value: string | undefined
): value is ExpenseStatusFilter {
  return value === "all" || value === "posted" || value === "cancelled";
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
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(normalizedAmount);
}

function paymentMethodLabel(paymentMethod: string) {
  const labels: Record<string, string> = {
    cash: "Elden",
    manual_bank: "Manuel banka",
  };

  return labels[paymentMethod] ?? paymentMethod;
}

function paymentMethodTone(paymentMethod: string) {
  if (paymentMethod === "cash") {
    return "warning" as const;
  }

  if (paymentMethod === "manual_bank") {
    return "info" as const;
  }

  return "neutral" as const;
}

function expenseStatusLabel(status: ExpenseStatus) {
  return status === "posted" ? "Geçerli" : "İptal edildi";
}

function expenseStatusTone(status: ExpenseStatus) {
  return status === "posted"
    ? ("success" as const)
    : ("neutral" as const);
}

function filterLabel(status: ExpenseStatusFilter) {
  const labels: Record<ExpenseStatusFilter, string> = {
    all: "Tüm kayıtlar",
    posted: "Geçerli giderler",
    cancelled: "İptal edilenler",
  };

  return labels[status];
}

export default async function ExpensesPage({
  searchParams,
}: ExpensesPageProps) {
  await requireAnyRole("admin", "finance");

  const { month, status, success } = await searchParams;

  const selectedMonth = isValidMonth(month) ? month : getCurrentMonth();
  const selectedStatus = isValidStatusFilter(status) ? status : "all";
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

  const cancelledExpenses = expenses.filter(
    (expense) => expense.status === "cancelled"
  );

  const visibleExpenses =
    selectedStatus === "all"
      ? expenses
      : expenses.filter((expense) => expense.status === selectedStatus);

  const totalExpense = fromCents(
    postedExpenses.reduce(
      (total, expense) => total + toCents(expense.amount),
      0
    )
  );

  const cashExpenseTotal = fromCents(
    postedExpenses
      .filter((expense) => expense.payment_method === "cash")
      .reduce(
        (total, expense) => total + toCents(expense.amount),
        0
      )
  );

  const bankExpenseTotal = fromCents(
    postedExpenses
      .filter((expense) => expense.payment_method === "manual_bank")
      .reduce(
        (total, expense) => total + toCents(expense.amount),
        0
      )
  );

  const categoryCount = new Set(
    postedExpenses.map(
      (expense) =>
        expense.expense_categories?.name ?? "Kategori belirtilmemiş"
    )
  ).size;

  const expenseSummaryCards = [
    {
      title: "TOPLAM GİDER",
      value: formatEuro(totalExpense),
      description: `${formatMonth(
        selectedMonth
      )} dönemi geçerli gider toplamı`,
      tone: "red",
    },
    {
      title: "GEÇERLİ KAYIT",
      value: postedExpenses.length.toString(),
      description: `${categoryCount} farklı gider kategorisi`,
      tone: "slate",
    },
    {
      title: "ELDEN ÖDENEN",
      value: formatEuro(cashExpenseTotal),
      description: "Kasa üzerinden yapılan giderler",
      tone: "amber",
    },
    {
      title: "BANKADAN ÖDENEN",
      value: formatEuro(bankExpenseTotal),
      description: "Manuel banka yöntemiyle yapılan giderler",
      tone: "brand",
    },
  ] as const;

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-10">
      <div className="mx-auto max-w-[1500px]">
        <PageHeader
          eyebrow="FİNANS YÖNETİMİ"
          title="Gider Yönetimi"
          description="Dernek giderlerini kategori, ödeme yöntemi, belge bilgileri ve işlem geçmişiyle takip et."
          actions={
            <div className="grid w-full gap-3 xl:w-auto xl:grid-cols-[minmax(430px,1fr)_minmax(220px,0.55fr)] xl:items-stretch">
              <form
                method="get"
                className="grid gap-3 rounded-2xl border border-red-100 bg-red-50 p-4 sm:grid-cols-[minmax(190px,1fr)_minmax(170px,0.8fr)_auto] sm:items-end"
              >
                <div>
                  <label
                    htmlFor="month"
                    className="block text-xs font-black tracking-widest text-red-700"
                  >
                    GİDER DÖNEMİ
                  </label>

                  <input
                    id="month"
                    name="month"
                    type="month"
                    defaultValue={selectedMonth}
                    className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-red-500 focus:ring-2 focus:ring-red-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="status"
                    className="block text-xs font-black tracking-widest text-red-700"
                  >
                    KAYIT DURUMU
                  </label>

                  <select
                    id="status"
                    name="status"
                    defaultValue={selectedStatus}
                    className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-red-500 focus:ring-2 focus:ring-red-100"
                  >
                    <option value="all">Tüm kayıtlar</option>
                    <option value="posted">Yalnızca geçerli</option>
                    <option value="cancelled">Yalnızca iptal edilen</option>
                  </select>
                </div>

                <button
                  type="submit"
                  className="h-11 rounded-xl bg-[#264253] px-5 text-sm font-bold text-white transition hover:bg-[#1b3140]"
                >
                  Göster
                </button>
              </form>

              <div className="grid gap-2 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-3 xl:grid-cols-1">
                <Link
                  href={`/finans-raporlari?month=${selectedMonth}`}
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-blue-200 bg-blue-50 px-4 text-center text-sm font-bold text-blue-700 transition hover:bg-blue-100"
                >
                  Finans Raporu
                </Link>

                <Link
                  href="/giderler/kategoriler"
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-violet-200 bg-violet-50 px-4 text-center text-sm font-bold text-violet-700 transition hover:bg-violet-100"
                >
                  Kategoriler
                </Link>

                <Link
                  href="/giderler/yeni"
                  className="inline-flex h-11 items-center justify-center rounded-xl bg-red-600 px-4 text-center text-sm font-bold text-white transition hover:bg-red-700"
                >
                  + Yeni Gider
                </Link>
              </div>
            </div>
          }
        />

        {success === "expense-created" && (
          <div
            role="status"
            className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-800"
          >
            <p className="font-bold">Gider başarıyla kaydedildi.</p>
            <p className="mt-1 text-sm">
              Yeni gider seçilen dönemin finans toplamlarına eklendi.
            </p>
          </div>
        )}

        {success === "expense-cancelled" && (
          <div
            role="status"
            className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900"
          >
            <p className="font-bold">Gider iptal edildi.</p>
            <p className="mt-1 text-sm">
              Kayıt silinmedi; işlem geçmişi korunarak finans
              toplamlarından çıkarıldı.
            </p>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800"
          >
            <p className="font-bold">Gider listesi alınamadı.</p>
            <p className="mt-1 text-sm">
              VS Code terminalindeki hata mesajını kontrol et.
            </p>
          </div>
        )}

        <section className="mb-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {expenseSummaryCards.map((card) => (
            <StatCard
              key={card.title}
              title={card.title}
              value={card.value}
              description={card.description}
              tone={card.tone}
            />
          ))}
        </section>

        <SectionCard
          eyebrow="GİDER LİSTESİ"
          title={`${formatMonth(selectedMonth)} Giderleri`}
          description={`${filterLabel(
            selectedStatus
          )} gösteriliyor. İptal edilmiş kayıtlar finans toplamlarına dâhil edilmez.`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill tone="success">
                Geçerli: {postedExpenses.length}
              </StatusPill>

              <StatusPill tone="neutral">
                İptal: {cancelledExpenses.length}
              </StatusPill>

              <StatusPill tone="info">
                Gösterilen: {visibleExpenses.length}
              </StatusPill>
            </div>
          }
        >
          {visibleExpenses.length > 0 ? (
            <>
              <div className="mt-6 space-y-4 lg:hidden">
                {visibleExpenses.map((expense) => {
                  const isCancelled = expense.status === "cancelled";

                  return (
                    <article
                      key={expense.id}
                      className={`rounded-2xl border p-4 ${
                        isCancelled
                          ? "border-slate-200 bg-slate-50"
                          : "border-red-100 bg-white"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                            {formatDate(expense.expense_date)}
                          </p>

                          <h3 className="mt-1 truncate text-lg font-black text-slate-900">
                            {expense.payee_name}
                          </h3>

                          <p className="mt-1 text-sm font-semibold text-slate-600">
                            {expense.expense_categories?.name ??
                              "Kategori belirtilmemiş"}
                          </p>
                        </div>

                        <StatusPill
                          tone={expenseStatusTone(expense.status)}
                        >
                          {expenseStatusLabel(expense.status)}
                        </StatusPill>
                      </div>

                      <div className="mt-4 grid grid-cols-2 gap-3">
                        <div className="rounded-xl bg-slate-100 p-3">
                          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                            Tutar
                          </p>

                          <p
                            className={`mt-1 text-lg font-black ${
                              isCancelled
                                ? "text-slate-500 line-through"
                                : "text-red-700"
                            }`}
                          >
                            {formatEuro(expense.amount)}
                          </p>
                        </div>

                        <div className="rounded-xl bg-slate-100 p-3">
                          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                            Ödeme yöntemi
                          </p>

                          <div className="mt-2">
                            <StatusPill
                              tone={paymentMethodTone(
                                expense.payment_method
                              )}
                            >
                              {paymentMethodLabel(
                                expense.payment_method
                              )}
                            </StatusPill>
                          </div>
                        </div>
                      </div>

                      <dl className="mt-4 space-y-3 text-sm">
                        <div className="flex items-start justify-between gap-4">
                          <dt className="font-semibold text-slate-500">
                            Belge No
                          </dt>
                          <dd className="text-right font-semibold text-slate-800">
                            {expense.reference_number ?? "—"}
                          </dd>
                        </div>

                        <div>
                          <dt className="font-semibold text-slate-500">
                            Not
                          </dt>
                          <dd className="mt-1 leading-6 text-slate-700">
                            {expense.note ?? "Not girilmemiş."}
                          </dd>
                        </div>

                        {expense.cancellation_reason && (
                          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                            <dt className="font-bold text-amber-800">
                              İptal gerekçesi
                            </dt>
                            <dd className="mt-1 leading-6 text-amber-900">
                              {expense.cancellation_reason}
                            </dd>
                          </div>
                        )}
                      </dl>

                      <div className="mt-5 grid gap-2 sm:grid-cols-2">
                        <Link
                          href={`/giderler/${expense.id}?month=${selectedMonth}`}
                          className="inline-flex h-11 items-center justify-center rounded-xl border border-blue-200 bg-blue-50 px-4 text-sm font-bold text-blue-700 transition hover:bg-blue-100"
                        >
                          Detayı Aç
                        </Link>

                        {expense.status === "posted" ? (
                          <Link
                            href={`/giderler/${expense.id}/iptal?month=${selectedMonth}`}
                            className="inline-flex h-11 items-center justify-center rounded-xl border border-red-200 bg-red-50 px-4 text-sm font-bold text-red-700 transition hover:bg-red-100"
                          >
                            Gideri İptal Et
                          </Link>
                        ) : (
                          <span className="inline-flex h-11 items-center justify-center rounded-xl bg-slate-100 px-4 text-sm font-semibold text-slate-400">
                            Başka işlem yok
                          </span>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>

              <div className="mt-6 hidden overflow-x-auto rounded-2xl border border-slate-200 lg:block">
                <table className="w-full min-w-[1220px] text-left">
                  <thead className="border-b border-slate-200 bg-slate-50 text-sm text-slate-500">
                    <tr>
                      <th className="px-4 py-3 font-bold">Tarih</th>
                      <th className="px-4 py-3 font-bold">Kategori</th>
                      <th className="px-4 py-3 font-bold">Ödeme Yapılan</th>
                      <th className="px-4 py-3 font-bold">Yöntem</th>
                      <th className="px-4 py-3 font-bold">Belge No</th>
                      <th className="px-4 py-3 font-bold">Not</th>
                      <th className="px-4 py-3 text-right font-bold">
                        Tutar
                      </th>
                      <th className="px-4 py-3 font-bold">Durum</th>
                      <th className="px-4 py-3 text-right font-bold">
                        İşlem
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {visibleExpenses.map((expense) => {
                      const isCancelled =
                        expense.status === "cancelled";

                      return (
                        <tr
                          key={expense.id}
                          className={`border-b border-slate-100 transition last:border-0 ${
                            isCancelled
                              ? "bg-slate-50/80"
                              : "hover:bg-red-50/30"
                          }`}
                        >
                          <td className="whitespace-nowrap px-4 py-4 text-slate-700">
                            {formatDate(expense.expense_date)}
                          </td>

                          <td className="px-4 py-4 font-semibold">
                            {expense.expense_categories?.name ??
                              "Kategori belirtilmemiş"}
                          </td>

                          <td className="px-4 py-4 font-semibold text-slate-800">
                            {expense.payee_name}
                          </td>

                          <td className="px-4 py-4">
                            <StatusPill
                              tone={paymentMethodTone(
                                expense.payment_method
                              )}
                            >
                              {paymentMethodLabel(
                                expense.payment_method
                              )}
                            </StatusPill>
                          </td>

                          <td className="px-4 py-4 text-slate-600">
                            {expense.reference_number ?? "—"}
                          </td>

                          <td className="max-w-xs px-4 py-4 text-sm text-slate-600">
                            <p
                              className="line-clamp-2"
                              title={expense.note ?? undefined}
                            >
                              {expense.note ?? "—"}
                            </p>

                            {expense.cancellation_reason && (
                              <p
                                className="mt-2 line-clamp-2 text-xs font-semibold text-amber-700"
                                title={expense.cancellation_reason}
                              >
                                İptal: {expense.cancellation_reason}
                              </p>
                            )}
                          </td>

                          <td
                            className={`whitespace-nowrap px-4 py-4 text-right text-lg font-black ${
                              isCancelled
                                ? "text-slate-400 line-through"
                                : "text-red-700"
                            }`}
                          >
                            {formatEuro(expense.amount)}
                          </td>

                          <td className="px-4 py-4">
                            <StatusPill
                              tone={expenseStatusTone(
                                expense.status
                              )}
                            >
                              {expenseStatusLabel(expense.status)}
                            </StatusPill>
                          </td>

                          <td className="px-4 py-4 text-right">
                            <div className="flex justify-end gap-4 whitespace-nowrap">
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
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <div className="mt-6">
              <EmptyState
                title={
                  selectedStatus === "all"
                    ? "Gider kaydı bulunamadı"
                    : `${filterLabel(selectedStatus)} bulunamadı`
                }
                description={`${formatMonth(
                  selectedMonth
                )} dönemi ve seçilen filtre için gösterilecek gider kaydı bulunmuyor.`}
                action={
                  selectedStatus === "all" ? (
                    <Link
                      href="/giderler/yeni"
                      className="inline-flex rounded-xl bg-red-600 px-5 py-3 font-bold text-white transition hover:bg-red-700"
                    >
                      + Yeni Gider Ekle
                    </Link>
                  ) : (
                    <Link
                      href={`/giderler?month=${selectedMonth}&status=all`}
                      className="inline-flex rounded-xl border border-slate-200 bg-white px-5 py-3 font-bold text-slate-700 transition hover:bg-slate-50"
                    >
                      Tüm Kayıtları Göster
                    </Link>
                  )
                }
              />
            </div>
          )}
        </SectionCard>
      </div>
    </main>
  );
}