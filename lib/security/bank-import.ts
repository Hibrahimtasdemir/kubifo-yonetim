import "server-only";

import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  hkdfSync,
  randomBytes,
} from "node:crypto";

const VERSION = "v1";
const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;
const TAG_LENGTH = 16;

export type BankSensitiveField =
  | "counterparty_name"
  | "counterparty_iban"
  | "remittance";

export type BankDigestKind =
  | "counterparty_iban"
  | "bank_entry_id"
  | "candidate_fingerprint"
  | "preview_ticket";

export type BankRowContext = {
  financeAccountId: string;
  fileSha256: string;
  sourceRowNumber: number;
};

function getMasterKey(): Buffer {
  const value = process.env.BANK_IMPORT_KEY_V1?.trim();

  if (!value || !/^[a-fA-F0-9]{64}$/.test(value)) {
    throw new Error(
      "BANK_IMPORT_KEY_V1 is missing or invalid."
    );
  }

  return Buffer.from(value, "hex");
}

function deriveKey(purpose: string): Buffer {
  return Buffer.from(
    hkdfSync(
      "sha256",
      getMasterKey(),
      Buffer.from("KUBIFO-BANK-IMPORT-V1"),
      Buffer.from(purpose),
      32
    )
  );
}

function createAdditionalData(
  field: BankSensitiveField,
  context: BankRowContext
): Buffer {
  return Buffer.from(
    JSON.stringify([
      "KUBIFO-BANK-IMPORT",
      VERSION,
      field,
      context.financeAccountId,
      context.fileSha256,
      context.sourceRowNumber,
    ]),
    "utf8"
  );
}

export function createBankFileHash(
  bytes: Uint8Array
): string {
  return createHash("sha256")
    .update(bytes)
    .digest("hex");
}

export function createBankDigest(
  kind: BankDigestKind,
  values: readonly string[]
): string {
  const key = deriveKey(`digest:${kind}`);

  return createHmac("sha256", key)
    .update(JSON.stringify(values), "utf8")
    .digest("hex");
}

export function encryptBankField(
  value: string | null | undefined,
  field: BankSensitiveField,
  context: BankRowContext
): string | null {
  if (value == null || value.length === 0) {
    return null;
  }

  const key = deriveKey("encryption");
  const iv = randomBytes(IV_LENGTH);

  const cipher = createCipheriv(
    ALGORITHM,
    key,
    iv,
    { authTagLength: TAG_LENGTH }
  );

  cipher.setAAD(
    createAdditionalData(field, context)
  );

  const encrypted = Buffer.concat([
    cipher.update(value, "utf8"),
    cipher.final(),
  ]);

  const authTag = cipher.getAuthTag();

  return [
    VERSION,
    iv.toString("base64url"),
    authTag.toString("base64url"),
    encrypted.toString("base64url"),
  ].join(".");
}

export function decryptBankField(
  payload: string | null,
  field: BankSensitiveField,
  context: BankRowContext
): string | null {
  if (payload === null) {
    return null;
  }

  const parts = payload.split(".");

  if (parts.length !== 4) {
    throw new Error("Invalid encrypted bank data.");
  }

  const [version, ivValue, tagValue, dataValue] =
    parts;

  if (
    version !== VERSION ||
    !ivValue ||
    !tagValue ||
    !dataValue
  ) {
    throw new Error("Invalid encrypted bank data.");
  }

  const iv = Buffer.from(ivValue, "base64url");
  const tag = Buffer.from(tagValue, "base64url");
  const encrypted = Buffer.from(
    dataValue,
    "base64url"
  );

  if (
    iv.length !== IV_LENGTH ||
    tag.length !== TAG_LENGTH
  ) {
    throw new Error("Invalid encrypted bank data.");
  }

  const decipher = createDecipheriv(
    ALGORITHM,
    deriveKey("encryption"),
    iv,
    { authTagLength: TAG_LENGTH }
  );

  decipher.setAAD(
    createAdditionalData(field, context)
  );

  decipher.setAuthTag(tag);

  return Buffer.concat([
    decipher.update(encrypted),
    decipher.final(),
  ]).toString("utf8");
}