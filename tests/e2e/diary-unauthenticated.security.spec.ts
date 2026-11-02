import { test, expect } from "@playwright/test";

/**
 * KUBIFO security smoke test: no login, no account data, no database writes.
 * A fresh browser context is used for every test by Playwright.
 * Expected redirect for an anonymous visitor: /giris.
 */
const protectedPages = [
  { name: "Schüler-Dashboard", path: "/ogrenci" },
  { name: "Lerntagebuch", path: "/ogrenci/gunlugum" },
  { name: "Lernverlauf", path: "/ogrenci/gecmis" },
  { name: "Lernentwicklung", path: "/ogrenci/gelisim" },
  { name: "Eltern-Kinder", path: "/veli/cocuklar" },
  { name: "Eltern-Tagebücher", path: "/veli/gunlukler" },
  { name: "Lehrkraft-Tagebücher", path: "/ogretmen/gunlukler" },
];

for (const item of protectedPages) {
  test(`Anonymer Zugriff wird verweigert: ${item.name}`, async ({ page }) => {
    const response = await page.goto(item.path, { waitUntil: "domcontentloaded" });
    expect(response, "Die Route muss erreichbar sein, auch wenn sie umleitet.").not.toBeNull();
    await expect(page).toHaveURL(/\/giris(?:[/?#]|$)/);
    expect(new URL(page.url()).pathname).not.toBe(item.path);
  });
}
