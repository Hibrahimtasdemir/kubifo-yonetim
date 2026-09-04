import "server-only";

import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
} from "node:crypto";
import { getSepaEncryptionKeyRaw } from "@/lib/env/server";

const ENCRYPTION_ALGORITHM =
  "aes-256-gcm";

const ENCRYPTION_VERSION = "v1";
const IV_LENGTH_BYTES = 12;
const AUTH_TAG_LENGTH_BYTES = 16;
const KEY_LENGTH_BYTES = 32;

export type EncryptedIbanData = {
  encryptedIban: string;
  ibanLast4: string;
  ibanCountryCode: string;
  ibanHash: string;
  maskedIban: string;
};

function getEncryptionKey() {
  const rawKey =
    getSepaEncryptionKeyRaw();

  if (!rawKey) {
    throw new Error(
      "SEPA_ENCRYPTION_KEY tanımlı değil. .env.local dosyasına 32 baytlık Base64 veya 64 karakterlik HEX anahtar ekleyin."
    );
  }

  let key: Buffer;

  if (
    /^[a-fA-F0-9]{64}$/.test(
      rawKey
    )
  ) {
    key = Buffer.from(
      rawKey,
      "hex"
    );
  } else {
    key = Buffer.from(
      rawKey,
      "base64"
    );
  }

  if (
    key.length !==
    KEY_LENGTH_BYTES
  ) {
    throw new Error(
      "SEPA_ENCRYPTION_KEY geçersiz. Anahtar tam olarak 32 bayt olmalıdır."
    );
  }

  return key;
}

function deriveIbanHashKey(
  encryptionKey: Buffer
) {
  return createHash("sha256")
    .update(
      "KUBIFO-SEPA-IBAN-HASH-V1",
      "utf8"
    )
    .update(encryptionKey)
    .digest();
}

function encodeBase64Url(
  value: Buffer
) {
  return value.toString(
    "base64url"
  );
}

function decodeBase64Url(
  value: string
) {
  return Buffer.from(
    value,
    "base64url"
  );
}

export function normalizeIban(
  value: string
) {
  return value
    .replace(/[^a-zA-Z0-9]/g, "")
    .toUpperCase();
}

export function isValidIban(
  value: string
) {
  const iban =
    normalizeIban(value);

  if (
    iban.length < 15 ||
    iban.length > 34 ||
    !/^[A-Z]{2}[0-9]{2}[A-Z0-9]+$/.test(
      iban
    )
  ) {
    return false;
  }

  const rearranged =
    iban.slice(4) +
    iban.slice(0, 4);

  let remainder = 0;

  for (
    const character of rearranged
  ) {
    const expandedValue =
      /[A-Z]/.test(character)
        ? String(
            character.charCodeAt(0) -
              55
          )
        : character;

    for (
      const digit of expandedValue
    ) {
      remainder =
        (remainder * 10 +
          Number(digit)) %
        97;
    }
  }

  return remainder === 1;
}

export function assertValidIban(
  value: string
) {
  const normalizedIban =
    normalizeIban(value);

  if (
    !isValidIban(
      normalizedIban
    )
  ) {
    throw new Error(
      "Geçerli bir IBAN girilmelidir."
    );
  }

  return normalizedIban;
}

export function normalizeBic(
  value:
    | string
    | null
    | undefined
) {
  const normalizedValue =
    value
      ?.replace(/\s+/g, "")
      .toUpperCase() ?? "";

  return normalizedValue || null;
}

export function isValidBic(
  value:
    | string
    | null
    | undefined
) {
  const bic =
    normalizeBic(value);

  if (!bic) {
    return true;
  }

  return /^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(
    bic
  );
}

export function assertValidBic(
  value:
    | string
    | null
    | undefined
) {
  const bic =
    normalizeBic(value);

  if (
    bic &&
    !isValidBic(bic)
  ) {
    throw new Error(
      "BIC 8 veya 11 karakterden oluşmalıdır."
    );
  }

  return bic;
}

export function maskIban(
  value: string
) {
  const iban =
    normalizeIban(value);

  if (iban.length < 8) {
    return "••••";
  }

  const visibleStart =
    iban.slice(0, 2);

  const visibleEnd =
    iban.slice(-4);

  const maskedMiddle =
    "•".repeat(
      Math.max(
        iban.length - 6,
        4
      )
    );

  const groupedValue = (
    visibleStart +
    maskedMiddle +
    visibleEnd
  ).match(/.{1,4}/g);

  return groupedValue
    ? groupedValue.join(" ")
    : `${visibleStart}••••${visibleEnd}`;
}

export function createIbanHash(
  value: string
) {
  const normalizedIban =
    assertValidIban(value);

  const encryptionKey =
    getEncryptionKey();

  const hashKey =
    deriveIbanHashKey(
      encryptionKey
    );

  return createHmac(
    "sha256",
    hashKey
  )
    .update(
      normalizedIban,
      "utf8"
    )
    .digest("hex");
}

export function encryptIban(
  value: string
): EncryptedIbanData {
  const normalizedIban =
    assertValidIban(value);

  const encryptionKey =
    getEncryptionKey();

  const iv = randomBytes(
    IV_LENGTH_BYTES
  );

  const cipher =
    createCipheriv(
      ENCRYPTION_ALGORITHM,
      encryptionKey,
      iv,
      {
        authTagLength:
          AUTH_TAG_LENGTH_BYTES,
      }
    );

  cipher.setAAD(
    Buffer.from(
      `KUBIFO-SEPA-IBAN:${ENCRYPTION_VERSION}`,
      "utf8"
    )
  );

  const encrypted = Buffer.concat([
    cipher.update(
      normalizedIban,
      "utf8"
    ),
    cipher.final(),
  ]);

  const authTag =
    cipher.getAuthTag();

  const encryptedIban = [
    ENCRYPTION_VERSION,
    encodeBase64Url(iv),
    encodeBase64Url(
      authTag
    ),
    encodeBase64Url(
      encrypted
    ),
  ].join(".");

  return {
    encryptedIban,
    ibanLast4:
      normalizedIban.slice(-4),
    ibanCountryCode:
      normalizedIban.slice(0, 2),
    ibanHash:
      createIbanHash(
        normalizedIban
      ),
    maskedIban:
      maskIban(
        normalizedIban
      ),
  };
}

export function decryptIban(
  encryptedPayload: string
) {
  const [
    version,
    ivValue,
    authTagValue,
    encryptedValue,
  ] = encryptedPayload.split(".");

  if (
    version !==
      ENCRYPTION_VERSION ||
    !ivValue ||
    !authTagValue ||
    !encryptedValue
  ) {
    throw new Error(
      "Şifreli IBAN verisi desteklenmeyen veya bozuk bir biçimde."
    );
  }

  const iv =
    decodeBase64Url(ivValue);

  const authTag =
    decodeBase64Url(
      authTagValue
    );

  const encrypted =
    decodeBase64Url(
      encryptedValue
    );

  if (
    iv.length !==
      IV_LENGTH_BYTES ||
    authTag.length !==
      AUTH_TAG_LENGTH_BYTES
  ) {
    throw new Error(
      "Şifreli IBAN güvenlik parametreleri geçersiz."
    );
  }

  const decipher =
    createDecipheriv(
      ENCRYPTION_ALGORITHM,
      getEncryptionKey(),
      iv,
      {
        authTagLength:
          AUTH_TAG_LENGTH_BYTES,
      }
    );

  decipher.setAAD(
    Buffer.from(
      `KUBIFO-SEPA-IBAN:${version}`,
      "utf8"
    )
  );

  decipher.setAuthTag(
    authTag
  );

  const decrypted =
    Buffer.concat([
      decipher.update(
        encrypted
      ),
      decipher.final(),
    ]).toString("utf8");

  return assertValidIban(
    decrypted
  );
}

export function generateMandateReference(
  studentId: string,
  signedDate:
    | string
    | Date = new Date()
) {
  const studentPart =
    studentId
      .replace(
        /[^a-zA-Z0-9]/g,
        ""
      )
      .slice(0, 8)
      .toUpperCase() ||
    randomBytes(4)
      .toString("hex")
      .toUpperCase();

  const date =
    typeof signedDate ===
    "string"
      ? new Date(
          `${signedDate.slice(
            0,
            10
          )}T12:00:00Z`
        )
      : signedDate;

  if (
    Number.isNaN(
      date.getTime()
    )
  ) {
    throw new Error(
      "Mandat tarihi geçersiz."
    );
  }

  const datePart = [
    date.getUTCFullYear(),
    String(
      date.getUTCMonth() + 1
    ).padStart(2, "0"),
    String(
      date.getUTCDate()
    ).padStart(2, "0"),
  ].join("");

  const randomPart =
    randomBytes(3)
      .toString("hex")
      .toUpperCase();

  const reference =
    `KUB-${datePart}-${studentPart}-${randomPart}`;

  if (
    reference.length > 35
  ) {
    throw new Error(
      "Üretilen SEPA mandat referansı izin verilen uzunluğu aşıyor."
    );
  }

  return reference;
}