import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";

const authSource = readFileSync("lib/auth.ts", "utf8");

function getMissingProfileBranch(): string {
  const start = authSource.indexOf("  if (!profileData) {");
  const end = authSource.indexOf("  const profile =", start);

  expect(start).toBeGreaterThan(-1);
  expect(end).toBeGreaterThan(start);

  return authSource.slice(start, end);
}

test.describe("SEC-02 — Owner authorization security", () => {
  test("SEC-02-01: owner email cannot grant admin privileges", () => {
    expect(authSource).not.toContain("getKubifoOwnerEmail");
    expect(authSource).not.toContain("KUBIFO_OWNER_EMAIL");

    const branch = getMissingProfileBranch();

    expect(branch).not.toContain('role: "admin"');
    expect(branch).not.toContain('roles: ["admin"]');
  });

  test("SEC-02-02: missing profile remains pending and inactive", () => {
    const branch = getMissingProfileBranch();

    expect(branch).toContain('role: "pending"');
    expect(branch).toContain('roles: ["pending"]');
    expect(branch).toContain("isActive: false");
  });

  test("SEC-02-03: missing profile cannot create privileged records", () => {
    const branch = getMissingProfileBranch();

    expect(branch).not.toMatch(/\.(?:upsert|insert|update)\s*\(/);
    expect(branch).not.toContain('"user_roles"');
    expect(branch).not.toContain('"user_profiles"');
  });

  test("SEC-02-04: existing multi-role authorization is preserved", () => {
    expect(authSource).toContain('.from("user_roles")');
    expect(authSource).toContain('.eq("user_id", profile.id)');
    expect(authSource).toContain("resolveUserRoles(");
    expect(authSource).toContain("user.roles.some(");
    expect(authSource).toContain(
      "hasPermission(user.roles, permission)"
    );
  });
});