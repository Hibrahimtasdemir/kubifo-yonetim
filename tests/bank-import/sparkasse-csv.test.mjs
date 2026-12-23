import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import vm from "node:vm";

const require = createRequire(import.meta.url);
const ts = require("typescript");

const source = readFileSync(
  "lib/bank-import/parsers/sparkasse-csv.ts",
  "utf8"
);

const compiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  },
});

const mod = { exports: {} };

vm.runInNewContext(compiled.outputText, {
  module: mod,
  exports: mod.exports,
  require(id) {
    if (id === "server-only") return {};
    throw new Error(`Unexpected dependency: ${id}`);
  },
});

const { parseSparkasseCsv } = mod.exports;

assert.equal(typeof parseSparkasseCsv, "function");

const header = [
  "Buchungstag",
  "Valutadatum",
  "Betrag",
  "W\u00e4hrung",
  "Beg\u00fcnstigter/Zahlungspflichtiger",
  "Kontonummer/IBAN",
  "Verwendungszweck",
].join(";");

function record({
  date = "18.12.2026",
  valueDate = "18.12.2026",
  amount = "40,00",
  currency = "EUR",
  name = "Max Beispiel",
  iban = "DE00123456789012345678",
  purpose = "Kursbeitrag Dezember",
} = {}) {
  return [
    date,
    valueDate,
    amount,
    currency,
    name,
    iban,
    purpose,
  ].join(";");
}

function csv(...records) {
  return [header, ...records].join("\r\n");
}

function expectFailure(content, pattern) {
  assert.throws(
    () => parseSparkasseCsv(content),
    pattern
  );
}

test("single Sparkasse transaction", () => {
  const rows = parseSparkasseCsv(csv(record()));

  assert.equal(rows.length, 1);
  assert.equal(rows[0].sourceRowNumber, 2);
  assert.equal(rows[0].bookingDate, "2026-12-18");
  assert.equal(rows[0].valueDate, "2026-12-18");
  assert.equal(rows[0].amountCents, 4000);
  assert.equal(rows[0].currency, "EUR");
  assert.equal(rows[0].counterpartyName, "Max Beispiel");
});

test("German thousands separator", () => {
  const rows = parseSparkasseCsv(
    csv(record({ amount: "1.250,50" }))
  );

  assert.equal(rows[0].amountCents, 125050);
});

test("negative bank movement", () => {
  const rows = parseSparkasseCsv(
    csv(record({ amount: "-35,90" }))
  );

  assert.equal(rows[0].amountCents, -3590);
});

test("1001 transactions without truncation", () => {
  const input = Array.from(
    { length: 1001 },
    () => record()
  );

  const rows = parseSparkasseCsv(csv(...input));

  assert.equal(rows.length, 1001);
  assert.equal(rows[1000].sourceRowNumber, 1002);
});

test("quoted semicolons and escaped quotes", () => {
  const rows = parseSparkasseCsv(
    csv(
      record({
        purpose: '"Familie; ""Beispiel"""',
      })
    )
  );

  assert.equal(
    rows[0].remittanceInformation,
    'Familie; "Beispiel"'
  );
});

test("optional value date may be empty", () => {
  const rows = parseSparkasseCsv(
    csv(record({ valueDate: "" }))
  );

  assert.equal(rows[0].valueDate, null);
});

test("UTF-8 BOM is accepted", () => {
  const rows = parseSparkasseCsv(
    "\uFEFF" + csv(record())
  );

  assert.equal(rows.length, 1);
});

test("invalid calendar date is rejected", () => {
  expectFailure(
    csv(record({ date: "31.02.2026" })),
    /Invalid booking date/
  );
});

test("invalid monetary amount is rejected", () => {
  for (const amount of [
    "40.00",
    "12,345",
    "",
    "1.25,00",
    "1,00 EUR",
    "10000000000,00",
  ]) {
    expectFailure(
      csv(record({ amount })),
      /Invalid/
    );
  }
});

test("ZERO-01 Valid zero monetary amounts are parsed", () => {
  for (const amount of [
    "0,00",
    "+0,00",
    "-0,00",
  ]) {
    const rows = parseSparkasseCsv(
      csv(record({ amount }))
    );

    assert.equal(rows.length, 1);
    assert.equal(rows[0].amountCents, 0);
    assert.equal(rows[0].sourceRowNumber, 2);
  }
});

const syntheticSourceIban =
  "DE36000000000000000000";

function loadBankSourceValidator() {
  const validatorSource = readFileSync(
    "lib/bank-import/validate-bank-import-source.ts",
    "utf8"
  );

  const validatorCompiled = ts.transpileModule(
    validatorSource,
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    }
  );

  const validatorModule = {
    exports: {},
  };

  vm.runInNewContext(
    validatorCompiled.outputText,
    {
      module: validatorModule,
      exports: validatorModule.exports,

      process: {
        env: {
          BANK_IMPORT_SOURCE_IBAN:
            syntheticSourceIban,
        },
      },

      require(id) {
        if (id === "server-only") {
          return {};
        }

        if (id === "@/lib/security/sepa") {
          return {
            isValidIban(value) {
              return value === syntheticSourceIban;
            },
          };
        }

        throw new Error(
          `Unexpected dependency: ${id}`
        );
      },
    }
  );

  return validatorModule.exports
    .validateBankImportSource;
}

function sourceCsv(...transactions) {
  return [
    `${header};Auftragskonto;Info`,

    ...transactions.map(
      ({ amount, bookingStatus }) =>
        `${record({ amount })};${syntheticSourceIban};${bookingStatus}`
    ),
  ].join("\r\n");
}

test("ZERO-02 Zero and pending movements are excluded from import", () => {
  const validateBankImportSource =
    loadBankSourceValidator();

  const rows = parseSparkasseCsv(
    sourceCsv(
      {
        amount: "0,00",
        bookingStatus: "Umsatz gebucht",
      },
      {
        amount: "25,00",
        bookingStatus: "Umsatz vorgemerkt",
      },
      {
        amount: "50,00",
        bookingStatus: "Umsatz gebucht",
      }
    )
  );

  assert.equal(rows.length, 3);

  const validated =
    validateBankImportSource(rows);

  assert.equal(validated.totalRows, 3);
  assert.equal(validated.eligibleCount, 1);
  assert.equal(validated.zeroAmountCount, 1);
  assert.equal(validated.pendingBankCount, 1);

  assert.equal(
    validated.transactions.length,
    1
  );

  assert.equal(
    validated.transactions[0].amountCents,
    5000
  );

  assert.equal(
    validated.transactions[0].sourceRowNumber,
    4
  );
});

test("ZERO-03 Zero-only CSV has no eligible transactions", () => {
  const validateBankImportSource =
    loadBankSourceValidator();

  const rows = parseSparkasseCsv(
    sourceCsv({
      amount: "0,00",
      bookingStatus: "Umsatz gebucht",
    })
  );

  assert.equal(rows.length, 1);
  assert.equal(rows[0].amountCents, 0);

  assert.throws(
    () => validateBankImportSource(rows),
    /BANK_IMPORT_NO_ELIGIBLE_TRANSACTIONS/
  );
});

test("non-EUR currency is rejected", () => {
  expectFailure(
    csv(record({ currency: "USD" })),
    /Unsupported currency/
  );
});

test("missing required column is rejected", () => {
  const content = [
    "Buchungstag;Betrag;Verwendungszweck",
    "18.12.2026;40,00;Test",
  ].join("\n");

  expectFailure(
    content,
    /Missing Sparkasse CSV column/
  );
});

test("duplicate headers are rejected", () => {
  const content = csv(record()).replace(
    "Buchungstag;Valutadatum",
    "Buchungstag;Buchungstag"
  );

  expectFailure(
    content,
    /Duplicate CSV headers/
  );
});

test("malformed CSV quotes are rejected", () => {
  expectFailure(
    csv(record({ purpose: '"Unclosed' })),
    /Unclosed CSV quote/
  );
});

test("column mismatch is rejected", () => {
  expectFailure(
    csv(record()) + "\r\n18.12.2026;40,00",
    /CSV column mismatch/
  );
});

test("oversized CSV is rejected", () => {
  expectFailure(
    "a".repeat(5_000_001),
    /Empty or oversized CSV/
  );
});