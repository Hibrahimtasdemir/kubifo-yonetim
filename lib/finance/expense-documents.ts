import "server-only";

export const EXPENSE_DOCUMENT_BUCKET = "expense-receipts";
export const EXPENSE_DOCUMENT_MAX_BYTES = 4 * 1024 * 1024;

const DOCUMENT_TYPES = {
  "application/pdf": { extension: "pdf", label: "PDF" },
  "image/jpeg": { extension: "jpg", label: "JPG" },
  "image/png": { extension: "png", label: "PNG" },
} as const;

type ExpenseDocumentContentType = keyof typeof DOCUMENT_TYPES;

export type ValidatedExpenseDocument = {
  bytes: Uint8Array;
  contentType: ExpenseDocumentContentType;
  extension: string;
  originalFileName: string;
};

export function getValidExpenseMonth(value: FormDataEntryValue | null) {
  return (
    typeof value === "string" &&
    /^\d{4}-(0[1-9]|1[0-2])$/.test(value)
  )
    ? value
    : null;
}

export function getExpenseDetailUrl(
  expenseId: string,
  month: string | null,
  outcome?: {
    type: "success" | "error";
    code: string;
  }
) {
  const params = new URLSearchParams();

  if (month) {
    params.set("month", month);
  }

  if (outcome) {
    params.set(outcome.type, outcome.code);
  }

  const query = params.toString();

  return query
    ? `/giderler/${expenseId}?${query}`
    : `/giderler/${expenseId}`;
}

function sanitizeOriginalFileName(fileName: string, extension: string) {
  const sanitized = fileName
    .normalize("NFKC")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/[\\/:*?"<>|]/g, "_")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 180);

  return sanitized || `belge.${extension}`;
}

function hasPdfSignature(bytes: Uint8Array) {
  const searchLength = Math.min(bytes.length, 1024);
  const prefix = new TextDecoder("ascii").decode(
    bytes.slice(0, searchLength)
  );

  return prefix.includes("%PDF-");
}

function hasJpegSignature(bytes: Uint8Array) {
  return (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  );
}

function hasPngSignature(bytes: Uint8Array) {
  const signature = [
    0x89,
    0x50,
    0x4e,
    0x47,
    0x0d,
    0x0a,
    0x1a,
    0x0a,
  ];

  return (
    bytes.length >= signature.length &&
    signature.every((value, index) => bytes[index] === value)
  );
}

function signatureMatches(
  contentType: ExpenseDocumentContentType,
  bytes: Uint8Array
) {
  if (contentType === "application/pdf") {
    return hasPdfSignature(bytes);
  }

  if (contentType === "image/jpeg") {
    return hasJpegSignature(bytes);
  }

  return hasPngSignature(bytes);
}

export async function validateExpenseDocument(
  file: File
): Promise<ValidatedExpenseDocument | null> {
  if (
    file.size <= 0 ||
    file.size > EXPENSE_DOCUMENT_MAX_BYTES
  ) {
    return null;
  }

  const contentType = file.type
    .trim()
    .toLowerCase() as ExpenseDocumentContentType;
  const documentType = DOCUMENT_TYPES[contentType];

  if (!documentType) {
    return null;
  }

  const bytes = new Uint8Array(await file.arrayBuffer());

  if (
    bytes.byteLength !== file.size ||
    !signatureMatches(contentType, bytes)
  ) {
    return null;
  }

  return {
    bytes,
    contentType,
    extension: documentType.extension,
    originalFileName: sanitizeOriginalFileName(
      file.name,
      documentType.extension
    ),
  };
}
