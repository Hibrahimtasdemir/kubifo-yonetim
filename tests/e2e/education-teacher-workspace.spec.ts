
import { expect, test, type Page } from "@playwright/test";

const UUID_PATTERN =
  /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

type Fixture = {
  email: string;
  password: string;
  classId: string;
  weekId: string;
  foreignClassId?: string;
};

function getFixture(baseURL: string | undefined): Fixture {
  if (!baseURL) {
    throw new Error("EDU-3A: Playwright baseURL fehlt.");
  }

  const base = new URL(baseURL);

  if (
    base.protocol !== "http:" ||
    !["localhost", "127.0.0.1"].includes(base.hostname) ||
    base.port !== "3000"
  ) {
    throw new Error(
      "EDU-3A: E2E-Tests nur auf localhost:3000 erlaubt.",
    );
  }

  const email = process.env.E2E_TEACHER_EMAIL;
  const password = process.env.E2E_TEACHER_PASSWORD;
  const classId = process.env.E2E_EDU_CLASS_ID;
  const weekId = process.env.E2E_EDU_WEEK_ID;
  const foreignClassId =
    process.env.E2E_EDU_FOREIGN_CLASS_ID;

  if (!email || !password) {
    throw new Error(
      "EDU-3A: Zugangsdaten der Lehrkraft fehlen.",
    );
  }

  if (
    !classId ||
    !weekId ||
    !UUID_PATTERN.test(classId) ||
    !UUID_PATTERN.test(weekId)
  ) {
    throw new Error(
      "EDU-3A: Klassen- oder Wochen-UUID fehlt.",
    );
  }

  if (
    foreignClassId &&
    (!UUID_PATTERN.test(foreignClassId) ||
      foreignClassId === classId)
  ) {
    throw new Error(
      "EDU-3A: Ung?ltige fremde Klassen-UUID.",
    );
  }

  return {
    email,
    password,
    classId,
    weekId,
    foreignClassId,
  };
}

async function openTeacherDashboard(
  page: Page,
  fixture: Fixture,
) {
  await page.goto("/giris");

  await page.locator('input[type="email"]').fill(
    fixture.email,
  );
  await page.locator('input[type="password"]').fill(
    fixture.password,
  );

  await Promise.all([
    page.waitForURL(
      (url) => !url.pathname.endsWith("/giris"),
      { timeout: 15_000 },
    ),
    page.locator('button[type="submit"]').click(),
  ]);

  await page.goto("/dashboard", {
    waitUntil: "domcontentloaded",
  });

  await expect(page).toHaveURL(
    (url) => url.pathname === "/dashboard",
  );

  await expect(page.locator("main")).toBeVisible();
  await expect(
    page.getByRole("heading", {
      name: /S\u0131n\u0131f \u00e7al\u0131\u015fma alan\u0131|Klassenarbeitsbereich/i,
    }),
  ).toBeVisible();
}

function assignedClassCard(
  page: Page,
  classId: string,
) {
  return page.locator("article").filter({
    has: page.locator(
      'a[href="/siniflar/' + classId + '"]',
    ),
  });
}

test.describe("EDU-3A – Lehrkraft-Dashboard", () => {
  test("E3A-07 – Dashboard und zugewiesene Klasse erscheinen", async ({
    page,
    baseURL,
  }) => {
    const fixture = getFixture(baseURL);

    await openTeacherDashboard(page, fixture);

    const card = assignedClassCard(
      page,
      fixture.classId,
    );

    await expect(card).toHaveCount(1);
    await expect(card).toBeVisible();

    await expect(
      card.getByRole("progressbar"),
    ).toHaveCount(1);

    await expect(
      card.getByRole("link", {
        name: /S\u0131n\u0131f\u0131 A\u00e7|Klasse \u00f6ffnen/i,
      }),
    ).toBeVisible();
  });

  test("E3A-08 – Klassenlink führt zur richtigen Klasse", async ({
    page,
    baseURL,
  }) => {
    const fixture = getFixture(baseURL);

    await openTeacherDashboard(page, fixture);

    const card = assignedClassCard(
      page,
      fixture.classId,
    );

    const link = card.getByRole("link", {
      name: /S\u0131n\u0131f\u0131 A\u00e7|Klasse \u00f6ffnen/i,
    });

    await expect(link).toHaveAttribute(
      "href",
      "/siniflar/" + fixture.classId,
    );

    await link.click();

    await expect(page).toHaveURL(
      (url) =>
        url.pathname ===
        "/siniflar/" + fixture.classId,
    );
  });

  test("E3A-09 – Offene Bewertung führt zur richtigen Woche", async ({
    page,
    baseURL,
  }) => {
    const fixture = getFixture(baseURL);

    await openTeacherDashboard(page, fixture);

    const expectedPath =
      "/siniflar/" +
      fixture.classId +
      "/mufredat/" +
      fixture.weekId +
      "/degerlendirmeler";

    const links = page.locator(
      'a[href="' + expectedPath + '"]',
    );

    const count = await links.count();

    test.skip(
      count === 0,
      "Keine offene Bewertungsaufgabe f?r die best?tigte Klassenwoche.",
    );

    await expect(links.first()).toBeVisible();

    await links.first().click();

    await expect(page).toHaveURL(
      (url) => url.pathname === expectedPath,
    );

    await expect(
      page.getByTestId(
        "student-assessment-insights",
      ),
    ).toBeVisible();
  });

  test("E3A-10 – Klassenlink ist per Tastatur bedienbar", async ({
    page,
    baseURL,
  }) => {
    const fixture = getFixture(baseURL);

    await openTeacherDashboard(page, fixture);

    const card = assignedClassCard(
      page,
      fixture.classId,
    );

    const link = card.getByRole("link", {
      name: /S\u0131n\u0131f\u0131 A\u00e7|Klasse \u00f6ffnen/i,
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
        "/siniflar/" + fixture.classId,
    );
  });

  test("E3A-11 – Mobile Ansicht ohne horizontales Überlaufen", async ({
    page,
    baseURL,
  }) => {
    const fixture = getFixture(baseURL);

    await page.setViewportSize({
      width: 390,
      height: 844,
    });

    await openTeacherDashboard(page, fixture);

    const card = assignedClassCard(
      page,
      fixture.classId,
    );

    await expect(card).toBeVisible();

    const dimensions = await page.evaluate(() => ({
      scrollWidth:
        document.documentElement.scrollWidth,
      viewportWidth:
        document.documentElement.clientWidth,
    }));

    expect(
      dimensions.scrollWidth,
    ).toBeLessThanOrEqual(
      dimensions.viewportWidth + 1,
    );
  });

  test("E3A-12 – Fremde Klasse erscheint nicht im Dashboard", async ({
    page,
    baseURL,
  }) => {
    const fixture = getFixture(baseURL);

    test.skip(
      !fixture.foreignClassId,
      "Keine best?tigte fremde Klasse hinterlegt.",
    );

    await openTeacherDashboard(page, fixture);

    const foreignClassId = fixture.foreignClassId!;

    await expect(
      page.locator(
        'a[href="/siniflar/' +
          foreignClassId +
          '"]',
      ),
    ).toHaveCount(0);

    await expect(
      assignedClassCard(page, fixture.classId),
    ).toBeVisible();
  });
});
