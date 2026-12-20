import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import vm from "node:vm";

const require = createRequire(import.meta.url);
const ts = require("typescript");

const source = readFileSync(
  "lib/bank-import/match-course-fee.ts",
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
});

const { matchCourseFee, getBankPeriodHint } = mod.exports;

const student = {
  studentId: "student-1",
  studentName: "Max Beispiel",
  guardianNames: ["Erika Beispiel"],
  remainingCents: 4000,
  feeStartMonth: "2026-09-01",
  isActive: true,
};

const movement = {
  amountCents: 4000,
  counterpartyName: "Erika Beispiel",
  remittanceInformation: "Max Beispiel Dezember 2026",
};

test("unique student and matching amount", () => {
  const result = matchCourseFee(movement, [student]);

  assert.equal(result.status, "suggested");
  assert.equal(result.studentId, "student-1");
  assert.equal(result.forMonth, "2026-12-01");
});

test("shared guardian requires review", () => {
  const second = {
    ...student,
    studentId: "student-2",
    studentName: "Ali Beispiel",
  };

  const result = matchCourseFee(
    { ...movement, remittanceInformation: "Dezember 2026" },
    [student, second]
  );

  assert.equal(result.status, "needs_review");
  assert.equal(result.reason, "shared_payer_or_guardian");
});

test("amount mismatch requires review", () => {
  const result = matchCourseFee(
    { ...movement, amountCents: 8000 },
    [student]
  );

  assert.equal(result.status, "needs_review");
});

test("missing month requires review", () => {
  const result = matchCourseFee(
    { ...movement, remittanceInformation: "Max Beispiel" },
    [student]
  );

  assert.equal(result.status, "needs_review");
});

test("outgoing transaction cannot be suggested", () => {
  const result = matchCourseFee(
    { ...movement, amountCents: -4000 },
    [student]
  );

  assert.equal(result.status, "needs_review");
});

test("inactive student is not matched", () => {
  const result = matchCourseFee(
    movement,
    [{ ...student, isActive: false }]
  );

  assert.equal(result.status, "unmatched");
});

test("fee start month is respected", () => {
  const result = matchCourseFee(
    movement,
    [{ ...student, feeStartMonth: "2027-01-01" }]
  );

  assert.equal(result.status, "unmatched");
});

test("different student is not selected", () => {
  const result = matchCourseFee(movement, [
    {
      ...student,
      studentName: "Mehmet Muster",
      guardianNames: ["Ayse Muster"],
    },
  ]);

  assert.equal(result.status, "unmatched");
});

test("multiple explicit student names require review", () => {
  const second = {
    ...student,
    studentId: "student-2",
    studentName: "Ali Beispiel",
  };

  const result = matchCourseFee(
    {
      ...movement,
      amountCents: 8000,
      remittanceInformation:
        "Max Beispiel Ali Beispiel Dezember 2026",
    },
    [student, second]
  );

  assert.equal(result.status, "needs_review");
  assert.equal(result.reason, "multiple_students_named");
});
test("numeric month and year", () => {
  const result = matchCourseFee(
    {
      ...movement,
      remittanceInformation: "Max Beispiel 12/2026",
    },
    [student]
  );

  assert.equal(result.status, "suggested");
  assert.equal(result.forMonth, "2026-12-01");
});

test("explicit period hint", () => {
  const hint = getBankPeriodHint(
    "Dezember 2026",
    "2026-12-18"
  );

  assert.equal(hint.source, "explicit");
  assert.equal(hint.month, "2026-12-01");
});

test("month without year is only a suggestion", () => {
  const hint = getBankPeriodHint(
    "Kursbeitrag Dezember",
    "2026-12-18"
  );

  assert.equal(hint.source, "month_name");
  assert.equal(hint.month, "2026-12-01");

  const result = matchCourseFee(
    {
      ...movement,
      remittanceInformation: "Kursbeitrag Dezember",
    },
    [student]
  );

  assert.notEqual(result.status, "suggested");
});

test("missing period uses booking month as suggestion", () => {
  const hint = getBankPeriodHint(
    "Kursbeitrag",
    "2026-12-18"
  );

  assert.equal(hint.source, "booking_date");
  assert.equal(hint.month, "2026-12-01");
});

test("conflicting explicit months are ambiguous", () => {
  const hint = getBankPeriodHint(
    "November 2026 Dezember 2026",
    "2026-12-18"
  );

  assert.equal(hint.source, "ambiguous");
  assert.equal(hint.month, null);
});

test("explicit numeric month works", () => {
  const hint = getBankPeriodHint(
    "Kursbeitrag 12/2026",
    "2027-01-03"
  );

  assert.equal(hint.source, "explicit");
  assert.equal(hint.month, "2026-12-01");
});