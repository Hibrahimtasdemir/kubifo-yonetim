import {
  expect,
  test,
  type Page,
} from "@playwright/test";

type Role = "admin" | "teacher" | "guardian";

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
  await page
    .locator('input[type="password"]')
    .fill(credentials.password);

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

function getCampaignDetailPaths(paths: string[]) {
  return paths.filter(
    (path) =>
      /^\/kampanyalar\/[^/]+$/.test(path) &&
      path !== "/kampanyalar/yeni",
  );
}

test.describe(
  "teacher and guardian data scope",
  () => {
    test(
      "teacher cannot open a class outside assigned scope",
      async ({ browser }) => {
        const adminCredentials =
          getCredentials("admin");
        const teacherCredentials =
          getCredentials("teacher");

        test.skip(
          !adminCredentials ||
            !teacherCredentials,
          "Admin ve teacher credential gerekli.",
        );

        if (
          !adminCredentials ||
          !teacherCredentials
        ) {
          return;
        }

        const adminContext =
          await browser.newContext();
        const teacherContext =
          await browser.newContext();

        try {
          const adminPage =
            await adminContext.newPage();
          await login(
            adminPage,
            adminCredentials,
          );

          await adminPage.goto("/siniflar", {
            waitUntil: "domcontentloaded",
          });

          const allClassPaths =
          
            getClassDetailPaths(
              await collectLinkPaths(adminPage),
            );

          test.skip(
            allClassPaths.length === 0,
            "Staging ortamında test edilecek sınıf bulunamadı.",
          );

          const teacherPage =
            await teacherContext.newPage();
          await login(
            teacherPage,
            teacherCredentials,
          );

          await teacherPage.goto("/siniflar", {
            waitUntil: "domcontentloaded",
          });

          const teacherClassPaths =
            getClassDetailPaths(
              await collectLinkPaths(teacherPage),
            );

          test.skip(
            teacherClassPaths.length === 0,
            "Teacher hesabına atanmış sınıf bulunamadı.",
          );
        
          expect(
            teacherClassPaths.every((path) =>
              allClassPaths.includes(path),
            ),
          ).toBe(true);

          const teacherClassSet = new Set(
            teacherClassPaths,
          );

          const outsideClassPath =
            allClassPaths.find(
              (path) => !teacherClassSet.has(path),
            );

          test.skip(
            !outsideClassPath,
            "Staging ortamında teacher dışında kalan sınıf bulunamadı.",
          );

          if (!outsideClassPath) {
            return;
          }

          await teacherPage.goto(
            outsideClassPath,
            {
              waitUntil: "domcontentloaded",
            },
          );

          await expect(teacherPage).toHaveURL(
            /\/yetkisiz(?:[/?#]|$)/,
          );
        } finally {
          await adminContext.close();
          await teacherContext.close();
        }
      },
    );

    test(
      "guardian cannot open a campaign outside family scope",
      async ({ browser }) => {
        const adminCredentials =
          getCredentials("admin");
        const guardianCredentials =
          getCredentials("guardian");

        test.skip(
          !adminCredentials ||
            !guardianCredentials,
          "Admin ve guardian credential gerekli.",
        );

        if (
          !adminCredentials ||
          !guardianCredentials
        ) {
          return;
        }

        const adminContext =
          await browser.newContext();
        const guardianContext =
          await browser.newContext();

        try {
          const adminPage =
            await adminContext.newPage();
          await login(
            adminPage,
            adminCredentials,
          );

          await adminPage.goto("/kampanyalar", {
            waitUntil: "domcontentloaded",
          });

          const adminCampaignPaths =
            getCampaignDetailPaths(
              await collectLinkPaths(adminPage),
            );

          test.skip(
            adminCampaignPaths.length === 0,
            "Staging ortamında kampanya bulunamadı.",
          );

          const guardianPage =
            await guardianContext.newPage();
          await login(
            guardianPage,
            guardianCredentials,
          );

          await guardianPage.goto(
            "/kampanyalar",
            {
              waitUntil: "domcontentloaded",
            },
          );

          const guardianCampaignPaths =
            getCampaignDetailPaths(
              await collectLinkPaths(
                guardianPage,
              ),
            );

          const adminCampaignSet =
            new Set(adminCampaignPaths);

          expect(
            guardianCampaignPaths.every((path) =>
              adminCampaignSet.has(path),
            ),
          ).toBe(true);

          const guardianCampaignSet =
            new Set(guardianCampaignPaths);

          const outsideFamilyCampaignPath =
            adminCampaignPaths.find(
              (path) =>
                !guardianCampaignSet.has(path),
            );

          test.skip(
            !outsideFamilyCampaignPath,
            "Staging ortamında guardian dışında kalan kampanya bulunamadı.",
          );

          if (
            !outsideFamilyCampaignPath
          ) {
            return;
          }

         await guardianPage.goto(
  outsideFamilyCampaignPath,
  { waitUntil: "domcontentloaded" },
);

await expect(guardianPage.locator("body")).not.toContainText(
  /Sayfa yükleniyor|Seite wird geladen/i,
  { timeout: 15_000 },
);

const guardianBodyText =
  await guardianPage.locator("body").innerText();

expect(guardianBodyText).toMatch(
  /404|not found|bulunamadı|nicht gefunden/i,
);
        } finally {
          await adminContext.close();
          await guardianContext.close();
        }
      },
    );
  },
);