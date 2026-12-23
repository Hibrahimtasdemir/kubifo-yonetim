import "server-only";


import { requireBankAccess } from "@/lib/bank-import/require-bank-access";


import {
  matchCourseFee,
  getBankPeriodHint,
  type BankPeriodHint,
  type MatchResult,
} from "@/lib/bank-import/match-course-fee";

import {
  getCourseFeeCandidates,
} from "@/lib/bank-import/get-course-fee-candidates";

import type {
  BankTransactionDetail,
} from "@/lib/bank-import/get-bank-transaction-detail";

export type BankCourseFeeSuggestion = {
  status:
    | MatchResult["status"]
    | "not_applicable";

  reason: string;

  periodHint: BankPeriodHint | null;

  suggestedStudentId: string | null;
  suggestedStudentName: string | null;

  remainingCents: number | null;
};

export async function getBankCourseFeeSuggestion(
  transaction: BankTransactionDetail
): Promise<BankCourseFeeSuggestion> {

  await requireBankAccess();

  if (
    !Number.isSafeInteger(
      transaction.amountCents
    ) ||
    transaction.amountCents <= 0
  ) {
    return {
      status: "not_applicable",
      reason: "not_positive_income",
      periodHint: null,
      suggestedStudentId: null,
      suggestedStudentName: null,
      remainingCents: null,
    };
  }

  if (
    transaction.status !== "pending" &&
    transaction.status !== "needs_review"
  ) {
    return {
      status: "not_applicable",
      reason: "transaction_not_open",
      periodHint: null,
      suggestedStudentId: null,
      suggestedStudentName: null,
      remainingCents: null,
    };
  }

  const purpose =
    transaction.remittanceInformation ?? "";

  const periodHint = getBankPeriodHint(
    purpose,
    transaction.bookingDate
  );

  // A derived period is an informational hint only.
  // Never suggest a payment allocation based solely
  // on the booking date or a month name without year.

  if (
    periodHint.source !== "explicit" ||
    !periodHint.month
  ) {
    return {
      status: "needs_review",
      reason: "month_missing_or_ambiguous",
      periodHint,
      suggestedStudentId: null,
      suggestedStudentName: null,
      remainingCents: null,
    };
  }

  const candidates =
    await getCourseFeeCandidates(
      periodHint.month
    );

  const match = matchCourseFee(
    {
      amountCents:
        transaction.amountCents,

      counterpartyName:
        transaction.counterpartyName,

      remittanceInformation:
        transaction.remittanceInformation,
    },
    candidates
  );

  if (
    match.status === "suggested" &&
    match.studentId
  ) {

    const candidate = candidates.find(
      (item) =>
        item.studentId === match.studentId
    );

    if (
      candidate &&
      match.forMonth === periodHint.month
    ) {
      return {
        status: "suggested",

        reason:
          match.reason,

        periodHint,

        suggestedStudentId: candidate.studentId,
        suggestedStudentName:
          candidate.studentName,

        remainingCents:
          candidate.remainingCents,
      };
    }

    return {
      status: "needs_review",
      reason: "candidate_not_available",
      periodHint,
      suggestedStudentId: null,
      suggestedStudentName: null,
      remainingCents: null,
    };
  }

  return {
    status:
      match.status === "suggested"
        ? "needs_review"
        : match.status,

    reason:
      match.status === "suggested"
        ? "candidate_not_available"
        : match.reason,

    periodHint,

    suggestedStudentId: null,
    suggestedStudentName: null,

    remainingCents: null,
  };
}