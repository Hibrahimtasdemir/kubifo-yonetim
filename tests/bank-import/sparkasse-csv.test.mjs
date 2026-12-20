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
  for (const amount of ["40.00", "12,345", "0,00"]) {
    expectFailure(
      csv(record({ amount })),
      /Invalid/
    );
  }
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