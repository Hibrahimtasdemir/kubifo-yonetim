import { randomUUID } from "node:crypto";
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

const temporaryResourceTitle =
  `E2E USAGE – ${randomUUID().slice(0, 8)}`;

let outsideLessonPreparationPaths:
  string[] = [];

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
      /^\/siniflar\/[0-9a-f-]+$/i.test(
        path,
      ),
  );
}

async function discoverOutsideLessonPreparationPaths(
  browser: Browser,
) {
  if (
    !adminCredentials ||
    !teacherCredentials
  ) {
    return [];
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

    const discoveredLessonPaths: string[] =
      [];

    for (
      const classPath
      of adminClassPaths
    ) {
      const classIdMatch =
        classPath.match(
          /^\/siniflar\/([0-9a-f-]+)$/i,
        );

      const classId =
        classIdMatch?.[1] ??
        null;

      if (!classId) {
        continue;
      }

      /*
       * Öğretmenin gerçekten bu sınıfa erişimi var mı?
       *
       * /siniflar listesindeki görünürlük burada yeterli kriter değil.
       * Gerçek authorization davranışını kontrol ediyoruz.
       */
      await openAndWait(
        teacherPage,
        `${classPath}/mufredat`,
      );

      const teacherIsUnauthorized =
        /\/yetkisiz(?:[/?#]|$)/.test(
          teacherPage.url(),
        );

      if (
        !teacherIsUnauthorized
      ) {
        continue;
      }

      /*
       * Bu sınıf teacher kapsamı dışında.
       * Admin ile müfredatı aç.
       */
      await openAndWait(
        adminPage,
        `${classPath}/mufredat`,
      );

      if (
        /\/(?:yetkisiz|404)(?:[/?#]|$)/.test(
          adminPage.url(),
        )
      ) {
        continue;
      }

      /*
       * Accordion bütün hafta başlıklarını DOM'da render ediyor.
       *
       * Her hafta başlığında:
       *
       * aria-controls="week-content-<weekId>"
       *
       * bulunuyor. Böylece haftayı açmaya gerek kalmadan
       * week UUID'lerini güvenilir şekilde çıkarabiliriz.
       */
      const weekControls =
        await adminPage
          .locator(
            'button[aria-controls^="week-content-"]',
          )
          .evaluateAll(
            (buttons) =>
              buttons
                .map((button) =>
                  button.getAttribute(
                    "aria-controls",
                  ),
                )
                .filter(
                  (
                    value,
                  ): value is string =>
                    Boolean(value),
                ),
          );

      for (
        const control
        of weekControls
      ) {
        const weekId =
          control.replace(
            "week-content-",
            "",
          );

        if (
          !/^[0-9a-f-]{36}$/i.test(
            weekId,
          )
        ) {
          continue;
        }

        const lessonPath =
          `/siniflar/${classId}/mufredat/${weekId}/ders-hazirligi`;

        if (
          !discoveredLessonPaths.includes(
            lessonPath,
          )
        ) {
          discoveredLessonPaths.push(
            lessonPath,
          );
        }

        if (
          discoveredLessonPaths.length >=
          2
        ) {
          return discoveredLessonPaths.slice(
            0,
            2,
          );
        }
      }
    }

    return discoveredLessonPaths;
  } finally {
    await adminContext.close();
    await teacherContext.close();
  }
}

async function createCentralResource(
  page: Page,
) {
  await openAndWait(
    page,
    "/kaynaklar",
  );

  await page
    .getByRole(
      "button",
      {
        name:
          /Kaynak Ekle|Material hinzufügen/i,
      },
    )
    .click();

  const dialog =
    page.getByRole(
      "dialog",
    );

  await expect(
    dialog,
  ).toBeVisible();

  await dialog
    .getByRole(
      "button",
      {
        name:
          /Bağlantı|Link/i,
      },
    )
    .click();

  const form =
    dialog.locator(
      "form",
    );

  await form
    .locator(
      'input[name="title"]',
    )
    .fill(
      temporaryResourceTitle,
    );

  await form
    .locator(
      'textarea[name="description"]',
    )
    .fill(
      "Playwright kaynak kullanım regression testi.",
    );

  await form
    .locator(
      'select[name="subjectArea"]',
    )
    .selectOption(
      "ahlak",
    );

  await form
    .locator(
      'select[name="resourceCategory"]',
    )
    .selectOption(
      "game",
    );

  await form
    .locator(
      'input[name="ageMin"]',
    )
    .fill("11");

  await form
    .locator(
      'input[name="ageMax"]',
    )
    .fill("11");

  await form
    .locator(
      'input[name="externalUrl"]',
    )
    .fill(
      "https://www.kubifo.de/",
    );

  await form
    .locator(
      'textarea[name="usageNote"]',
    )
    .fill(
      "E2E kullanım görünürlüğü testi.",
    );

  await form
    .locator(
      'input[name="tags"]',
    )
    .fill(
      "e2e, usage",
    );

  await form
  .locator(
    'button[type="submit"]',
  )
  .click();

await expect
  .poll(
    async () => {
      if (
        !(await dialog.isVisible())
      ) {
        return "closed";
      }

      const bodyText =
        await page
          .locator("body")
          .innerText();

      const errorMatch =
        bodyText.match(
          /İşlem tamamlanamadı\s*\(([^)]+)\)|Vorgang konnte nicht abgeschlossen werden\s*\(([^)]+)\)/i,
        );

      if (errorMatch) {
        return `error:${
          errorMatch[1] ??
          errorMatch[2]
        }`;
      }

      return "waiting";
    },
    {
      timeout: 15_000,
      message:
        "Kaynak oluşturma modalı kapanmadı ve tanımlı hata mesajı bulunamadı.",
    },
  )
  .toBe("closed");

await expect(
  page
    .locator("article")
    .filter({
      hasText:
        temporaryResourceTitle,
    }),
).toBeVisible({
  timeout: 15_000,
});
}

async function linkResourceToLesson(
  page: Page,
  lessonPreparationPath: string,
) {
  await openAndWait(
    page,
    lessonPreparationPath,
  );

  await expect(
    page,
  ).not.toHaveURL(
    /\/yetkisiz(?:[/?#]|$)/,
  );

  const resourceSelect =
    page.locator(
      '#class-library-resources select[name="educationResourceId"]',
    );

  await expect(
    resourceSelect,
  ).toBeVisible();

  const resourceOption =
    resourceSelect
      .locator("option")
      .filter({
        hasText:
          temporaryResourceTitle,
      });

  await expect(
    resourceOption,
  ).toHaveCount(1);

  const resourceId =
    await resourceOption.getAttribute(
      "value",
    );

  expect(
    resourceId,
  ).toBeTruthy();

  if (!resourceId) {
    return;
  }

  await resourceSelect.selectOption(
    resourceId,
  );

  const addForm =
    resourceSelect.locator(
      "xpath=ancestor::form",
    );

  await addForm
    .locator(
      'textarea[name="usageNote"]',
    )
    .fill(
      "E2E sınıf kullanım testi.",
    );

  await addForm
    .getByRole(
      "button",
      {
        name:
          /Sınıfa Ekle|Zur Klasse hinzufügen/i,
      },
    )
    .click();

  await page.waitForURL(
    (url) =>
      url.pathname ===
        lessonPreparationPath &&
      url.searchParams.get(
        "resourceStatus",
      ) === "linked",
    {
      timeout: 15_000,
    },
  );

  await expect(
    page
      .locator(
        "#class-library-resources article",
      )
      .filter({
        hasText:
          temporaryResourceTitle,
      }),
  ).toBeVisible();
}

function getResourceCard(
  page: Page,
) {
  return page
    .locator("article")
    .filter({
      hasText:
        temporaryResourceTitle,
    })
    .first();
}

test.describe(
  "kaynak kütüphanesi kullanım görünürlüğü",
  () => {
    test.describe.configure({
      mode: "serial",
      timeout: 90_000,
    });

    test(
      "admin aynı kaynağın birden fazla kullanım yerini modal içinde görebilir",
      async ({
        browser,
        page,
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

        outsideLessonPreparationPaths =
          await discoverOutsideLessonPreparationPaths(
            browser,
          );

        test.skip(
          outsideLessonPreparationPaths.length <
            2,
          "Teacher kapsamı dışında en az iki ders hazırlığı haftası bulunamadı.",
        );

        if (
          outsideLessonPreparationPaths.length <
          2
        ) {
          return;
        }

        await login(
          page,
          adminCredentials,
        );

        await createCentralResource(
          page,
        );

        for (
          const lessonPath
          of outsideLessonPreparationPaths
        ) {
          await linkResourceToLesson(
            page,
            lessonPath,
          );
        }

        await openAndWait(
          page,
          `/kaynaklar?q=${encodeURIComponent(
            temporaryResourceTitle,
          )}`,
        );

        const resourceCard =
          getResourceCard(
            page,
          );

        await expect(
          resourceCard,
        ).toBeVisible();

        await expect(
          resourceCard,
        ).toContainText(
          /2\s+yerde kullanılıyor/i,
        );

        await resourceCard.scrollIntoViewIfNeeded();

const beforeHeight =
  await resourceCard.evaluate(
    (element) =>
      element.getBoundingClientRect()
        .height,
  );

await resourceCard
  .getByRole(
    "button",
    {
      name:
        /Nerede kullanılıyor\?|Wo wird es verwendet\?/i,
    },
  )
  .click();

const usageDialog =
  page.getByRole(
    "dialog",
    {
      name:
        /Kaynak kullanım yerleri|Verwendung des Materials/i,
    },
  );

await expect(
  usageDialog,
).toBeVisible();

await expect(
  usageDialog.locator(
    "article",
  ),
).toHaveCount(2);

const locationTexts =
  await usageDialog
    .locator("article")
    .allInnerTexts();

expect(
  new Set(
    locationTexts,
  ).size,
).toBe(2);

const afterHeight =
  await resourceCard.evaluate(
    (element) =>
      element.getBoundingClientRect()
        .height,
  );

expect(
  Math.abs(
    afterHeight -
      beforeHeight,
  ),
).toBeLessThan(1);

        await usageDialog
          .getByRole(
            "button",
            {
              name:
                /Kapat|Schließen/i,
            },
          )
          .last()
          .click();

        await expect(
          usageDialog,
        ).toBeHidden();
      },
    );

    test(
      "öğretmen yetkisi dışındaki sınıf kullanımlarını göremez",
      async ({ page }) => {
        test.skip(
          !teacherCredentials,
          "Teacher E2E credential gerekli.",
        );

        test.skip(
          outsideLessonPreparationPaths.length <
            2,
          "Önce admin kullanım testi başarıyla tamamlanmalı.",
        );

        if (
          !teacherCredentials ||
          outsideLessonPreparationPaths.length <
            2
        ) {
          return;
        }

        await login(
          page,
          teacherCredentials,
        );

        await openAndWait(
          page,
          `/kaynaklar?q=${encodeURIComponent(
            temporaryResourceTitle,
          )}`,
        );

        const resourceCard =
          getResourceCard(
            page,
          );

        await expect(
          resourceCard,
        ).toBeVisible();

        /*
         * Kaynak merkezi olduğu için öğretmen kaynağın kendisini görebilir.
         * Ancak kullanım bağlantıları yalnız öğretmenin atanmış olduğu
         * sınıflarla sınırlandırılır.
         *
         * Test kaynağı özellikle teacher kapsamı dışındaki sınıfa
         * bağlandığı için burada kullanım detayı sızmamalıdır.
         */
        await expect(
          resourceCard,
        ).toContainText(
          /Henüz hiçbir yerde kullanılmıyor|Wird derzeit noch nirgendwo verwendet/i,
        );

        await expect(
          resourceCard.getByRole(
            "button",
            {
              name:
                /Nerede kullanılıyor\?|Wo wird es verwendet\?/i,
            },
          ),
        ).toHaveCount(0);

        await expect(
          resourceCard,
        ).not.toContainText(
          /2\s+yerde kullanılıyor/i,
        );
      },
    );

    test.afterAll(
      async ({ browser }) => {
        if (
          !adminCredentials
        ) {
          return;
        }

        const context =
          await browser.newContext();

        try {
          const page =
            await context.newPage();

          await login(
            page,
            adminCredentials,
          );

          await openAndWait(
            page,
            `/kaynaklar?q=${encodeURIComponent(
              temporaryResourceTitle,
            )}`,
          );

          const resourceCard =
            getResourceCard(
              page,
            );

          if (
            (await resourceCard.count()) ===
            0
          ) {
            return;
          }

          page.once(
            "dialog",
            async (
              dialog,
            ) => {
              await dialog.accept();
            },
          );

          await resourceCard
            .getByRole(
              "button",
              {
                name:
                  /Sil|Löschen/i,
              },
            )
            .click();

          await expect(
            resourceCard,
          ).toHaveCount(
            0,
            {
              timeout:
                15_000,
            },
          );
        } finally {
          await context.close();
        }
      },
    );
  },
);