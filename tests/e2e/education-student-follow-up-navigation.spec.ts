import { expect, test, type Page } from "@playwright/test";

const UUID_PATTERN =
  /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

type Fixture = {
  email: string;
  password: string;
  classId: string;
  weekId: string;
  foreignClassId: string;
};

function getFixture(baseURL: string | undefined): Fixture {
  if (!baseURL) {
    throw new Error("EDU-3C: Missing baseURL.");
  }

  const url = new URL(baseURL);

  if (
    url.protocol !== "http:" ||
    !["localhost", "127.0.0.1"].includes(url.hostname) ||
    url.port !== "3000"
  ) {
    throw new Error("EDU-3C: localhost:3000 required.");
  }

  const email = process.env.E2E_TEACHER_EMAIL;
  const password = process.env.E2E_TEACHER_PASSWORD;
  const classId = process.env.E2E_EDU_CLASS_ID;
  const weekId =
  process.env.E2E_EDU_FOLLOWUP_WEEK_ID ??
  process.env.E2E_EDU_WEEK_ID;
  const foreignClassId =
    process.env.E2E_EDU_FOREIGN_CLASS_ID;

  if (!email || !password) {
    throw new Error("EDU-3C: Missing teacher credentials.");
  }

  if (
    !classId ||
    !weekId ||
    !foreignClassId ||
    !UUID_PATTERN.test(classId) ||
    !UUID_PATTERN.test(weekId) ||
    !UUID_PATTERN.test(foreignClassId) ||
    classId === foreignClassId
  ) {
    throw new Error("EDU-3C: Invalid class/week fixtures.");
  }

  return {
    email,
    password,
    classId,
    weekId,
    foreignClassId,
  };
}

function assessmentPath(fixture: Fixture) {
  return (
    `/siniflar/${fixture.classId}` +
    `/mufredat/${fixture.weekId}/degerlendirmeler`
  );
}

async function login(page: Page, fixture: Fixture) {
  await page.goto("/giris");

  await page.locator('input[type="email"]').fill(fixture.email);
  await page.locator('input[type="password"]').fill(fixture.password);

  await Promise.all([
    page.waitForURL(
      (url) => !url.pathname.endsWith("/giris"),
      { timeout: 15_000 },
    ),
    page.locator('button[type="submit"]').click(),
  ]);
}

async function openAssessmentPage(
  page: Page,
  fixture: Fixture,
) {
  await login(page, fixture);

  await page.goto(assessmentPath(fixture));

  await expect(page).toHaveURL(
    (url) => url.pathname === assessmentPath(fixture),
  );

  await expect(
    page.getByTestId("student-assessment-insights"),
  ).toBeVisible();
}

async function openStudentDetails(page: Page) {
  const card = page.getByTestId("student-assessment-insights");

  const detailsButton = card.locator(
    'button[aria-expanded][aria-controls]',
  );

  await expect(detailsButton).toHaveCount(1);
  await detailsButton.click();

  await expect(detailsButton).toHaveAttribute(
    "aria-expanded",
    "true",
  );

  const details = page.getByTestId("student-insights-details");

  await expect(details).toBeVisible();

  return details;
}

async function getStudentLink(page: Page) {
  const details = await openStudentDetails(page);
  const links = details.getByTestId(
  "student-assessment-direct-link",
);

const linkCount = await links.count();

test.skip(
  linkCount === 0,
  "Keine Schüler mit offenem Unterstützungsbedarf in dieser Klassenwoche.",
);

const link = links.first();

await expect(link).toBeVisible();

  const href = await link.getAttribute("href");
  expect(href).toBeTruthy();

  const parsed = new URL(href!, "http://localhost:3000");
  const studentId = parsed.searchParams.get("studentId");

  expect(studentId).toMatch(UUID_PATTERN);

  const name = await link
    .locator("xpath=ancestor::li[1]")
    .locator("h3")
    .innerText();

  return {
    link,
    href: href!,
    studentId: studentId!,
    name: name.trim(),
  };
}

test.describe("EDU-3C4 - Schuelerbezogene Navigation", () => {
  test("E3C-07 - Direktlink enthaelt die korrekte Schueler-ID", async ({
    page,
    baseURL,
  }) => {
    const fixture = getFixture(baseURL);
    await openAssessmentPage(page, fixture);

    const student = await getStudentLink(page);

    const parsed = new URL(
      student.href,
      "http://localhost:3000",
    );

    expect(parsed.pathname).toBe(assessmentPath(fixture));
    expect(parsed.searchParams.get("studentId")).toBe(
      student.studentId,
    );
    expect(student.name.length).toBeGreaterThan(0);
  });

  test("E3C-08 - Direktlink fokussiert den richtigen Schueler", async ({
    page,
    baseURL,
  }) => {
    const fixture = getFixture(baseURL);
    await openAssessmentPage(page, fixture);

    const student = await getStudentLink(page);

    await student.link.click();

    await expect(page).toHaveURL(
      (url) =>
        url.pathname === assessmentPath(fixture) &&
        url.searchParams.get("studentId") === student.studentId,
    );

    const focused = page.getByTestId(
      "focused-assessment-student",
    );

    await expect(focused).toBeVisible();
    await expect(focused).toContainText(student.name);

    const grid = page.locator("form").filter({
      has: page.locator('input[name="assessmentPayload"]'),
    });

    await expect(
      grid.locator(
        `a[href="/ogrenciler/${student.studentId}/gelisim"]`,
      ),
    ).toHaveCount(1);

    await expect(
      grid.locator('a[href^="/ogrenciler/"][href$="/gelisim"]'),
    ).toHaveCount(1);
  });

  test("E3C-09 - Alle Schueler koennen wieder angezeigt werden", async ({
    page,
    baseURL,
  }) => {
    const fixture = getFixture(baseURL);
    await openAssessmentPage(page, fixture);

    const student = await getStudentLink(page);
    await student.link.click();

    const focused = page.getByTestId(
      "focused-assessment-student",
    );

    await expect(focused).toBeVisible();

    const showAllButton = focused.getByRole("button");

    await expect(showAllButton).toHaveCount(1);
    await showAllButton.click();

    await expect(focused).toHaveCount(0);

    const grid = page.locator("form").filter({
      has: page.locator('input[name="assessmentPayload"]'),
    });

    await expect(
      grid.locator(
        `a[href="/ogrenciler/${student.studentId}/gelisim"]`,
      ),
    ).toBeVisible();
  });

  test("E3C-10 - Unbekannte Schueler-ID aktiviert keinen Fokus", async ({
    page,
    baseURL,
  }) => {
    const fixture = getFixture(baseURL);
    await login(page, fixture);

    const unknownId =
      "00000000-0000-4000-8000-000000000001";

    await page.goto(
      assessmentPath(fixture) + "?studentId=" + unknownId,
    );

    await expect(page).toHaveURL(
      (url) => url.pathname === assessmentPath(fixture),
    );

    await expect(
      page.getByTestId("focused-assessment-student"),
    ).toHaveCount(0);

    await expect(
      page.locator(
        `a[href="/ogrenciler/${unknownId}/gelisim"]`,
      ),
    ).toHaveCount(0);
  });

  test("E3C-11 - Direktlink ist per Tastatur bedienbar", async ({
    page,
    baseURL,
  }) => {
    const fixture = getFixture(baseURL);
    await openAssessmentPage(page, fixture);

    const student = await getStudentLink(page);

    await student.link.focus();
    await expect(student.link).toBeFocused();

    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");

    await expect(student.link).toBeFocused();

    await page.keyboard.press("Enter");

    await expect(page).toHaveURL(
      (url) =>
        url.pathname === assessmentPath(fixture) &&
        url.searchParams.get("studentId") === student.studentId,
    );

    await expect(
      page.getByTestId("focused-assessment-student"),
    ).toContainText(student.name);
  });

  test("E3C-12 - Fremde Klasse bleibt gesperrt", async ({
    page,
    baseURL,
  }) => {
    const fixture = getFixture(baseURL);
    await login(page, fixture);

    await page.goto(
      `/siniflar/${fixture.foreignClassId}` +
      `/mufredat/${fixture.weekId}/degerlendirmeler` +
      "?studentId=00000000-0000-4000-8000-000000000001",
    );

    await expect(page).toHaveURL(
      /\/yetkisiz(?:[/?#]|$)/,
    );

    await expect(
      page.getByTestId("student-assessment-insights"),
    ).toHaveCount(0);

    await expect(
      page.getByTestId("focused-assessment-student"),
    ).toHaveCount(0);
  });
});
