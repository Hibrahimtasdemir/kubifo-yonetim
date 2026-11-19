import { expect, test } from "@playwright/test";
const UUID_PATTERN =
  /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
test("E2C-SEC-01 – Fremde Klassenbewertungen sind nicht zugänglich", async ({
  page,
  baseURL,
}) => {
  if (!baseURL) {
    throw new Error("EDU-2C: Playwright baseURL fehlt.");
  }
  const base = new URL(baseURL);
  if (
    base.protocol !== "http:" ||
    !["localhost", "127.0.0.1"].includes(base.hostname) ||
    base.port !== "3000"
  ) {
    throw new Error(
      "EDU-2C: Sicherheitstest nur auf localhost:3000 erlaubt.",
    );
  }
  const email = process.env.E2E_TEACHER_EMAIL;
  const password = process.env.E2E_TEACHER_PASSWORD;
  const classId = process.env.E2E_EDU_CLASS_ID;
  const foreignClassId = process.env.E2E_EDU_FOREIGN_CLASS_ID;
  const weekId = process.env.E2E_EDU_WEEK_ID;
  if (!email || !password) {
    throw new Error(
      "EDU-2C: Zugangsdaten der Lehrkraft fehlen.",
    );
  }
  if (
    !classId ||
    !foreignClassId ||
    !weekId ||
    !UUID_PATTERN.test(classId) ||
    !UUID_PATTERN.test(foreignClassId) ||
    !UUID_PATTERN.test(weekId) ||
    classId === foreignClassId
  ) {
    throw new Error(
      "EDU-2C: Bestätigte Klassen- und Wochen-Fixtures fehlen.",
    );
  }
  await page.goto("/giris");
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill(password);
  await Promise.all([
    page.waitForURL(
      (url) => !url.pathname.endsWith("/giris"),
      { timeout: 15_000 },
    ),
    page.locator('button[type="submit"]').click(),
  ]);
  await page.goto(
    `/siniflar/${foreignClassId}/mufredat/${weekId}/degerlendirmeler`,
    { waitUntil: "domcontentloaded" },
  );
  // Die Klassenberechtigung wird vor dem Laden
  // der Schülerbewertungen serverseitig geprüft.
  await expect(page).toHaveURL(
    /\/yetkisiz(?:[/?#]|$)/,
  );
  // Weder Analyse noch Bewertungsformular
  // dürfen bei fehlender Berechtigung erscheinen.
  await expect(
    page.getByTestId("student-assessment-insights"),
  ).toHaveCount(0);
  await expect(
    page.locator('input[name="assessmentPayload"]'),
  ).toHaveCount(0);
  await expect(
    page.getByTestId("student-insights-details"),
  ).toHaveCount(0);
});