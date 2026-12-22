import { expect, test, type Page } from "@playwright/test";

type Role =
  | "admin"
  | "finance"
  | "teacher"
  | "guardian"
  | "student";

const protectedPages = [
  {
    name: "Bank statement import",
    path: "/banka-aktarim",
  },
  {
    name: "Bank transactions",
    path: "/banka-hareketleri",
  },
  {
    name: "Bank import history",
    path: "/banka-hareketleri/aktarim-gecmisi",
  },
];

const protectedDetailPath =
  "/banka-hareketleri/00000000-0000-4000-8000-000000000001";

function getCredentials(role: Role) {
  const prefix = `E2E_${role.toUpperCase()}`;

  const email = process.env[`${prefix}_EMAIL`];
  const password = process.env[`${prefix}_PASSWORD`];

  if (!email || !password) {
    throw new Error(`Missing E2E credentials for ${role}`);
  }

  return { email, password };
}

async function login(page: Page, role: Role) {
  const credentials = getCredentials(role);

  await page.goto("/giris");

  await page
    .locator('input[type="email"]')
    .fill(credentials.email);

  await page
    .locator('input[type="password"]')
    .fill(credentials.password);

  await Promise.all([
    page.waitForURL(
      (url) => !url.pathname.endsWith("/giris"),
      { timeout: 15000 },
    ),
    page.locator('button[type="submit"]').click(),
  ]);

  await expect(page).not.toHaveURL(
    /\/giris(?:[/?#]|$)/,
  );
}

test.describe("BANK-01C anonymous access", () => {
  for (const item of protectedPages) {
    test(`anonymous cannot access ${item.name}`, async ({ page }) => {
      await page.goto(item.path);

      await expect(page).toHaveURL(
        /\/giris(?:[/?#]|$)/,
      );
    });
  }

  test("anonymous cannot access transaction detail", async ({ page }) => {
    await page.goto(protectedDetailPath);

    await expect(page).toHaveURL(
      /\/giris(?:[/?#]|$)/,
    );
  });
});

for (const role of ["teacher", "guardian", "student"] as const) {
  test.describe(`BANK-01C ${role} isolation`, () => {
    for (const item of protectedPages) {
      test(`${role} cannot access ${item.name}`, async ({ page }) => {
        await login(page, role);

        await page.goto(item.path);

        await expect(page).toHaveURL(
          /\/yetkisiz(?:[/?#]|$)/,
        );
      });
    }

    test(`${role} cannot access transaction detail`, async ({ page }) => {
      await login(page, role);

      await page.goto(protectedDetailPath);

      await expect(page).toHaveURL(
        /\/yetkisiz(?:[/?#]|$)/,
      );
    });
  });
}

for (const role of ["admin", "finance"] as const) {
  test.describe(`BANK-01C ${role} authorized access`, () => {
    for (const item of protectedPages) {
      test(`${role} can access ${item.name}`, async ({ page }) => {
        await login(page, role);

        const response = await page.goto(item.path);

        expect(response).not.toBeNull();

        await expect(page).toHaveURL(
          new RegExp(`${item.path}(?:[/?#]|$)`),
        );

        expect(response?.ok()).toBe(true);
      });
    }
  });
}