import {
  expect,
  test,
  type Browser,
  type Page,
} from "@playwright/test";

type Role =
  | "admin"
  | "teacher";

type Credentials = {
  email: string;
  password: string;
};

const adminCredentials =
  getCredentials("admin");

const teacherCredentials =
  getCredentials("teacher");

function getCredentials(
  role: Role,
): Credentials | null {
  const prefix =
    `E2E_${role.toUpperCase()}`;

  const email =
    process.env[
      `${prefix}_EMAIL`
    ];

  const password =
    process.env[
      `${prefix}_PASSWORD`
    ];

  if (
    !email ||
    !password
  ) {
    return null;
  }

  return {
    email,
    password,
  };
}

async function login(
  page: Page,
  credentials: Credentials,
) {
  await page.goto(
    "/giris",
  );

  await page
    .locator(
      'input[type="email"]',
    )
    .fill(
      credentials.email,
    );

  await page
    .locator(
      'input[type="password"]',
    )
    .fill(
      credentials.password,
    );

  const submitButton =
    page.locator(
      'button[type="submit"]',
    );

  await expect(
    submitButton,
  ).toBeVisible();

  await Promise.all([
    page.waitForURL(
      (url) =>
        !url.pathname.endsWith(
          "/giris",
        ),
      {
        timeout: 15_000,
      },
    ),
    submitButton.click(),
  ]);
}

async function waitForAppReady(
  page: Page,
) {
  await expect(
    page.locator("body"),
  ).not.toContainText(
    /Sayfa yükleniyor|Seite wird geladen/i,
    {
      timeout: 15_000,
    },
  );
}

async function openAndWait(
  page: Page,
  route: string,
) {
  await page.goto(
    route,
    {
      waitUntil:
        "domcontentloaded",
    },
  );

  await waitForAppReady(
    page,
  );
}

async function collectLinkPaths(
  page: Page,
) {
  const hrefs =
    await page
      .locator("a[href]")
      .evaluateAll(
        (links) =>
          links
            .map(
              (link) =>
                link.getAttribute(
                  "href",
                ),
            )
            .filter(
              (
                href,
              ): href is string =>
                Boolean(href),
            ),
      );

  return Array.from(
    new Set(
      hrefs.map(
        (href) => {
          try {
            return new URL(
              href,
              "http://localhost",
            ).pathname;
          } catch {
            return href.split(
              "?",
            )[0];
          }
        },
      ),
    ),
  );
}

function getClassDetailPaths(
  paths: string[],
) {
  return paths.filter(
    (path) =>
      /^\/siniflar\/[0-9a-f-]{36}$/i.test(
        path,
      ),
  );
}

async function discoverFortyWeekReportPath(
  page: Page,
) {
  await openAndWait(
    page,
    "/siniflar",
  );

  const classPaths =
    getClassDetailPaths(
      await collectLinkPaths(
        page,
      ),
    );

  for (
    const classPath of classPaths
  ) {
    const reportPath =
      `${classPath}/yil-sonu-raporu`;

    await openAndWait(
      page,
      reportPath,
    );

    if (
      /\/(?:yetkisiz|404)(?:[/?#]|$)/.test(
        page.url(),
      )
    ) {
      continue;
    }

    const mapHeading =
      page.getByRole(
        "heading",
        {
          name:
            /40 Haftalık Müfredat Haritası|40-Wochen-Lehrplan/i,
        },
      );

    if (
      (await mapHeading.count()) ===
      0
    ) {
      continue;
    }

    const section =
      mapHeading.locator(
        "xpath=ancestor::section[1]",
      );

    const weekButtons =
      section.locator(
        'button[aria-label*="Hafta"], button[aria-label*="Woche"]',
      );

    if (
      (await weekButtons.count()) ===
      40
    ) {
      return reportPath;
    }
  }

  return null;
}

async function discoverTeacherClassPaths(
  page: Page,
) {
  await openAndWait(
    page,
    "/siniflar",
  );

  return getClassDetailPaths(
    await collectLinkPaths(
      page,
    ),
  );
}

test.describe(
  "sınıf yıl sonu raporu",
  () => {
    test.describe.configure({
      mode: "serial",
      timeout: 90_000,
    });

    test(
      "admin raporu, kompakt içerik özeti ve 40 haftalık müfredat haritasını görüntüler",
      async ({ page }) => {
        test.skip(
          !adminCredentials,
          "Admin E2E credential gerekli.",
        );

        if (
          !adminCredentials
        ) {
          return;
        }

        await login(
          page,
          adminCredentials,
        );

        const reportPath =
          await discoverFortyWeekReportPath(
            page,
          );

        test.skip(
          !reportPath,
          "Staging ortamında 40 haftalık müfredatı bulunan rapor bulunamadı.",
        );

        if (!reportPath) {
          return;
        }

        await openAndWait(
          page,
          reportPath,
        );

        await expect(
          page.getByRole(
            "heading",
            {
              name:
                /Sınıf Yıl Sonu Raporu|Jahresbericht der Klasse/i,
            },
          ).first(),
        ).toBeVisible();

        await expect(
          page.getByRole(
            "heading",
            {
              name:
                /Yılın İçerik Özeti|Inhaltsübersicht des Jahres/i,
            },
          ),
        ).toBeVisible();

        const mapHeading =
          page.getByRole(
            "heading",
            {
              name:
                /40 Haftalık Müfredat Haritası|40-Wochen-Lehrplan/i,
            },
          );

        await expect(
          mapHeading,
        ).toBeVisible();

        const mapSection =
          mapHeading.locator(
            "xpath=ancestor::section[1]",
          );

        const weekButtons =
          mapSection.locator(
            'button[aria-label*="Hafta"], button[aria-label*="Woche"]',
          );

        await expect(
          weekButtons,
        ).toHaveCount(40);

        /*
         * Hafta ayrıntıları artık sayfayı uzatan
         * büyük kartlar halinde değil, modal içinde açılıyor.
         */
        await weekButtons
          .first()
          .click();

        const weekDialog =
          page.getByRole(
            "dialog",
          );

        await expect(
          weekDialog,
        ).toBeVisible();

        await expect(
          weekDialog,
        ).toContainText(
          /MÜFREDAT HAFTASI|LEHRPLANWOCHE/i,
        );

        await page.keyboard.press(
          "Escape",
        );

        await expect(
          weekDialog,
        ).toBeHidden();

        /*
         * Sınıf detayından rapora navigation da mevcut olmalı.
         */
        const classPath =
          reportPath.replace(
            /\/yil-sonu-raporu$/,
            "",
          );

        await openAndWait(
          page,
          classPath,
        );

        const reportLink =
          page.locator(
            `a[href="${reportPath}"]`,
          );

        await expect(
          reportLink,
        ).toBeVisible();
      },
    );

    test(
      "öğretmen kendi sınıfının raporunu açar fakat yetki dışı sınıf raporuna erişemez",
      async ({
        browser,
      }) => {
        test.skip(
          !adminCredentials ||
            !teacherCredentials,
          "Admin ve teacher E2E credential gerekli.",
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

          const teacherPage =
            await teacherContext.newPage();

          await login(
            adminPage,
            adminCredentials,
          );

          await login(
            teacherPage,
            teacherCredentials,
          );

          await openAndWait(
            adminPage,
            "/siniflar",
          );

          const adminClassPaths =
            getClassDetailPaths(
              await collectLinkPaths(
                adminPage,
              ),
            );

          const teacherClassPaths =
            await discoverTeacherClassPaths(
              teacherPage,
            );

          test.skip(
            teacherClassPaths.length ===
              0,
            "Teacher hesabına atanmış aktif sınıf bulunamadı.",
          );

          if (
            teacherClassPaths.length ===
            0
          ) {
            return;
          }

          const ownClassPath =
            teacherClassPaths[0];

          const ownReportPath =
            `${ownClassPath}/yil-sonu-raporu`;

          await openAndWait(
            teacherPage,
            ownReportPath,
          );

          await expect(
            teacherPage,
          ).not.toHaveURL(
            /\/yetkisiz(?:[/?#]|$)/,
          );

          await expect(
            teacherPage.getByRole(
              "heading",
              {
                name:
                  /Sınıf Yıl Sonu Raporu|Jahresbericht der Klasse/i,
              },
            ).first(),
          ).toBeVisible();

          /*
           * Teacher kendi sınıf detayında rapor linkini de görmeli.
           */
          await openAndWait(
            teacherPage,
            ownClassPath,
          );

          await expect(
            teacherPage.locator(
              `a[href="${ownReportPath}"]`,
            ),
          ).toBeVisible();

          const teacherClassSet =
            new Set(
              teacherClassPaths,
            );

          const outsideClassPath =
            adminClassPaths.find(
              (classPath) =>
                !teacherClassSet.has(
                  classPath,
                ),
            );

          test.skip(
            !outsideClassPath,
            "Staging ortamında teacher kapsamı dışında sınıf bulunamadı.",
          );

          if (
            !outsideClassPath
          ) {
            return;
          }

          await openAndWait(
            teacherPage,
            `${outsideClassPath}/yil-sonu-raporu`,
          );

          await expect(
            teacherPage,
          ).toHaveURL(
            /\/yetkisiz(?:[/?#]|$)/,
          );
        } finally {
          await adminContext.close();
          await teacherContext.close();
        }
      },
    );

    test(
      "rapor print modunda belge başlığını ve kompakt müfredat yapısını korur",
      async ({ page }) => {
        test.skip(
          !adminCredentials,
          "Admin E2E credential gerekli.",
        );

        if (
          !adminCredentials
        ) {
          return;
        }

        await login(
          page,
          adminCredentials,
        );

        const reportPath =
          await discoverFortyWeekReportPath(
            page,
          );

        test.skip(
          !reportPath,
          "Staging ortamında 40 haftalık müfredatı bulunan rapor bulunamadı.",
        );

        if (!reportPath) {
          return;
        }

        await openAndWait(
          page,
          reportPath,
        );

        await page.emulateMedia({
          media: "print",
        });

        /*
         * Print'e özel belge başlığı görünür olmalı.
         */
        await expect(
          page.getByText(
            "Kunst und Bildungsforum e.V. · KUBIFO",
            {
              exact: true,
            },
          ).first(),
        ).toBeVisible();

        await expect(
          page.getByText(
            /Sınıf Yıl Sonu Raporu|Jahresbericht der Klasse/i,
          ).first(),
        ).toBeVisible();

        /*
         * Ekrandaki interaktif 40 hafta butonları
         * print modunda basılmamalı.
         */
        const visibleWeekButtons =
          page.locator(
            'button[aria-label*="Hafta"], button[aria-label*="Woche"]',
          );

        await expect(
          visibleWeekButtons,
        ).toHaveCount(40);

        for (
          const button of
            await visibleWeekButtons.all()
        ) {
          await expect(
            button,
          ).toBeHidden();
        }

        /*
         * Rapor başlıkları print medyada hâlâ mevcut.
         */
        await expect(
          page.getByRole(
            "heading",
            {
              name:
                /40 Haftalık Müfredat Haritası|40-Wochen-Lehrplan/i,
            },
          ),
        ).toBeVisible();

        await expect(
          page.getByRole(
            "heading",
            {
              name:
                /Öğrenci Bazlı Yoklama Özeti|Anwesenheit nach Schüler/i,
            },
          ),
        ).toBeVisible();
      },
    );
  },
);