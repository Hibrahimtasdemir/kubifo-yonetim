"use server";

import { requireBankAccess } from "@/lib/bank-import/require-bank-access";

import {
  decodeBankCsv,
  type BankCsvEncoding,
} from "@/lib/bank-import/decode-bank-csv";

import {
  parseSparkasseCsv,
} from "@/lib/bank-import/parsers/sparkasse-csv";

import {
  matchCourseFee,
  resolveCourseFeeMonth,
  getBankPeriodHint,
  type BankPeriodHint,
} from "@/lib/bank-import/match-course-fee";

import {
  getCourseFeeCandidates,
} from "@/lib/bank-import/get-course-fee-candidates";

import {
  validateBankImportSource,
} from "@/lib/bank-import/validate-bank-import-source";

import {
  createBankFileHash,
} from "@/lib/security/bank-import";

import {
  createBankPreviewTicket,
} from "@/lib/bank-import/preview-ticket";

export type PreviewRow = {
  sourceRowNumber: number;
  bookingDate: string;
  amountCents: number;
  counterpartyName: string | null;
  remittanceInformation: string | null;

  matchStatus:
    | "suggested"
    | "needs_review"
    | "unmatched";

  matchReason: string;
  suggestedStudentName: string | null;
  periodHint: BankPeriodHint;
  forMonth: string | null;
};

export type PreviewState = {
  error: string | null;

  totalRows: number;
  eligibleCount: number;

  pendingBankCount: number;
  zeroAmountCount: number;
  unknownStatusCount: number;

  incomingCount: number;
  outgoingCount: number;

  incomingTotal: string;
  outgoingTotal: string;

  previewFileSha256: string | null;
  previewEncoding: BankCsvEncoding | null;
  previewTicket: string | null;
  importBlockReason: string | null;

  rows: PreviewRow[];
};

const MAX_PREVIEW_BYTES = 700_000;

const emptyPreviewState: PreviewState = {
  error: null,

  totalRows: 0,
  eligibleCount: 0,

  pendingBankCount: 0,
  zeroAmountCount: 0,
  unknownStatusCount: 0,

  incomingCount: 0,
  outgoingCount: 0,

  incomingTotal: "0,00",
  outgoingTotal: "0,00",

  previewFileSha256: null,
  previewEncoding: null,
  previewTicket: null,
  importBlockReason: null,

  rows: [],
};

const safeImportBlockReasons = new Set([
  "BANK_IMPORT_SOURCE_ACCOUNT_NOT_CONFIGURED",
  "BANK_IMPORT_INVALID_SOURCE_ACCOUNT",
  "BANK_IMPORT_SOURCE_ACCOUNT_MISMATCH",
  "BANK_IMPORT_UNKNOWN_BOOKING_STATUS",
  "BANK_IMPORT_NO_ELIGIBLE_TRANSACTIONS",
  "BANK_IMPORT_INVALID_ROW_COUNT",
]);

function euro(cents: bigint): string {
  const whole = cents / BigInt(100);

  const fraction = String(
    cents % BigInt(100)
  ).padStart(2, "0");

  return `${whole.toLocaleString("de-DE")},${fraction}`;
}

export async function previewBankCsv(
  _previousState: PreviewState,
  formData: FormData
): Promise<PreviewState> {
  const user = await requireBankAccess();

  try {
    const file = formData.get("file");
    const encoding = formData.get("encoding");

    if (!(file instanceof File) || file.size === 0) {
      throw new Error(
        "Please select a CSV file."
      );
    }

    if (!file.name.toLowerCase().endsWith(".csv")) {
      throw new Error(
        "Only CSV files are supported."
      );
    }

    if (file.size > MAX_PREVIEW_BYTES) {
      throw new Error(
        "Preview file limit is 700 KB."
      );
    }

    if (
      encoding !== "utf-8" &&
      encoding !== "windows-1252" &&
      encoding !== "iso-8859-15"
    ) {
      throw new Error(
        "Unsupported CSV encoding."
      );
    }

    const bytes = new Uint8Array(
      await file.arrayBuffer()
    );

    const fileSha256 =
      createBankFileHash(bytes);

    const text = decodeBankCsv(
      bytes,
      encoding
    );

    const allTransactions =
      parseSparkasseCsv(text);

    const pendingBankCount =
      allTransactions.filter(
        (transaction) =>
          transaction.bookingStatus === "pending"
      ).length;

    const zeroAmountCount =
      allTransactions.filter(
        (transaction) =>
          transaction.bookingStatus !== "pending" &&
          transaction.amountCents === 0
      ).length;

    const transactions =
      allTransactions.filter(
        (transaction) =>
          transaction.bookingStatus !== "pending" &&
          transaction.amountCents !== 0
      );

    const unknownStatusCount =
      transactions.filter(
        (transaction) =>
          transaction.bookingStatus === "unknown"
      ).length;

    // Preview remains available even when
    // permanent import is not allowed.

    let previewTicket: string | null = null;
    let importBlockReason: string | null = null;

    try {
      validateBankImportSource(allTransactions);

      previewTicket = createBankPreviewTicket({
        userId: user.id,
        fileSha256,
        encoding,
      });
    } catch (error) {
      importBlockReason =
        error instanceof Error &&
        safeImportBlockReasons.has(error.message)
          ? error.message
          : "BANK_IMPORT_PREVIEW_NOT_READY";
    }

    let incomingCents = BigInt(0);
    let outgoingCents = BigInt(0);

    let incomingCount = 0;
    let outgoingCount = 0;

    for (const transaction of transactions) {
      if (transaction.amountCents > 0) {
        incomingCount++;

        incomingCents += BigInt(
          transaction.amountCents
        );
      } else {
        outgoingCount++;

        outgoingCents += BigInt(
          -transaction.amountCents
        );
      }
    }

    const previewTransactions =
      transactions.slice(0, 20);

    const months = [
      ...new Set(
        previewTransactions
          .filter(
            (transaction) =>
              transaction.amountCents > 0
          )
          .map((transaction) =>
            resolveCourseFeeMonth(
              transaction.remittanceInformation ?? ""
            )
          )
          .filter(
            (month): month is string =>
              month !== null
          )
      ),
    ];

    const candidatesByMonth = new Map<
      string,
      Awaited<
        ReturnType<typeof getCourseFeeCandidates>
      >
    >();

    try {
      await Promise.all(
        months.map(async (month) => {
          candidatesByMonth.set(
            month,
            await getCourseFeeCandidates(month)
          );
        })
      );
    } catch {
      throw new Error(
        "Unable to load payment matching data."
      );
    }

    const previewRows: PreviewRow[] =
      previewTransactions.map((transaction) => {
        const month = resolveCourseFeeMonth(
          transaction.remittanceInformation ?? ""
        );

        const candidates = month
          ? candidatesByMonth.get(month) ?? []
          : [];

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

        const suggestedStudent = match.studentId
          ? candidates.find(
              (candidate) =>
                candidate.studentId ===
                match.studentId
            )
          : null;

        return {
          sourceRowNumber:
            transaction.sourceRowNumber,

          bookingDate:
            transaction.bookingDate,

          amountCents:
            transaction.amountCents,

          counterpartyName:
            transaction.counterpartyName,

          remittanceInformation:
            transaction.remittanceInformation,

          matchStatus:
            match.status,

          matchReason:
            match.reason,

          suggestedStudentName:
            match.status === "suggested"
              ? suggestedStudent?.studentName ?? null
              : null,

          forMonth:
            match.forMonth,

          periodHint: getBankPeriodHint(
            transaction.remittanceInformation ?? "",
            transaction.bookingDate
          ),
        };
      });

    return {
      error: null,

      totalRows: allTransactions.length,

      eligibleCount:
        transactions.length - unknownStatusCount,

      pendingBankCount,
      zeroAmountCount,
      unknownStatusCount,

      incomingCount,
      outgoingCount,

      incomingTotal: euro(incomingCents),
      outgoingTotal: euro(outgoingCents),

      previewFileSha256: fileSha256,
      previewEncoding: encoding,
      previewTicket,
      importBlockReason,

      rows: previewRows,
    };
  } catch (error) {
    return {
      ...emptyPreviewState,

      error:
        error instanceof Error
          ? error.message
          : "CSV preview failed.",
    };
  }
}