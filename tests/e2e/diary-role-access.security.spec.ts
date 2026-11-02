import { expect, test, type Page } from "@playwright/test";

type Role = "student" | "guardian" | "teacher";

const routes: Record<Role, string> = {
  student: "/ogrenci",
  guardian: "/veli/cocuklar",
  teacher: "/ogretmen/gunlukler",
};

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

  await page.getByLabel("E-posta adresi").fill(credentials.email);
  await page.getByLabel("Şifre").fill(credentials.password);

  await Promise.all([
    page.waitForURL(
      (url) => !url.pathname.endsWith("/giris"),
      { timeout: 15000 },
    ),
    page.getByRole("button", {
      name: "Giriş Yap",
      exact: true,
    }).click(),
  ]);
}

for (const role of ["student", "guardian", "teacher"] as const) {
  test.describe(`${role} portal isolation`, () => {
    test(`${role} can access own portal`, async ({ page }) => {
      await login(page, role);

      await page.goto(routes[role]);

      await expect(page).toHaveURL(
        new RegExp(`${routes[role]}(?:[/?#]|$)`),
      );
    });

    for (const otherRole of ["student", "guardian", "teacher"] as const) {
      if (otherRole === role) continue;

      test(`${role} cannot access ${otherRole} portal`, async ({ page }) => {
        await login(page, role);

        await page.goto(routes[otherRole]);

        await expect(page).toHaveURL(
          /\/yetkisiz(?:[/?#]|$)/,
        );
      });
    }
  });
}
