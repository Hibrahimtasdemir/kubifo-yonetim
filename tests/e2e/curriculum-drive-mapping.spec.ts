import { expect, test, type Page } from "@playwright/test";

type Role = "admin" | "finance" | "teacher" | "guardian";

type Credentials = {
  email: string;
  password: string;
};

const adminCredentials = getCredentials("admin");
let drivePath: string | null = null;

function getCredentials(role: Role): Credentials | null {
  const prefix = `E2E_${role.toUpperCase()}`;
  const email = process.env[`${prefix}_EMAIL`];
  const password = process.env[`${prefix}_PASSWORD`];

  if (!email || !password) {
    return null;
  }

  return { email, password };
}

async function login(page: Page, credentials: Credentials) {
  await page.goto("/giris");

  await page.getByLabel("E-posta adresi").fill(credentials.email);
  await page.getByLabel("Şifre").fill(credentials.password);

  await Promise.all([
    page.waitForURL(
      (url) => !url.pathname.endsWith("/giris"),
      { timeout: 15_000 },
    ),
    page.getByRole("button", {
      name: "Giriş Yap",
      exact: true,
    }).click(),
  ]);
}

async function discoverDrivePath(
  page: Page,
  credentials: Credentials,
) {
  await login(page, credentials);
  await page.goto("/mufredat", {
    waitUntil: "domcontentloaded",
  });

  const detailHref = await page
    .locator('a[href^="/mufredat/"]')
    .evaluateAll((links) =>
      links
        .map((link) => link.getAttribute("href"))
        .find((href) =>
          /^\/mufredat\/[0-9a-f-]+$/i.test(href ?? ""),
        ) ?? null,
    );

  if (!detailHref) {
    throw new Error(
      "Müfredat listesinde açılabilir bir program bulunamadı.",
    );
  }

  return `${detailHref}/drive`;
}

test.describe("curriculum Drive mapping access", () => {
  test.describe.configure({ mode: "serial" });

  test("admin can open the Drive mapping page", async ({
    page,
  }) => {
    test.skip(
      !adminCredentials,
      "Admin E2E credential tanımlı değil.",
    );

    drivePath = await discoverDrivePath(
      page,
      adminCredentials!,
    );

    await page.goto(drivePath, {
      waitUntil: "domcontentloaded",
    });

    await expect(page).toHaveURL(
      /\/mufredat\/[0-9a-f-]+\/drive(?:[/?#]|$)/i,
    );

    await expect(
      page.locator('textarea[name="bulkMappings"]'),
    ).toBeVisible();

    const bulkForm = page
  .locator('textarea[name="bulkMappings"]')
  .locator("xpath=ancestor::form");

await expect(bulkForm).toHaveCount(1);

await expect(
  bulkForm.locator('button[type="submit"]'),
).toBeDisabled();
  });

  test("invalid Drive links cannot be submitted", async ({
    page,
  }) => {
    test.skip(
      !adminCredentials || !drivePath,
      "Admin Drive mapping sayfası bulunamadı.",
    );

    await login(page, adminCredentials!);
    await page.goto(drivePath!, {
      waitUntil: "domcontentloaded",
    });

    const mappingInput = page.locator(
      'textarea[name="bulkMappings"]',
    );

    await mappingInput.fill(
      "1;https://example.com/not-a-drive-folder",
    );

    const bulkForm = mappingInput.locator(
  "xpath=ancestor::form",
);

await expect(
  bulkForm.locator('button[type="submit"]'),
).toBeDisabled();
  });

  test("duplicate week numbers are rejected", async ({
    page,
  }) => {
    test.skip(
      !adminCredentials || !drivePath,
      "Admin Drive mapping sayfası bulunamadı.",
    );

    await login(page, adminCredentials!);
    await page.goto(drivePath!, {
      waitUntil: "domcontentloaded",
    });

    const mappingInput = page.locator(
      'textarea[name="bulkMappings"]',
    );

    await mappingInput.fill(
      [
        "1;https://drive.google.com/drive/folders/abcdefghijklmnop",
        "1;https://drive.google.com/drive/folders/qrstuvwxyz123456",
      ].join("\n"),
    );

    const bulkForm = mappingInput.locator(
  "xpath=ancestor::form",
);

await expect(
  bulkForm.locator('button[type="submit"]'),
).toBeDisabled();
  });

  for (const role of ["finance", "teacher", "guardian"] as const) {
    test(`${role} cannot open the Drive mapping page`, async ({
      page,
    }) => {
      test.skip(
        !drivePath,
        "Drive mapping yolu oluşturulamadı.",
      );

      const credentials = getCredentials(role);

      test.skip(
        !credentials,
        `${role} E2E credential tanımlı değil.`,
      );

      await login(page, credentials!);
      await page.goto(drivePath!, {
        waitUntil: "domcontentloaded",
      });

      await expect(page).toHaveURL(
        /\/yetkisiz(?:[/?#]|$)/,
      );
    });
  }
});