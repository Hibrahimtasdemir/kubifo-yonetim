import "server-only";

export type BankCsvEncoding =
  | "utf-8"
  | "windows-1252"
  | "iso-8859-15";

const MAX_CSV_BYTES = 5_000_000;

export function decodeBankCsv(
  bytes: Uint8Array,
  encoding: BankCsvEncoding = "utf-8"
): string {
  if (
    bytes.byteLength === 0 ||
    bytes.byteLength > MAX_CSV_BYTES
  ) {
    throw new Error("Empty or oversized bank CSV file.");
  }

  const supported = [
    "utf-8",
    "windows-1252",
    "iso-8859-15",
  ];

  if (!supported.includes(encoding)) {
    throw new Error("Unsupported bank CSV encoding.");
  }

  const utf8Bom =
    bytes[0] === 0xef &&
    bytes[1] === 0xbb &&
    bytes[2] === 0xbf;

  const utf16Bom =
    (bytes[0] === 0xff && bytes[1] === 0xfe) ||
    (bytes[0] === 0xfe && bytes[1] === 0xff);

  if (utf16Bom) {
    throw new Error("UTF-16 CSV is not supported.");
  }

  if (utf8Bom && encoding !== "utf-8") {
    throw new Error("CSV encoding conflicts with UTF-8 BOM.");
  }

  let decoded: string;

  try {
    decoded = new TextDecoder(encoding, {
      fatal: true,
    }).decode(bytes);
  } catch {
    throw new Error(
      "CSV decoding failed. Select the correct file encoding."
    );
  }

  const text = decoded.replace(/^\uFEFF/, "");

  if (!text.trim()) {
    throw new Error("Bank CSV contains no text.");
  }

  if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(text)) {
    throw new Error("Bank CSV contains invalid control characters.");
  }

  return text;
}