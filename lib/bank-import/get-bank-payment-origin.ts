import "server-only";

import { requireAnyRole } from "@/lib/auth";
import { getActivePortalRole } from "@/lib/active-portal-view";
import { supabaseAdmin } from "@/lib/supabase/admin";

export type BankPaymentOrigin =
  | { kind: "none" }
  | { kind: "unavailable" }
  | {
      kind: "active" | "reversed";
      transactionId: string;
      canOpenBankTransaction: boolean;
    };

type AllocationRow = {
  transaction_id: string;
  payment_id: string;
  reversed_at: string | null;
};

function isUuid(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      value
    )
  );
}

export async function getBankPaymentOrigin(
  paymentId: string,
  paymentStatus: string
): Promise<BankPaymentOrigin> {
  const user = await requireAnyRole("admin", "finance");

  if (!isUuid(paymentId)) {
    return { kind: "unavailable" };
  }

  const { data, error } = await supabaseAdmin
    .from("bank_transaction_allocations")
    .select("transaction_id, payment_id, reversed_at")
    .eq("payment_id", paymentId)
    .limit(2);

  if (error || !data) {
    return { kind: "unavailable" };
  }

  if (data.length === 0) {
    return { kind: "none" };
  }

  if (data.length !== 1) {
    return { kind: "unavailable" };
  }

  const allocation = data[0] as AllocationRow;

  if (
    allocation.payment_id !== paymentId ||
    !isUuid(allocation.transaction_id)
  ) {
    return { kind: "unavailable" };
  }

  const reversed = allocation.reversed_at !== null;

  if (
    (!reversed && paymentStatus !== "posted") ||
    (reversed && paymentStatus !== "cancelled")
  ) {
    return { kind: "unavailable" };
  }

  const activeRole = await getActivePortalRole(user);

  const canOpenBankTransaction =
    (activeRole === "admin" || activeRole === "finance") &&
    user.roles.includes(activeRole);

  return {
    kind: reversed ? "reversed" : "active",
    transactionId: allocation.transaction_id,
    canOpenBankTransaction,
  };
}
