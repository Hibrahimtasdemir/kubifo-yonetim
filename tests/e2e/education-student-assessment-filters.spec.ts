import { expect, test, type Locator, type Page } from "@playwright/test";
const UUID_PATTERN =
  /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const categories = [
  { key: "review_needed", tr: "Tekrar gerekli", de: "Wiederholung nötig" },
  { key: "developing", tr: "Gelişiyor", de: "In Entwicklung" },
  { key: "not_assessed", tr: "Değerlendirilmedi", de: "Noch nicht bewertet" },
  { key: "completed", tr: "Tamamlandı", de: "Abgeschlossen" },
] as const;
type Category = (typeof categories)[number];
function requireLocalhost(baseURL: string | undefined) {
  if (!baseURL) {
    throw new Error("EDU-2C3: Playwright baseURL fehlt.");
  }
  const url = new URL(baseURL);
  if (
    url.protocol !== "http:" ||
    !["localhost", "127.0.0.1"].includes(url.hostname) ||
    url.port !== "3000"
  ) {
    throw new Error(
      "EDU-2C3: Tests nur auf localhost:3000 erlaubt.",
    );
  }
}
function fixture() {
  const email = process.env.E2E_TEACHER_EMAIL;
  const password = process.env.E2E_TEACHER_PASSWORD;
  const classId = process.env.E2E_EDU_CLASS_ID;
  const weekId = process.env.E2E_EDU_WEEK_ID;
  if (!email || !password) {
    throw new Error(
      "EDU-2C3: Lehrkraft-Testzugangsdaten fehlen.",
    );
  }
  if (
    !classId ||
    !weekId ||
    !UUID_PATTERN.test(classId) ||
    !UUID_PATTERN.test(weekId)
  ) {
    throw new Error(
      "EDU-2C3: Klassen- oder Wochen-UUID fehlt.",
    );
  }
  return { email, password, classId, weekId };
}
async function openAssessmentPage(
  page: Page,
  baseURL: string | undefined,
) {
  requireLocalhost(baseURL);
  const data = fixture();
  await page.goto("/giris");
  await page.locator('input[type="email"]').fill(data.email);
  await page.locator('input[type="password"]').fill(data.password);
  await Promise.all([
    page.waitForURL(
      (url) => !url.pathname.endsWith("/giris"),
      { timeout: 15_000 },
    ),
    page.locator('button[type="submit"]').click(),
  ]);
  const expectedPath =
    `/siniflar/${data.classId}/mufredat/${data.weekId}/degerlendirmeler`;
  await page.goto(expectedPath, {
    waitUntil: "domcontentloaded",
  });
  await expect(page).toHaveURL(
    (url) => url.pathname === expectedPath,
  );
  const card = page.getByTestId("student-assessment-insights");
  await expect(card).toBeVisible();
  return card;
}
function filterButton(card: Locator, category: Category) {
  return card.getByRole("button", {
    name: new RegExp(
      `^(?:${category.tr}|${category.de}): \\d+ (?:öğrenciyi göster|Schüler anzeigen)$`,
    ),
  });
}
async function categoryCount(
  card: Locator,
  category: Category,
): Promise<number> {
  const label = await filterButton(card, category).getAttribute(
    "aria-label",
  );
  const match = label?.match(/:\s*(\d+)\s/);
  if (!match) {
    throw new Error(
      `EDU-2C3: Anzahl für ${category.key} nicht lesbar.`,
    );
  }
  return Number(match[1]);
}
function studentRows(details: Locator) {
  return details.locator("ul").first().locator(":scope > li");
}
test.describe("EDU-2C3 – Schülerfilter und Bedienbarkeit", () => {
  test("E2C3-01 – Vier Filterkategorien sind sichtbar", async ({
    page,
    baseURL,
  }) => {
    const card = await openAssessmentPage(page, baseURL);
    await expect(card.getByRole("heading", {
      name: /Bu hafta kimlerin desteğe ihtiyacı var|Wer benötigt diese Woche Unterstützung/i,
    })).toBeVisible();
    for (const category of categories) {
      await expect(filterButton(card, category)).toBeVisible();
      expect(await categoryCount(card, category)).toBeGreaterThanOrEqual(0);
    }
    await expect(
      card.getByTestId("student-insights-details"),
    ).toHaveCount(0);
  });
  test("E2C3-02 – Kategorien zeigen die passende Schüleranzahl", async ({
    page,
    baseURL,
  }) => {
    const card = await openAssessmentPage(page, baseURL);
    const details = card.getByTestId("student-insights-details");
    for (const category of categories) {
      const button = filterButton(card, category);
      const expectedCount = await categoryCount(card, category);
      await button.click();
      await expect(button).toHaveAttribute("aria-pressed", "true");
      await expect(details).toBeVisible();
      if (expectedCount === 0) {
        await expect(details).toContainText(
          /Bu kategoride öğrenci bulunmuyor|Keine Schüler in dieser Kategorie/i,
        );
      } else {
        const rows = studentRows(details);
        await expect(rows).toHaveCount(expectedCount);
        for (const row of await rows.all()) {
          await expect(row).toContainText(
            new RegExp(`${category.tr}|${category.de}`, "i"),
          );
        }
      }
    }
  });
  test("E2C3-03 – Rücksetzen zeigt alle offenen Fälle", async ({
    page,
    baseURL,
  }) => {
    const card = await openAssessmentPage(page, baseURL);
    const expectedCount =
      (await categoryCount(card, categories[0])) +
      (await categoryCount(card, categories[1])) +
      (await categoryCount(card, categories[2]));
    await filterButton(card, categories[3]).click();
    const reset = card.getByRole("button", {
      name: /Tüm takip ihtiyaçları|Alle offenen Fälle/i,
    });
    await expect(reset).toBeVisible();
    await reset.click();
    const details = card.getByTestId("student-insights-details");
    await expect(details).toContainText(
      /Takip ihtiyacı olanlar|Offener Unterstützungsbedarf/i,
    );
    if (expectedCount === 0) {
      await expect(details).toContainText(
        /Bu kategoride öğrenci bulunmuyor|Keine Schüler in dieser Kategorie/i,
      );
    } else {
      await expect(studentRows(details)).toHaveCount(expectedCount);
    }
  });
  test("E2C3-04 – Filter sind per Tastatur bedienbar", async ({
    page,
    baseURL,
  }) => {
    const card = await openAssessmentPage(page, baseURL);
    const button = filterButton(card, categories[0]);
    await button.focus();
    await expect(button).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(button).toHaveAttribute("aria-pressed", "true");
    const toggle = card.getByRole("button", {
      name: /Öğrenci detaylarını göster|Schülerdetails anzeigen/i,
    });
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await toggle.focus();
    await expect(toggle).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(
      card.getByTestId("student-insights-details"),
    ).toHaveCount(0);
  });
  test("E2C3-05 – Leere Kategorie zeigt einen Hinweis", async ({
    page,
    baseURL,
  }) => {
    const card = await openAssessmentPage(page, baseURL);
    const counts = await Promise.all(
      categories.map((category) => categoryCount(card, category)),
    );
    const zeroIndex = counts.findIndex((count) => count === 0);
    test.skip(
      zeroIndex < 0,
      "Keine leere Filterkategorie in der bestätigten Testklasse.",
    );
    const category = categories[zeroIndex];
    await filterButton(card, category).click();
    const details = card.getByTestId("student-insights-details");
    await expect(details).toContainText(
      /Bu kategoride öğrenci bulunmuyor|Keine Schüler in dieser Kategorie/i,
    );
  });
  test("E2C3-06 – Detailbereich lässt sich öffnen und schließen", async ({
    page,
    baseURL,
  }) => {
    const card = await openAssessmentPage(page, baseURL);
    const toggle = card.getByRole("button", {
      name: /Öğrenci detaylarını göster|Schülerdetails anzeigen/i,
    });
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    const controlledId = await toggle.getAttribute("aria-controls");
    expect(controlledId).toBeTruthy();
    await toggle.click();
    const details = card.getByTestId("student-insights-details");
    await expect(details).toBeVisible();
    await expect(details).toHaveAttribute("id", controlledId!);
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(details).toHaveCount(0);
  });
});