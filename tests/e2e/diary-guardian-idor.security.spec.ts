import { expect, test } from "@playwright/test";

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

test("Veli kendi cocugunu gorur, baska aileye ait ogrenciyi goremez", async ({ page }) => {
  const email = process.env.E2E_GUARDIAN_EMAIL;
  const password = process.env.E2E_GUARDIAN_PASSWORD;
  const foreignId = process.env.E2E_FOREIGN_STUDENT_ID;

  if (!email || !password || !foreignId || !UUID.test(foreignId)) {
    throw new Error("Guardian credentials veya gecerli foreign student UUID eksik.");
  }

  await page.goto("/giris");
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill(password);

  await Promise.all([
    page.waitForURL(url => !url.pathname.endsWith("/giris")),
    page.locator('button[type="submit"]').click(),
  ]);

  await page.goto("/veli/cocuklar");

  const ownChildLinks = await page
    .locator('a[href^="/veli/cocuklar/"]')
    .evaluateAll(links =>
      links.map(link => link.getAttribute("href") ?? "")
        .filter(href => /^\/veli\/cocuklar\/[0-9a-f-]{36}$/i.test(href))
    );

  expect(ownChildLinks.length, "Veliye bagli test cocugu bulunmali").toBeGreaterThan(0);

  const ownIds = ownChildLinks.map(path => path.split("/").pop());
  expect(ownIds, "Yabanci ogrenci, test velisinin kendi cocugu olmamali")
    .not.toContain(foreignId.toLowerCase());

  await page.goto(ownChildLinks[0]);
  await expect(page).not.toHaveURL(/\/(giris|yetkisiz|beklemede)(?:[/?#]|$)/);

  await page.goto(`/veli/cocuklar/${foreignId}`);

  await expect(page).toHaveURL(/\/yetkisiz(?:[/?#]|$)/);
});
