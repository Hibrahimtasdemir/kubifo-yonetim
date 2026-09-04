import { supabaseAdmin } from "@/lib/supabase/admin";

export type ReportDuration = 1 | 2;

export type YearEndPayment = {
  id: string;
  receipt_number: string;
  payer_name: string | null;
  payment_type: string;
  payment_method: string;
  amount: number | string;
  payment_date: string;
  for_month: string | null;
  note: string | null;
  status: "posted" | "cancelled";
  cancelled_at: string | null;
  cancellation_reason: string | null;
};

export type YearEndExpense = {
  id: string;
  expense_date: string;
  amount: number | string;
  payment_method: string;
  payee_name: string;
  reference_number: string | null;
  note: string | null;
  status: "posted" | "cancelled";
  cancelled_at: string | null;
  cancellation_reason: string | null;
  expense_categories: {
    name: string;
  } | null;
};

export type YearSummary = {
  year: number;
  income: number;
  expense: number;
  net: number;
  postedPaymentCount: number;
  postedExpenseCount: number;
  cancelledPaymentCount: number;
  cancelledExpenseCount: number;
};

export type MonthlySummary = {
  month: string;
  income: number;
  expense: number;
  net: number;
  postedPaymentCount: number;
  postedExpenseCount: number;
};

export type CategorySummary = {
  key: string;
  amount: number;
  count: number;
  share: number;
};

export type PaymentMethodSummary = {
  method: string;
  income: number;
  expense: number;
  net: number;
};

export type YearEndReport = {
  startYear: number;
  duration: ReportDuration;
  endYear: number;
  startDate: string;
  endDate: string;
  periodLabel: string;
  totalIncome: number;
  totalExpense: number;
  netResult: number;
  postedPaymentCount: number;
  postedExpenseCount: number;
  cancelledPaymentCount: number;
  cancelledExpenseCount: number;
  yearSummaries: YearSummary[];
  monthlySummaries: MonthlySummary[];
  incomeTypeSummaries: CategorySummary[];
  expenseCategorySummaries: CategorySummary[];
  paymentMethodSummaries: PaymentMethodSummary[];
  payments: YearEndPayment[];
  expenses: YearEndExpense[];
};

const PAGE_SIZE = 1000;

export function getCurrentYearInBerlin() {
  const year = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
  }).format(new Date());

  return Number(year);
}

export function normalizeReportYear(
  value: string | null | undefined,
  fallback = getCurrentYearInBerlin()
) {
  if (!value || !/^\d{4}$/.test(value)) {
    return fallback;
  }

  const parsed = Number(value);

  return parsed >= 2000 && parsed <= 2100
    ? parsed
    : fallback;
}

export function normalizeReportDuration(
  value: string | null | undefined
): ReportDuration {
  return value === "2" ? 2 : 1;
}

export function toNumber(
  value: number | string | null | undefined
) {
  const parsed = Number(value ?? 0);

  return Number.isFinite(parsed) ? parsed : 0;
}

export function toCents(
  value: number | string | null | undefined
) {
  return Math.round(toNumber(value) * 100);
}

export function fromCents(value: number) {
  return value / 100;
}

function sumAmounts(
  rows: Array<{ amount: number | string }>
) {
  return fromCents(
    rows.reduce(
      (total, row) => total + toCents(row.amount),
      0
    )
  );
}

function getYear(dateValue: string) {
  return Number(dateValue.slice(0, 4));
}

function getMonth(dateValue: string) {
  return dateValue.slice(0, 7);
}

function buildMonths(startYear: number, endYear: number) {
  const months: string[] = [];

  for (let year = startYear; year <= endYear; year += 1) {
    for (let month = 1; month <= 12; month += 1) {
      months.push(`${year}-${String(month).padStart(2, "0")}`);
    }
  }

  return months;
}

async function fetchPayments(
  startDate: string,
  endDate: string
) {
  const rows: YearEndPayment[] = [];

  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabaseAdmin
      .from("payments")
      .select(
        "id, receipt_number, payer_name, payment_type, payment_method, amount, payment_date, for_month, note, status, cancelled_at, cancellation_reason"
      )
      .gte("payment_date", startDate)
      .lte("payment_date", endDate)
      .order("payment_date", { ascending: true })
      .order("receipt_number", { ascending: true })
      .range(from, from + PAGE_SIZE - 1);

    if (error) {
      throw new Error(
        `Yıllık rapor ödeme verileri alınamadı: ${error.message}`
      );
    }

    const page = (data ?? []) as YearEndPayment[];
    rows.push(...page);

    if (page.length < PAGE_SIZE) {
      break;
    }
  }

  return rows;
}

async function fetchExpenses(
  startDate: string,
  endDate: string
) {
  const rows: YearEndExpense[] = [];

  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabaseAdmin
      .from("expenses")
      .select(
        "id, expense_date, amount, payment_method, payee_name, reference_number, note, status, cancelled_at, cancellation_reason, expense_categories(name)"
      )
      .gte("expense_date", startDate)
      .lte("expense_date", endDate)
      .order("expense_date", { ascending: true })
      .order("created_at", { ascending: true })
      .range(from, from + PAGE_SIZE - 1);

    if (error) {
      throw new Error(
        `Yıllık rapor gider verileri alınamadı: ${error.message}`
      );
    }

    const page =
      (data ?? []) as unknown as YearEndExpense[];

    rows.push(...page);

    if (page.length < PAGE_SIZE) {
      break;
    }
  }

  return rows;
}

function buildCategorySummaries({
  entries,
  total,
}: {
  entries: Array<{
    key: string;
    amount: number | string;
  }>;
  total: number;
}) {
  const grouped = new Map<
    string,
    { amountInCents: number; count: number }
  >();

  entries.forEach((entry) => {
    const current = grouped.get(entry.key) ?? {
      amountInCents: 0,
      count: 0,
    };

    current.amountInCents += toCents(entry.amount);
    current.count += 1;
    grouped.set(entry.key, current);
  });

  return Array.from(grouped.entries())
    .map(([key, value]) => {
      const amount = fromCents(value.amountInCents);

      return {
        key,
        amount,
        count: value.count,
        share: total > 0 ? amount / total : 0,
      };
    })
    .sort((first, second) => {
      const amountDifference = second.amount - first.amount;

      return amountDifference !== 0
        ? amountDifference
        : first.key.localeCompare(second.key);
    });
}

export async function getYearEndReport({
  startYear,
  duration,
}: {
  startYear: number;
  duration: ReportDuration;
}): Promise<YearEndReport> {
  const endYear = startYear + duration - 1;
  const startDate = `${startYear}-01-01`;
  const endDate = `${endYear}-12-31`;

  const [payments, expenses] = await Promise.all([
    fetchPayments(startDate, endDate),
    fetchExpenses(startDate, endDate),
  ]);

  const postedPayments = payments.filter(
    (payment) => payment.status === "posted"
  );

  const cancelledPayments = payments.filter(
    (payment) => payment.status === "cancelled"
  );

  const postedExpenses = expenses.filter(
    (expense) => expense.status === "posted"
  );

  const cancelledExpenses = expenses.filter(
    (expense) => expense.status === "cancelled"
  );

  const totalIncome = sumAmounts(postedPayments);
  const totalExpense = sumAmounts(postedExpenses);

  const years = Array.from(
    { length: duration },
    (_, index) => startYear + index
  );

  const yearSummaries = years.map((year) => {
    const yearPayments = postedPayments.filter(
      (payment) => getYear(payment.payment_date) === year
    );

    const yearExpenses = postedExpenses.filter(
      (expense) => getYear(expense.expense_date) === year
    );

    const income = sumAmounts(yearPayments);
    const expense = sumAmounts(yearExpenses);

    return {
      year,
      income,
      expense,
      net: fromCents(
        toCents(income) - toCents(expense)
      ),
      postedPaymentCount: yearPayments.length,
      postedExpenseCount: yearExpenses.length,
      cancelledPaymentCount: cancelledPayments.filter(
        (payment) => getYear(payment.payment_date) === year
      ).length,
      cancelledExpenseCount: cancelledExpenses.filter(
        (expense) => getYear(expense.expense_date) === year
      ).length,
    };
  });

  const monthlySummaries = buildMonths(
    startYear,
    endYear
  ).map((month) => {
    const monthPayments = postedPayments.filter(
      (payment) => getMonth(payment.payment_date) === month
    );

    const monthExpenses = postedExpenses.filter(
      (expense) => getMonth(expense.expense_date) === month
    );

    const income = sumAmounts(monthPayments);
    const expense = sumAmounts(monthExpenses);

    return {
      month,
      income,
      expense,
      net: fromCents(
        toCents(income) - toCents(expense)
      ),
      postedPaymentCount: monthPayments.length,
      postedExpenseCount: monthExpenses.length,
    };
  });

  const incomeTypeSummaries = buildCategorySummaries({
    entries: postedPayments.map((payment) => ({
      key: payment.payment_type,
      amount: payment.amount,
    })),
    total: totalIncome,
  });

  const expenseCategorySummaries =
    buildCategorySummaries({
      entries: postedExpenses.map((expense) => ({
        key:
          expense.expense_categories?.name ??
          "Uncategorized",
        amount: expense.amount,
      })),
      total: totalExpense,
    });

  const paymentMethods = Array.from(
    new Set([
      ...postedPayments.map(
        (payment) => payment.payment_method
      ),
      ...postedExpenses.map(
        (expense) => expense.payment_method
      ),
    ])
  ).sort();

  const paymentMethodSummaries = paymentMethods.map(
    (method) => {
      const income = sumAmounts(
        postedPayments.filter(
          (payment) => payment.payment_method === method
        )
      );

      const expense = sumAmounts(
        postedExpenses.filter(
          (item) => item.payment_method === method
        )
      );

      return {
        method,
        income,
        expense,
        net: fromCents(
          toCents(income) - toCents(expense)
        ),
      };
    }
  );

  return {
    startYear,
    duration,
    endYear,
    startDate,
    endDate,
    periodLabel:
      duration === 1
        ? String(startYear)
        : `${startYear}–${endYear}`,
    totalIncome,
    totalExpense,
    netResult: fromCents(
      toCents(totalIncome) - toCents(totalExpense)
    ),
    postedPaymentCount: postedPayments.length,
    postedExpenseCount: postedExpenses.length,
    cancelledPaymentCount: cancelledPayments.length,
    cancelledExpenseCount: cancelledExpenses.length,
    yearSummaries,
    monthlySummaries,
    incomeTypeSummaries,
    expenseCategorySummaries,
    paymentMethodSummaries,
    payments,
    expenses,
  };
}

