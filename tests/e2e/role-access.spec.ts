import { expect, test, type Page } from "@playwright/test";

type Role = "admin" | "finance" | "teacher" | "guardian" | "pending";

type Credentials = {
  email: string;
  password: string;
};

const roles: Role[] = [
  "admin",
  "finance",
  "teacher",
  "guardian",
  "pending",
];

const routeMatrix: Record<
  Exclude<Role, "pending">,
  {
    allowed: string[];
    denied: string[];
  }
> = {
  admin: {
    allowed: [
      "/dashboard",
      "/kullanicilar",
      "/ogrenciler/yeni",
      "/ayarlar/ucret-tarifeleri",
      "/giderler/kategoriler",
      "/islem-gecmisi",
    ],
    denied: [],
  },

  finance: {
    allowed: [
      "/dashboard",
      "/odemeler",
      "/giderler",
      "/kasa-banka",
      "/finans-raporlari",
      "/uyeler",
      "/bagiscilar",
    ],
    denied: [
      "/giderler/kategoriler",
      "/kullanicilar",
      "/ogrenciler/yeni",
      "/ayarlar/ucret-tarifeleri",
      "/islem-gecmisi",
    ],
  },

  teacher: {
    allowed: [
      "/dashboard",
      "/bildirimler",
      "/siniflar",
      "/ogrenciler",
      "/mufredat",
      "/yoklama",
      "/kampanyalar",
      "/takvim",
      "/duyurular",
"/aile-katilimi",
    ],
    denied: [
      "/odemeler",
      "/giderler",
      "/kasa-banka",
      "/kullanicilar",
      "/ogrenciler/yeni",
      "/ayarlar/ucret-tarifeleri",
      "/islem-gecmisi",
    ],
  },

  guardian: {
  allowed: [
    "/dashboard",
    "/bildirimler",
    "/duyurular",
    "/aile-katilimi",
    "/kampanyalar",
    "/takvim",
    "/veli/cocuklar",
  ],
    denied: [
      "/kullanicilar",
      "/ogretmenler",
      "/siniflar",
      "/ogrenciler",
      "/odemeler",
      "/giderler",
      "/finans-raporlari",
      "/islem-gecmisi",
    ],
  },
};

function getCredentials(role: Role): Credentials | null {
  const prefix = `E2E_${role.toUpperCase()}`;

  const email = process.env[`${prefix}_EMAIL`];
  const password = process.env[`${prefix}_PASSWORD`];

  if (!email || !password) {
    return null;
  }

  return { email, password };
}

function getMissingCredentials() {
  return roles.flatMap((role) => {
    const prefix = `E2E_${role.toUpperCase()}`;
    const missing: string[] = [];

    if (!process.env[`${prefix}_EMAIL`]) {
      missing.push(`${prefix}_EMAIL`);
    }

    if (!process.env[`${prefix}_PASSWORD`]) {
      missing.push(`${prefix}_PASSWORD`);
    }

    return missing;
  });
}

async function login(page: Page, credentials: Credentials) {
  await page.goto("/giris");

  await page.getByLabel("E-posta adresi").fill(credentials.email);
  await page.getByLabel("Şifre").fill(credentials.password);

  await Promise.all([
    page.waitForURL(
      (url) => !url.pathname.endsWith("/giris"),
      { timeout: 15_000 },
    ),
    page.getByRole("button", {
      name: "Giriş Yap",
      exact: true,
    }).click(),
  ]);
}

async function expectAllowed(page: Page, route: string) {
  await page.goto(route, {
    waitUntil: "domcontentloaded",
  });

  await expect(page).not.toHaveURL(
    /\/(giris|yetkisiz|beklemede)(?:[/?#]|$)/,
  );
}

async function expectDenied(page: Page, route: string) {
  await page.goto(route, {
    waitUntil: "domcontentloaded",
  });

  await expect(page).toHaveURL(
    /\/yetkisiz(?:[/?#]|$)/,
  );
}

test("unauthenticated user is redirected to login", async ({
  page,
}) => {
  await page.goto("/kullanicilar");

  await expect(page).toHaveURL(
    /\/giris(?:[/?#]|$)/,
  );
});

test("CI role credentials are configured", () => {
  test.skip(
    !process.env.CI,
    "Local çalışmada credential kontrolü zorunlu değil.",
  );

  expect(getMissingCredentials()).toEqual([]);
});

for (const role of roles) {
  const credentials = getCredentials(role);

  test.describe(`${role} role access`, () => {
    test.beforeEach(async ({ page }) => {
      test.skip(
        !credentials,
        `${role} hesabı için E2E credential tanımlı değil.`,
      );

      if (!credentials) {
        return;
      }

      await login(page, credentials);
    });

    if (role === "pending") {
      test("is redirected to pending page", async ({ page }) => {
        await expect(page).toHaveURL(
          /\/beklemede(?:[/?#]|$)/,
        );
      });

      return;
    }

    for (const route of routeMatrix[role].allowed) {
      test(`can access ${route}`, async ({ page }) => {
        await expectAllowed(page, route);
      });
    }

    for (const route of routeMatrix[role].denied) {
      test(`cannot access ${route}`, async ({ page }) => {
        await expectDenied(page, route);
      });
    }
  });
}