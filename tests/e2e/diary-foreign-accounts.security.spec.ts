import { expect, test, type Page } from "@playwright/test";

type Role = "guardian" | "teacher";

const routes: Record<Role, string> = {
  guardian: "/veli/cocuklar",
  teacher: "/ogretmen/gunlukler",
};

async function login(page: Page, role: Role) {
  const prefix = `E2E_FOREIGN_${role.toUpperCase()}`;
  const email = process.env[`${prefix}_EMAIL`];
  const password = process.env[`${prefix}_PASSWORD`];

  if (!email || !password) {
    throw new Error(`Missing credentials: ${prefix}`);
  }

  await page.goto("/giris");

  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill(password);

  await Promise.all([
    page.waitForURL(
      (url) => !url.pathname.endsWith("/giris"),
      { timeout: 15000 },
    ),
    page.locator('button[type="submit"]').click(),
  ]);
}

for (const role of ["guardian", "teacher"] as const) {
  test(`${role} - fremdes Testkonto kann eigenes Portal öffnen`, async ({
    page,
  }) => {
    await login(page, role);

    await page.goto(routes[role], {
      waitUntil: "domcontentloaded",
    });

    await expect(page).toHaveURL(
      new RegExp(`${routes[role]}(?:[/?#]|$)`),
    );

    await expect(
      page.locator('main:not([aria-busy="true"])').last()
    ).toBeVisible();
  });
}
