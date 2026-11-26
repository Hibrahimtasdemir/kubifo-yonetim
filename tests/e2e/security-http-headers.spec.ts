import { expect, test } from "@playwright/test";

test.describe("SEC-04A — HTTP Security Headers", () => {
  test("login response contains security headers", async ({
    request,
  }) => {
    const response = await request.get("/giris");

    expect(response.status()).toBe(200);

    const headers = response.headers();

    expect(headers["x-content-type-options"]).toBe("nosniff");

    expect(headers["referrer-policy"]).toBe(
      "strict-origin-when-cross-origin",
    );

    expect(headers["x-frame-options"]).toBe("DENY");

    expect(headers["x-powered-by"]).toBeUndefined();
  });

  test("manifest response contains security headers", async ({
    request,
  }) => {
    const response = await request.get("/manifest.webmanifest");

    expect(response.ok()).toBeTruthy();

    const headers = response.headers();

    expect(headers["x-content-type-options"]).toBe("nosniff");

    expect(headers["referrer-policy"]).toBe(
      "strict-origin-when-cross-origin",
    );

    expect(headers["x-frame-options"]).toBe("DENY");
  });
});