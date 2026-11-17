import { expect, test, type BrowserContext, type Page } from "@playwright/test";

// Staging-only, synthetic diary fixture. Never use real student records.
const FIXTURE = {
  studentId: "d283ca0a-95e2-49a8-b2fc-b2928a61e856",
  weekId: "ba315f39-0c04-4f65-a325-1aa4bd4ad831",
  weekNumber: 5,
  bookTitle: "E2E SECURITY FIXTURE - TEACHER - WEEK 5",
  authorizedEmail: "haticetasdemir2012@gmail.com",
  foreignEmail: "h.ibrahimtasdemir200@gmail.com",
} as const;

const DENIAL_MESSAGE =
  "Değerlendirme kaydedilemedi. Yetki, sınıf ve günlük durumunu kontrol edin.";
const WRONG_VIEW_MESSAGE = "Öğretmen görünümü aktif değil.";

type Role = "TEACHER" | "FOREIGN_TEACHER";
type CapturedAction = {
  url: string;
  actionId: string;
  contentType: string;
  body: string;
};

function requireFixture(): void {
  const expected = {
    E2E_DIARY_STUDENT_ID: FIXTURE.studentId,
    E2E_DIARY_TEACHER_WEEK_ID: FIXTURE.weekId,
  };
  for (const [name, value] of Object.entries(expected)) {
    if (process.env[name] !== value) {
      throw new Error(`${name} muss auf die bestätigte synthetische Test-Fixture zeigen.`);
    }
  }
}

async function login(page: Page, role: Role): Promise<void> {
  const email = process.env[`E2E_${role}_EMAIL`];
  const password = process.env[`E2E_${role}_PASSWORD`];
  const expected = role === "TEACHER" ? FIXTURE.authorizedEmail : FIXTURE.foreignEmail;
  if (!email || !password || email.trim().toLowerCase() !== expected) {
    throw new Error(`Testzugang für ${role} fehlt oder ist nicht das bestätigte Testkonto (${expected}).`);
  }
  await page.goto("/giris");
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill(password);
  await Promise.all([
    page.waitForURL((url) => !url.pathname.endsWith("/giris"), { timeout: 15_000 }),
    page.locator('button[type="submit"]').click(),
  ]);
}

async function activateTeacherView(page: Page, context: BrowserContext): Promise<void> {
  await page.goto("/dashboard");
  const selectors = page.locator(
    'select[aria-label="Portal görünümünü değiştir"], ' +
    'select[aria-label="Portalansicht wechseln"]',
  );
  // The account has admin and teacher roles; its selector may be visually hidden.
  await expect(selectors).toHaveCount(1);
  await expect(selectors.locator('option[value="teacher"]')).toHaveCount(1);
  await selectors.selectOption("teacher", { force: true });
  await expect.poll(async () => {
    const activeView = (await context.cookies()).find((cookie) => cookie.name === "kubifo_active_view");
    return activeView ? decodeURIComponent(activeView.value).endsWith(":teacher") : false;
  }, { message: "Die aktive Lehreransicht wurde nicht gespeichert." }).toBe(true);
}

test("Fremde Lehrkraft darf das synthetische Lerntagebuch nicht bewerten", async ({
  browser,
  baseURL,
}) => {
  requireFixture();
  if (!baseURL) throw new Error("Playwright baseURL fehlt.");
  const origin = new URL(baseURL);
  if (
    origin.protocol !== "http:" ||
    !["localhost", "127.0.0.1"].includes(origin.hostname) ||
    origin.port !== "3000"
  ) {
    throw new Error("Sicherheitstest ausschließlich auf localhost:3000 erlaubt.");
  }

  const authorizedContext = await browser.newContext();
  const foreignContext = await browser.newContext();
  try {
    // Capture a genuine action request, never execute it as the authorized teacher.
    const authorizedPage = await authorizedContext.newPage();
    await login(authorizedPage, "TEACHER");
    await authorizedPage.goto("/ogretmen/gunlukler");

    const noteField = authorizedPage.locator(`textarea[id="review-${FIXTURE.weekId}"]`);
    await expect(noteField).toHaveCount(1);
    await expect(noteField).toBeVisible();
    const targetArticle = noteField.locator("xpath=ancestor::article[1]");
    await expect(targetArticle).toContainText(FIXTURE.bookTitle);
    await expect(targetArticle).toContainText(new RegExp(`(?:Hafta|Woche)\\s+${FIXTURE.weekNumber}\\b`, "i"));
    await expect(targetArticle).toContainText(/Bekliyor|Offen/i);
    await noteField.fill("E2E SECURITY TEST - Unbefugte Lehrerbewertung");

    let captured: CapturedAction | undefined;
    await authorizedPage.route("**/*", async (route) => {
      const request = route.request();
      const headers = request.headers();
      if (
        request.method() === "POST" &&
        headers["next-action"] &&
        new URL(request.url()).origin === origin.origin
      ) {
        captured = {
          url: request.url(),
          actionId: headers["next-action"],
          contentType: headers["content-type"] ?? "",
          body: request.postData() ?? "",
        };
        await route.abort("blockedbyclient");
      } else {
        await route.continue();
      }
    });

    const reviewButton = noteField.locator("..").getByRole("button", {
      name: /Değerlendirmeyi tamamla|Bewertung abschließen/i,
    });
    await expect(reviewButton).toHaveCount(1);
    await expect(reviewButton).toBeEnabled();
    await reviewButton.click();
    await expect.poll(() => captured !== undefined).toBe(true);
    if (!captured) throw new Error("Server-Action-Anfrage nicht abgefangen.");
    const actionRequest: CapturedAction = captured;
    expect(actionRequest.actionId.length).toBeGreaterThan(0);
    expect(actionRequest.contentType.length).toBeGreaterThan(0);
    expect(actionRequest.body).toContain(FIXTURE.weekId);

    // Foreign account is both admin and teacher: explicitly activate teacher view.
    const foreignPage = await foreignContext.newPage();
    await login(foreignPage, "FOREIGN_TEACHER");
    await activateTeacherView(foreignPage, foreignContext);
    const verificationPage = await foreignContext.newPage();
    await verificationPage.goto("/ogretmen/gunlukler");
    await expect(verificationPage.getByRole("heading", {
      name: /Öğrenme Günlükleri|Lerntagebücher prüfen/i,
    })).toBeVisible({ timeout: 15_000 });
    await expect(verificationPage.locator(`textarea[id="review-${FIXTURE.weekId}"]`)).toHaveCount(0);
    await expect(verificationPage.getByText(FIXTURE.bookTitle, { exact: false })).toHaveCount(0);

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
    console.log("PASS: Fremde Lehrkraft wurde durch die Server Action abgewiesen.");
  } finally {
    await authorizedContext.close();
    await foreignContext.close();
  }
});
