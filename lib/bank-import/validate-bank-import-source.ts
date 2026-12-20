import "server-only";

import type {
  SparkasseTransaction,
} from "@/lib/bank-import/parsers/sparkasse-csv";

import {
  isValidIban,
} from "@/lib/security/sepa";

export type ValidatedBankImport = {
  transactions: SparkasseTransaction[];
  totalRows: number;
  eligibleCount: number;
  pendingBankCount: number;
  zeroAmountCount: number;
};

function normalizeAccountIban(
  value: string | null | undefined
): string {
  return (value ?? "")
    .replace(/\s+/g, "")
    .toUpperCase();
}

function isValidAccountIban(
  value: string
): boolean {
  return (
    /^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$/.test(
      value
    ) &&
    isValidIban(value)
  );
}

function getConfiguredSourceIban(): string {
  const iban = normalizeAccountIban(
    process.env.BANK_IMPORT_SOURCE_IBAN
  );

  if (!isValidAccountIban(iban)) {
    throw new Error(
      "BANK_IMPORT_SOURCE_ACCOUNT_NOT_CONFIGURED"
    );
  }

  return iban;
}

export function validateBankImportSource(
  allTransactions: SparkasseTransaction[]
): ValidatedBankImport {
  if (
    allTransactions.length < 1 ||
    allTransactions.length > 20_000
  ) {
    throw new Error(
      "BANK_IMPORT_INVALID_ROW_COUNT"
    );
  }

  const expectedIban = getConfiguredSourceIban();

  const transactions: SparkasseTransaction[] = [];

  let pendingBankCount = 0;
  let zeroAmountCount = 0;

  for (const transaction of allTransactions) {
    const sourceIban = normalizeAccountIban(
      transaction.sourceAccountIban
    );

    if (!isValidAccountIban(sourceIban)) {
      throw new Error(
        "BANK_IMPORT_INVALID_SOURCE_ACCOUNT"
      );
    }

    if (sourceIban !== expectedIban) {
      throw new Error(
        "BANK_IMPORT_SOURCE_ACCOUNT_MISMATCH"
      );
    }

    if (transaction.bookingStatus === "unknown") {
      throw new Error(
        "BANK_IMPORT_UNKNOWN_BOOKING_STATUS"
      );
    }

    if (transaction.bookingStatus === "pending") {
      pendingBankCount++;
      continue;
    }

    if (transaction.amountCents === 0) {
      zeroAmountCount++;
      continue;
    }

    transactions.push(transaction);
  }

  if (transactions.length === 0) {
    throw new Error(
      "BANK_IMPORT_NO_ELIGIBLE_TRANSACTIONS"
    );
  }

  return {
    transactions,
    totalRows: allTransactions.length,
    eligibleCount: transactions.length,
    pendingBankCount,
    zeroAmountCount,
  };
}