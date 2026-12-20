import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import { TextDecoder } from "node:util";
import vm from "node:vm";

const require = createRequire(import.meta.url);
const ts = require("typescript");

const source = readFileSync(
  "lib/bank-import/decode-bank-csv.ts",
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
  TextDecoder,
  require(id) {
    if (id === "server-only") return {};
    throw new Error(`Unexpected dependency: ${id}`);
  },
});

const { decodeBankCsv } = mod.exports;

const utf8 = (text) => Buffer.from(text, "utf8");

test("UTF-8 text decodes correctly", () => {
  assert.equal(
    decodeBankCsv(utf8("Buchungstag;Betrag\n18.12.2026;40,00")),
    "Buchungstag;Betrag\n18.12.2026;40,00"
  );
});

test("UTF-8 BOM is removed", () => {
  const bytes = Buffer.concat([
    Buffer.from([0xef, 0xbb, 0xbf]),
    utf8("Buchungstag;Betrag"),
  ]);

  assert.equal(decodeBankCsv(bytes), "Buchungstag;Betrag");
});

test("Windows-1252 special characters decode", () => {
  const bytes = Buffer.from([0x4d, 0xfc, 0x6c, 0x6c, 0x65, 0x72]);

  assert.equal(
    decodeBankCsv(bytes, "windows-1252"),
    "M\u00fcller"
  );
});

test("ISO-8859-15 euro symbol decodes", () => {
  const bytes = Buffer.from([0x31, 0x30, 0x20, 0xa4]);

  assert.equal(
    decodeBankCsv(bytes, "iso-8859-15"),
    "10 \u20ac"
  );
});

test("invalid UTF-8 does not silently convert", () => {
  assert.throws(
    () => decodeBankCsv(Buffer.from([0xff, 0x41])),
    /CSV decoding failed/
  );
});

test("UTF-16 BOM is rejected", () => {
  assert.throws(
    () => decodeBankCsv(Buffer.from([0xff, 0xfe, 0x41, 0x00])),
    /UTF-16 CSV is not supported/
  );
});

test("conflicting BOM and selected encoding is rejected", () => {
  assert.throws(
    () => decodeBankCsv(
      Buffer.from([0xef, 0xbb, 0xbf, 0x41]),
      "windows-1252"
    ),
    /encoding conflicts/
  );
});

test("empty, whitespace-only and oversized files are rejected", () => {
  assert.throws(() => decodeBankCsv(Buffer.alloc(0)), /Empty or oversized/);
  assert.throws(() => decodeBankCsv(utf8("   ")), /contains no text/);
  assert.throws(
    () => decodeBankCsv(Buffer.alloc(5_000_001)),
    /Empty or oversized/
  );
});

test("invalid control characters are rejected", () => {
  assert.throws(
    () => decodeBankCsv(utf8("Buchungstag;\u0000Betrag")),
    /invalid control characters/
  );
});

test("unsupported encoding is rejected", () => {
  assert.throws(
    () => decodeBankCsv(utf8("Test"), "unknown"),
    /Unsupported bank CSV encoding/
  );
});