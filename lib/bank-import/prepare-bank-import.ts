import "server-only";

import type {
  SparkasseTransaction,
} from "@/lib/bank-import/parsers/sparkasse-csv";

import {
  createBankDigest,
  encryptBankField,
  type BankRowContext,
} from "@/lib/security/bank-import";

import {
  isValidIban,
} from "@/lib/security/sepa";

export type PreparedBankImportRow = {
  source_row_number: number;
  booking_date: string;
  value_date: string | null;
  amount_cents: number;
  currency: "EUR";

  candidate_fingerprint: string;

  counterparty_name_encrypted: string | null;
  counterparty_iban_encrypted: string | null;
  counterparty_iban_hash: string | null;
  remittance_encrypted: string | null;
};

const MAX_AMOUNT_CENTS = 999_999_999_999;
const MAX_ROWS = 20_000;
const MAX_SOURCE_ROW_NUMBER = 20_001;

function normalizeComparisonText(
  value: string | null
): string {
  return (value ?? "")
    .normalize("NFKC")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

function normalizeBankIban(
  value: string | null
): string {
  return (value ?? "")
    .replace(/\s+/g, "")
    .toUpperCase();
}

function getCounterpartyIbanHash(
  value: string
): string | null {
  if (
    !value ||
    !/^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$/.test(
      value
    ) ||
    !isValidIban(value)
  ) {
    return null;
  }

  return createBankDigest(
    "counterparty_iban",
    [value]
  );
}

function createCandidateFingerprint(
  transaction: SparkasseTransaction
): string {
  return createBankDigest(
    "candidate_fingerprint",
    [
      transaction.bookingDate,

      String(transaction.amountCents),

      transaction.currency,

      normalizeComparisonText(
        transaction.counterpartyName
      ),

      normalizeBankIban(
        transaction.counterpartyIban
      ),

      normalizeComparisonText(
        transaction.remittanceInformation
      ),
    ]
  );
}

export function prepareBankImportRows(
  transactions: SparkasseTransaction[],
  financeAccountId: string,
  fileSha256: string
): PreparedBankImportRow[] {
  if (!financeAccountId) {
    throw new Error(
      "Missing finance account."
    );
  }

  if (!/^[a-f0-9]{64}$/.test(fileSha256)) {
    throw new Error(
      "Invalid bank file hash."
    );
  }

  if (
    transactions.length < 1 ||
    transactions.length > MAX_ROWS
  ) {
    throw new Error(
      "Invalid bank transaction count."
    );
  }

  let previousSourceRowNumber = 1;

  return transactions.map((transaction) => {
    // Preserve original source row numbers.
    // Gaps are allowed; duplicates are not.

    if (
      !Number.isSafeInteger(
        transaction.sourceRowNumber
      ) ||
      transaction.sourceRowNumber < 2 ||
      transaction.sourceRowNumber >
        MAX_SOURCE_ROW_NUMBER ||
      transaction.sourceRowNumber <=
        previousSourceRowNumber
    ) {
      throw new Error(
        "Invalid bank transaction row number."
      );
    }

    previousSourceRowNumber =
      transaction.sourceRowNumber;

    // Only confirmed bank movements may
    // be prepared for persistence.

    if (transaction.bookingStatus !== "booked") {
      throw new Error(
        "Bank transaction is not booked."
      );
    }

    if (
      !Number.isSafeInteger(
        transaction.amountCents
      ) ||
      transaction.amountCents === 0 ||
      Math.abs(transaction.amountCents) >
        MAX_AMOUNT_CENTS
    ) {
      throw new Error(
        "Invalid bank transaction amount."
      );
    }

    if (transaction.currency !== "EUR") {
      throw new Error(
        "Unsupported bank currency."
      );
    }

    const context: BankRowContext = {
      financeAccountId,
      fileSha256,

      sourceRowNumber:
        transaction.sourceRowNumber,
    };

    const normalizedIban = normalizeBankIban(
      transaction.counterpartyIban
    );

    return {
      source_row_number:
        transaction.sourceRowNumber,

      booking_date:
        transaction.bookingDate,

      value_date:
        transaction.valueDate,

      amount_cents:
        transaction.amountCents,

      currency:
        transaction.currency,

      candidate_fingerprint:
        createCandidateFingerprint(
          transaction
        ),

      counterparty_name_encrypted:
        encryptBankField(
          transaction.counterpartyName,
          "counterparty_name",
          context
        ),

      counterparty_iban_encrypted:
        encryptBankField(
          transaction.counterpartyIban,
          "counterparty_iban",
          context
        ),

      counterparty_iban_hash:
        getCounterpartyIbanHash(
          normalizedIban
        ),

      remittance_encrypted:
        encryptBankField(
          transaction.remittanceInformation,
          "remittance",
          context
        ),
    };
  });
}