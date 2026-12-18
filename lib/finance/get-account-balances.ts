
import "server-only";

import { supabaseAdmin } from "@/lib/supabase/admin";

export type FinanceAccountBalance = {
  account_id: string;
  account_code: "cash" | "manual_bank";
  account_name: string;
  account_sort_order: number;
  opening_balance_id: string | null;
  opening_date: string | null;
  opening_amount: number | string | null;
  total_income: number | string;
  total_expense: number | string;
  monthly_income: number | string;
  monthly_expense: number | string;
  current_balance: number | string | null;
};

type BalanceQueryParams = {
  asOfDate: string;
  monthStart: string;
  monthEnd: string;
};

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const parsed = new Date(`${value}T00:00:00Z`);

  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

export async function getAccountBalances({
  asOfDate,
  monthStart,
  monthEnd,
}: BalanceQueryParams): Promise<FinanceAccountBalance[]> {
  if (
    !isValidDate(asOfDate) ||
    !isValidDate(monthStart) ||
    !isValidDate(monthEnd) ||
    monthStart > monthEnd
  ) {
    throw new Error("FIN-01: Invalid balance query dates");
  }

  const { data, error } = await supabaseAdmin.rpc(
    "get_finance_account_balances",
    {
      p_as_of_date: asOfDate,
      p_month_start: monthStart,
      p_month_end: monthEnd,
    }
  );

  if (error) {
    console.error("[FIN-01: Balance query failed]", {
      code: error.code,
      message: error.message,
    });

    throw new Error("FIN-01: Unable to calculate account balances");
  }

  if (!Array.isArray(data)) {
    throw new Error("FIN-01: Invalid balance response");
  }

  return data as FinanceAccountBalance[];
}
