import { expect, test } from "@playwright/test";

test.describe("SEC-04B — Public PWA Manifest", () => {
  test("manifest is accessible without authentication", async ({
    request,
  }) => {
    const response = await request.get("/manifest.webmanifest", {
      maxRedirects: 0,
    });

    expect(response.status()).toBe(200);

    const contentType =
      response.headers()["content-type"] ?? "";

    expect(contentType).toMatch(
      /application\/(?:manifest\+json|json)/i,
    );

    const manifest = await response.json();

    expect(manifest.name).toBe("KUBIFO");
    expect(manifest.start_url).toBe("/");
    expect(manifest.icons.length).toBeGreaterThan(0);
  });

  test("protected pages still require authentication", async ({
    request,
  }) => {
    const response = await request.get("/kullanicilar", {
      maxRedirects: 0,
    });

    expect(response.status()).toBe(307);

    expect(response.headers()["location"]).toMatch(
      /^\/giris\?next=/,
    );
  });
});