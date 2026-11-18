
import { expect, test, type Page } from "@playwright/test";

const UUID_PATTERN =
  /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

type Fixture = {
  email: string;
  password: string;
  classId: string;
  foreignClassId: string;
  weekId: string;
  assessedCount: number;
  totalCount: number;
  percentage: number;
};

function requireLocalhost(baseURL: string | undefined) {
  if (!baseURL) {
    throw new Error("EDU-2B: Playwright baseURL fehlt.");
  }

  const url = new URL(baseURL);

  if (
    url.protocol !== "http:" ||
    !["localhost", "127.0.0.1"].includes(url.hostname) ||
    url.port !== "3000"
  ) {
    throw new Error(
      "EDU-2B: E2E-Tests nur auf localhost:3000 erlaubt.",
    );
  }
}

function requireUuid(name: string): string {
  const value = process.env[name];

  if (!value || !UUID_PATTERN.test(value)) {
    throw new Error(
      `EDU-2B: Fehlende oder ungültige UUID: ${name}`,
    );
  }

  return value;
}

function requireCount(name: string): number {
  const raw = process.env[name];

  if (!raw || !/^(0|[1-9]\d*)$/.test(raw)) {
    throw new Error(
      `EDU-2B: Fehlender oder ungültiger Zahlenwert: ${name}`,
    );
  }

  const value = Number(raw);

  if (!Number.isSafeInteger(value)) {
    throw new Error(
      `EDU-2B: Zahlenwert außerhalb des gültigen Bereichs: ${name}`,
    );
  }

  return value;
}

function getFixture(): Fixture {
  const email = process.env.E2E_TEACHER_EMAIL;
  const password = process.env.E2E_TEACHER_PASSWORD;

  if (!email || !password) {
    throw new Error(
      "EDU-2B: E2E_TEACHER_EMAIL/PASSWORD fehlen.",
    );
  }

  const classId = requireUuid("E2E_EDU_CLASS_ID");
  const foreignClassId = requireUuid(
    "E2E_EDU_FOREIGN_CLASS_ID",
  );
  const weekId = requireUuid("E2E_EDU_WEEK_ID");

  if (classId === foreignClassId) {
    throw new Error(
      "EDU-2B: Eigene und fremde Klasse müssen verschieden sein.",
    );
  }

  const assessedCount = requireCount(
    "E2E_EDU_ASSESSED_COUNT",
  );
  const totalCount = requireCount("E2E_EDU_TOTAL_COUNT");

  if (
    totalCount <= 0 ||
    totalCount % 4 !== 0 ||
    assessedCount > totalCount
  ) {
    throw new Error(
      "EDU-2B: Bewertungszahlen sind nicht plausibel.",
    );
  }

  return {
    email,
    password,
    classId,
    foreignClassId,
    weekId,
    assessedCount,
    totalCount,
    percentage: Math.round(
      (assessedCount / totalCount) * 100,
    ),
  };
}

async function login(
  page: Page,
  email: string,
  password: string,
) {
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
}

async function openAssignedClass(
  page: Page,
  fixture: Fixture,
) {
  await login(page, fixture.email, fixture.password);

  await page.goto(`/siniflar/${fixture.classId}`, {
    waitUntil: "domcontentloaded",
  });

  const card = page.getByTestId("weekly-assessment-summary");

  await expect(card).toBeVisible();

  await expect(page).not.toHaveURL(
    /\/(giris|yetkisiz)(?:[/?#]|$)/,
  );

  return card;
}

test.describe(
  "EDU-2B – Wöchentliche Lernfortschrittsübersicht",
  () => {
    test(
      "E2B-01 – Wochenübersicht wird angezeigt",
      async ({ page, baseURL }) => {
        requireLocalhost(baseURL);
        const fixture = getFixture();

        const card = await openAssignedClass(page, fixture);

        await expect(card).toContainText(
          /Haftalık Kazanım Takibi|Wöchentlicher Lernfortschritt/i,
        );

        await expect(card).toContainText(
          new RegExp(
            `(?:${fixture.totalCount / 4}\\s+aktive Schüler|${fixture.totalCount / 4}\\s+aktif öğrenci)`,
            "i",
          ),
        );
      },
    );

    test(
      "E2B-02 – Bewertungsfortschritt wird korrekt berechnet",
      async ({ page, baseURL }) => {
        requireLocalhost(baseURL);
        const fixture = getFixture();

        const card = await openAssignedClass(page, fixture);

        await expect(card).toContainText(
          `${fixture.assessedCount}/${fixture.totalCount}`,
        );

        await expect(card).toContainText(
          `%${fixture.percentage}`,
        );

        const progressbar = card.getByRole("progressbar");

        await expect(progressbar).toBeVisible();
        await expect(progressbar).toHaveAttribute(
          "aria-valuemin",
          "0",
        );
        await expect(progressbar).toHaveAttribute(
          "aria-valuemax",
          "100",
        );
        await expect(progressbar).toHaveAttribute(
          "aria-valuenow",
          String(fixture.percentage),
        );

        await expect(progressbar).toHaveAccessibleName(
          /Erfassungsfortschritt der Bewertungen|Değerlendirme kayıt ilerlemesi/i,
        );
      },
    );

    test(
      "E2B-03 – Navigation zur richtigen Klassenwoche",
      async ({ page, baseURL }) => {
        requireLocalhost(baseURL);
        const fixture = getFixture();

        const card = await openAssignedClass(page, fixture);

        const link = card.getByRole("link", {
          name: /Haftalık Değerlendirmeleri Aç|Wochenbewertungen öffnen/i,
        });

        const expectedPath =
          `/siniflar/${fixture.classId}/mufredat/${fixture.weekId}/degerlendirmeler`;

        await expect(link).toHaveAttribute(
          "href",
          expectedPath,
        );

        await link.click();

        await expect(page).toHaveURL(
          (url) => url.pathname === expectedPath,
        );

        await expect(page).not.toHaveURL(
          /\/(yetkisiz|giris)(?:[/?#]|$)/,
        );

        await expect(page.locator("main")).toBeVisible();
      },
    );

    test(
      "E2B-04 – Tastaturbedienung und Fokus",
      async ({ page, baseURL }) => {
        requireLocalhost(baseURL);
        const fixture = getFixture();

        const card = await openAssignedClass(page, fixture);

        const link = card.getByRole("link", {
          name: /Haftalık Değerlendirmeleri Aç|Wochenbewertungen öffnen/i,
        });

        await link.focus();
        await expect(link).toBeFocused();

        await page.keyboard.press("Shift+Tab");
        await page.keyboard.press("Tab");

        await expect(link).toBeFocused();

        await page.keyboard.press("Enter");

        await expect(page).toHaveURL(
          (url) =>
            url.pathname ===
            `/siniflar/${fixture.classId}/mufredat/${fixture.weekId}/degerlendirmeler`,
        );
      },
    );

    test(
      "E2B-05 – Fremde Klasse ist nicht zugänglich",
      async ({ page, baseURL }) => {
        requireLocalhost(baseURL);
        const fixture = getFixture();

        await login(page, fixture.email, fixture.password);

        await page.goto(
          `/siniflar/${fixture.foreignClassId}`,
          { waitUntil: "domcontentloaded" },
        );

        await expect(page).toHaveURL(
          /\/yetkisiz(?:[/?#]|$)/,
        );

        await expect(
          page.getByTestId("weekly-assessment-summary"),
        ).toHaveCount(0);
      },
    );

    test(
      "E2B-06 – Keine aktuelle Woche vorhanden",
      async ({ page, baseURL }) => {
        requireLocalhost(baseURL);

        const noWeekClassId =
          process.env.E2E_EDU_NO_WEEK_CLASS_ID;

        test.skip(
          !noWeekClassId,
          "Keine bestätigte zugewiesene Klasse ohne aktuelle Woche.",
        );

        if (!noWeekClassId) {
          return;
        }

        if (!UUID_PATTERN.test(noWeekClassId)) {
          throw new Error(
            "EDU-2B: Ungültige NO_WEEK-Klassen-ID.",
          );
        }

        const fixture = getFixture();

        if (noWeekClassId === fixture.foreignClassId) {
          throw new Error(
            "EDU-2B: Fremde Klasse darf nicht als NO_WEEK-Fixture verwendet werden.",
          );
        }

        await login(page, fixture.email, fixture.password);

        await page.goto(`/siniflar/${noWeekClassId}`);

        const card = page.getByTestId(
          "weekly-assessment-summary",
        );

        await expect(card).toBeVisible();

        await expect(card).toContainText(
          /Değerlendirilecek güncel müfredat haftası bulunmuyor|Keine aktuelle Lehrplanwoche für Bewertungen vorhanden/i,
        );

        await expect(
          card.getByRole("progressbar"),
        ).toHaveCount(0);
      },
    );
  },
);
