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

type UsageContext = {
  classId: string;
  weekId: string;
  weekNumber: number;
  programId: string;
};

const adminCredentials =
  getCredentials("admin");

const teacherCredentials =
  getCredentials("teacher");

const testToken =
  randomUUID().slice(0, 8);

const temporaryResourceTitle =
  `E2E USAGE – ${testToken}`;

const temporaryTag =
  `phase3b-${testToken}`;

let outsideLessonPreparationPath:
  string | null = null;

let usageContext:
  UsageContext | null = null;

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

async function discoverOutsideLessonPreparationPath(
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

      const weekControl =
        adminPage
          .locator(
            'button[aria-controls^="week-content-"]',
          )
          .first();

      if (
        (await weekControl.count()) ===
        0
      ) {
        continue;
      }

      const control =
        await weekControl.getAttribute(
          "aria-controls",
        );

      if (!control) {
        continue;
      }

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

      return (
        `/siniflar/${classId}` +
        `/mufredat/${weekId}` +
        `/ders-hazirligi`
      );
    }

    return null;
  } finally {
    await adminContext.close();
    await teacherContext.close();
  }
}

async function resolveUsageContext(
  page: Page,
  lessonPreparationPath: string,
): Promise<UsageContext | null> {
  const match =
    lessonPreparationPath.match(
      /^\/siniflar\/([0-9a-f-]+)\/mufredat\/([0-9a-f-]+)\/ders-hazirligi$/i,
    );

  if (!match) {
    return null;
  }

  const classId =
    match[1];

  const weekId =
    match[2];

  await openAndWait(
    page,
    `/siniflar/${classId}/mufredat`,
  );

  const weekButton =
    page.locator(
      `button[aria-controls="week-content-${weekId}"]`,
    );

  await expect(
    weekButton,
  ).toBeVisible();

  const ariaLabel =
    await weekButton.getAttribute(
      "aria-label",
    );

  const weekNumberMatch =
    ariaLabel?.match(
      /\d{1,2}/,
    );

  const weekNumber =
    weekNumberMatch
      ? Number(
          weekNumberMatch[0],
        )
      : Number.NaN;

  if (
    !Number.isInteger(
      weekNumber,
    ) ||
    weekNumber < 1 ||
    weekNumber > 40
  ) {
    return null;
  }

  const hrefs =
    await page
      .locator(
        'a[href^="/mufredat/"]',
      )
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

  const programHref =
    hrefs.find(
      (href) =>
        /^\/mufredat\/[0-9a-f-]{36}$/i.test(
          new URL(
            href,
            "http://localhost",
          ).pathname,
        ),
    );

  if (!programHref) {
    return null;
  }

  const programMatch =
    new URL(
      programHref,
      "http://localhost",
    ).pathname.match(
      /^\/mufredat\/([0-9a-f-]{36})$/i,
    );

  const programId =
    programMatch?.[1] ??
    null;

  if (!programId) {
    return null;
  }

  return {
    classId,
    weekId,
    weekNumber,
    programId,
  };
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
      `e2e, ${temporaryTag}`,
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

async function linkResourceToGlobalWeek(
  page: Page,
  context: UsageContext,
) {
  const mappingPath =
    `/mufredat/${context.programId}/kaynaklar`;

  await openAndWait(
    page,
    `${mappingPath}?week=${context.weekId}`,
  );

  const resourceSelect =
    page.locator(
      'select[name="educationResourceId"]',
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

  const subjectSelect =
    addForm.locator(
      'select[name="subjectArea"]',
    );

  if (
    (await subjectSelect.count()) >
    0
  ) {
    await subjectSelect.selectOption(
      "general",
    );
  }

  await addForm
    .locator(
      'textarea[name="usageNote"]',
    )
    .fill(
      "E2E global kullanım testi.",
    );

  await addForm
    .getByRole(
      "button",
      {
        name:
          /Haftaya Ekle|Zur Woche hinzufügen/i,
      },
    )
    .click();

  await page.waitForURL(
    (url) =>
      url.pathname ===
        mappingPath &&
      url.searchParams.get(
        "week",
      ) === context.weekId &&
      url.searchParams.get(
        "status",
      ) === "linked",
    {
      timeout: 15_000,
    },
  );

  await expect(
    page
      .locator("article")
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

async function openResourceByTag(
  page: Page,
) {
  await openAndWait(
    page,
    `/kaynaklar?q=${encodeURIComponent(
      temporaryTag,
    )}`,
  );

  const resourceCard =
    getResourceCard(
      page,
    );

  await expect(
    resourceCard,
  ).toBeVisible({
    timeout: 15_000,
  });

  return resourceCard;
}

async function openUsageDialog(
  resourceCard:
    ReturnType<
      typeof getResourceCard
    >,
  page: Page,
) {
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

  return usageDialog;
}

test.describe(
  "kaynak kütüphanesi kullanım ve keşif görünürlüğü",
  () => {
    test.describe.configure({
      mode: "serial",
      timeout: 90_000,
    });

    test(
      "admin tag ile kaynağı bulur ve kullanım yerlerine güvenli deep-link ile gider",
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

        outsideLessonPreparationPath =
          await discoverOutsideLessonPreparationPath(
            browser,
          );

        test.skip(
          !outsideLessonPreparationPath,
          "Teacher kapsamı dışında ders hazırlığı haftası bulunamadı.",
        );

        if (
          !outsideLessonPreparationPath
        ) {
          return;
        }

        await login(
          page,
          adminCredentials,
        );

        usageContext =
          await resolveUsageContext(
            page,
            outsideLessonPreparationPath,
          );

        expect(
          usageContext,
        ).not.toBeNull();

        if (!usageContext) {
          return;
        }

        await createCentralResource(
          page,
        );

        await linkResourceToLesson(
          page,
          outsideLessonPreparationPath,
        );

        await linkResourceToGlobalWeek(
          page,
          usageContext,
        );

        /*
         * Başlık, açıklama ve kullanım notunda temporaryTag yok.
         * Kaynağın yalnızca tag üzerinden bulunması Phase 3B
         * tag search davranışını doğrular.
         */
        let resourceCard =
          await openResourceByTag(
            page,
          );

        await expect(
          resourceCard,
        ).toContainText(
          temporaryResourceTitle,
        );

        await expect(
          resourceCard,
        ).toContainText(
          new RegExp(
            `#${temporaryTag}`,
            "i",
          ),
        );

        await expect(
          resourceCard,
        ).toContainText(
          /2\s+(?:yerde kullanılıyor|Verwendungen)/i,
        );

        await resourceCard.scrollIntoViewIfNeeded();

        const beforeHeight =
          await resourceCard.evaluate(
            (element) =>
              element.getBoundingClientRect()
                .height,
          );

        let usageDialog =
          await openUsageDialog(
            resourceCard,
            page,
          );

        const articles =
          usageDialog.locator(
            "article",
          );

        await expect(
          articles,
        ).toHaveCount(2);

        const locationTexts =
          await articles.allInnerTexts();

        expect(
          new Set(
            locationTexts,
          ).size,
        ).toBe(2);

        const globalIndex =
          locationTexts.findIndex(
            (text) =>
              /KUBIFO Müfredat Önerisi|KUBIFO-Lehrplanempfehlung/i.test(
                text,
              ),
          );

        expect(
          globalIndex,
        ).toBeGreaterThanOrEqual(
          0,
        );

        const classIndex =
          locationTexts.findIndex(
            (
              _text,
              index,
            ) =>
              index !==
              globalIndex,
          );

        expect(
          classIndex,
        ).toBeGreaterThanOrEqual(
          0,
        );

        const globalArticle =
          articles.nth(
            globalIndex,
          );

        const classArticle =
          articles.nth(
            classIndex,
          );

        const globalLink =
          globalArticle.getByRole(
            "link",
            {
              name:
                /Kullanım yerine git|Zur Verwendung/i,
            },
          );

        const classLink =
          classArticle.getByRole(
            "link",
            {
              name:
                /Kullanım yerine git|Zur Verwendung/i,
            },
          );

        await expect(
          globalLink,
        ).toHaveCount(1);

        await expect(
          classLink,
        ).toHaveCount(1);

        const expectedGlobalHref =
          `/mufredat/${usageContext.programId}` +
          `?week=${usageContext.weekNumber}` +
          `#curriculum-week-${usageContext.weekNumber}`;

        const expectedClassHref =
          `/siniflar/${usageContext.classId}` +
          `/mufredat?week=${usageContext.weekNumber}` +
          `#week-${usageContext.weekNumber}`;

        await expect(
          globalLink,
        ).toHaveAttribute(
          "href",
          expectedGlobalHref,
        );

        await expect(
          classLink,
        ).toHaveAttribute(
          "href",
          expectedClassHref,
        );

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

        /*
         * Sınıf deep-link:
         * doğru sınıf + doğru hafta query + doğru accordion açık.
         */
        await classLink.click();

        await page.waitForURL(
          (url) =>
            url.pathname ===
              `/siniflar/${usageContext?.classId}/mufredat` &&
            url.searchParams.get(
              "week",
            ) === String(
              usageContext?.weekNumber,
            ),
          {
            timeout: 15_000,
          },
        );

        await expect(
          page.locator(
            `button[aria-controls="week-content-${usageContext.weekId}"]`,
          ),
        ).toHaveAttribute(
          "aria-expanded",
          "true",
        );

        /*
         * Tag aramasıyla yeniden resource'a dön.
         */
        resourceCard =
          await openResourceByTag(
            page,
          );

        usageDialog =
          await openUsageDialog(
            resourceCard,
            page,
          );

        const reopenedArticles =
          usageDialog.locator(
            "article",
          );

        const reopenedTexts =
          await reopenedArticles.allInnerTexts();

        const reopenedGlobalIndex =
          reopenedTexts.findIndex(
            (text) =>
              /KUBIFO Müfredat Önerisi|KUBIFO-Lehrplanempfehlung/i.test(
                text,
              ),
          );

        expect(
          reopenedGlobalIndex,
        ).toBeGreaterThanOrEqual(
          0,
        );

        const reopenedGlobalLink =
          reopenedArticles
            .nth(
              reopenedGlobalIndex,
            )
            .getByRole(
              "link",
              {
                name:
                  /Kullanım yerine git|Zur Verwendung/i,
              },
            );

        /*
         * Global deep-link:
         * admin ana müfredat ekranına gider,
         * doğru hafta query ile açılır.
         */
        await reopenedGlobalLink.click();

        await page.waitForURL(
          (url) =>
            url.pathname ===
              `/mufredat/${usageContext?.programId}` &&
            url.searchParams.get(
              "week",
            ) === String(
              usageContext?.weekNumber,
            ),
          {
            timeout: 15_000,
          },
        );

        await expect(
          page.locator(
            `button[aria-controls="curriculum-week-content-${usageContext.weekId}"]`,
          ),
        ).toHaveAttribute(
          "aria-expanded",
          "true",
        );
      },
    );

    test(
      "öğretmen global kullanımı görür fakat yetki dışı sınıfı ve admin deep-linkini göremez",
      async ({ page }) => {
        test.skip(
          !teacherCredentials,
          "Teacher E2E credential gerekli.",
        );

        test.skip(
          !usageContext ||
            !outsideLessonPreparationPath,
          "Önce admin regression testi başarıyla tamamlanmalı.",
        );

        if (
          !teacherCredentials ||
          !usageContext ||
          !outsideLessonPreparationPath
        ) {
          return;
        }

        await login(
          page,
          teacherCredentials,
        );

        const resourceCard =
          await openResourceByTag(
            page,
          );

        /*
         * Admin iki kullanım görüyordu:
         *
         * 1 global
         * 1 teacher kapsamı dışındaki sınıf
         *
         * Teacher yalnız global kullanımı görmelidir.
         */
        await expect(
          resourceCard,
        ).toContainText(
          /1\s+(?:yerde kullanılıyor|Verwendung)/i,
        );

        await expect(
          resourceCard,
        ).not.toContainText(
          /2\s+(?:yerde kullanılıyor|Verwendungen)/i,
        );

        const usageDialog =
          await openUsageDialog(
            resourceCard,
            page,
          );

        const articles =
          usageDialog.locator(
            "article",
          );

        await expect(
          articles,
        ).toHaveCount(1);

        await expect(
          articles.first(),
        ).toContainText(
          /KUBIFO Müfredat Önerisi|KUBIFO-Lehrplanempfehlung/i,
        );

        /*
         * Global kullanım bilgisi teacher'a görünür,
         * fakat /mufredat/[id] admin-only olduğu için
         * deep-link sunulmaz.
         */
        await expect(
          usageDialog.getByRole(
            "link",
            {
              name:
                /Kullanım yerine git|Zur Verwendung/i,
            },
          ),
        ).toHaveCount(0);

        /*
         * Yetki dışındaki sınıf kullanımı metadata olarak
         * dahi teacher'a sızmamalıdır.
         */
        await expect(
          usageDialog,
        ).not.toContainText(
          new RegExp(
            usageContext.classId,
            "i",
          ),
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