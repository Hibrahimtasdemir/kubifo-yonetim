import { expect, test } from "@playwright/test";

const TARGET_WEEK_ID = "61252b2d-2095-4183-8e65-e1ca69d13a9a";
const TARGET_STUDENT_ID = "d283ca0a-95e2-49a8-b2fc-b2928a61e856";

test("Fremder Elternteil sieht kein Tagebuch des Zielkindes", async ({ page }) => {
  const email = process.env.E2E_FOREIGN_GUARDIAN_EMAIL;
  const password = process.env.E2E_FOREIGN_GUARDIAN_PASSWORD;

  if (!email || !password) {
    throw new Error("Foreign guardian credentials fehlen.");
  }

  await page.goto("/giris");
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill(password);

  await Promise.all([
    page.waitForURL(url => !url.pathname.endsWith("/giris")),
    page.locator('button[type="submit"]').click(),
  ]);

  await page.goto("/veli/gunlukler", {
    waitUntil: "domcontentloaded",
  });

  await expect(page).toHaveURL(/\/veli\/gunlukler(?:[/?#]|$)/);

  await expect(
    page.locator('main:not([aria-busy="true"])').last()
  ).toBeVisible();

  await expect(
    page.locator(`[data-week-id="${TARGET_WEEK_ID}"]`)
  ).toHaveCount(0);

  await expect(
    page.locator(`[data-student-id="${TARGET_STUDENT_ID}"]`)
  ).toHaveCount(0);

  const content = await page.locator("body").innerText();

  expect(content).not.toContain("E2E SECURITY TEST - WEEK 3");
});
