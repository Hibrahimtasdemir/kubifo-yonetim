import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import vm from "node:vm";

const require = createRequire(import.meta.url);
const ts = require("typescript");

const { outputText } = ts.transpileModule(
  readFileSync("lib/calendar/lesson-days.ts", "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS } },
);
const context = { exports: {} };
vm.runInNewContext(outputText, context);
const { getLatestLessonDate, getLessonDateIssue, isClassLessonDate } =
  context.exports;

const christmas = [{ starts_on: "2026-12-23", ends_on: "2027-01-06" }];

test("ders günü olan Cumartesi ders sayılır", () => {
  assert.equal(isClassLessonDate("Cumartesi", "2026-12-19", christmas), true);
  assert.equal(isClassLessonDate("Cumartesi", "2027-01-09", christmas), true);
});

test("tatildeki Cumartesi ders sayılmaz", () => {
  assert.equal(isClassLessonDate("Cumartesi", "2026-12-26", christmas), false);
  assert.equal(isClassLessonDate("Cumartesi", "2027-01-02", christmas), false);
});

test("tatilin ilk ve son günü de derse kapalıdır", () => {
  assert.equal(isClassLessonDate("Çarşamba", "2026-12-23", christmas), false);
  assert.equal(isClassLessonDate("Çarşamba", "2027-01-06", christmas), false);
});

test("başka bir hafta günü ders sayılmaz", () => {
  assert.equal(isClassLessonDate("Cumartesi", "2026-12-17", []), false);
});

test("hafta içi sınıfları Pazartesi-Cuma ders yapar", () => {
  assert.equal(isClassLessonDate("Hafta içi", "2026-12-18", []), true);
  assert.equal(isClassLessonDate("Hafta içi", "2026-12-19", []), false);
});

test("tanınmayan ders gününde uyarı kaybolmaz", () => {
  assert.equal(isClassLessonDate("Bilinmiyor", "2026-12-17", []), true);
});

const latest = (today, meetingDay = "Cumartesi") =>
  getLatestLessonDate({
    meetingDay,
    today,
    schoolBreaks: christmas,
    lookbackDays: 7,
  });

test("tatilde son yapılan ders esas alınır, gelecek ders alınmaz", () => {
  assert.equal(latest("2026-12-24"), "2026-12-19");
});

test("ders gününde bugünün dersi esas alınır", () => {
  assert.equal(latest("2026-12-19"), "2026-12-19");
  assert.equal(latest("2027-01-09"), "2027-01-09");
});

test("son 7 günde ders yoksa tarih dönmez", () => {
  assert.equal(latest("2026-12-26"), null);
  assert.equal(latest("2027-01-08"), null);
});

test("yoklama tarihi ders gününe uymuyorsa nedeni söylenir", () => {
  const issue = (isoDate, meetingDay = "Cumartesi") =>
    getLessonDateIssue({
      meetingDay,
      isoDate,
      today: "2026-12-21",
      schoolBreaks: christmas,
    });

  assert.equal(issue("2026-12-19"), null);
  assert.equal(issue("2026-12-18"), "weekday");
  assert.equal(issue("2026-12-26"), "break");
  assert.equal(issue("2027-01-09"), "future");
  assert.equal(issue("2026-12-18", "Bilinmeyen"), null);
});
