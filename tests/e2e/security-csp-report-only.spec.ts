
import { expect, test } from "@playwright/test";

test.describe("SEC-04B — CSP Report-Only", () => {
  test("SEC-04B-01: login has a report-only CSP", async ({
    request,
  }) => {
    const response = await request.get("/giris");

    expect(response.status()).toBe(200);

    const headers = response.headers();
    const policy =
      headers["content-security-policy-report-only"];

    expect(policy).toBeTruthy();
    expect(policy).toContain("default-src 'self'");
    expect(policy).toContain("object-src 'none'");
    expect(policy).toContain("base-uri 'self'");
    expect(policy).toContain("script-src 'self'");
    expect(policy).toContain("style-src 'self'");
    expect(policy).toContain("form-action 'self'");
  });

  test("SEC-04B-02: required integrations are included", async ({
    request,
  }) => {
    const response = await request.get("/giris");
    const policy =
      response.headers()["content-security-policy-report-only"];

    expect(policy).toBeTruthy();
    expect(policy).toContain(
      "frame-src https://www.youtube-nocookie.com",
    );
    expect(policy).toContain("worker-src 'self' blob:");
    expect(policy).toContain("img-src 'self' data: blob:");

    const supabaseUrl =
      process.env.NEXT_PUBLIC_SUPABASE_URL;

    if (supabaseUrl) {
      const origin = new URL(supabaseUrl).origin;
      const realtimeOrigin = origin.replace(
        /^https:/,
        "wss:",
      );

      expect(policy).toContain(origin);
      expect(policy).toContain(realtimeOrigin);
    }
  });

  test("SEC-04B-03: policy is not enforced yet", async ({
    request,
  }) => {
    const response = await request.get("/giris");
    const headers = response.headers();

    expect(
      headers["content-security-policy-report-only"],
    ).toBeTruthy();

    expect(headers["content-security-policy"]).toBeUndefined();
  });

  test("SEC-04B-04: HTTP localhost has no HSTS", async ({
    request,
    baseURL,
  }) => {
    const base = new URL(baseURL ?? "http://localhost:3000");

    test.skip(
      base.protocol !== "http:" ||
        !["localhost", "127.0.0.1"].includes(base.hostname),
      "This test applies only to HTTP localhost.",
    );

    const response = await request.get("/giris");

    expect(
      response.headers()["strict-transport-security"],
    ).toBeUndefined();
  });
});
