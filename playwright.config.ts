
import { defineConfig, devices } from "@playwright/test";

const runDiaryIdor =
  process.env.E2E_RUN_DIARY_IDOR === "1";

export default defineConfig({
  testDir: "./tests/e2e",

  timeout: 30_000,

  expect: {
    timeout: 8_000,
  },

  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  workers: 1,

  // Stateful IDOR tests need dedicated synthetic diary fixtures.
  // Exclude them from ordinary regression runs.
  // Do not enable until fixture precondition checks are implemented.
  testIgnore: [
    "**/diary-action-interception.security.spec.ts",
    ...(
      runDiaryIdor
        ? []
        : [
            "**/diary-guardian-action-idor.security.spec.ts",
            "**/diary-teacher-action-idor.security.spec.ts",
          ]
    ),
  ],

  reporter: [
    ["list"],
    ["html", {
      outputFolder: "playwright-report",
      open: "never",
    }],
  ],

  use: {
    baseURL:
      process.env.E2E_BASE_URL ??
      "http://localhost:3000",

    ...devices["Desktop Chrome"],

    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
});
