import {
  expect,
  test,
  type Page,
  type Request,
  type BrowserContext,
} from "@playwright/test";

import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";

type Role =
  | "admin"
  | "teacher"
  | "guardian"
  | "student";

type ActionKind =
  | "preview"
  | "import";

type CapturedAction = {
  url: string;
  headers: Record<string, string>;
  body: Buffer;
};

const BANK_PATH = "/banka-aktarim";

const RUN_RUNTIME_TESTS =
  process.env.E2E_RUN_BANK_ACTIONS === "1";

test.use({
  trace: "off",
  screenshot: "off",
  video: "off",
});

async function login(
  page: Page,
  role: Role
) {
  const prefix = `E2E_${role.toUpperCase()}`;

  const email =
    process.env[`${prefix}_EMAIL`];

  const password =
    process.env[`${prefix}_PASSWORD`];

  if (!email || !password) {
    throw new Error(
      `Missing E2E credentials for ${role}`
    );
  }

  await page.goto("/giris");

  await page
    .locator('input[type="email"]')
    .fill(email);

  await page
    .locator('input[type="password"]')
    .fill(password);

  await Promise.all([
    page.waitForURL(
      (url) => !url.pathname.endsWith("/giris"),
      { timeout: 15000 },
    ),
    page.locator('button[type="submit"]').click(),
  ]);
}

function captureAction(
  request: Request
): CapturedAction {
  const originalHeaders = request.headers();

  const actionId =
    originalHeaders["next-action"];

  const contentType =
    originalHeaders["content-type"];

  const body =
    request.postDataBuffer();

  if (
    !actionId ||
    !contentType ||
    !contentType.includes("multipart/form-data") ||
    !body ||
    body.length === 0
  ) {
    throw new Error(
      "Invalid Server Action request."
    );
  }

  const headers: Record<string, string> = {
    "next-action": actionId,
    "content-type": contentType,
    accept: "text/x-component",
    origin: new URL(request.url()).origin,
  };

  const routerState =
    originalHeaders["next-router-state-tree"];

  if (routerState) {
    headers["next-router-state-tree"] =
      routerState;
  }

  return {
    url: request.url(),
    headers,
    body: Buffer.from(body),
  };
}

function invalidateImport(
  action: CapturedAction,
  marker: string
): CapturedAction {
  // Latin-1 preserves every original byte
  // of the captured multipart request.

  const original =
    action.body.toString("latin1");

  const confirmationPattern =
    /name="(?:[^"\r\n]+_)?confirmImport"\r\n\r\nyes\r\n/g;

  const confirmations = [
    ...original.matchAll(confirmationPattern),
  ];

  if (confirmations.length !== 1) {
    throw new Error(
      "Import confirmation safety check failed."
    );
  }

  const markerOccurrences =
    original.split(marker).length - 1;

  if (markerOccurrences !== 1) {
    throw new Error(
      "Synthetic CSV safety check failed."
    );
  }

  const modified = original
    .replace(
      confirmationPattern,
      (match) => match.replace(
        "\r\n\r\nyes\r\n",
        "\r\n\r\nno!\r\n"
      )
    )
    .replace(
      marker,
      `X${marker.slice(1)}`
    );

  const body =
    Buffer.from(modified, "latin1");

  if (
    body.equals(action.body) ||
    body.length !== action.body.length
  ) {
    throw new Error(
      "Import request invalidation failed."
    );
  }

  return {
    ...action,
    body,
  };
}

async function replay(
  context: BrowserContext,
  action: CapturedAction
) {
  return context.request.post(
    action.url,
    {
      headers: action.headers,
      data: action.body,
      maxRedirects: 0,
      timeout: 20000,
    }
  );
}

function createSyntheticCsv(
  marker: string
): Buffer {
  const csv = [
    [
      "Auftragskonto",
      "Buchungstag",
      "Valutadatum",
      "Beguenstigter/Zahlungspflichtiger",
      "Kontonummer/IBAN",
      "Verwendungszweck",
      "Betrag",
      "Waehrung",
      "Info",
    ].join(";"),

    [
      "DE36000000000000000000",
      "10.12.2026",
      "10.12.2026",
      "BANK Security Synthetic Test",
      "DE09000000000000000001",
      marker,
      "1,00",
      "EUR",
      "Umsatz gebucht",
    ].join(";"),
  ].join("\r\n");

  return Buffer.from(csv, "utf8");
}

test.describe("BANK-01C static action guards", () => {
  const actions = [
    {
      path: "app/banka-aktarim/actions.ts",
      name: "previewBankCsv",
    },
    {
      path: "app/banka-aktarim/import-actions.ts",
      name: "importBankCsv",
    },
  ];

  for (const action of actions) {
    test(`${action.name} requires bank access`, () => {
      const source = readFileSync(
        action.path,
        "utf8"
      );

      expect(source).toContain(
        '"use server"'
      );

      expect(source).toContain(
        '@/lib/bank-import/require-bank-access'
      );

      const pattern = new RegExp(
        "export\\s+async\\s+function\\s+" +
          action.name +
          "\\([\\s\\S]*?\\)" +
          "\\s*:\\s*Promise<[^>]+>" +
          "\\s*\\{\\s*" +
          "const\\s+user\\s*=\\s*" +
          "await\\s+requireBankAccess\\(\\);"
      );

      expect(source).toMatch(pattern);
    });
  }
});

test.describe("BANK-01C runtime action authorization", () => {
  test.skip(
    !RUN_RUNTIME_TESTS,
    "Enable explicit staging-only runtime tests."
  );

  test.describe.configure({
    timeout: 60000,
  });

  let previewRequest: CapturedAction;
  let importRequest: CapturedAction;

  let allowedOrigin: string;

  test.beforeAll(async ({
    browser,
    baseURL,
  }) => {
    test.setTimeout(90000);

    if (!baseURL) {
      throw new Error("Missing baseURL.");
    }

    const target = new URL(baseURL);

    if (
      target.protocol !== "http:" ||
      !["localhost", "127.0.0.1"].includes(
        target.hostname
      ) ||
      target.port !== "3000"
    ) {
      throw new Error(
        "Runtime tests require localhost:3000."
      );
    }

    allowedOrigin = target.origin;

    const context =
      await browser.newContext({
        baseURL,
      });

    try {
      const page =
        await context.newPage();

      await login(page, "admin");

      await page.goto(BANK_PATH);

      await expect(page).toHaveURL(
        /\/banka-aktarim(?:[/?#]|$)/
      );

      const marker =
        `BANK01CQA-${randomUUID()}`;

      const captures:
        Partial<Record<ActionKind, CapturedAction>> =
          {};

      let phase:
        | ActionKind
        | "blocked" =
          "preview";

      await page.route(
        "**/banka-aktarim**",
        async (route) => {
          const request =
            route.request();

          if (request.method() !== "POST") {
            await route.continue();
            return;
          }

          if (
            new URL(request.url()).origin !==
              allowedOrigin ||
            !request.headers()["next-action"]
          ) {
            await route.abort("blockedbyclient");
            return;
          }

          if (phase === "preview") {
            captures.preview =
              captureAction(request);

            phase = "blocked";

            // Preview is read-only.
            await route.continue();
            return;
          }

          if (phase === "import") {
            try {
              captures.import =
                captureAction(request);
            } finally {
              phase = "blocked";

              // Never send the real authorized
              // import request to the server.
              await route.abort("blockedbyclient");
            }

            return;
          }

          await route.abort("blockedbyclient");
        }
      );

      await page
        .locator('input[name="file"]')
        .setInputFiles({
          name: "BANK_01C_ACTION_SECURITY.csv",
          mimeType: "text/csv",
          buffer: createSyntheticCsv(marker),
        });

      await page
        .locator('select[name="encoding"]')
        .selectOption("utf-8");

      await page.getByRole("button", {
        name: /Dosyayı kontrol et|Datei prüfen/i,
      }).click();

      const importButton =
        page.getByRole("button", {
          name: /Banka hareketlerini kaydet|Bankbewegungen speichern/i,
        });

      await expect(importButton).toBeVisible({
        timeout: 20000,
      });

      await expect.poll(
        () => Boolean(captures.preview)
      ).toBe(true);

      await page.getByRole("checkbox", {
        name: /Ön izlemeyi kontrol ettim|Ich habe die Vorschau geprüft/i,
      }).check();

      await expect(importButton).toBeEnabled();

      phase = "import";

      await importButton.click();

      await expect.poll(
        () => Boolean(captures.import)
      ).toBe(true);

      if (
        !captures.preview ||
        !captures.import
      ) {
        throw new Error(
          "Both Server Actions must be captured."
        );
      }

      previewRequest =
        captures.preview;

      expect(
        captures.import.headers["next-action"]
      ).not.toBe(
        previewRequest.headers["next-action"]
      );

      importRequest = invalidateImport(
        captures.import,
        marker
      );

      // Verify that the modified import
      // is independently rejected even when
      // replayed with authorized admin cookies.

      const safetyResponse =
        await replay(context, importRequest);

      try {
        expect(
          safetyResponse.status()
        ).toBe(200);

        expect(
          await safetyResponse.text()
        ).toContain(
          "BANK_IMPORT_CONFIRMATION_REQUIRED"
        );
      } finally {
        await safetyResponse.dispose();
      }

    } finally {
      await context.close();
    }
  });

  for (const role of [
    "teacher",
    "guardian",
    "student",
    "anonymous",
  ] as const) {
    for (const kind of [
      "preview",
      "import",
    ] as const) {
      test(`${role} cannot execute ${kind}`, async ({
        browser,
        baseURL,
      }) => {
        const context =
          await browser.newContext({
            baseURL,
          });

        try {
          if (role !== "anonymous") {
            const page =
              await context.newPage();

            await login(page, role);
          }

          const action =
            kind === "preview"
              ? previewRequest
              : importRequest;

          const response =
            await replay(context, action);

          try {
            const headers =
              response.headers();

            const redirect =
              headers["x-action-redirect"] ??
              headers["location"] ??
              "";

            // Next Action redirects may include
            // a navigation mode after a semicolon.

            const destination =
              redirect.split(";")[0];

            expect(
              destination,
              "Expected an explicit authorization redirect."
            ).not.toBe("");

            const redirectUrl =
              new URL(
                destination,
                allowedOrigin
              );

            expect(redirectUrl.origin)
              .toBe(allowedOrigin);

            expect(redirectUrl.pathname)
              .toBe(
                role === "anonymous"
                  ? "/giris"
                  : "/yetkisiz"
              );

          } finally {
            await response.dispose();
          }

        } finally {
          await context.close();
        }
      });
    }
  }
});