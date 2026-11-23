import { expect, test, type Page } from "@playwright/test";

function getCredentials(baseURL: string | undefined) {
  if (!baseURL) {
    throw new Error("EDU-3B: Missing baseURL.");
  }

  const url = new URL(baseURL);

  if (
    url.protocol !== "http:" ||
    !["localhost", "127.0.0.1"].includes(url.hostname) ||
    url.port !== "3000"
  ) {
    throw new Error("EDU-3B: localhost:3000 required.");
  }

  const email = process.env.E2E_TEACHER_EMAIL;
  const password = process.env.E2E_TEACHER_PASSWORD;

  if (!email || !password) {
    throw new Error("EDU-3B: Missing teacher credentials.");
  }

  return { email, password };
}

async function openDashboard(
  page: Page,
  baseURL: string | undefined,
) {
  const { email, password } = getCredentials(baseURL);

  await page.goto("/giris");

  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill(password);

  await Promise.all([
    page.waitForURL(
      (url) => !url.pathname.endsWith("/giris"),
      { timeout: 15000 },
    ),
    page.locator('button[type="submit"]').click(),
  ]);

  await page.goto("/dashboard");

  await expect(page).toHaveURL(
    (url) => url.pathname === "/dashboard",
  );

  const center = page.getByTestId("teacher-priority-center");

  await expect(center).toBeVisible();

  return center;
}

test.describe("EDU-3B3 - Prioritaeten im Dashboard", () => {
  test("E3B-07 - Aufgabenbereich und Benachrichtigungen", async ({
    page,
    baseURL,
  }) => {
    const center = await openDashboard(page, baseURL);

    await expect(
      center.getByRole("heading", {
        name: /Priorit.ten|.ncelikli i.ler/i,
      }),
    ).toBeVisible();

    const notifications = center.locator(
      'a[href="/bildirimler"]',
    );

    await expect(notifications).toBeVisible();
    await expect(notifications).toHaveText(
      /Bildirimler|Benachrichtigungen/,
    );
  });

  test("E3B-08 - Maximal vier Aufgaben initial sichtbar", async ({
    page,
    baseURL,
  }) => {
    const center = await openDashboard(page, baseURL);
    const items = center.getByTestId("teacher-priority-item");

    const total = await items.count();

    const visible = await items.filter({
      visible: true,
    }).count();

    expect(visible).toBe(Math.min(total, 4));

    const more = center.getByTestId("teacher-priority-more");

    if (total > 4) {
      await expect(more).toBeVisible();
    } else {
      await expect(more).toHaveCount(0);
    }
  });

  test("E3B-09 - Weitere Aufgaben lassen sich anzeigen", async ({
    page,
    baseURL,
  }) => {
    const center = await openDashboard(page, baseURL);
    const items = center.getByTestId("teacher-priority-item");

    const total = await items.count();

    test.skip(
      total <= 4,
      "No fixture with more than four priority tasks.",
    );

    const more = center.getByTestId("teacher-priority-more");
    const summary = more.locator("summary");

    await expect(more).not.toHaveAttribute("open", "");

    await summary.click();

    await expect(more).toHaveAttribute("open", "");

    await expect(
      items.filter({ visible: true }),
    ).toHaveCount(total);

    await summary.click();

    await expect(more).not.toHaveAttribute("open", "");
  });

  test("E3B-10 - Tastaturbedienung der Aufgabenliste", async ({
    page,
    baseURL,
  }) => {
    const center = await openDashboard(page, baseURL);
    const total = await center
      .getByTestId("teacher-priority-item")
      .count();

    test.skip(
      total <= 4,
      "No fixture with expandable priority tasks.",
    );

    const more = center.getByTestId("teacher-priority-more");
    const summary = more.locator("summary");

    await summary.focus();
    await expect(summary).toBeFocused();

    await page.keyboard.press("Enter");
    await expect(more).toHaveAttribute("open", "");

    await page.keyboard.press("Space");
    await expect(more).not.toHaveAttribute("open", "");
  });

  test("E3B-11 - Mobile Ansicht ohne horizontales Scrollen", async ({
    page,
    baseURL,
  }) => {
    await page.setViewportSize({
      width: 390,
      height: 844,
    });

    const center = await openDashboard(page, baseURL);

    await expect(center).toBeVisible();

    const dimensions = await page.evaluate(() => ({
      documentWidth: document.documentElement.scrollWidth,
      viewportWidth: document.documentElement.clientWidth,
    }));

    expect(dimensions.documentWidth).toBeLessThanOrEqual(
      dimensions.viewportWidth + 1,
    );
  });

  test("E3B-12 - Aufgabenlinks sind intern und zugaenglich", async ({
    page,
    baseURL,
  }) => {
    const center = await openDashboard(page, baseURL);

    const tasks = center.getByTestId(
      "teacher-priority-item",
    );

    const count = await tasks.count();

    test.skip(
      count === 0,
      "No current priority tasks in the teacher fixture.",
    );

    for (const task of await tasks.all()) {
      const href = await task.getAttribute("href");

      expect(href).toBeTruthy();
      expect(href).toMatch(/^\/(?!\/)/);

      const accessibleName = await task.getAttribute(
        "aria-label",
      );

      if (accessibleName !== null) {
        expect(accessibleName.trim().length).toBeGreaterThan(0);
      } else {
        expect(
          (await task.innerText()).trim().length,
        ).toBeGreaterThan(0);
      }
    }
  });
});
