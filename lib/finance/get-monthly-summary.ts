import "server-only";

import { supabaseAdmin } from "@/lib/supabase/admin";

export type MonthlyFinanceSummary = {
  totalIncome: number;
  totalExpense: number;
  netAmount: number;
};

type MonthlySummaryParams = {
  monthStart: string;
  monthEnd: string;
};

function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const parsed = new Date(`${value}T00:00:00Z`);

  return (
    Number.isFinite(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

function parseAmount(value: unknown): number {
  if (
    (typeof value !== "string" && typeof value !== "number") ||
    value === ""
  ) {
    throw new Error("FIN-01: Invalid monthly finance amount");
  }

  const amount = Number(value);
  const cents = Math.round(amount * 100);

  if (!Number.isFinite(amount) || !Number.isSafeInteger(cents)) {
    throw new Error("FIN-01: Invalid monthly finance amount");
  }

  return cents / 100;
}

export async function getMonthlyFinanceSummary({
  monthStart,
  monthEnd,
}: MonthlySummaryParams): Promise<MonthlyFinanceSummary> {
  if (
    !isValidDate(monthStart) ||
    !isValidDate(monthEnd) ||
    monthStart > monthEnd
  ) {
    throw new Error("FIN-01: Invalid monthly finance period");
  }

  const { data, error } = await supabaseAdmin.rpc(
    "get_monthly_finance_summary",
    {
      p_month_start: monthStart,
      p_month_end: monthEnd,
    }
  );

  if (error) {
    console.error("[FIN-01: Monthly finance RPC failed]", {
      code: error.code,
      message: error.message,
    });

    throw new Error("FIN-01: Monthly finance summary unavailable");
  }

  if (!Array.isArray(data) || data.length !== 1) {
    throw new Error("FIN-01: Unexpected monthly finance response");
  }

  const row = data[0] as Record<string, unknown>;

  const totalIncome = parseAmount(row.total_income);
  const totalExpense = parseAmount(row.total_expense);
  const netAmount = parseAmount(row.net_amount);

  if (
    Math.round(totalIncome * 100) -
      Math.round(totalExpense * 100) !==
    Math.round(netAmount * 100)
  ) {
    throw new Error("FIN-01: Monthly finance totals mismatch");
  }

  return {
    totalIncome,
    totalExpense,
    netAmount,
  };
}