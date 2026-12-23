import "server-only";

import { requireBankAccess } from "@/lib/bank-import/require-bank-access";

import { supabaseAdmin } from "@/lib/supabase/admin";

import type {
  BankTransactionDetail,
} from "@/lib/bank-import/get-bank-transaction-detail";


export type BankAllocationDetail = {
  allocationId: string;
  transactionId: string;
  paymentId: string;

  studentId: string;
  studentName: string;

  amountCents: number;
  forMonth: string;

  receiptNumber: string;

  paymentStatus: "posted" | "cancelled";

  createdAt: string;
  reversedAt: string | null;
};


export type BankTransactionAllocation =
  | { kind: "none" }
  | { kind: "inconsistent" }
  | {
      kind: "active" | "reversed";
      allocation: BankAllocationDetail;
    };


type AllocationRow = {
  id: string;
  transaction_id: string;
  payment_id: string;

  amount: number | string;

  created_at: string;
  reversed_at: string | null;
};


type PaymentRow = {
  id: string;
  student_id: string | null;

  payer_name: string;

  amount: number | string;

  payment_type: string;
  payment_method: string;

  payment_date: string;
  for_month: string | null;

  receipt_number: string;
  status: string;

  cancelled_at: string | null;
};


function isUuid(
  value: unknown
): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      value
    )
  );
}


function toAmountCents(
  value: number | string
): number | null {

  const amount = Number(value);

  if (!Number.isFinite(amount)) {
    return null;
  }

  const cents = Math.round(amount * 100);

  if (
    !Number.isSafeInteger(cents) ||
    cents <= 0 ||
    cents > 999_999_999_999 ||
    Math.abs(amount * 100 - cents) > 0.000001
  ) {
    return null;
  }

  return cents;
}


export async function getBankTransactionAllocation(
  transaction: BankTransactionDetail
): Promise<BankTransactionAllocation> {

  await requireBankAccess();

  if (!isUuid(transaction.id)) {
    return { kind: "inconsistent" };
  }

  const {
    data: allocations,
    error: allocationError,
  } = await supabaseAdmin
    .from("bank_transaction_allocations")
    .select(
      `
        id,
        transaction_id,
        payment_id,
        amount,
        created_at,
        reversed_at
      `
    )
    .eq("transaction_id", transaction.id)
    .order("created_at", {
      ascending: true,
    })
    .order("id", {
      ascending: true,
    })
    .limit(2);

  if (allocationError) {
    throw new Error(
      "Unable to load bank allocation."
    );
  }

  if (!allocations?.length) {

    if (
      transaction.status === "allocated" ||
      transaction.status === "partially_allocated"
    ) {
      return { kind: "inconsistent" };
    }

    return { kind: "none" };
  }

  // BANK-01D supports exactly one full allocation.
  // Never pick an arbitrary allocation if several exist.

  if (allocations.length !== 1) {
    return { kind: "inconsistent" };
  }

  const allocation = allocations[0] as AllocationRow;

  if (
    !isUuid(allocation.id) ||
    !isUuid(allocation.payment_id) ||
    allocation.transaction_id !== transaction.id
  ) {
    return { kind: "inconsistent" };
  }

  const allocationCents = toAmountCents(
    allocation.amount
  );

  if (allocationCents !== transaction.amountCents) {
    return { kind: "inconsistent" };
  }

  const {
    data: paymentData,
    error: paymentError,
  } = await supabaseAdmin
    .from("payments")
    .select(
      `
        id,
        student_id,
        payer_name,
        amount,
        payment_type,
        payment_method,
        payment_date,
        for_month,
        receipt_number,
        status,
        cancelled_at
      `
    )
    .eq("id", allocation.payment_id)
    .maybeSingle();

  if (paymentError) {
    throw new Error(
      "Unable to load allocated payment."
    );
  }

  if (!paymentData) {
    return { kind: "inconsistent" };
  }

  const payment = paymentData as PaymentRow;

  const paymentCents = toAmountCents(
    payment.amount
  );

  if (
    payment.id !== allocation.payment_id ||
    !isUuid(payment.student_id) ||
    payment.payment_type !== "course_fee" ||
    payment.payment_method !== "manual_bank" ||
    payment.payment_date !== transaction.bookingDate ||
    paymentCents !== allocationCents ||
    !payment.for_month ||
    !/^20\d{2}-(0[1-9]|1[0-2])-01$/.test(
      payment.for_month
    ) ||
    !payment.receipt_number?.trim() ||
    !payment.payer_name?.trim()
  ) {
    return { kind: "inconsistent" };
  }

  const reversed = allocation.reversed_at !== null;

  if (reversed) {

    if (
      transaction.status !== "needs_review" ||
      payment.status !== "cancelled" ||
      !payment.cancelled_at
    ) {
      return { kind: "inconsistent" };
    }

  } else {

    if (
      transaction.status !== "allocated" ||
      payment.status !== "posted" ||
      payment.cancelled_at !== null
    ) {
      return { kind: "inconsistent" };
    }
  }

  return {
    kind: reversed
      ? "reversed"
      : "active",

    allocation: {
      allocationId: allocation.id,
      transactionId: transaction.id,
      paymentId: payment.id,

      studentId: payment.student_id,
      studentName: payment.payer_name,

      amountCents: allocationCents,

      forMonth: payment.for_month,
      receiptNumber: payment.receipt_number,

      paymentStatus: reversed
        ? "cancelled"
        : "posted",

      createdAt: allocation.created_at,
      reversedAt: allocation.reversed_at,
    },
  };
}