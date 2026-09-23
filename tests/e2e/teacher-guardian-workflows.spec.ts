import {
  expect,
  test,
  type Page,
} from "@playwright/test";

type Role = "teacher" | "guardian";

type Credentials = {
  email: string;
  password: string;
};

function getCredentials(
  role: Role,
): Credentials | null {
  const prefix = `E2E_${role.toUpperCase()}`;
  const email = process.env[`${prefix}_EMAIL`];
  const password = process.env[`${prefix}_PASSWORD`];

  if (!email || !password) {
    return null;
  }

  return { email, password };
}

async function login(
  page: Page,
  credentials: Credentials,
) {
  await page.goto("/giris");

  await page.locator('input[type="email"]').fill(
    credentials.email,
  );

  await page.locator('input[type="password"]').fill(
    credentials.password,
  );

  const submitButton = page.locator(
    'button[type="submit"]',
  );

  await expect(submitButton).toBeVisible();

  await Promise.all([
    page.waitForURL(
      (url) => !url.pathname.endsWith("/giris"),
      { timeout: 15_000 },
    ),
    submitButton.click(),
  ]);
}

async function waitForAppReady(page: Page) {
  await expect(page.locator("body")).not.toContainText(
    /Sayfa yükleniyor|Seite wird geladen/i,
    { timeout: 15_000 },
  );
}

async function openAndWait(
  page: Page,
  route: string,
) {
  await page.goto(route, {
    waitUntil: "domcontentloaded",
  });

  await waitForAppReady(page);
}

async function collectLinkPaths(page: Page) {
  const hrefs = await page
    .locator("a[href]")
    .evaluateAll((links) =>
      links
        .map((link) => link.getAttribute("href"))
        .filter(
          (href): href is string =>
            Boolean(href),
        ),
    );

  return Array.from(
    new Set(
      hrefs.map((href) => {
        try {
          return new URL(
            href,
            "http://localhost",
          ).pathname;
        } catch {
          return href.split("?")[0];
        }
      }),
    ),
  );
}

function getClassDetailPaths(paths: string[]) {
  return paths.filter(
    (path) =>
      /^\/siniflar\/[^/]+$/.test(path) &&
      ![
        "/siniflar/yeni",
        "/siniflar/arsiv",
      ].includes(path),
  );
}

function getChildDetailPaths(paths: string[]) {
  return paths.filter((path) =>
    /^\/veli\/cocuklar\/[^/]+$/.test(path),
  );
}

test.describe(
  "teacher and guardian workflows",
  () => {
    test(
      "teacher can open an assigned class workspace",
      async ({ browser }) => {
        const credentials =
          getCredentials("teacher");

        test.skip(
          !credentials,
          "Teacher credential gerekli.",
        );

        if (!credentials) {
          return;
        }

        const context =
          await browser.newContext();

        try {
          const page = await context.newPage();

          await login(page, credentials);
          await openAndWait(page, "/siniflar");

          const classPaths =
            getClassDetailPaths(
              await collectLinkPaths(page),
            );

          test.skip(
            classPaths.length === 0,
            "Teacher hesabına atanmış sınıf bulunamadı.",
          );

          if (classPaths.length === 0) {
            return;
          }

          await openAndWait(
            page,
            classPaths[0],
          );

          await expect(page).not.toHaveURL(
            /\/(giris|yetkisiz|beklemede)(?:[/?#]|$)/,
          );

          await expect(
            page.locator("main"),
          ).toBeVisible();

          await expect(page).toHaveURL(
            /\/siniflar\/[^/]+$/,
          );
        } finally {
          await context.close();
        }
      },
    );

    test(
      "guardian can open own child detail",
      async ({ browser }) => {
        const credentials =
          getCredentials("guardian");

        test.skip(
          !credentials,
          "Guardian credential gerekli.",
        );

        if (!credentials) {
          return;
        }

        const context =
          await browser.newContext();

        try {
          const page = await context.newPage();

          await login(page, credentials);
          await openAndWait(
            page,
            "/veli/cocuklar",
          );

          const childPaths =
            getChildDetailPaths(
              await collectLinkPaths(page),
            );

          test.skip(
            childPaths.length === 0,
            "Guardian hesabına bağlı çocuk bulunamadı.",
          );

          if (childPaths.length === 0) {
            return;
          }

          await openAndWait(
            page,
            childPaths[0],
          );

          await expect(page).not.toHaveURL(
            /\/(giris|yetkisiz|beklemede)(?:[/?#]|$)/,
          );

          await expect(
            page.locator("main"),
          ).toBeVisible();

          await expect(page).toHaveURL(
            /\/veli\/cocuklar\/[^/]+$/,
          );
        } finally {
          await context.close();
        }
      },
    );

    test(
      "guardian can open own child development passport",
      async ({ browser }) => {
        const credentials =
          getCredentials("guardian");

        test.skip(
          !credentials,
          "Guardian credential gerekli.",
        );

        if (!credentials) {
          return;
        }

        const context =
          await browser.newContext();

        try {
          const page = await context.newPage();

          await login(page, credentials);
          await openAndWait(
            page,
            "/veli/cocuklar",
          );

          const childPaths =
            getChildDetailPaths(
              await collectLinkPaths(page),
            );

          test.skip(
            childPaths.length === 0,
            "Guardian hesabına bağlı çocuk bulunamadı.",
          );

          if (childPaths.length === 0) {
            return;
          }

          await openAndWait(
            page,
            childPaths[0],
          );

          const passportLink =
            page.getByRole("link", {
              name: /Gelişim Pasaportu|Entwicklungspass/i,
            });

          await expect(
            passportLink,
          ).toBeVisible();

          await passportLink.click();
          await waitForAppReady(page);

          await expect(page).not.toHaveURL(
            /\/(giris|yetkisiz|beklemede)(?:[/?#]|$)/,
          );

          await expect(page).toHaveURL(
            /\/veli\/cocuklar\/[^/]+\/gelisim-pasaportu(?:[/?#]|$)/,
          );
        } finally {
          await context.close();
        }
      },
    );
  },
);