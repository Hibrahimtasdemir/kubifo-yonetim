import {
  expect,
  test,
  type Page,
  type Request,
  type BrowserContext,
} from "@playwright/test";

import { readFileSync } from "node:fs";

type Role =
  | "admin"
  | "teacher"
  | "guardian"
  | "student";

type ActionKind =
  | "approve"
  | "reverse";

type CapturedAction = {
  url: string;
  headers: Record<string, string>;
  body: Buffer;
};

const RUN_RUNTIME_TESTS =
  process.env.E2E_RUN_BANK_ALLOCATION_ACTIONS === "1";

const ACTION_FILE =
  "app/banka-hareketleri/[transactionId]/actions.ts";

test.use({
  trace: "off",
  screenshot: "off",
  video: "off",
});

function requiredUuid(
  variable: string
): string {
  const value = process.env[variable];

  if (
    !value ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
  ) {
    throw new Error(
      `Missing or invalid UUID: ${variable}`
    );
  }

  return value;
}

async function login(
  page: Page,
  role: Role
) {
  const prefix =
    `E2E_${role.toUpperCase()}`;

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
  const originalHeaders =
    request.headers();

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

function invalidateField(
  body: string,
  field: string,
  expectedValue: string,
  replacement: string
): string {
  const pattern = new RegExp(
    `name="(?:[^"\\r\\n]+_)?${field}"\\r\\n\\r\\n([^\\r\\n]*)\\r\\n`,
    "g"
  );

  const matches = [
    ...body.matchAll(pattern),
  ];

  if (
    matches.length !== 1 ||
    matches[0][1] !== expectedValue ||
    expectedValue.length !== replacement.length
  ) {
    throw new Error(
      `Request safety check failed: ${field}`
    );
  }

  return body.replace(
    pattern,
    (match) => match.replace(
      `\r\n\r\n${expectedValue}\r\n`,
      `\r\n\r\n${replacement}\r\n`
    )
  );
}

function invalidateAction(
  captured: CapturedAction,
  kind: ActionKind,
  transactionId: string
): CapturedAction {
  const original =
    captured.body.toString("latin1");

  const confirmationField =
    kind === "approve"
      ? "confirmAllocation"
      : "confirmReversal";

  let modified = invalidateField(
    original,
    confirmationField,
    "yes",
    "no!"
  );

  // Make both the confirmation and the
  // transaction reference invalid.

  modified = invalidateField(
    modified,
    "transactionId",
    transactionId,
    `x${transactionId.slice(1)}`
  );

  const body =
    Buffer.from(modified, "latin1");

  if (
    body.equals(captured.body) ||
    body.length !== captured.body.length
  ) {
    throw new Error(
      "Request invalidation failed."
    );
  }

  return {
    ...captured,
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

async function captureBlockedAction({
  context,
  origin,
  transactionId,
  kind,
  expectedStudentId,
  expectedPaymentId,
}: {
  context: BrowserContext;
  origin: string;
  transactionId: string;
  kind: ActionKind;
  expectedStudentId: string;
  expectedPaymentId: string;
}): Promise<CapturedAction> {
  const page =
    await context.newPage();

  try {
    const path =
      `/banka-hareketleri/${transactionId}`;

    await page.goto(path);

    expect(
      new URL(page.url()).origin
    ).toBe(origin);

    expect(
      new URL(page.url()).pathname
    ).toBe(path);

    const confirmationName =
      kind === "approve"
        ? "confirmAllocation"
        : "confirmReversal";

    const form =
      page.locator("form").filter({
        has: page.locator(
          `input[name="${confirmationName}"]`
        ),
      });

    await expect(form).toHaveCount(1);

    await expect(
      form.locator(
        'input[name="transactionId"]'
      )
    ).toHaveValue(transactionId);

    if (kind === "approve") {
      // Verify the exact synthetic fixture.

      await expect(
        form.locator(
          'input[name="expectedStudentId"]'
        )
      ).toHaveValue(expectedStudentId);

      await expect(
        form.locator(
          'input[name="expectedForMonth"]'
        )
      ).toHaveValue("2026-12-01");

      await expect(
        form.locator(
          'input[name="expectedAmountCents"]'
        )
      ).toHaveValue("3000");
    } else {
      await expect(
        page.locator(
          `a[href="/odemeler/${expectedPaymentId}"]`
        ).first()
      ).toBeVisible();

      await form
        .locator('textarea[name="reversalReason"]')
        .fill(
          "BANK-01D synthetic security test"
        );
    }

    let captured:
      | CapturedAction
      | undefined;

    let captureError:
      | Error
      | undefined;

    // Block every POST in this page.
    // The genuine authorized mutation
    // must never reach the application.

    await page.route(
      "**/*",
      async (route) => {
        const request =
          route.request();

        if (request.method() !== "POST") {
          await route.continue();
          return;
        }

        try {
          const url =
            new URL(request.url());

          if (
            url.origin === origin &&
            url.pathname === path &&
            request.headers()["next-action"] &&
            !captured
          ) {
            captured =
              captureAction(request);
          }
        } catch {
          captureError = new Error(
            "Server Action capture failed."
          );
        } finally {
          await route.abort(
            "blockedbyclient"
          );
        }
      }
    );

    await form
      .locator(
        `input[name="${confirmationName}"]`
      )
      .check();

    const submit =
      form.locator('button[type="submit"]');

    await expect(submit).toBeEnabled();

    await submit.click();

    await expect.poll(
      () => Boolean(
        captured || captureError
      )
    ).toBe(true);

    if (captureError) {
      throw captureError;
    }

    if (!captured) {
      throw new Error(
        "Server Action was not captured."
      );
    }

    return invalidateAction(
      captured,
      kind,
      transactionId
    );

  } finally {
    await page.close();
  }
}

test.describe(
  "BANK-01D static action guards",
  () => {
    for (const actionName of [
      "approveBankCourseFeeAction",
      "reverseBankCourseFeeAction",
    ]) {
      test(
        `${actionName} starts with bank authorization`,
        () => {
          const source =
            readFileSync(
              ACTION_FILE,
              "utf8"
            );

          expect(source).toContain(
            '"use server"'
          );

          expect(source).toContain(
            "@/lib/bank-import/require-bank-access"
          );

          const pattern = new RegExp(
            "export\\s+async\\s+function\\s+" +
              actionName +
              "\\([\\s\\S]*?\\)" +
              "\\s*:\\s*Promise<[^>]+>" +
              "\\s*\\{\\s*" +
              "const\\s+user\\s*=\\s*" +
              "await\\s+requireBankAccess\\(\\);"
          );

          expect(source).toMatch(pattern);
        }
      );
    }
  }
);

test.describe(
  "BANK-01D runtime action authorization",
  () => {
    test.skip(
      !RUN_RUNTIME_TESTS,
      "Explicit staging-only opt-in required."
    );

    test.describe.configure({
      mode: "serial",
      timeout: 60000,
    });

    let allowedOrigin: string;

    let actions:
      Record<ActionKind, CapturedAction>;

    test.beforeAll(async ({
      browser,
      baseURL,
    }) => {
      test.setTimeout(120000);

      if (
        process.env.E2E_BANK_TEST_TARGET !==
        "kubifo-staging"
      ) {
        throw new Error(
          "Explicit staging target required."
        );
      }

      if (!baseURL) {
        throw new Error(
          "Missing baseURL."
        );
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

      allowedOrigin =
        target.origin;

      const approveId =
        requiredUuid(
          "E2E_BANK_APPROVE_TX_ID"
        );

      const reverseId =
        requiredUuid(
          "E2E_BANK_REVERSE_TX_ID"
        );

      const expectedStudentId =
        requiredUuid(
          "E2E_BANK_APPROVE_STUDENT_ID"
        );

      const expectedPaymentId =
        requiredUuid(
          "E2E_BANK_REVERSE_PAYMENT_ID"
        );

      if (approveId === reverseId) {
        throw new Error(
          "Separate fixtures are required."
        );
      }

      const context =
        await browser.newContext({
          baseURL,
          serviceWorkers: "block",
        });

      try {
        const page =
          await context.newPage();

        await login(page, "admin");
        await page.close();

        const approve =
          await captureBlockedAction({
            context,
            origin: allowedOrigin,
            transactionId: approveId,
            kind: "approve",
            expectedStudentId,
            expectedPaymentId,
          });

        const reverse =
          await captureBlockedAction({
            context,
            origin: allowedOrigin,
            transactionId: reverseId,
            kind: "reverse",
            expectedStudentId,
            expectedPaymentId,
          });

        expect(
          approve.headers["next-action"]
        ).not.toBe(
          reverse.headers["next-action"]
        );

        actions = {
          approve,
          reverse,
        };

      } finally {
        await context.close();
      }
    });

    for (const kind of [
      "approve",
      "reverse",
    ] as const) {
      test(
        `admin cannot execute invalidated ${kind} request`,
        async ({
          browser,
          baseURL,
        }) => {
          const context =
            await browser.newContext({
              baseURL,
            });

          try {
            const page =
              await context.newPage();

            await login(page, "admin");

            const response =
              await replay(
                context,
                actions[kind]
              );

            try {
              expect(
                response.status()
              ).toBe(200);

              const body =
                await response.text();

              expect(
                body.includes(
                  "BANK_ACTION_CONFIRMATION_REQUIRED"
                ),
                "Expected explicit confirmation rejection."
              ).toBe(true);

            } finally {
              await response.dispose();
            }

          } finally {
            await context.close();
          }
        }
      );
    }

    for (const role of [
      "teacher",
      "guardian",
      "student",
      "anonymous",
    ] as const) {
      for (const kind of [
        "approve",
        "reverse",
      ] as const) {
        test(
          `${role} cannot execute ${kind}`,
          async ({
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

              const response =
                await replay(
                  context,
                  actions[kind]
                );

              try {
                const headers =
                  response.headers();

                const destination = (
                  headers["x-action-redirect"] ??
                  headers["location"] ??
                  ""
                ).split(";")[0];

                expect(
                  Boolean(destination),
                  "Explicit authorization redirect required."
                ).toBe(true);

                const redirectUrl =
                  new URL(
                    destination,
                    allowedOrigin
                  );

                expect(
                  redirectUrl.origin
                ).toBe(allowedOrigin);

                expect(
                  redirectUrl.pathname
                ).toBe(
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
          }
        );
      }
    }
  }
);
