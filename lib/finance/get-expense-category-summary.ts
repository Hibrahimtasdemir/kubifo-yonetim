import "server-only";

import { supabaseAdmin } from "@/lib/supabase/admin";

type Period = {
  monthStart: string;
  monthEnd: string;
};

export type ExpenseCategorySummary = {
  categoryName: string | null;
  totalAmount: number;
  count: number;
};

function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const date = new Date(`${value}T00:00:00Z`);

  return (
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function money(value: unknown): number {
  if (
    (typeof value !== "string" && typeof value !== "number") ||
    value === ""
  ) {
    throw new Error("FIN-01: Invalid category amount");
  }

  const amount = Number(value);
  const cents = Math.round(amount * 100);

  if (!Number.isFinite(amount) || !Number.isSafeInteger(cents)) {
    throw new Error("FIN-01: Invalid category amount");
  }

  return cents / 100;
}

function countValue(value: unknown): number {
  const count = Number(value);

  if (
    value === null ||
    value === "" ||
    !Number.isSafeInteger(count) ||
    count < 0
  ) {
    throw new Error("FIN-01: Invalid category count");
  }

  return count;
}

export async function getExpenseCategorySummary({
  monthStart,
  monthEnd,
}: Period): Promise<ExpenseCategorySummary[]> {
  if (
    !validDate(monthStart) ||
    !validDate(monthEnd) ||
    monthStart > monthEnd
  ) {
    throw new Error("FIN-01: Invalid category period");
  }

  const { data, error } = await supabaseAdmin.rpc(
    "get_finance_expense_category_summary",
    {
      p_month_start: monthStart,
      p_month_end: monthEnd,
    }
  );

  if (error) {
    console.error("[FIN-01 category RPC]", {
      code: error.code,
      message: error.message,
    });

    throw new Error("FIN-01: Category summary unavailable");
  }

  if (!Array.isArray(data)) {
    throw new Error("FIN-01: Invalid category response");
  }

  return data.map((item: unknown) => {
    if (!item || typeof item !== "object") {
      throw new Error("FIN-01: Invalid category row");
    }

    const row = item as Record<string, unknown>;

    if (
      row.category_name !== null &&
      typeof row.category_name !== "string"
    ) {
      throw new Error("FIN-01: Invalid category name");
    }

    return {
      categoryName: row.category_name as string | null,
      totalAmount: money(row.total_amount),
      count: countValue(row.expense_count),
    };
  });
}