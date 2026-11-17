
import { expect, test, type Page } from "@playwright/test";

const UUID_PATTERN =
  /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

type Credentials = {
  email: string;
  password: string;
};

function requireLocalhost(baseURL: string | undefined) {
  if (!baseURL) {
    throw new Error("EDU-2A: Playwright baseURL fehlt.");
  }

  const url = new URL(baseURL);

  if (
    url.protocol !== "http:" ||
    !["localhost", "127.0.0.1"].includes(url.hostname) ||
    url.port !== "3000"
  ) {
    throw new Error(
      "EDU-2A: Tests nur auf localhost:3000 erlaubt.",
    );
  }
}

function getCredentials(): Credentials {
  const email = process.env.E2E_TEACHER_EMAIL;
  const password = process.env.E2E_TEACHER_PASSWORD;

  if (!email || !password) {
    throw new Error(
      "EDU-2A: Teacher-Testzugangsdaten fehlen.",
    );
  }

  return { email, password };
}

function requireClassId(name: string): string {
  const value = process.env[name];

  if (!value || !UUID_PATTERN.test(value)) {
    throw new Error(
      `EDU-2A: Ungültige oder fehlende Klassen-ID: ${name}`,
    );
  }

  return value;
}

async function login(page: Page) {
  const credentials = getCredentials();

  await page.goto("/giris");

  await page.locator('input[type="email"]').fill(
    credentials.email,
  );

  await page.locator('input[type="password"]').fill(
    credentials.password,
  );

  await Promise.all([
    page.waitForURL(
      (url) => !url.pathname.endsWith("/giris"),
      { timeout: 15_000 },
    ),
    page.locator('button[type="submit"]').click(),
  ]);
}

async function openClass(page: Page, classId: string) {
  await page.goto(`/siniflar/${classId}`, {
    waitUntil: "domcontentloaded",
  });

  await expect(
    page.locator(
      `a[href="/ogretmen/gunlukler?classId=${classId}"]`,
    ),
  ).toBeVisible();
}

function getDiaryCard(page: Page, classId: string) {
  return page
    .locator(
      `a[href="/ogretmen/gunlukler?classId=${classId}"]`,
    )
    .locator("xpath=ancestor::article[1]");
}

test.describe("EDU-2A – Lerntagebuch-Bewertungsübersicht", () => {
  test(
    "E2A-01 – Offene Bewertungen werden korrekt angezeigt",
    async ({ page, baseURL }) => {
      requireLocalhost(baseURL);

      const classId = requireClassId("E2E_EDU_CLASS_ID");
      const expectedValue =
        process.env.E2E_EDU_EXPECTED_PENDING_COUNT;

      if (!expectedValue || !/^[1-9]\d*$/.test(expectedValue)) {
        throw new Error(
          "EDU-2A: Ein positiver erwarteter Bewertungswert fehlt.",
        );
      }

      const expectedCount = Number(expectedValue);

      if (!Number.isSafeInteger(expectedCount)) {
        throw new Error(
          "EDU-2A: Der erwartete Wert ist zu groß.",
        );
      }

      await login(page);
      await openClass(page, classId);

      const card = getDiaryCard(page, classId);

      await expect(card).toBeVisible();

      await expect(card).toContainText(
        /Öğrenme Günlükleri|Lerntagebücher/i,
      );

      const expectedBadge = new RegExp(
        `^${expectedCount} (değerlendirme bekliyor|Bewertungen offen)$`,
      );

      await expect(
        card.locator("span").filter({
          hasText: expectedBadge,
        }),
      ).toHaveCount(1);
    },
  );

  test(
    "E2A-02 – Keine offenen Bewertungen werden angezeigt",
    async ({ page, baseURL }) => {
      requireLocalhost(baseURL);

      const emptyClassId =
        process.env.E2E_EDU_EMPTY_CLASS_ID;

      test.skip(
        !emptyClassId,
        "Keine bestätigte Klasse mit null offenen Bewertungen.",
      );

      if (!emptyClassId) {
        return;
      }

      if (!UUID_PATTERN.test(emptyClassId)) {
        throw new Error(
          "EDU-2A: Ungültige ID für die leere Klasse.",
        );
      }

      await login(page);
      await openClass(page, emptyClassId);

      const card = getDiaryCard(page, emptyClassId);

      await expect(card).toContainText(
        /Bekleyen değerlendirme yok|Keine offenen Bewertungen/i,
      );
    },
  );

  test(
    "E2A-03 – Fremde Klasse wird abgewiesen",
    async ({ page, baseURL }) => {
      requireLocalhost(baseURL);

      const assignedClassId =
        requireClassId("E2E_EDU_CLASS_ID");
      const foreignClassId =
        requireClassId("E2E_EDU_FOREIGN_CLASS_ID");

      expect(foreignClassId).not.toBe(assignedClassId);

      await login(page);

      await page.goto(
        `/ogretmen/gunlukler?classId=${foreignClassId}`,
        { waitUntil: "domcontentloaded" },
      );

      // Next.js kann bei Streaming-404 HTTP 200 senden.
      await expect(page.locator("body")).toContainText(
        /404|not found|nicht gefunden|bulunamadı/i,
      );

      await expect(
        page.getByRole("heading", {
          name: /Öğrenme Günlükleri|Lerntagebücher prüfen/i,
        }),
      ).toHaveCount(0);

      await expect(
        page.getByText(
          /Sınıf filtresi aktif|Klassenfilter aktiv/i,
        ),
      ).toHaveCount(0);
    },
  );
});
