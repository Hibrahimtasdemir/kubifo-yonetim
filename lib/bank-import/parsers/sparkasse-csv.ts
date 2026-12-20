import "server-only";

export type SparkasseTransaction = {
  sourceRowNumber: number;
  bookingDate: string;
  valueDate: string | null;
  amountCents: number;
  currency: "EUR";
  counterpartyName: string | null;
  counterpartyIban: string | null;
  remittanceInformation: string | null;
  sourceAccountIban: string | null;
  bookingStatus: "booked" | "pending" | "unknown";
};

function normalizeHeader(value: string): string {
  return value
    .replace(/^\uFEFF/, "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\u00df/g, "ss")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function readCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  let closedQuote = false;
  let atCellStart = true;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];

    if (quoted) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          quoted = false;
          closedQuote = true;
        }
      } else {
        cell += char;
      }

      continue;
    }

    if (char === '"' && atCellStart) {
      quoted = true;
      atCellStart = false;
    } else if (char === ";") {
      row.push(cell);
      cell = "";
      atCellStart = true;
      closedQuote = false;
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") {
        i++;
      }

      row.push(cell);

      if (row.some((value) => value.trim() !== "")) {
        rows.push(row);
      }

      row = [];
      cell = "";
      atCellStart = true;
      closedQuote = false;
    } else {
      if (char === '"' || closedQuote) {
        throw new Error("Malformed CSV quoting.");
      }

      cell += char;
      atCellStart = false;
    }
  }

  if (quoted) {
    throw new Error("Unclosed CSV quote.");
  }

  row.push(cell);

  if (row.some((value) => value.trim() !== "")) {
    rows.push(row);
  }

  return rows;
}

function parseDate(
  value: string,
  label: string
): string {
  const match =
    /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(
      value.trim()
    );

  if (!match) {
    throw new Error(`Invalid ${label} date.`);
  }

  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);

  const date = new Date(
    Date.UTC(year, month - 1, day)
  );

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new Error(`Invalid ${label} date.`);
  }

  return `${match[3]}-${match[2]}-${match[1]}`;
}

function parseAmountCents(value: string): number {
  const normalized = value.trim();

  if (
    !/^[+-]?(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(
      normalized
    )
  ) {
    throw new Error("Invalid German amount format.");
  }

  const negative = normalized.startsWith("-");

  const [whole, fraction = ""] = normalized
    .replace(/^[+-]/, "")
    .split(",");

  const cents =
    BigInt(whole.replace(/\./g, "")) *
      BigInt(100) +
    BigInt(fraction.padEnd(2, "0"));

  if (cents > BigInt(999_999_999_999)) {
    throw new Error("Invalid bank transaction amount.");
  }

  if (cents === BigInt(0)) {
    return 0;
  }

  return Number(negative ? -cents : cents);
}

function optional(
  value: string | undefined
): string | null {
  const cleaned = value?.trim() ?? "";

  return cleaned || null;
}

function parseBookingStatus(
  value: string | undefined
): SparkasseTransaction["bookingStatus"] {
  const normalized = value?.trim().toLowerCase();

  if (normalized === "umsatz gebucht") {
    return "booked";
  }

  if (normalized === "umsatz vorgemerkt") {
    return "pending";
  }

  return "unknown";
}

function getColumn(
  normalizedHeaders: string[],
  aliases: string[],
  required: boolean
): number {
  const matches = normalizedHeaders
    .map((header, index) =>
      aliases.includes(header) ? index : -1
    )
    .filter((index) => index >= 0);

  if (matches.length > 1) {
    throw new Error(
      "Ambiguous Sparkasse CSV column."
    );
  }

  if (required && matches.length !== 1) {
    throw new Error(
      `Missing Sparkasse CSV column: ${aliases[0]}`
    );
  }

  return matches[0] ?? -1;
}

export function parseSparkasseCsv(
  text: string
): SparkasseTransaction[] {
  if (!text || text.length > 5_000_000) {
    throw new Error("Empty or oversized CSV.");
  }

  const rows = readCsvRows(
    text.replace(/^\uFEFF/, "")
  );

  if (rows.length < 2 || rows.length > 20_001) {
    throw new Error("Invalid CSV row count.");
  }

  const headers = rows[0].map(normalizeHeader);

  if (new Set(headers).size !== headers.length) {
    throw new Error("Duplicate CSV headers.");
  }

  const booking = getColumn(
    headers,
    ["buchungstag", "buchungsdatum"],
    true
  );

  const value = getColumn(
    headers,
    ["valutadatum", "wertstellung"],
    false
  );

  const amount = getColumn(
    headers,
    ["betrag"],
    true
  );

  const currency = getColumn(
    headers,
    ["wahrung", "waehrung"],
    true
  );

  const name = getColumn(
    headers,
    [
      "begunstigterzahlungspflichtiger",
      "beguenstigterzahlungspflichtiger",
    ],
    false
  );

  const iban = getColumn(
    headers,
    [
      "kontonummeriban",
      "ibanauftraggeberkonto",
    ],
    false
  );

  const purpose = getColumn(
    headers,
    ["verwendungszweck"],
    false
  );

  const sourceAccount = getColumn(
    headers,
    ["auftragskonto"],
    false
  );

  const info = getColumn(
    headers,
    ["info"],
    false
  );

  return rows.slice(1).map((cells, index) => {
    if (cells.length !== headers.length) {
      throw new Error(
        `CSV column mismatch at record ${index + 1}.`
      );
    }

    const curr = cells[currency]
      .trim()
      .toUpperCase();

    if (curr !== "EUR") {
      throw new Error(
        `Unsupported currency at record ${index + 1}.`
      );
    }

    return {
      sourceRowNumber: index + 2,

      bookingDate: parseDate(
        cells[booking],
        "booking"
      ),

      valueDate:
        value < 0 || !cells[value].trim()
          ? null
          : parseDate(cells[value], "value"),

      amountCents: parseAmountCents(
        cells[amount]
      ),

      currency: "EUR" as const,

      counterpartyName:
        name < 0
          ? null
          : optional(cells[name]),

      counterpartyIban:
        iban < 0
          ? null
          : optional(cells[iban]),

      remittanceInformation:
        purpose < 0
          ? null
          : optional(cells[purpose]),

      sourceAccountIban:
        sourceAccount < 0
          ? null
          : optional(cells[sourceAccount]),

      bookingStatus: parseBookingStatus(
        info < 0 ? undefined : cells[info]
      ),
    };
  });
}