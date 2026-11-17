
import { expect, test, type Page } from "@playwright/test";

const UUID =
  /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

const AUTHORIZED_TEACHER_EMAIL =
  "haticetasdemir2012@gmail.com";

function getFixture() {
  const email = process.env.E2E_TEACHER_EMAIL;
  const password = process.env.E2E_TEACHER_PASSWORD;
  const classId = process.env.E2E_EDU_CLASS_ID;
  const foreignClassId = process.env.E2E_EDU_FOREIGN_CLASS_ID;

  if (
    !email ||
    !password ||
    email.toLowerCase() !== AUTHORIZED_TEACHER_EMAIL
  ) {
    throw new Error(
      "EDU-1: Das bestätigte Lehrkraft-Testkonto fehlt.",
    );
  }

  if (
    !classId ||
    !foreignClassId ||
    !UUID.test(classId) ||
    !UUID.test(foreignClassId) ||
    classId === foreignClassId
  ) {
    throw new Error(
      "EDU-1: Gültige und unterschiedliche Klassen-IDs fehlen.",
    );
  }

  return { email, password, classId, foreignClassId };
}

function requireLocalhost(baseURL: string | undefined) {
  if (!baseURL) {
    throw new Error("Playwright baseURL fehlt.");
  }

  const url = new URL(baseURL);

  if (
    url.protocol !== "http:" ||
    !["localhost", "127.0.0.1"].includes(url.hostname) ||
    url.port !== "3000"
  ) {
    throw new Error(
      "EDU-1 Sicherheitstests sind nur auf localhost:3000 erlaubt.",
    );
  }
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

test.describe("EDU-1 – Klassenbezogene Lerntagebücher", () => {
  test("E1 – Lehrkraft öffnet Lerntagebücher der eigenen Klasse", async ({
    page,
    baseURL,
  }) => {
    requireLocalhost(baseURL);
    const fixture = getFixture();

    await login(page, fixture.email, fixture.password);

    await page.goto(`/siniflar/${fixture.classId}`);

    const diaryLink = page.getByRole("link", {
      name: /Günlükleri Aç|Lerntagebücher öffnen/i,
    });

    await expect(diaryLink).toBeVisible();

    const expectedPath =
      `/ogretmen/gunlukler?classId=${fixture.classId}`;

    await expect(diaryLink).toHaveAttribute("href", expectedPath);

    await diaryLink.click();

    await expect
      .poll(() => new URL(page.url()).searchParams.get("classId"))
      .toBe(fixture.classId);

    await expect(
      page.getByText(/Sınıf filtresi aktif|Klassenfilter aktiv/i),
    ).toBeVisible();

    await expect(page).not.toHaveURL(
      /\/(yetkisiz|giris)(?:[/?#]|$)/,
    );
  });

  
test("E2 – Lehrkraft kann den Klassenfilter entfernen", async ({
  page,
  baseURL,
}) => {
  requireLocalhost(baseURL);
  const fixture = getFixture();

  await login(page, fixture.email, fixture.password);

  await page.goto(
    `/ogretmen/gunlukler?classId=${fixture.classId}`,
  );

  const resetLink = page.getByRole("link", {
    name: /Tüm sınıflarım|Alle meine Klassen/i,
  });

  await expect(resetLink).toBeVisible();
  await resetLink.click();

  // Auf vollständige clientseitige Navigation warten.
  await expect.poll(() => {
    const url = new URL(page.url());

    return (
      url.pathname === "/ogretmen/gunlukler" &&
      !url.searchParams.has("classId")
    );
  }).toBe(true);

  // Der Klassenfilter darf nicht mehr sichtbar sein.
  await expect(
    page.getByText(
      /Sınıf filtresi aktif|Klassenfilter aktiv/i,
    ),
  ).toHaveCount(0);

  await expect(
    page.getByRole("heading", {
      name: /Öğrenme Günlükleri|Lerntagebücher prüfen/i,
    }),
  ).toBeVisible();
});


 
test("E3 – Fremde Klasse wird serverseitig abgewiesen", async ({
  page,
  baseURL,
}) => {
  requireLocalhost(baseURL);
  const fixture = getFixture();

  await login(page, fixture.email, fixture.password);

  const response = await page.goto(
    `/ogretmen/gunlukler?classId=${fixture.foreignClassId}`,
    { waitUntil: "domcontentloaded" },
  );

  expect(response).not.toBeNull();

  // Next.js kann bei gestreamten 404-Seiten HTTP 200 senden.
  // Deshalb muss die sichtbare Fehlerseite geprüft werden.
  await expect(page.locator("body")).toContainText(
    /404|not found|nicht gefunden|bulunamadı/i,
  );

  // Der reguläre Tagebuchbereich darf nicht erscheinen.
  await expect(
    page.getByRole("heading", {
      name: /Öğrenme Günlükleri|Lerntagebücher prüfen/i,
    }),
  ).toHaveCount(0);

  // Kein aktiver Klassenfilter im regulären Tagebuchbereich.
  await expect(
    page.getByText(
      /Sınıf filtresi aktif|Klassenfilter aktiv/i,
    ),
  ).toHaveCount(0);

  // Keine Tagebuchkarten mit Bewertungsaktionen.
  await expect(
    page.locator("main article").filter({
      has: page.getByText(
        /Öğrenci notu|Schülernotiz|Elternnotiz|Veli notu/i,
      ),
    }),
  ).toHaveCount(0);
});

});
