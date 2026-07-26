import Link from "next/link";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";
import StatusPill from "@/components/ui/StatusPill";
import ToastNotification from "@/components/ui/ToastNotification";

type ExpenseStatus =
  | "posted"
  | "cancelled";

type ExpenseStatusFilter =
  | "all"
  | ExpenseStatus;

type ExpensePaymentMethodFilter =
  | ""
  | "cash"
  | "manual_bank";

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
    paymentMethod?: string;
    category?: string;
    q?: string;
    success?: string;
  }>;
};

const UNCATEGORIZED_FILTER =
  "__uncategorized__";

function getCurrentMonth() {
  const now = new Date();

  const parts =
    new Intl.DateTimeFormat(
      "en-GB",
      {
        timeZone: "Europe/Berlin",
        year: "numeric",
        month: "2-digit",
      }
    ).formatToParts(now);

  const year =
    parts.find(
      (part) =>
        part.type === "year"
    )?.value ??
    String(now.getFullYear());

  const month =
    parts.find(
      (part) =>
        part.type === "month"
    )?.value ??
    String(
      now.getMonth() + 1
    ).padStart(2, "0");

  return `${year}-${month}`;
}

function isValidMonth(
  value: string | undefined
): value is string {
  return (
    typeof value === "string" &&
    /^\d{4}-(0[1-9]|1[0-2])$/.test(
      value
    )
  );
}

function isValidStatusFilter(
  value: string | undefined
): value is ExpenseStatusFilter {
  return (
    value === "all" ||
    value === "posted" ||
    value === "cancelled"
  );
}

function normalizePaymentMethod(
  value: string | undefined
): ExpensePaymentMethodFilter {
  return value === "cash" ||
    value === "manual_bank"
    ? value
    : "";
}

function getMonthBounds(
  monthValue: string
) {
  const [yearText, monthText] =
    monthValue.split("-");

  const year = Number(yearText);
  const month = Number(monthText);

  const firstDay = new Date(
    Date.UTC(
      year,
      month - 1,
      1
    )
  );

  const lastDay = new Date(
    Date.UTC(year, month, 0)
  );

  return {
    monthStart: firstDay
      .toISOString()
      .slice(0, 10),
    monthEnd: lastDay
      .toISOString()
      .slice(0, 10),
  };
}

function formatMonth(
  monthValue: string
) {
  return new Intl.DateTimeFormat(
    "tr-TR",
    {
      month: "long",
      year: "numeric",
    }
  ).format(
    new Date(
      `${monthValue}-01T12:00:00`
    )
  );
}

function formatDate(value: string) {
  const date = new Date(
    `${value.slice(
      0,
      10
    )}T12:00:00`
  );

  if (
    Number.isNaN(date.getTime())
  ) {
    return "—";
  }

  return new Intl.DateTimeFormat(
    "tr-TR",
    {
      dateStyle: "medium",
    }
  ).format(date);
}

function toNumber(
  value:
    | number
    | string
    | null
    | undefined
) {
  const numberValue = Number(
    value ?? 0
  );

  return Number.isFinite(numberValue)
    ? numberValue
    : 0;
}

function toCents(
  value:
    | number
    | string
    | null
    | undefined
) {
  return Math.round(
    toNumber(value) * 100
  );
}

function fromCents(value: number) {
  return value / 100;
}

function formatEuro(
  amount: number | string
) {
  const normalizedAmount =
    fromCents(toCents(amount));

  return new Intl.NumberFormat(
    "de-DE",
    {
      style: "currency",
      currency: "EUR",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }
  ).format(normalizedAmount);
}

function normalizeSearchValue(
  value: string
) {
  return value
    .trim()
    .toLocaleLowerCase("tr-TR")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
}

function paymentMethodLabel(
  paymentMethod: string
) {
  const labels: Record<
    string,
    string
  > = {
    cash: "Elden",
    manual_bank: "Manuel Banka",
  };

  return (
    labels[paymentMethod] ??
    paymentMethod
  );
}

function paymentMethodTone(
  paymentMethod: string
) {
  if (
    paymentMethod === "cash"
  ) {
    return "warning" as const;
  }

  if (
    paymentMethod ===
    "manual_bank"
  ) {
    return "info" as const;
  }

  return "neutral" as const;
}

function expenseStatusLabel(
  status: ExpenseStatus
) {
  return status === "posted"
    ? "Geçerli"
    : "İptal edildi";
}

function expenseStatusTone(
  status: ExpenseStatus
) {
  return status === "posted"
    ? ("success" as const)
    : ("danger" as const);
}

function filterLabel(
  status: ExpenseStatusFilter
) {
  const labels: Record<
    ExpenseStatusFilter,
    string
  > = {
    all: "Tüm kayıtlar",
    posted: "Geçerli giderler",
    cancelled:
      "İptal edilen giderler",
  };

  return labels[status];
}

function getExpenseCategoryName(
  expense: Expense
) {
  return (
    expense.expense_categories
      ?.name ??
    "Kategori belirtilmemiş"
  );
}

function matchesExpenseSearch(
  expense: Expense,
  query: string
) {
  if (!query) {
    return true;
  }

  const searchableValue =
    normalizeSearchValue(
      [
        expense.payee_name,
        expense.reference_number,
        expense.note,
        expense.cancellation_reason,
        getExpenseCategoryName(
          expense
        ),
        paymentMethodLabel(
          expense.payment_method
        ),
      ]
        .filter(Boolean)
        .join(" ")
    );

  return searchableValue.includes(
    normalizeSearchValue(query)
  );
}


function getExpenseToast(success?: string) {
  const messages: Record<
    string,
    {
      type: "success" | "error";
      title: string;
      description?: string;
    }
  > = {
    "expense-created": {
      type: "success",
      title: "Gider başarıyla kaydedildi.",
      description:
        "Yeni gider finans toplamlarına ve ilgili kasa/banka hesabına yansıtıldı.",
    },
    "expense-updated": {
      type: "success",
      title: "Gider başarıyla güncellendi.",
      description:
        "Finans toplamları, kasa/banka bakiyesi ve raporlar yeni bilgilere göre hesaplanır.",
    },
    "expense-cancelled": {
      type: "success",
      title: "Gider iptal edildi.",
      description:
        "Kayıt silinmedi; işlem geçmişi korunarak finans toplamlarından çıkarıldı.",
    },
    "expense-not-found": {
      type: "error",
      title: "Gider kaydı bulunamadı.",
      description:
        "İşlem yapılmak istenen gider silinmiş veya artık erişilemiyor olabilir.",
    },
  };

  return success ? messages[success] ?? null : null;
}

export default async function ExpensesPage({
  searchParams,
}: ExpensesPageProps) {
  await requireAnyRole(
    "admin",
    "finance"
  );

  const {
    month,
    status,
    paymentMethod,
    category,
    q,
    success,
  } = await searchParams;

  const selectedMonth =
    isValidMonth(month)
      ? month
      : getCurrentMonth();

  const selectedStatus =
    isValidStatusFilter(status)
      ? status
      : "all";

  const selectedPaymentMethod =
    normalizePaymentMethod(
      paymentMethod
    );

  const rawSearchQuery =
    q?.trim() ?? "";

  const {
    monthStart,
    monthEnd,
  } = getMonthBounds(
    selectedMonth
  );

  const { data, error } =
    await supabaseAdmin
      .from("expenses")
      .select(
        "id, expense_date, amount, payment_method, payee_name, reference_number, note, status, cancellation_reason, expense_categories(name)"
      )
      .gte(
        "expense_date",
        monthStart
      )
      .lte(
        "expense_date",
        monthEnd
      )
      .order("expense_date", {
        ascending: false,
      })
      .order("created_at", {
        ascending: false,
      });

  if (error) {
    console.error(
      "[Gider listesi alınamadı]",
      error
    );
  }

  const expenses =
    (data ??
      []) as unknown as Expense[];

  const categoryOptions =
    Array.from(
      new Set(
        expenses
          .map(
            (expense) =>
              expense
                .expense_categories
                ?.name
          )
          .filter(
            (
              value
            ): value is string =>
              Boolean(value)
          )
      )
    ).sort((first, second) =>
      first.localeCompare(
        second,
        "tr-TR"
      )
    );

  const hasUncategorizedExpense =
    expenses.some(
      (expense) =>
        !expense
          .expense_categories
          ?.name
    );

  const rawSelectedCategory =
    category?.trim() ?? "";

  const selectedCategory =
    rawSelectedCategory ===
      UNCATEGORIZED_FILTER &&
    hasUncategorizedExpense
      ? UNCATEGORIZED_FILTER
      : categoryOptions.includes(
          rawSelectedCategory
        )
        ? rawSelectedCategory
        : "";

  const visibleExpenses =
    expenses.filter(
      (expense) => {
        const matchesStatus =
          selectedStatus === "all" ||
          expense.status ===
            selectedStatus;

        const matchesMethod =
          !selectedPaymentMethod ||
          expense.payment_method ===
            selectedPaymentMethod;

        const categoryName =
          expense
            .expense_categories
            ?.name;

        const matchesCategory =
          !selectedCategory ||
          (selectedCategory ===
          UNCATEGORIZED_FILTER
            ? !categoryName
            : categoryName ===
              selectedCategory);

        return (
          matchesStatus &&
          matchesMethod &&
          matchesCategory &&
          matchesExpenseSearch(
            expense,
            rawSearchQuery
          )
        );
      }
    );

  const postedExpenses =
    visibleExpenses.filter(
      (expense) =>
        expense.status === "posted"
    );

  const cancelledExpenses =
    visibleExpenses.filter(
      (expense) =>
        expense.status ===
        "cancelled"
    );

  const totalExpense =
    fromCents(
      postedExpenses.reduce(
        (total, expense) =>
          total +
          toCents(expense.amount),
        0
      )
    );

  const cashExpenseTotal =
    fromCents(
      postedExpenses
        .filter(
          (expense) =>
            expense.payment_method ===
            "cash"
        )
        .reduce(
          (total, expense) =>
            total +
            toCents(expense.amount),
          0
        )
    );

  const bankExpenseTotal =
    fromCents(
      postedExpenses
        .filter(
          (expense) =>
            expense.payment_method ===
            "manual_bank"
        )
        .reduce(
          (total, expense) =>
            total +
            toCents(expense.amount),
          0
        )
    );

  const categoryCount =
    new Set(
      postedExpenses.map(
        getExpenseCategoryName
      )
    ).size;

  const hasActiveFilter =
    Boolean(
      rawSearchQuery ||
        selectedPaymentMethod ||
        selectedCategory ||
        selectedStatus !== "all"
    );

  const expenseToast = getExpenseToast(success);

  const expenseSummaryCards = [
    {
      title: "TOPLAM GİDER",
      value: formatEuro(
        totalExpense
      ),
      description: `${formatMonth(
        selectedMonth
      )} dönemi ve aktif filtrelerdeki geçerli giderler`,
      tone: "red",
    },
    {
      title: "GEÇERLİ KAYIT",
      value:
        postedExpenses.length.toString(),
      description: `${categoryCount} farklı gider kategorisi`,
      tone: "slate",
    },
    {
      title: "ELDEN ÖDENEN",
      value: formatEuro(
        cashExpenseTotal
      ),
      description:
        "Kasa üzerinden yapılan geçerli giderler",
      tone: "amber",
    },
    {
      title: "BANKADAN ÖDENEN",
      value: formatEuro(
        bankExpenseTotal
      ),
      description:
        "Manuel banka yöntemiyle yapılan geçerli giderler",
      tone: "brand",
    },
  ] as const;

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1500px]">
        <PageHeader
          eyebrow="FİNANS YÖNETİMİ"
          title="Gider Yönetimi"
          description="Dernek giderlerini kategori, ödeme yöntemi, belge bilgileri ve işlem geçmişiyle takip et."
          actions={
            <>
              <Link
                href={`/finans-raporlari?month=${selectedMonth}`}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-center text-sm font-bold text-blue-700 transition hover:bg-blue-100"
              >
                Finans Raporu
              </Link>

              <Link
                href="/giderler/kategoriler"
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 text-center text-sm font-bold text-violet-700 transition hover:bg-violet-100"
              >
                Kategoriler
              </Link>

              <Link
                href="/giderler/yeni"
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-red-600 px-4 py-3 text-center text-sm font-bold text-white transition hover:bg-red-700"
              >
                + Yeni Gider
              </Link>
            </>
          }
        />

        {expenseToast && (
          <ToastNotification
            type={expenseToast.type}
            title={expenseToast.title}
            description={expenseToast.description}
          />
        )}

        {error && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800"
          >
            <p className="font-bold">
              Gider listesi alınamadı.
            </p>

            <p className="mt-1 text-sm leading-6">
              VS Code terminalindeki hata
              mesajını kontrol et.
            </p>
          </div>
        )}

        <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {expenseSummaryCards.map(
            (card) => (
              <StatCard
                key={card.title}
                title={card.title}
                value={card.value}
                description={
                  card.description
                }
                tone={card.tone}
              />
            )
          )}
        </section>

        <SectionCard
          className="mb-6"
          eyebrow="ARAMA VE FİLTRELEME"
          title="Gider kayıtlarını bul"
          description="Dönem, durum, ödeme yöntemi, kategori, ödeme yapılan kişi veya belge numarasıyla filtrele."
        >
          <form
            method="get"
            className="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-[minmax(250px,1.4fr)_165px_180px_minmax(190px,0.9fr)_180px]"
          >
            <div className="min-w-0">
              <label
                htmlFor="q"
                className="mb-2 block text-sm font-black text-slate-700"
              >
                Gider ara
              </label>

              <input
                id="q"
                name="q"
                type="search"
                defaultValue={
                  rawSearchQuery
                }
                placeholder="Ödeme yapılan, belge no, kategori veya not"
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-red-500 focus:ring-4 focus:ring-red-500/10"
              />
            </div>

            <div className="min-w-0">
              <label
                htmlFor="month"
                className="mb-2 block text-sm font-black text-slate-700"
              >
                Gider dönemi
              </label>

              <input
                id="month"
                name="month"
                type="month"
                defaultValue={
                  selectedMonth
                }
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm outline-none transition focus:border-red-500 focus:ring-4 focus:ring-red-500/10"
              />
            </div>

            <div className="min-w-0">
              <label
                htmlFor="status"
                className="mb-2 block text-sm font-black text-slate-700"
              >
                Kayıt durumu
              </label>

              <select
                id="status"
                name="status"
                defaultValue={
                  selectedStatus
                }
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm outline-none transition focus:border-red-500 focus:ring-4 focus:ring-red-500/10"
              >
                <option value="all">
                  Tüm kayıtlar
                </option>

                <option value="posted">
                  Yalnızca geçerli
                </option>

                <option value="cancelled">
                  Yalnızca iptal edilen
                </option>
              </select>
            </div>

            <div className="min-w-0">
              <label
                htmlFor="category"
                className="mb-2 block text-sm font-black text-slate-700"
              >
                Kategori
              </label>

              <select
                id="category"
                name="category"
                defaultValue={
                  selectedCategory
                }
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm outline-none transition focus:border-red-500 focus:ring-4 focus:ring-red-500/10"
              >
                <option value="">
                  Tüm kategoriler
                </option>

                {categoryOptions.map(
                  (
                    categoryName
                  ) => (
                    <option
                      key={categoryName}
                      value={categoryName}
                    >
                      {categoryName}
                    </option>
                  )
                )}

                {hasUncategorizedExpense && (
                  <option
                    value={
                      UNCATEGORIZED_FILTER
                    }
                  >
                    Kategori belirtilmemiş
                  </option>
                )}
              </select>
            </div>

            <div className="min-w-0">
              <label
                htmlFor="paymentMethod"
                className="mb-2 block text-sm font-black text-slate-700"
              >
                Ödeme yöntemi
              </label>

              <select
                id="paymentMethod"
                name="paymentMethod"
                defaultValue={
                  selectedPaymentMethod
                }
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm outline-none transition focus:border-red-500 focus:ring-4 focus:ring-red-500/10"
              >
                <option value="">
                  Tüm yöntemler
                </option>

                <option value="cash">
                  Elden
                </option>

                <option value="manual_bank">
                  Manuel Banka
                </option>
              </select>
            </div>

            <div className="flex min-w-0 flex-col gap-2 sm:col-span-2 sm:flex-row lg:col-span-3 xl:col-span-5 xl:justify-end">
              {hasActiveFilter && (
                <Link
                  href={`/giderler?month=${selectedMonth}`}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
                >
                  Filtreleri Temizle
                </Link>
              )}

              <button
                type="submit"
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#1b3140]"
              >
                Filtrele
              </button>
            </div>
          </form>
        </SectionCard>

        <SectionCard
          eyebrow="GİDER LİSTESİ"
          title={`${formatMonth(
            selectedMonth
          )} Giderleri`}
          description={
            hasActiveFilter
              ? `${visibleExpenses.length} kayıt aktif filtrelere uyuyor. İptal edilmiş giderler finans toplamlarına dâhil edilmez.`
              : `${filterLabel(
                  selectedStatus
                )} gösteriliyor. İptal edilmiş giderler finans toplamlarına dâhil edilmez.`
          }
          actions={
            <>
              <StatusPill tone="success">
                Geçerli:{" "}
                {postedExpenses.length}
              </StatusPill>

              <StatusPill
                tone={
                  cancelledExpenses.length >
                  0
                    ? "danger"
                    : "neutral"
                }
              >
                İptal:{" "}
                {
                  cancelledExpenses.length
                }
              </StatusPill>

              <StatusPill tone="info">
                Gösterilen:{" "}
                {visibleExpenses.length}
              </StatusPill>
            </>
          }
        >
          {visibleExpenses.length >
          0 ? (
            <div className="grid min-w-0 gap-4 xl:grid-cols-2">
              {visibleExpenses.map(
                (expense) => {
                  const isCancelled =
                    expense.status ===
                    "cancelled";

                  return (
                    <article
                      key={expense.id}
                      className={`flex min-w-0 flex-col rounded-2xl border p-4 transition hover:-translate-y-0.5 hover:shadow-md motion-reduce:transform-none sm:p-5 ${
                        isCancelled
                          ? "border-rose-200 bg-rose-50/30"
                          : "border-slate-200 bg-white hover:border-red-200"
                      }`}
                    >
                      <div className="flex min-w-0 items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-black tracking-[0.12em] text-slate-400">
                            {formatDate(
                              expense.expense_date
                            )}
                          </p>

                          <h3 className="mt-2 break-words text-lg font-black leading-6 text-slate-950">
                            {
                              expense.payee_name
                            }
                          </h3>

                          <p className="mt-1 break-words text-sm font-semibold text-slate-500">
                            {getExpenseCategoryName(
                              expense
                            )}
                          </p>
                        </div>

                        <StatusPill
                          tone={expenseStatusTone(
                            expense.status
                          )}
                          shine={
                            expense.status ===
                            "posted"
                          }
                          className="shrink-0"
                        >
                          {expenseStatusLabel(
                            expense.status
                          )}
                        </StatusPill>
                      </div>

                      <div className="mt-4 flex min-w-0 flex-wrap gap-2">
                        <StatusPill
                          tone={paymentMethodTone(
                            expense.payment_method
                          )}
                        >
                          {paymentMethodLabel(
                            expense.payment_method
                          )}
                        </StatusPill>

                        {expense.reference_number && (
                          <StatusPill tone="neutral">
                            Belge:{" "}
                            {
                              expense.reference_number
                            }
                          </StatusPill>
                        )}
                      </div>

                      <div className="mt-4 grid min-w-0 gap-3 sm:grid-cols-3">
                        <div className="min-w-0 rounded-xl bg-slate-50 p-3 sm:col-span-2">
                          <p className="text-[11px] font-black tracking-[0.12em] text-slate-400">
                            AÇIKLAMA / NOT
                          </p>

                          <p className="mt-2 break-words text-sm leading-6 text-slate-700">
                            {expense.note ??
                              "Not girilmemiş."}
                          </p>
                        </div>

                        <div
                          className={`min-w-0 rounded-xl p-3 ${
                            isCancelled
                              ? "bg-slate-100"
                              : "bg-red-50"
                          }`}
                        >
                          <p
                            className={`text-[11px] font-black tracking-[0.12em] ${
                              isCancelled
                                ? "text-slate-500"
                                : "text-red-700"
                            }`}
                          >
                            TUTAR
                          </p>

                          <p
                            className={`mt-2 break-words text-xl font-black tabular-nums ${
                              isCancelled
                                ? "text-slate-500 line-through"
                                : "text-red-800"
                            }`}
                          >
                            {formatEuro(
                              expense.amount
                            )}
                          </p>
                        </div>
                      </div>

                      {expense.cancellation_reason && (
                        <div className="mt-3 min-w-0 rounded-xl border border-rose-200 bg-rose-50 p-3">
                          <p className="text-[11px] font-black tracking-[0.12em] text-rose-700">
                            İPTAL GEREKÇESİ
                          </p>

                          <p className="mt-1 break-words text-sm leading-6 text-rose-800">
                            {
                              expense.cancellation_reason
                            }
                          </p>
                        </div>
                      )}

                      <div className="mt-auto grid min-w-0 gap-2 pt-4 sm:grid-cols-3">
                        <Link
                          href={`/giderler/${expense.id}?month=${selectedMonth}`}
                          className="inline-flex min-h-10 items-center justify-center rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-center text-sm font-bold text-blue-700 transition hover:bg-blue-100"
                        >
                          Gider Detayı
                        </Link>

                        {expense.status === "posted" ? (
                          <>
                            <Link
                              href={`/giderler/${expense.id}/duzenle?month=${selectedMonth}`}
                              className="inline-flex min-h-10 items-center justify-center rounded-xl border border-violet-200 bg-violet-50 px-4 py-2 text-center text-sm font-bold text-violet-700 transition hover:bg-violet-100"
                            >
                              Gideri Düzenle
                            </Link>

                            <Link
                              href={`/giderler/${expense.id}/iptal?month=${selectedMonth}`}
                              className="inline-flex min-h-10 items-center justify-center rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-center text-sm font-bold text-red-700 transition hover:bg-red-100"
                            >
                              Gideri İptal Et
                            </Link>
                          </>
                        ) : (
                          <>
                            <span className="inline-flex min-h-10 items-center justify-center rounded-xl bg-slate-100 px-4 py-2 text-center text-sm font-semibold text-slate-400">
                              Düzenlenemez
                            </span>

                            <span className="inline-flex min-h-10 items-center justify-center rounded-xl bg-slate-100 px-4 py-2 text-center text-sm font-semibold text-slate-400">
                              Başka işlem yok
                            </span>
                          </>
                        )}
                      </div>
                    </article>
                  );
                }
              )}
            </div>
          ) : (
            <EmptyState
              title={
                hasActiveFilter
                  ? "Filtreye uygun gider bulunamadı"
                  : "Gider kaydı bulunamadı"
              }
              description={
                hasActiveFilter
                  ? `${formatMonth(
                      selectedMonth
                    )} dönemi ve seçilen filtreler için gösterilecek gider kaydı bulunmuyor.`
                  : `${formatMonth(
                      selectedMonth
                    )} döneminde henüz gider kaydı bulunmuyor.`
              }
              action={
                hasActiveFilter ? (
                  <Link
                    href={`/giderler?month=${selectedMonth}`}
                    className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 font-bold text-slate-700 transition hover:bg-slate-50"
                  >
                    Filtreleri Temizle
                  </Link>
                ) : (
                  <Link
                    href="/giderler/yeni"
                    className="inline-flex min-h-11 items-center justify-center rounded-xl bg-red-600 px-5 py-3 font-bold text-white transition hover:bg-red-700"
                  >
                    + Yeni Gider Ekle
                  </Link>
                )
              }
            />
          )}
        </SectionCard>
      </div>
    </main>
  );
}