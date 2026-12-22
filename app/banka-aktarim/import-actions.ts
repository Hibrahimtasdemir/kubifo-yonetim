"use server";

import { requireBankAccess } from "@/lib/bank-import/require-bank-access";

import {
  supabaseAdmin,
} from "@/lib/supabase/admin";

import {
  decodeBankCsv,
  type BankCsvEncoding,
} from "@/lib/bank-import/decode-bank-csv";

import {
  parseSparkasseCsv,
} from "@/lib/bank-import/parsers/sparkasse-csv";

import {
  validateBankImportSource,
} from "@/lib/bank-import/validate-bank-import-source";

import {
  prepareBankImportRows,
} from "@/lib/bank-import/prepare-bank-import";

import {
  createBankFileHash,
} from "@/lib/security/bank-import";

import {
  verifyBankPreviewTicket,
} from "@/lib/bank-import/preview-ticket";

export type BankImportState = {
  status:
    | "idle"
    | "success"
    | "duplicate"
    | "error";

  errorCode: string | null;

  batchId: string | null;

  totalRows: number;
  importedCount: number;
  reviewCount: number;

  pendingBankCount: number;
  zeroAmountCount: number;
};

const MAX_IMPORT_BYTES = 700_000;

function emptyImportState(): BankImportState {
  return {
    status: "idle",
    errorCode: null,

    batchId: null,

    totalRows: 0,
    importedCount: 0,
    reviewCount: 0,

    pendingBankCount: 0,
    zeroAmountCount: 0,
  };
}

function failure(
  errorCode: string
): BankImportState {
  return {
    ...emptyImportState(),
    status: "error",
    errorCode,
  };
}

function isSupportedEncoding(
  encoding: FormDataEntryValue | null
): encoding is BankCsvEncoding {
  return (
    encoding === "utf-8" ||
    encoding === "windows-1252" ||
    encoding === "iso-8859-15"
  );
}

const safeErrorCodes = new Set([
  "BANK_IMPORT_SOURCE_ACCOUNT_NOT_CONFIGURED",
  "BANK_IMPORT_INVALID_SOURCE_ACCOUNT",
  "BANK_IMPORT_SOURCE_ACCOUNT_MISMATCH",
  "BANK_IMPORT_UNKNOWN_BOOKING_STATUS",
  "BANK_IMPORT_NO_ELIGIBLE_TRANSACTIONS",
  "BANK_IMPORT_INVALID_ROW_COUNT",
]);

export async function importBankCsv(
  _previousState: BankImportState,
  formData: FormData
): Promise<BankImportState> {
  const user = await requireBankAccess();

  try {
    const file = formData.get("file");

    const encoding =
      formData.get("encoding");

    const confirmed =
      formData.get("confirmImport");

    const previewFileSha256 =
      formData.get("previewFileSha256");

    const previewEncoding =
      formData.get("previewEncoding");

    const previewTicket =
      formData.get("previewTicket");

    // Explicit user confirmation.

    if (confirmed !== "yes") {
      return failure(
        "BANK_IMPORT_CONFIRMATION_REQUIRED"
      );
    }

    // Validate uploaded file.

    if (
      !(file instanceof File) ||
      file.size <= 0 ||
      !file.name.toLowerCase().endsWith(".csv")
    ) {
      return failure(
        "BANK_IMPORT_INVALID_FILE"
      );
    }

    if (file.size > MAX_IMPORT_BYTES) {
      return failure(
        "BANK_IMPORT_FILE_TOO_LARGE"
      );
    }

    if (!isSupportedEncoding(encoding)) {
      return failure(
        "BANK_IMPORT_INVALID_ENCODING"
      );
    }

    // The file and encoding must match
    // the previously displayed preview.

    if (
      typeof previewFileSha256 !== "string" ||
      !/^[a-f0-9]{64}$/.test(
        previewFileSha256
      ) ||
      previewEncoding !== encoding
    ) {
      return failure(
        "BANK_IMPORT_PREVIEW_REQUIRED"
      );
    }

    const bytes = new Uint8Array(
      await file.arrayBuffer()
    );

    if (
      bytes.length !== file.size ||
      bytes.length > MAX_IMPORT_BYTES
    ) {
      return failure(
        "BANK_IMPORT_INVALID_FILE"
      );
    }

    const fileSha256 =
      createBankFileHash(bytes);

    if (fileSha256 !== previewFileSha256) {
      return failure(
        "BANK_IMPORT_FILE_CHANGED"
      );
    }
if (
  typeof previewTicket !== "string" ||
  !verifyBankPreviewTicket(
    previewTicket,
    {
      userId: user.id,
      fileSha256,
      encoding,
    }
  )
) {
  return failure(
    "BANK_IMPORT_PREVIEW_EXPIRED_OR_INVALID"
  );
}
    // Parse the complete file again.
    // Never trust transaction rows from the client.

    const text = decodeBankCsv(
      bytes,
      encoding
    );

    const allTransactions =
      parseSparkasseCsv(text);

    // Check source account and remove
    // non-booked or zero-amount movements.

    const validated =
      validateBankImportSource(
        allTransactions
      );

    // Resolve the active finance bank account
    // on the server.

    const {
      data: account,
      error: accountError,
    } = await supabaseAdmin
      .from("finance_accounts")
      .select("id")
      .eq("code", "manual_bank")
      .eq("is_active", true)
      .maybeSingle();

    if (accountError || !account?.id) {
      return failure(
        "BANK_IMPORT_ACCOUNT_NOT_AVAILABLE"
      );
    }

    // Prepare encrypted database records.

    const preparedRows =
      prepareBankImportRows(
        validated.transactions,
        account.id,
        fileSha256
      );

    // Execute the atomic import RPC.

    const {
      data,
      error,
    } = await supabaseAdmin.rpc(
      "import_bank_statement",
      {
        p_finance_account_id:
          account.id,

        p_actor_user_id:
          user.id,

        p_file_sha256:
          fileSha256,

        p_file_size_bytes:
          bytes.length,

        p_rows:
          preparedRows,
      }
    );

    if (error) {
      return failure(
        "BANK_IMPORT_DATABASE_ERROR"
      );
    }

    // Validate the non-sensitive RPC response.

    if (
      !data ||
      typeof data !== "object" ||
      Array.isArray(data)
    ) {
      return failure(
        "BANK_IMPORT_RESULT_UNCERTAIN"
      );
    }

    const result =
      data as Record<string, unknown>;

    const batchId =
      result.batch_id;

    const alreadyImported =
      result.already_imported;

    const importedCount =
      result.imported_count;

    const reviewCount =
      result.review_count;

    if (
      typeof batchId !== "string" ||
      typeof alreadyImported !== "boolean" ||
      typeof importedCount !== "number" ||
      typeof reviewCount !== "number" ||
      !Number.isSafeInteger(importedCount) ||
      !Number.isSafeInteger(reviewCount) ||
      importedCount < 0 ||
      reviewCount < 0 ||
      reviewCount > importedCount
    ) {
      return failure(
        "BANK_IMPORT_RESULT_UNCERTAIN"
      );
    }

    if (
      alreadyImported &&
      importedCount !== 0
    ) {
      return failure(
        "BANK_IMPORT_RESULT_UNCERTAIN"
      );
    }

    if (
      !alreadyImported &&
      importedCount !== preparedRows.length
    ) {
      return failure(
        "BANK_IMPORT_RESULT_UNCERTAIN"
      );
    }

    return {
      status: alreadyImported
        ? "duplicate"
        : "success",

      errorCode: null,

      batchId,

      totalRows:
        validated.totalRows,

      importedCount,
      reviewCount,

      pendingBankCount:
        validated.pendingBankCount,

      zeroAmountCount:
        validated.zeroAmountCount,
    };

  } catch (error) {
    if (
      error instanceof Error &&
      safeErrorCodes.has(error.message)
    ) {
      return failure(error.message);
    }

    // Do not return or log raw bank data
    // or unexpected exception details.

    return failure(
      "BANK_IMPORT_FAILED"
    );
  }
}