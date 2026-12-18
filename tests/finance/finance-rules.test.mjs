import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import vm from "node:vm";

const require = createRequire(import.meta.url);
const ts = require("typescript");

const source = readFileSync(
  "app/finans-raporlari/page.tsx",
  "utf8"
);

const ast = ts.createSourceFile(
  "page.tsx",
  source,
  ts.ScriptTarget.Latest,
  true,
  ts.ScriptKind.TSX
);

function getFunction(name) {
  const functions = ast.statements.filter(
    (node) =>
      ts.isFunctionDeclaration(node) &&
      node.name?.text === name
  );

  assert.equal(
    functions.length,
    1,
    `Expected one production function: ${name}`
  );

  return functions[0].getText(ast);
}

const startMarker = "  const otherIncomeById = new Map";
const endMarker = "  const paidAmountByStudentId = new Map";

const start = source.indexOf(startMarker);
const end = source.indexOf(endMarker);

assert.ok(start !== -1, "Income deduplication start missing");
assert.ok(end > start, "Income deduplication end missing");

const incomeCode = source.slice(start, end);

assert.match(incomeCode, /otherIncomeById\.set\(payment\.id, payment\)/);
assert.match(incomeCode, /isOtherIncomeInReportPeriod/);

const testSource = [
  getFunction("isOtherIncomeInReportPeriod"),
  getFunction("getFeePaymentStatus"),
  `function collectOtherIncome(
    periodLinkedIncome,
    datedOtherIncome,
    monthStart,
    monthEnd
  ) {
    ${incomeCode}
    return otherIncome;
  }`,
].join("\n\n");

const compiled = ts.transpileModule(testSource, {
  compilerOptions: {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.None,
  },
});

const {
  isOtherIncomeInReportPeriod,
  getFeePaymentStatus,
  collectOtherIncome,
} = vm.runInNewContext(
  compiled.outputText +
    "\n({ isOtherIncomeInReportPeriod, getFeePaymentStatus, collectOtherIncome })",
  { Map }
);

const monthStart = "2026-10-01";
const monthEnd = "2026-10-31";

function payment(overrides = {}) {
  return {
    id: "payment-1",
    payment_type: "membership_fee",
    payment_date: "2026-10-15",
    for_month: "2026-10-01",
    amount: 10,
    status: "posted",
    ...overrides,
  };
}

test("membership fee uses for_month", () => {
  const row = payment({
    payment_date: "2026-09-20",
  });

  assert.equal(
    isOtherIncomeInReportPeriod({ payment: row, monthStart, monthEnd }),
    true
  );
});

test("membership fee for another month is excluded", () => {
  const row = payment({
    for_month: "2026-09-01",
    payment_date: "2026-10-15",
  });

  assert.equal(
    isOtherIncomeInReportPeriod({ payment: row, monthStart, monthEnd }),
    false
  );
});

test("donation without for_month uses payment_date", () => {
  const row = payment({
    payment_type: "donation",
    for_month: null,
  });

  assert.equal(
    isOtherIncomeInReportPeriod({ payment: row, monthStart, monthEnd }),
    true
  );
});

test("other income uses payment_date", () => {
  const row = payment({
    payment_type: "other",
    for_month: "2026-09-01",
  });

  assert.equal(
    isOtherIncomeInReportPeriod({ payment: row, monthStart, monthEnd }),
    true
  );
});

test("payment date outside selected month is excluded", () => {
  const row = payment({
    payment_type: "other",
    payment_date: "2026-11-01",
  });

  assert.equal(
    isOtherIncomeInReportPeriod({ payment: row, monthStart, monthEnd }),
    false
  );
});

test("fee payment status handles full partial and unpaid", () => {
  assert.equal(getFeePaymentStatus(40, 40), "paid");
  assert.equal(getFeePaymentStatus(40, 20), "partial");
  assert.equal(getFeePaymentStatus(40, 0), "unpaid");
  assert.equal(getFeePaymentStatus(0, 0), "not_set");
  assert.equal(getFeePaymentStatus(40, 50), "paid");
});

test("duplicate income payment is counted once", () => {
  const row = payment();

  const result = collectOtherIncome(
    [row],
    [row],
    monthStart,
    monthEnd
  );

  assert.equal(result.length, 1);
  assert.equal(result[0].amount, 10);
});

test("different valid payments are retained", () => {
  const first = payment({ id: "p1", amount: 10 });
  const second = payment({
    id: "p2",
    payment_type: "donation",
    amount: 20,
  });

  const result = collectOtherIncome(
    [first],
    [first, second],
    monthStart,
    monthEnd
  );

  assert.equal(result.length, 2);
  assert.equal(
    result.reduce((sum, item) => sum + item.amount, 0),
    30
  );
});