import { expect, test, type BrowserContext, type Page } from "@playwright/test";

const WEEK_ID = "61252b2d-2095-4183-8e65-e1ca69d13a9a";
const TEST_BOOK = "E2E SECURITY TEST - WEEK 3";

const AUTHORIZED_TEACHER_EMAIL = "haticetasdemir2012@gmail.com";
const FOREIGN_TEACHER_EMAIL = "h.ibrahimtasdemir200@gmail.com";

const DENIAL_MESSAGE =
  "Değerlendirme kaydedilemedi. Yetki, sınıf ve günlük durumunu kontrol edin.";
const WRONG_VIEW_MESSAGE = "Öğretmen görünümü aktif değil.";

type TestRole = "TEACHER" | "FOREIGN_TEACHER";

type CapturedAction = {
  url: string;
  actionId: string;
  contentType: string;
  body: string;
};

async function login(page: Page, role: TestRole): Promise<void> {
  const email = process.env[`E2E_${role}_EMAIL`];
  const password = process.env[`E2E_${role}_PASSWORD`];
  const expectedEmail =
    role === "TEACHER" ? AUTHORIZED_TEACHER_EMAIL : FOREIGN_TEACHER_EMAIL;

  if (!email || !password) {
    throw new Error(`Testzugang fehlt: E2E_${role}_EMAIL/PASSWORD`);
  }

  if (email.trim().toLowerCase() !== expectedEmail) {
    throw new Error(`Falsches Testkonto für ${role}. Erwartet: ${expectedEmail}`);
  }

  await page.goto("/giris");
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill(password);

  await Promise.all([
    page.waitForURL((url) => !url.pathname.endsWith("/giris"), {
      timeout: 15_000,
    }),
    page.locator('button[type="submit"]').click(),
  ]);
}

async function activateTeacherView(
  page: Page,
  context: BrowserContext,
): Promise<void> {
  await page.goto("/dashboard");

  const selectors = page.locator(
    'select[aria-label="Portal görünümünü değiştir"], ' +
      'select[aria-label="Portalansicht wechseln"]',
  );

  // Das Testkonto besitzt Admin- und Teacher-Rollen.
  // Im responsiven Layout kann die Auswahl im DOM verborgen sein.
  await expect(selectors).toHaveCount(1);
  await expect(selectors.locator('option[value="teacher"]')).toHaveCount(1);

  // Playwright selectOption löst input/change aus, auch für ein verborgenes
  // natives Select-Element. Kein künstliches Setzen der Berechtigungen.
  await selectors.selectOption("teacher", { force: true });

  await expect
    .poll(
      async () => {
        const cookies = await context.cookies();
        const activeView = cookies.find(
          (cookie) => cookie.name === "kubifo_active_view",
        );
        return activeView
          ? decodeURIComponent(activeView.value).endsWith(":teacher")
          : false;
      },
      { message: "Die aktive Lehreransicht wurde nicht gespeichert." },
    )
    .toBe(true);
}

test("Fremde Lehrkraft darf das Lerntagebuch nicht bewerten", async ({
  browser,
  baseURL,
}) => {
  if (!baseURL) {
    throw new Error("Playwright baseURL fehlt.");
  }

  const allowedOrigin = new URL(baseURL);
  if (
    allowedOrigin.protocol !== "http:" ||
    !["localhost", "127.0.0.1"].includes(allowedOrigin.hostname) ||
    allowedOrigin.port !== "3000"
  ) {
    throw new Error("Sicherheitstest nur auf localhost:3000 erlaubt.");
  }

  const authorizedContext = await browser.newContext();
  const foreignContext = await browser.newContext();

  try {
    // 1. Echte Anfrage der berechtigten Lehrkraft erfassen,
    //    aber NICHT an den Server durchlassen.
    const authorizedPage = await authorizedContext.newPage();
    await login(authorizedPage, "TEACHER");
    await authorizedPage.goto("/ogretmen/gunlukler");

    const noteField = authorizedPage.locator(
      `textarea[id="review-${WEEK_ID}"]`,
    );
    await expect(noteField).toHaveCount(1);
    await expect(noteField).toBeVisible();
    await expect(authorizedPage.getByText(TEST_BOOK, { exact: false })).toBeVisible();

    await noteField.fill("E2E SECURITY TEST - Unbefugte Lehrerbewertung");

    let captured: CapturedAction | undefined;

    await authorizedPage.route("**/*", async (route) => {
      const request = route.request();
      const headers = request.headers();
      const isAction =
        request.method() === "POST" &&
        Boolean(headers["next-action"]) &&
        new URL(request.url()).origin === allowedOrigin.origin;

      if (!isAction) {
        await route.continue();
        return;
      }

      captured = {
        url: request.url(),
        actionId: headers["next-action"]!,
        contentType: headers["content-type"] ?? "",
        body: request.postData() ?? "",
      };
      await route.abort("blockedbyclient");
    });

    const reviewButton = noteField.locator("..").getByRole("button", {
      name: /Değerlendirmeyi tamamla|Bewertung abschließen/i,
    });
    await expect(reviewButton).toHaveCount(1);
    await expect(reviewButton).toBeEnabled();
    await reviewButton.click();
    await expect.poll(() => captured !== undefined).toBe(true);

    if (!captured) {
      throw new Error("Server-Action-Anfrage nicht abgefangen.");
    }

    const actionRequest: CapturedAction = captured;
    expect(actionRequest.actionId.length).toBeGreaterThan(0);
    expect(actionRequest.contentType.length).toBeGreaterThan(0);
    expect(actionRequest.body).toContain(WEEK_ID);

    // 2. Fremdes Konto mit eigenständiger Sitzung anmelden.
    const foreignPage = await foreignContext.newPage();
    await login(foreignPage, "FOREIGN_TEACHER");
    await activateTeacherView(foreignPage, foreignContext);

    // Neues Tab vermeidet Navigation-Rennen mit router.replace/refresh.
    const verificationPage = await foreignContext.newPage();
    await verificationPage.goto("/ogretmen/gunlukler");
    await expect(
      verificationPage.getByRole("heading", {
        name: /Öğrenme Günlükleri|Lerntagebücher prüfen/i,
      }),
    ).toBeVisible({ timeout: 15_000 });

    await expect(
      verificationPage.locator(`textarea[id="review-${WEEK_ID}"]`),
    ).toHaveCount(0);
    await expect(
      verificationPage.getByText(TEST_BOOK, { exact: false }),
    ).toHaveCount(0);

    // 3. Die abgefangene Action ausschließlich mit der fremden Sitzung senden.
    // Keine Cookies der berechtigten Lehrkraft werden übertragen.
    const response = await foreignContext.request.post(actionRequest.url, {
      headers: {
        "next-action": actionRequest.actionId,
        "content-type": actionRequest.contentType,
        accept: "text/x-component",
      },
      data: actionRequest.body,
      maxRedirects: 0,
    });

    const responseBody = await response.text();
    expect(response.status()).toBe(200);
    expect(responseBody).toContain('"ok":false');
    expect(responseBody).toContain(DENIAL_MESSAGE);
    expect(responseBody).not.toContain(WRONG_VIEW_MESSAGE);
    expect(responseBody).not.toContain("Değerlendirme tamamlandı.");

    console.log(
      "PASS: Fremde Lehrkraft wurde durch die Server Action abgewiesen.",
    );
  } finally {
    await authorizedContext.close();
    await foreignContext.close();
  }
});
