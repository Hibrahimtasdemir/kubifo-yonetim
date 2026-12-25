import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import vm from "node:vm";

const require = createRequire(import.meta.url);
const ts = require("typescript");

function load(path) {
  const { outputText } = ts.transpileModule(readFileSync(path, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  });
  const context = { exports: {}, Intl, Date };
  vm.runInNewContext(outputText, context);
  return context.exports;
}

const { formatEuro } = load("lib/format/euro.ts");
const { getCurrentMonthStartInBerlin } = load("lib/format/berlin-month.ts");

test("tutar her yerde 1.234,56 € biçiminde gösterilir", () => {
  assert.equal(formatEuro(1234.56).replace(/\s/g, " "), "1.234,56 €");
});

test("ay sınırında Berlin saati esas alınır", () => {
  assert.equal(
    getCurrentMonthStartInBerlin(new Date("2026-12-31T22:59:00Z")),
    "2026-12-01",
  );
  assert.equal(
    getCurrentMonthStartInBerlin(new Date("2026-12-31T23:30:00Z")),
    "2027-01-01",
  );
  assert.equal(
    getCurrentMonthStartInBerlin(new Date("2027-06-30T22:30:00Z")),
    "2027-07-01",
  );
});

test("selamlama Berlin saatine göre değişir", () => {
  const { getGreeting } = load("lib/format/greeting.ts");

  assert.equal(getGreeting("tr", new Date("2026-12-25T07:00:00Z")), "Günaydın");
  assert.equal(getGreeting("de", new Date("2026-12-25T12:00:00Z")), "Guten Tag");
  assert.equal(getGreeting("tr", new Date("2026-12-24T23:10:00Z")), "İyi akşamlar");
});

test("ders günü yalnızca Almanca görünümde çevrilir", () => {
  const { formatMeetingDay } = load("lib/format/meeting-day.ts");

  assert.equal(formatMeetingDay("Cumartesi", true), "Samstag");
  assert.equal(formatMeetingDay("Cumartesi", false), "Cumartesi");
  assert.equal(formatMeetingDay("Bilinmeyen", true), "Bilinmeyen");
});

test("bitiş günü dahil yayında, ertesi gün süresi dolmuş sayılır", () => {
  const { isCampaignExpired } = load("lib/campaigns/expiry.ts");
  const campaign = { status: "published", endsOn: "2026-10-30" };

  assert.equal(isCampaignExpired(campaign, "2026-10-30"), false);
  assert.equal(isCampaignExpired(campaign, "2026-10-31"), true);
  assert.equal(
    isCampaignExpired({ ...campaign, status: "completed" }, "2026-12-01"),
    false,
  );
});

test("günlük düzeltme, taslak ve sıradaki hafta sırasıyla açılır", () => {
  const { getStartDiaryWeek } = load("lib/student/diary-week.ts");
  const week = (weekNumber, status) => ({ weekNumber, status });

  assert.equal(getStartDiaryWeek([]), 1);
  assert.equal(getStartDiaryWeek([week(1, "teacher_reviewed"), week(6, "submitted")]), 7);
  assert.equal(getStartDiaryWeek([week(6, "submitted"), week(3, "draft")]), 3);
  assert.equal(
    getStartDiaryWeek([week(3, "draft"), week(5, "changes_requested")]),
    5,
  );
  assert.equal(getStartDiaryWeek([week(40, "teacher_reviewed")]), 40);
});
