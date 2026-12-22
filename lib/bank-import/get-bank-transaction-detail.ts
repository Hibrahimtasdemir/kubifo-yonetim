import "server-only";


import { requireBankAccess } from "@/lib/bank-import/require-bank-access";


import { supabaseAdmin } from "@/lib/supabase/admin";

import {
  decryptBankField,
  type BankRowContext,
} from "@/lib/security/bank-import";

import type {
  BankTransactionStatus,
} from "@/lib/bank-import/get-bank-transactions";

export type BankDuplicateCandidate = {
  id: string;
  batchId: string;
  sourceRowNumber: number;

  bookingDate: string;
  valueDate: string | null;

  amountCents: number;
  status: BankTransactionStatus;

  createdAt: string;
};

export type BankTransactionDetail = {
  id: string;

  batchId: string;
  batchCreatedAt: string;

  financeAccountId: string;
  financeAccountName: string;

  sourceRowNumber: number;

  bookingDate: string;
  valueDate: string | null;

  amountCents: number;
  currency: "EUR";

  counterpartyName: string | null;
  remittanceInformation: string | null;

  status: BankTransactionStatus;

  reviewedAt: string | null;
  createdAt: string;

  duplicateCheckAvailable: boolean;
  duplicateCandidateCount: number;
  duplicateCandidates: BankDuplicateCandidate[];
};

type BankTransactionDetailRow = {
  id: string;
  batch_id: string;
  finance_account_id: string;
  source_row_number: number;

  booking_date: string;
  value_date: string | null;

  amount: number | string;
  currency: "EUR";

  counterparty_name_encrypted: string | null;
  remittance_encrypted: string | null;

  candidate_fingerprint: string | null;

  status: BankTransactionStatus;

  reviewed_at: string | null;
  created_at: string;
};

type BankImportBatchRow = {
  id: string;
  finance_account_id: string;
  file_sha256: string;
  created_at: string;
};

type FinanceAccountRow = {
  id: string;
  name: string;
};

type DuplicateCandidateRow = {
  id: string;
  batch_id: string;
  source_row_number: number;

  booking_date: string;
  value_date: string | null;

  amount: number | string;

  status: BankTransactionStatus;

  created_at: string;
};

const MAX_DUPLICATE_CANDIDATES = 25;

function isValidUuid(
  value: string
): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    value
  );
}

function toAmountCents(
  amount: number | string
): number {
  const numericAmount = Number(amount);

  if (!Number.isFinite(numericAmount)) {
    throw new Error(
      "Invalid stored bank transaction amount."
    );
  }

  const cents = Math.round(
    numericAmount * 100
  );

  if (
    !Number.isSafeInteger(cents) ||
    cents === 0 ||
    Math.abs(cents) > 999_999_999_999
  ) {
    throw new Error(
      "Invalid stored bank transaction amount."
    );
  }

  return cents;
}

export async function getBankTransactionDetail(
  transactionId: string
): Promise<BankTransactionDetail | null> {

  await requireBankAccess();

  if (!isValidUuid(transactionId)) {
    return null;
  }

  const {
    data: transactionData,
    error: transactionError,
  } = await supabaseAdmin
    .from("bank_transactions")
    .select(
      `
        id,
        batch_id,
        finance_account_id,
        source_row_number,
        booking_date,
        value_date,
        amount,
        currency,
        counterparty_name_encrypted,
        remittance_encrypted,
        candidate_fingerprint,
        status,
        reviewed_at,
        created_at
      `
    )
    .eq(
      "id",
      transactionId.toLowerCase()
    )
    .maybeSingle();

  if (transactionError) {
    throw new Error(
      "Unable to load bank transaction."
    );
  }

  if (!transactionData) {
    return null;
  }

  const transaction =
    transactionData as BankTransactionDetailRow;

  const [
    batchResult,
    accountResult,
  ] = await Promise.all([

    supabaseAdmin
      .from("bank_import_batches")
      .select(
        `
          id,
          finance_account_id,
          file_sha256,
          created_at
        `
      )
      .eq(
        "id",
        transaction.batch_id
      )
      .maybeSingle(),

    supabaseAdmin
      .from("finance_accounts")
      .select("id, name")
      .eq(
        "id",
        transaction.finance_account_id
      )
      .maybeSingle(),

  ]);

  if (
    batchResult.error ||
    accountResult.error ||
    !batchResult.data ||
    !accountResult.data
  ) {
    throw new Error(
      "Unable to load bank transaction context."
    );
  }

  const batch =
    batchResult.data as BankImportBatchRow;

  const account =
    accountResult.data as FinanceAccountRow;

  if (
    batch.finance_account_id !==
      transaction.finance_account_id ||
    account.id !==
      transaction.finance_account_id
  ) {
    throw new Error(
      "Invalid bank transaction context."
    );
  }

  const context: BankRowContext = {
    financeAccountId:
      transaction.finance_account_id,

    fileSha256:
      batch.file_sha256,

    sourceRowNumber:
      transaction.source_row_number,
  };

  let counterpartyName: string | null;

  let remittanceInformation: string | null;

  try {

    counterpartyName = decryptBankField(
      transaction.counterparty_name_encrypted,
      "counterparty_name",
      context
    );

    remittanceInformation = decryptBankField(
      transaction.remittance_encrypted,
      "remittance",
      context
    );

  } catch {
    throw new Error(
      "Unable to read stored bank transaction data."
    );
  }

  const duplicateCheckAvailable =
    transaction.candidate_fingerprint !== null;

  let duplicateCandidates:
    BankDuplicateCandidate[] = [];

  let duplicateCandidateCount = 0;

  if (transaction.candidate_fingerprint) {

    const {
      data: duplicatesData,
      error: duplicatesError,
      count,
    } = await supabaseAdmin
      .from("bank_transactions")
      .select(
        `
          id,
          batch_id,
          source_row_number,
          booking_date,
          value_date,
          amount,
          status,
          created_at
        `,
        { count: "exact" }
      )
      .eq(
        "finance_account_id",
        transaction.finance_account_id
      )
      .eq(
        "candidate_fingerprint",
        transaction.candidate_fingerprint
      )
      .neq(
        "id",
        transaction.id
      )
      .order("created_at", {
        ascending: false,
      })
      .order("source_row_number", {
        ascending: true,
      })
      .order("id", {
        ascending: true,
      })
      .limit(MAX_DUPLICATE_CANDIDATES);

    if (
      duplicatesError ||
      count === null
    ) {
      throw new Error(
        "Unable to check possible duplicate bank transactions."
      );
    }

    duplicateCandidateCount = count;

    const duplicateRows =
      (duplicatesData ?? []) as DuplicateCandidateRow[];

    duplicateCandidates =
      duplicateRows.map((row) => ({
        id: row.id,

        batchId: row.batch_id,

        sourceRowNumber:
          row.source_row_number,

        bookingDate:
          row.booking_date,

        valueDate:
          row.value_date,

        amountCents:
          toAmountCents(row.amount),

        status:
          row.status,

        createdAt:
          row.created_at,
      }));
  }

  return {
    id: transaction.id,

    batchId: transaction.batch_id,

    batchCreatedAt:
      batch.created_at,

    financeAccountId:
      transaction.finance_account_id,

    financeAccountName:
      account.name,

    sourceRowNumber:
      transaction.source_row_number,

    bookingDate:
      transaction.booking_date,

    valueDate:
      transaction.value_date,

    amountCents:
      toAmountCents(transaction.amount),

    currency:
      transaction.currency,

    counterpartyName,

    remittanceInformation,

    status:
      transaction.status,

    reviewedAt:
      transaction.reviewed_at,

    createdAt:
      transaction.created_at,

    duplicateCheckAvailable,

    duplicateCandidateCount,

    duplicateCandidates,
  };
}