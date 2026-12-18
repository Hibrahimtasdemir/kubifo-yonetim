import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import vm from "node:vm";

const require = createRequire(import.meta.url);
const ts = require("typescript");

const source = readFileSync(
  "lib/finance/fetch-all-pages.ts",
  "utf8"
);

assert.match(source, /export async function fetchAllPages/);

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
  console,
  require(id) {
    if (id === "server-only") return {};
    throw new Error(`Unexpected dependency: ${id}`);
  },
});

const { fetchAllPages } = mod.exports;

assert.equal(typeof fetchAllPages, "function");

function fixture(count) {
  return Array.from({ length: count }, (_, index) => ({
    id: `row-${String(index).padStart(6, "0")}`,
    amount: 10,
  }));
}

async function collect(count, pageSize = 500) {
  const input = fixture(count);
  const calls = [];

  const result = await fetchAllPages({
    label: "regression fixture",
    pageSize,
    fetchPage: async (from, to) => {
      calls.push([from, to]);

      return {
        data: input.slice(from, to + 1),
        error: null,
      };
    },
  });

  assert.equal(result.length, count);

  assert.deepEqual(
    Array.from(result, (row) => row.id),
    input.map((row) => row.id)
  );

  assert.equal(new Set(result.map((row) => row.id)).size, count);

  return calls;
}

test("empty data set", async () => {
  const calls = await collect(0);

  assert.deepEqual(calls, [[0, 499]]);
});

test("1001 rows across three pages", async () => {
  const calls = await collect(1001);

  assert.deepEqual(calls, [
    [0, 499],
    [500, 999],
    [1000, 1499],
  ]);
});

test("2500 rows with final empty page", async () => {
  const calls = await collect(2500);

  assert.deepEqual(calls, [
    [0, 499],
    [500, 999],
    [1000, 1499],
    [1500, 1999],
    [2000, 2499],
    [2500, 2999],
  ]);
});

test("1000 rows require final empty page", async () => {
  const calls = await collect(1000);

  assert.equal(calls.length, 3);
});

test("errors on second page fail closed", async () => {
  let calls = 0;

  await assert.rejects(
    fetchAllPages({
      label: "payment failure fixture",
      fetchPage: async () => {
        calls += 1;

        if (calls === 2) {
          return {
            data: null,
            error: { message: "Simulated database error" },
          };
        }

        return {
          data: fixture(500),
          error: null,
        };
      },
    }),
    /Unable to load complete/
  );

  assert.equal(calls, 2);
});

test("invalid page size is rejected", async () => {
  for (const pageSize of [0, -1, 1001, 1.5]) {
    await assert.rejects(
      fetchAllPages({
        label: "invalid page size",
        pageSize,
        fetchPage: async () => ({
          data: [],
          error: null,
        }),
      }),
      /Invalid pagination size/
    );
  }
});

test("oversized page response is rejected", async () => {
  await assert.rejects(
    fetchAllPages({
      label: "oversized fixture",
      pageSize: 500,
      fetchPage: async () => ({
        data: fixture(501),
        error: null,
      }),
    }),
    /Invalid pagination response/
  );
});