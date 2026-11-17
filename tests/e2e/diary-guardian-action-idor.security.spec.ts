import { expect, test, type Page } from "@playwright/test";

const WEEK_ID = process.env.E2E_DIARY_GUARDIAN_WEEK_ID;

const EXPECTED_WEEK_ID = "f08bbe00-194b-4f03-ac57-bde134c1a719";

if (WEEK_ID !== EXPECTED_WEEK_ID) {
  throw new Error(
    "Ungültige Guardian-IDOR-Testfixture. Erwartet wird die synthetische Woche 4.",
  );
}

const DENIAL_MESSAGE =
  "Bu günlük için işlem yetkiniz yok veya kayıt artık kontrol beklemiyor.";

type Role = "GUARDIAN" | "FOREIGN_GUARDIAN";

async function login(page: Page, role: Role) {
  const email = process.env[`E2E_${role}_EMAIL`];
  const password = process.env[`E2E_${role}_PASSWORD`];

  if (!email || !password) {
    throw new Error(`Testzugang fehlt: ${role}`);
  }

  await page.goto("/giris");

  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill(password);

  await Promise.all([
    page.waitForURL(
      url => !url.pathname.endsWith("/giris"),
      { timeout: 15000 }
    ),
    page.locator('button[type="submit"]').click(),
  ]);
}

test("Fremder Elternteil darf das Lerntagebuch nicht freigeben", async ({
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
    throw new Error("Test nur auf localhost:3000 erlaubt.");
  }

  const authorizedContext = await browser.newContext();
  const foreignContext = await browser.newContext();

  try {
    // 1. Berechtigten Elternteil anmelden.
    const authorizedPage = await authorizedContext.newPage();
    await login(authorizedPage, "GUARDIAN");

    await authorizedPage.goto("/veli/gunlukler");

    const target = authorizedPage.locator(
      `[data-week-id="${WEEK_ID}"]`
    );

    await expect(target).toHaveCount(1);

    // 2. Echte Server-Action-Anfrage abfangen und blockieren.
    let captured:
      | {
          url: string;
          actionId: string;
          contentType: string;
          body: string;
        }
      | undefined;

    await authorizedPage.route("**/*", async route => {
      const request = route.request();
      const headers = request.headers();
      const requestOrigin = new URL(request.url()).origin;

      if (
        request.method() === "POST" &&
        headers["next-action"] &&
        requestOrigin === allowedOrigin.origin
      ) {
        captured = {
          url: request.url(),
          actionId: headers["next-action"],
          contentType: headers["content-type"] ?? "",
          body: request.postData() ?? "",
        };

        // Autorisierter Antrag darf den Server nicht erreichen.
        await route.abort("blockedbyclient");
        return;
      }

      await route.continue();
    });

    await target.getByRole("button", {
      name: /Kontrol ettim, onayla|Geprüft und freigeben/i,
    }).click();

    await expect.poll(() => Boolean(captured)).toBe(true);

    if (!captured) {
      throw new Error("Server-Action-Anfrage nicht abgefangen.");
    }

    const actionRequest = captured;

    expect(actionRequest.actionId.length).toBeGreaterThan(0);
    expect(actionRequest.body.length).toBeGreaterThan(0);

    // 3. Fremden Elternteil in einer separaten Sitzung anmelden.
    const foreignPage = await foreignContext.newPage();
    await login(foreignPage, "FOREIGN_GUARDIAN");

    // 4. Anfrage ausschließlich mit der fremden Sitzung senden.
    // Cookies werden vom BrowserContext automatisch verwaltet.
    const response = await foreignContext.request.post(actionRequest.url, {
      headers: {
        "next-action": actionRequest.actionId,
        "content-type": actionRequest.contentType,
        "accept": "text/x-component",
      },
      data: actionRequest.body,
      maxRedirects: 0,
    });

    const responseBody = await response.text();

    // 5. Konkrete Ablehnung statt eines beliebigen Fehlers prüfen.
    expect(response.status()).toBe(200);
    expect(responseBody).toContain(DENIAL_MESSAGE);
    expect(responseBody).not.toContain("Günlük onaylandı.");

    console.log(
      "PASS: Fremder Elternteil wurde durch die Server Action abgewiesen."
    );
  } finally {
    await authorizedContext.close();
    await foreignContext.close();
  }
});

