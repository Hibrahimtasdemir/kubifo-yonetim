import { randomUUID } from "node:crypto";
import {
  expect,
  test,
  type Browser,
  type Page,
} from "@playwright/test";

type Role = "admin" | "teacher";

type Credentials = {
  email: string;
  password: string;
};

const adminCredentials =
  getCredentials("admin");

const teacherCredentials =
  getCredentials("teacher");

const temporaryResourceTitle =
  `E2E RESOURCE – ${randomUUID().slice(0, 8)}`;

let assignedLessonPreparationPath:
  | string
  | null = null;

let temporaryResourceId:
  | string
  | null = null;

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

  if (!email || !password) {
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
  await page.goto("/giris");

  await page
    .locator('input[type="email"]')
    .fill(credentials.email);

  await page
    .locator('input[type="password"]')
    .fill(credentials.password);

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
  await page.goto(route, {
    waitUntil:
      "domcontentloaded",
  });

  await waitForAppReady(page);
}

async function collectLinkPaths(
  page: Page,
) {
  const hrefs = await page
    .locator("a[href]")
    .evaluateAll((links) =>
      links
        .map((link) =>
          link.getAttribute("href"),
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
      hrefs.map((href) => {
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
      }),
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

function getClassId(
  classPath: string,
) {
  const match =
    classPath.match(
      /^\/siniflar\/([0-9a-f-]+)$/i,
    );

  return match?.[1] ?? null;
}

function getWeekIdFromLessonPath(
  lessonPath: string,
) {
  const match =
    lessonPath.match(
      /^\/siniflar\/[0-9a-f-]+\/mufredat\/([0-9a-f-]+)\/ders-hazirligi$/i,
    );

  return match?.[1] ?? null;
}

async function discoverAssignedLessonPreparationPath(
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
    const classPath
    of classPaths
  ) {
    const curriculumPath =
      `${classPath}/mufredat`;

    await openAndWait(
      page,
      curriculumPath,
    );

    if (
      /\/yetkisiz(?:[/?#]|$)/.test(
        page.url(),
      )
    ) {
      continue;
    }

    const lessonHref =
      await page
        .locator(
          'a[href*="/mufredat/"][href$="/ders-hazirligi"]',
        )
        .first()
        .getAttribute("href");

    if (
      lessonHref &&
      /^\/siniflar\/[0-9a-f-]+\/mufredat\/[0-9a-f-]+\/ders-hazirligi$/i.test(
        lessonHref,
      )
    ) {
      return lessonHref;
    }
  }

  return null;
}

async function discoverOutsideClassId(
  browser: Browser,
) {
  if (
    !adminCredentials ||
    !teacherCredentials
  ) {
    return null;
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

    const teacherPage =
      await teacherContext.newPage();

    await login(
      teacherPage,
      teacherCredentials,
    );

    await openAndWait(
      teacherPage,
      "/siniflar",
    );

    const teacherClassPaths =
      getClassDetailPaths(
        await collectLinkPaths(
          teacherPage,
        ),
      );

    const teacherClassSet =
      new Set(
        teacherClassPaths,
      );

    const outsideClassPath =
      adminClassPaths.find(
        (path) =>
          !teacherClassSet.has(
            path,
          ),
      );

    if (!outsideClassPath) {
      return null;
    }

    return getClassId(
      outsideClassPath,
    );
  } finally {
    await adminContext.close();
    await teacherContext.close();
  }
}

test.describe(
  "öğretmen kaynak akışı güvenliği",
  () => {
    test.describe.configure({
      mode: "serial",
    });

    test(
      "öğretmen kendi kaynağını oluşturup atanmış sınıfına bağlayabilir",
      async ({ page }) => {
        test.skip(
          !teacherCredentials,
          "Teacher E2E credential tanımlı değil.",
        );

        if (!teacherCredentials) {
          return;
        }

        await login(
          page,
          teacherCredentials,
        );

        assignedLessonPreparationPath =
          await discoverAssignedLessonPreparationPath(
            page,
          );

        test.skip(
          !assignedLessonPreparationPath,
          "Teacher hesabında kullanılabilir ders hazırlığı haftası bulunamadı.",
        );

        if (
          !assignedLessonPreparationPath
        ) {
          return;
        }

        await openAndWait(
          page,
          assignedLessonPreparationPath,
        );

        const createResourceLink =
          page.locator(
            'a[href^="/kaynaklar"][href*="create=1"][href*="returnTo="]',
          );

        await expect(
          createResourceLink,
        ).toBeVisible();

        await createResourceLink.click();

        await expect(
          page,
        ).toHaveURL(
          /\/kaynaklar(?:[/?#]|$)/,
        );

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
              name: /Bağlantı|Link/i,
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
            "Playwright öğretmen kaynak akışı testi.",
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
            "E2E kullanım notu",
          );

        await form
          .locator(
            'input[name="tags"]',
          )
          .fill(
            "e2e, güvenlik",
          );

        await form
          .locator(
            'button[type="submit"]',
          )
          .click();

        await page.waitForURL(
          (url) =>
            url.pathname ===
              assignedLessonPreparationPath &&
            url.searchParams.get(
              "resourceStatus",
            ) === "created",
          {
            timeout: 15_000,
          },
        );

        const currentUrl =
          new URL(
            page.url(),
          );

        temporaryResourceId =
          currentUrl.searchParams.get(
            "selectedResourceId",
          );

        expect(
          temporaryResourceId,
        ).toBeTruthy();

        if (
          !temporaryResourceId
        ) {
          return;
        }

        const resourceSelect =
          page.locator(
            '#class-library-resources select[name="educationResourceId"]',
          );

        await expect(
          resourceSelect,
        ).toHaveValue(
          temporaryResourceId,
        );

        const addForm =
          resourceSelect.locator(
            "xpath=ancestor::form",
          );

        await expect(
          addForm.locator(
            'select[name="subjectArea"]',
          ),
        ).toHaveValue(
          "ahlak",
        );

        await addForm
          .locator(
            'textarea[name="usageNote"]',
          )
          .fill(
            "E2E sınıf kullanım notu",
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
              assignedLessonPreparationPath &&
            url.searchParams.get(
              "resourceStatus",
            ) === "linked",
          {
            timeout: 15_000,
          },
        );

        const linkedCard =
          page
            .locator(
              "#class-library-resources article",
            )
            .filter({
              hasText:
                temporaryResourceTitle,
            });

        await expect(
          linkedCard,
        ).toBeVisible();

        await expect(
          linkedCard.getByRole(
            "button",
            {
              name:
                /Düzenle|Bearbeiten/i,
            },
          ),
        ).toBeVisible();

        await expect(
          linkedCard.locator(
            'select[name="subjectArea"]',
          ),
        ).toHaveCount(0);

        await linkedCard
          .getByRole(
            "button",
            {
              name:
                /Bağlantıyı Kaldır|Zuordnung entfernen/i,
            },
          )
          .click();

        await page.waitForURL(
          (url) =>
            url.pathname ===
              assignedLessonPreparationPath &&
            url.searchParams.get(
              "resourceStatus",
            ) === "removed",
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
        ).toHaveCount(0);
      },
    );

    test(
      "öğretmen başka sınıfın classId değerini manipüle ederek kaynak bağlayamaz",
      async ({
        browser,
        page,
      }) => {
        test.skip(
          !teacherCredentials ||
            !adminCredentials,
          "Admin ve teacher E2E credential gerekli.",
        );

        test.skip(
          !assignedLessonPreparationPath ||
            !temporaryResourceId,
          "Önce kaynak oluşturma testi başarıyla tamamlanmalı.",
        );

        if (
          !teacherCredentials ||
          !assignedLessonPreparationPath ||
          !temporaryResourceId
        ) {
          return;
        }

        const outsideClassId =
          await discoverOutsideClassId(
            browser,
          );

        test.skip(
          !outsideClassId,
          "Teacher dışında kalan aktif sınıf bulunamadı.",
        );

        if (!outsideClassId) {
          return;
        }

        const weekId =
          getWeekIdFromLessonPath(
            assignedLessonPreparationPath,
          );

        expect(
          weekId,
        ).toBeTruthy();

        if (!weekId) {
          return;
        }

        await login(
          page,
          teacherCredentials,
        );

        await openAndWait(
          page,
          `/siniflar/${outsideClassId}/mufredat/${weekId}/ders-hazirligi`,
        );

        await expect(
          page,
        ).toHaveURL(
          /\/yetkisiz(?:[/?#]|$)/,
        );

        await openAndWait(
          page,
          assignedLessonPreparationPath,
        );

        const resourceSelect =
          page.locator(
            '#class-library-resources select[name="educationResourceId"]',
          );

        await expect(
          resourceSelect,
        ).toBeVisible();

        await resourceSelect.selectOption(
          temporaryResourceId,
        );

        const addForm =
          resourceSelect.locator(
            "xpath=ancestor::form",
          );

        const classIdInput =
          addForm.locator(
            'input[name="classId"]',
          );

        await classIdInput.evaluate(
          (
            element,
            manipulatedClassId,
          ) => {
            (
              element as HTMLInputElement
            ).value =
              manipulatedClassId;
          },
          outsideClassId,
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

        await expect(
          page,
        ).toHaveURL(
          /\/yetkisiz(?:[/?#]|$)/,
          {
            timeout: 15_000,
          },
        );
      },
    );

    test(
      "dış returnTo adresi kabul edilmez",
      async ({ page }) => {
        test.skip(
          !teacherCredentials,
          "Teacher E2E credential tanımlı değil.",
        );

        if (!teacherCredentials) {
          return;
        }

        await login(
          page,
          teacherCredentials,
        );

        const maliciousReturnTo =
          "https://example.com/test";

        await openAndWait(
          page,
          `/kaynaklar?scope=mine&create=1&returnTo=${encodeURIComponent(
            maliciousReturnTo,
          )}`,
        );

        await expect(
          page,
        ).toHaveURL(
          /\/kaynaklar(?:[/?#]|$)/,
        );

        await expect(
          page.getByRole(
            "dialog",
          ),
        ).toBeVisible();

        await expect(
          page.locator(
            'input[type="hidden"][name="returnTo"]',
          ),
        ).toHaveCount(0);

        expect(
          new URL(
            page.url(),
          ).origin,
        ).not.toBe(
          "https://example.com",
        );
      },
    );

    test.afterAll(
      async ({ browser }) => {
        if (
          !teacherCredentials ||
          !temporaryResourceTitle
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
            teacherCredentials,
          );

          await openAndWait(
            page,
            `/kaynaklar?scope=mine&q=${encodeURIComponent(
              temporaryResourceTitle,
            )}`,
          );

          const resourceCard =
            page
              .locator("article")
              .filter({
                hasText:
                  temporaryResourceTitle,
              })
              .first();

          if (
            (await resourceCard.count()) ===
            0
          ) {
            return;
          }

          page.once(
            "dialog",
            async (dialog) => {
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
          ).toHaveCount(0, {
            timeout: 15_000,
          });
        } finally {
          await context.close();
        }
      },
    );
  },
);