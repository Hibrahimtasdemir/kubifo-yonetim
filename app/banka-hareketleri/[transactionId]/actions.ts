"use server";

import { revalidatePath } from "next/cache";

import { requireBankAccess } from "@/lib/bank-import/require-bank-access";

import { getBankTransactionDetail } from "@/lib/bank-import/get-bank-transaction-detail";

import { getBankCourseFeeSuggestion } from "@/lib/bank-import/get-bank-course-fee-suggestion";

import { supabaseAdmin } from "@/lib/supabase/admin";


export type BankAllocationActionState = {
  status: "idle" | "success" | "error";

  errorCode: string | null;

  transactionId: string | null;
  paymentId: string | null;
};


const approvalErrorCodes = new Set([
  "BANK_APPROVAL_FORBIDDEN",
  "BANK_APPROVAL_INVALID_INPUT",
  "BANK_APPROVAL_INVALID_PERIOD",
  "BANK_APPROVAL_TRANSACTION_NOT_FOUND",
  "BANK_APPROVAL_INVALID_ACCOUNT",
  "BANK_APPROVAL_ACCOUNT_CHANGED",
  "BANK_APPROVAL_NOT_POSITIVE_INCOME",
  "BANK_APPROVAL_INVALID_BOOKING_DATE",
  "BANK_APPROVAL_INVALID_BATCH",
  "BANK_APPROVAL_ALREADY_ALLOCATED",
  "BANK_APPROVAL_INVALID_STATUS",
  "BANK_APPROVAL_FINGERPRINT_REQUIRED",
  "BANK_APPROVAL_DUPLICATE_REVIEW_REQUIRED",
  "BANK_APPROVAL_INVALID_STUDENT",
  "BANK_APPROVAL_AMBIGUOUS_ENROLLMENT",
  "BANK_APPROVAL_INVALID_MONTHLY_FEE",
  "BANK_APPROVAL_BEFORE_FEE_START",
  "BANK_APPROVAL_AFTER_FEE_END",
  "BANK_APPROVAL_ALREADY_PAID",
  "BANK_APPROVAL_AMOUNT_MISMATCH",
]);


const reversalErrorCodes = new Set([
  "BANK_REVERSAL_FORBIDDEN",
  "BANK_REVERSAL_INVALID_INPUT",
  "BANK_REVERSAL_INVALID_REASON",
  "BANK_REVERSAL_TRANSACTION_NOT_FOUND",
  "BANK_REVERSAL_INVALID_ACCOUNT",
  "BANK_REVERSAL_ACCOUNT_CHANGED",
  "BANK_REVERSAL_INVALID_STATUS",
  "BANK_REVERSAL_INVALID_AMOUNT",
  "BANK_REVERSAL_AMBIGUOUS_ALLOCATION",
  "BANK_REVERSAL_ALLOCATION_NOT_FOUND",
  "BANK_REVERSAL_AMOUNT_MISMATCH",
  "BANK_REVERSAL_PAYMENT_NOT_FOUND",
  "BANK_REVERSAL_PAYMENT_INCONSISTENT",
]);


function failure(
  errorCode: string
): BankAllocationActionState {
  return {
    status: "error",
    errorCode,
    transactionId: null,
    paymentId: null,
  };
}


function success(
  transactionId: string,
  paymentId: string
): BankAllocationActionState {
  return {
    status: "success",
    errorCode: null,
    transactionId,
    paymentId,
  };
}


function getText(
  formData: FormData,
  key: string
): string {
  const values = formData.getAll(key);

  if (
    values.length !== 1 ||
    typeof values[0] !== "string"
  ) {
    return "";
  }

  return values[0].trim();
}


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


function isFeeMonth(
  value: string
): boolean {
  return /^20\d{2}-(0[1-9]|1[0-2])-01$/.test(value);
}


function isResultObject(
  value: unknown
): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}


function revalidateBankPaymentPaths(
  transactionId: string,
  paymentId?: string
) {
  revalidatePath("/");
  revalidatePath("/dashboard");

  revalidatePath("/banka-hareketleri");
  revalidatePath(`/banka-hareketleri/${transactionId}`);
  revalidatePath("/banka-hareketleri/aktarim-gecmisi");

  revalidatePath("/odemeler");

  if (paymentId) {
    revalidatePath(`/odemeler/${paymentId}`);
    revalidatePath(`/odemeler/${paymentId}/iptal`);
  }

  revalidatePath("/ogrenciler");
  revalidatePath("/ogrenciler/[id]", "page");

  revalidatePath("/siniflar");
  revalidatePath("/aidat-takip");
  revalidatePath("/kasa-banka");
  revalidatePath("/finans-raporlari");
  revalidatePath("/islem-gecmisi");
}


export async function approveBankCourseFeeAction(
  _previousState: BankAllocationActionState,
  formData: FormData
): Promise<BankAllocationActionState> {

  const user = await requireBankAccess();

  const transactionId = getText(
    formData,
    "transactionId"
  ).toLowerCase();

  const expectedStudentId = getText(
    formData,
    "expectedStudentId"
  ).toLowerCase();

  const expectedForMonth = getText(
    formData,
    "expectedForMonth"
  );

  const expectedAmount = getText(
    formData,
    "expectedAmountCents"
  );

  const confirmed = getText(
    formData,
    "confirmAllocation"
  );

  if (confirmed !== "yes") {
    return failure(
      "BANK_ACTION_CONFIRMATION_REQUIRED"
    );
  }

  if (
    !isUuid(transactionId) ||
    !isUuid(expectedStudentId) ||
    !isFeeMonth(expectedForMonth) ||
    !/^[1-9]\d{0,11}$/.test(expectedAmount)
  ) {
    return failure(
      "BANK_ACTION_INVALID_INPUT"
    );
  }

  const expectedAmountCents = Number(expectedAmount);

  if (
    !Number.isSafeInteger(expectedAmountCents) ||
    expectedAmountCents <= 0 ||
    expectedAmountCents > 999_999_999_999
  ) {
    return failure(
      "BANK_ACTION_INVALID_INPUT"
    );
  }

  // Never trust the previously rendered suggestion.

  try {
    const transaction = await getBankTransactionDetail(
      transactionId
    );

    if (!transaction) {
      return failure(
        "BANK_APPROVAL_TRANSACTION_NOT_FOUND"
      );
    }

    if (transaction.status !== "pending") {
      return failure(
        "BANK_APPROVAL_INVALID_STATUS"
      );
    }

    if (transaction.amountCents <= 0) {
      return failure(
        "BANK_APPROVAL_NOT_POSITIVE_INCOME"
      );
    }

    if (!transaction.duplicateCheckAvailable) {
      return failure(
        "BANK_APPROVAL_FINGERPRINT_REQUIRED"
      );
    }

    if (transaction.duplicateCandidateCount !== 0) {
      return failure(
        "BANK_APPROVAL_DUPLICATE_REVIEW_REQUIRED"
      );
    }

    const suggestion = await getBankCourseFeeSuggestion(
      transaction
    );

    if (
      suggestion.status !== "suggested" ||
      !isUuid(suggestion.suggestedStudentId) ||
      suggestion.periodHint?.source !== "explicit" ||
      suggestion.suggestedStudentId.toLowerCase() !==
        expectedStudentId ||
      suggestion.periodHint.month !== expectedForMonth ||
      suggestion.remainingCents !== expectedAmountCents ||
      transaction.amountCents !== expectedAmountCents
    ) {
      return failure(
        "BANK_ACTION_SUGGESTION_CHANGED"
      );
    }

  } catch {
    return failure(
      "BANK_ACTION_VALIDATION_FAILED"
    );
  }

  // Database RPC performs the final atomic validation.
  // Never create a separate payment or audit record here.

  try {
    const { data, error } = await supabaseAdmin.rpc(
      "approve_bank_course_fee_payment",
      {
        p_transaction_id: transactionId,
        p_actor_user_id: user.id,
        p_student_id: expectedStudentId,
        p_for_month: expectedForMonth,
      }
    );

    if (error) {
      return failure(
        approvalErrorCodes.has(error.message)
          ? error.message
          : "BANK_ACTION_RESULT_UNCERTAIN"
      );
    }

    if (
      !isResultObject(data) ||
      data.status !== "allocated" ||
      !isUuid(data.payment_id) ||
      !isUuid(data.allocation_id) ||
      data.transaction_id !== transactionId ||
      data.for_month !== expectedForMonth ||
      Math.round(Number(data.amount) * 100) !==
        expectedAmountCents
    ) {
      revalidateBankPaymentPaths(transactionId);

      return failure(
        "BANK_ACTION_RESULT_UNCERTAIN"
      );
    }

    revalidateBankPaymentPaths(
      transactionId,
      data.payment_id
    );

    return success(
      transactionId,
      data.payment_id
    );

  } catch {
    return failure(
      "BANK_ACTION_RESULT_UNCERTAIN"
    );
  }
}


export async function reverseBankCourseFeeAction(
  _previousState: BankAllocationActionState,
  formData: FormData
): Promise<BankAllocationActionState> {

  const user = await requireBankAccess();

  const transactionId = getText(
    formData,
    "transactionId"
  ).toLowerCase();

  const reason = getText(
    formData,
    "reversalReason"
  );

  const confirmed = getText(
    formData,
    "confirmReversal"
  );

  if (confirmed !== "yes") {
    return failure(
      "BANK_ACTION_CONFIRMATION_REQUIRED"
    );
  }

  if (!isUuid(transactionId)) {
    return failure(
      "BANK_ACTION_INVALID_INPUT"
    );
  }

  if (
    reason.length < 10 ||
    reason.length > 500
  ) {
    return failure(
      "BANK_REVERSAL_INVALID_REASON"
    );
  }

  // Reversal does not depend on decrypting bank data.
  // The RPC checks the actual allocation and payment.

  try {
    const { data, error } = await supabaseAdmin.rpc(
      "reverse_bank_course_fee_allocation",
      {
        p_transaction_id: transactionId,
        p_actor_user_id: user.id,
        p_reason: reason,
      }
    );

    if (error) {
      return failure(
        reversalErrorCodes.has(error.message)
          ? error.message
          : "BANK_ACTION_RESULT_UNCERTAIN"
      );
    }

    if (
      !isResultObject(data) ||
      data.status !== "needs_review" ||
      data.payment_status !== "cancelled" ||
      !isUuid(data.payment_id) ||
      !isUuid(data.allocation_id) ||
      data.transaction_id !== transactionId
    ) {
      revalidateBankPaymentPaths(transactionId);

      return failure(
        "BANK_ACTION_RESULT_UNCERTAIN"
      );
    }

    revalidateBankPaymentPaths(
      transactionId,
      data.payment_id
    );

    return success(
      transactionId,
      data.payment_id
    );

  } catch {
    return failure(
      "BANK_ACTION_RESULT_UNCERTAIN"
    );
  }
}