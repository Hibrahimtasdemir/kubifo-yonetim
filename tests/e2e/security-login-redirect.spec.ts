import { expect, test } from "@playwright/test";
import { getSafeLoginRedirect } from "../../lib/security/safe-login-redirect";
import { readFileSync } from "node:fs";

test.describe("SEC-03 — Login redirect security", () => {
  const allowed = [
    "/",
    "/dashboard",
    "/siniflar/123",
    "/dashboard?tab=overview",
    "/veli/cocuklar#details",
  ];

  for (const path of allowed) {
    test(`allows internal path: ${path}`, () => {
      expect(getSafeLoginRedirect(path)).toBe(path);
    });
  }

  const rejected = [
    "https://evil.example",
    "http://evil.example",
    "//evil.example",
    "/\\evil.example",
    "/%5Cevil.example",
    "/%2F%2Fevil.example",
    "/%252F%252Fevil.example",
    "javascript:alert(1)",
    "dashboard",
    "",
    "/dashboard\nLocation: https://evil.example",
    "/dashboard%0d%0aLocation:test",
  ];

  for (const path of rejected) {
    test(`rejects unsafe path: ${JSON.stringify(path)}`, () => {
      expect(getSafeLoginRedirect(path)).toBe("/");
    });
  }

  test("rejects missing or invalid input", () => {
    expect(getSafeLoginRedirect(undefined)).toBe("/");
    expect(getSafeLoginRedirect(null)).toBe("/");
    expect(getSafeLoginRedirect(123)).toBe("/");
  });
});
test("SEC-03: login page uses the safe redirect validator", () => {
  const source = readFileSync("app/giris/page.tsx", "utf8");

  expect(source).toContain(
    "const nextPath = getSafeLoginRedirect(next);"
  );

  expect(source).not.toContain(
    'next.startsWith("/") && !next.startsWith("//")'
  );
});
