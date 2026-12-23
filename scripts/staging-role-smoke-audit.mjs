import { existsSync, readFileSync, readdirSync } from "node:fs";
import { extname, join, relative, sep } from "node:path";

const repositoryRoot = process.cwd();
const failures = [];
const checks = [];

function normalizePath(filePath) {
  return relative(repositoryRoot, filePath).split(sep).join("/");
}

function readRequired(relativePath) {
  const absolutePath = join(repositoryRoot, relativePath);

  if (!existsSync(absolutePath)) {
    failures.push(`${relativePath}: dosya bulunamadi.`);
    return "";
  }

  return readFileSync(absolutePath, "utf8");
}

function record(condition, successMessage, failureMessage) {
  if (condition) {
    checks.push(successMessage);
    return;
  }

  failures.push(failureMessage);
}

function listSourceFiles(directory) {
  if (!existsSync(directory)) {
    return [];
  }

  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = join(directory, entry.name);

    if (entry.isDirectory()) {
      return listSourceFiles(fullPath);
    }

    return [fullPath];
  });
}

function extractQuotedValues(source) {
  return [...source.matchAll(/"([A-Za-z0-9.]+)"/g)].map((match) => match[1]);
}

function extractRoleBlock(source, role, nextRole) {
  const endPattern = nextRole ? `\\n\\s*${nextRole}:` : "\\n\\s*};";
  const pattern = new RegExp(`${role}:([\\s\\S]*?)${endPattern}`);
  return source.match(pattern)?.[1] ?? "";
}

const permissionsSource = readRequired("lib/permissions.ts");
const authSource = readRequired("lib/auth.ts");
const adminClientSource = readRequired("lib/supabase/admin.ts");

const rolesDeclaration = permissionsSource.match(
  /export const APP_USER_ROLES\s*=\s*\[([\s\S]*?)\]\s*as const/,
)?.[1] ?? "";
const declaredRoles = extractQuotedValues(rolesDeclaration);
const expectedRoles = ["admin", "finance", "teacher", "guardian", "student", "pending"];

record(
  JSON.stringify(declaredRoles) === JSON.stringify(expectedRoles),
  "Merkezi rol listesi dogrulandi.",
  `lib/permissions.ts: rol listesi beklenen sirada olmali (${expectedRoles.join(", ")}).`,
);

const roleOrder = expectedRoles;
const roleBlocks = Object.fromEntries(
  roleOrder.map((role, index) => [
    role,
    extractRoleBlock(permissionsSource, role, roleOrder[index + 1]),
  ]),
);

record(
  /new Set\(APP_PERMISSIONS\)/.test(roleBlocks.admin),
  "Admin tum permission listesini devralir.",
  "lib/permissions.ts: admin tum APP_PERMISSIONS degerlerini devralmali.",
);
record(
  /new Set<AppPermission>\(\s*\[\s*\]\s*\)/.test(roleBlocks.pending) ||
    /new Set<AppPermission>\(\s*\)/.test(roleBlocks.pending),
  "Pending rolunun permission listesi bos.",
  "lib/permissions.ts: pending rolune permission verilmemeli.",
);

// Student is deliberately deny-by-default until the scoped student portal is built.
// Keep these checks independent from the number of app entrypoints.
record(
  /new Set<AppPermission>\(\s*\[\s*\]\s*\)/.test(roleBlocks.student) ||
    /new Set<AppPermission>\(\s*\)/.test(roleBlocks.student),
  "Student rolunun permission listesi bos.",
  "lib/permissions.ts: student rolune mevcut yonetim/egitim izinleri verilmemeli.",
);

for (const permission of [
  "system.users.manage",
  "finance.payments.manage",
  "finance.expenses.manage",
  "education.students.viewAll",
  "education.classes.viewAll",
]) {
  record(
    !roleBlocks.student.includes(`"${permission}"`),
    `student: ${permission} izni verilmemis.`,
    `lib/permissions.ts: student rolune ${permission} izni verilmemeli.`,
  );
}

const permissionExpectations = {
  finance: {
    allow: ["finance.payments.manage", "finance.expenses.manage", "finance.reports.view"],
    deny: ["education.attendance.manageAll", "system.users.manage"],
  },
  teacher: {
    allow: [
      "education.classes.viewAssigned",
      "education.attendance.manageAssigned",
      "education.studentProgress.manageAssigned",
      "education.teachers.view",
    ],
    deny: ["finance.payments.manage", "education.students.viewAll", "system.users.manage"],
  },
  guardian: {
    allow: [
      "dashboard.view",
      "education.campaigns.viewOwnFamily",
      "education.calendar.viewOwnFamily",
    ],
    deny: ["finance.payments.manage", "education.classes.viewAssigned", "system.users.manage"],
  },
};

for (const [role, expectation] of Object.entries(permissionExpectations)) {
  for (const permission of expectation.allow) {
    record(
      roleBlocks[role].includes(`"${permission}"`),
      `${role}: ${permission} izni mevcut.`,
      `lib/permissions.ts: ${role} rolu ${permission} iznini icermeli.`,
    );
  }

  for (const permission of expectation.deny) {
    record(
      !roleBlocks[role].includes(`"${permission}"`),
      `${role}: ${permission} izni verilmemis.`,
      `lib/permissions.ts: ${role} rolune ${permission} izni verilmemeli.`,
    );
  }
}

for (const helper of [
  "requireActiveAppUser",
  "requireAnyRole",
  "requirePermission",
  "requireAnyPermission",
]) {
  record(
    authSource.includes(`export async function ${helper}`),
    `${helper} yardimcisi mevcut.`,
    `lib/auth.ts: ${helper} yardimcisi bulunamadi.`,
  );
}

for (const redirectPath of ["/giris", "/beklemede", "/yetkisiz"]) {
  record(
    authSource.includes(`redirect("${redirectPath}")`),
    `${redirectPath} guvenli yonlendirmesi mevcut.`,
    `lib/auth.ts: ${redirectPath} yonlendirmesi bulunamadi.`,
  );
}

record(
  adminClientSource.includes('import "server-only"'),
  "Supabase yonetici istemcisi server-only.",
  'lib/supabase/admin.ts: import "server-only" korunmali.',
);

const bankGuardSource = readRequired(
  "lib/bank-import/require-bank-access.ts"
);

const bankGuardCompact =
  bankGuardSource.replace(/\s+/g, "");

const bankGuardIsValid =
  bankGuardSource.includes('import "server-only"') &&
  bankGuardCompact.includes(
    'import{requirePermission,}from"@/lib/auth";'
  ) &&
  bankGuardCompact.includes(
    'import{getActivePortalRole,}from"@/lib/active-portal-view";'
  ) &&
  bankGuardCompact.includes(
    'exportasyncfunctionrequireBankAccess(){'
  ) &&
  bankGuardCompact.includes(
    'constuser=awaitrequirePermission("finance.bankImport.manage");'
  ) &&
  bankGuardCompact.includes(
    'constactiveRole=awaitgetActivePortalRole(user);'
  ) &&
  bankGuardCompact.includes(
    'if((activeRole!=="admin"&&activeRole!=="finance")||!user.roles.includes(activeRole)){redirect("/yetkisiz");}'
  ) &&
  bankGuardCompact.includes("returnuser;");

record(
  bankGuardIsValid,
  "Merkezi banka authorization guard dogrulandi.",
  "lib/bank-import/require-bank-access.ts: banka yetki bariyeri eksik veya degismis.",
);

const bankEntryPointPaths = new Set([
  "app/banka-aktarim/page.tsx",
  "app/banka-aktarim/actions.ts",
  "app/banka-aktarim/import-actions.ts",
  "app/banka-hareketleri/page.tsx",
  "app/banka-hareketleri/[transactionId]/page.tsx",
  "app/banka-hareketleri/[transactionId]/actions.ts",
  "app/banka-hareketleri/aktarim-gecmisi/page.tsx",
]);

function hasBankAuthorizationBarrier(source) {
  const hasBankGuardImport =
    /import\s*\{\s*requireBankAccess\s*,?\s*\}\s*from\s*"@\/lib\/bank-import\/require-bank-access"/.test(
      source
    );

  const hasBankGuardCall =
    /\bawait\s+requireBankAccess\s*\(\s*\)/.test(
      source
    );

  return (
    bankGuardIsValid &&
    hasBankGuardImport &&
    hasBankGuardCall
  );
}

for (const path of bankEntryPointPaths) {
  readRequired(path);
}

const publicPageAllowlist = new Set([
  "app/giris/page.tsx",
  "app/beklemede/page.tsx",
  "app/yetkisiz/page.tsx",
]);
const appSourceFiles = listSourceFiles(join(repositoryRoot, "app")).filter((filePath) =>
  [".ts", ".tsx"].includes(extname(filePath)),
);
const entryPointFiles = appSourceFiles.filter((filePath) => {
  const path = normalizePath(filePath);
  return (
    bankEntryPointPaths.has(path) ||
    path.endsWith("/page.tsx") ||
    path.endsWith("/actions.ts") ||
    path.endsWith("/route.ts")
  );
});
const protectedEntryPoints = entryPointFiles.filter(
  (filePath) => !publicPageAllowlist.has(normalizePath(filePath)),
);
const guardCallPattern = /\b(?:await\s+)?require[A-Z][A-Za-z0-9]*\s*\(/;

function hasAuthorizationBarrier(source) {
  const hasCentralGuard = guardCallPattern.test(source);
  const hasManualGuard =
    /\bawait\s+getCurrentAppUser\s*\(/.test(source) &&
    /\b(?:currentUser|user)\.isActive\b/.test(source) &&
    /\b(?:currentUser|user)\.role\b/.test(source) &&
    source.includes('"/giris"') &&
    source.includes('"/yetkisiz"') &&
    (source.includes('role === "pending"') || source.includes("hasPermission("));

  return hasCentralGuard || hasManualGuard;
}

const machineAuthorizationExpectations = new Map([
  [
    "app/api/cron/announcement-push/route.ts",
    (source) =>
      source.includes("getAnnouncementPushCronSecret") &&
      source.includes('request.headers.get("authorization")') &&
      source.includes('startsWith("Bearer ")') &&
      source.includes("timingSafeEqual(") &&
      source.includes('error: "unauthorized"'),
  ],
]);

function hasMachineAuthorizationBarrier(path, source) {
  const validator = machineAuthorizationExpectations.get(path);

  if (!validator) {
    return false;
  }

  return validator(source);
}

record(
  protectedEntryPoints.length >= 100,
  `${protectedEntryPoints.length} korumali server giris noktasi tarandi.`,
  `app/: beklenenden az korumali giris noktasi bulundu (${protectedEntryPoints.length}). Tarama kapsamını kontrol edin.`,
);

for (const filePath of protectedEntryPoints) {
  const path = normalizePath(filePath);
  const source = readFileSync(filePath, "utf8");

  const hasAppUserAuthorization =
    bankEntryPointPaths.has(path)
      ? hasBankAuthorizationBarrier(source)
      : source.includes('from "@/lib/auth"') &&
        hasAuthorizationBarrier(source);

  const hasMachineAuthorization =
    hasMachineAuthorizationBarrier(path, source);

  record(
    hasAppUserAuthorization || hasMachineAuthorization,
    `${path}: auth guard mevcut.`,
    `${path}: merkezi require* guard, acik getCurrentAppUser bariyeri veya tanimli machine-to-machine authorization bariyeri bulunmali.`,
  );
}

const forbiddenSecretFiles = appSourceFiles
  .concat(listSourceFiles(join(repositoryRoot, "components")))
  .filter((filePath) => [".ts", ".tsx", ".js", ".jsx"].includes(extname(filePath)))
  .filter((filePath) => readFileSync(filePath, "utf8").includes("SUPABASE_SECRET_KEY"))
  .map(normalizePath);

record(
  forbiddenSecretFiles.length === 0,
  "Client ve uygulama kaynaklarinda Supabase secret key referansi yok.",
  `SUPABASE_SECRET_KEY yalnizca server env katmaninda kullanilmali: ${forbiddenSecretFiles.join(", ")}`,
);
const routeAuthorizationExpectations = [
  {
    relativePath: "app/banka-hareketleri/[transactionId]/actions.ts",
    label: "Bank course fee approval action authorization",
    pattern: /export\s+async\s+function\s+approveBankCourseFeeAction\s*\([^)]*\)\s*:\s*Promise<BankAllocationActionState>\s*\{\s*const\s+user\s*=\s*await\s+requireBankAccess\s*\(\s*\)\s*;/,
  },
  {
    relativePath: "app/banka-hareketleri/[transactionId]/actions.ts",
    label: "Bank allocation reversal action authorization",
    pattern: /export\s+async\s+function\s+reverseBankCourseFeeAction\s*\([^)]*\)\s*:\s*Promise<BankAllocationActionState>\s*\{\s*const\s+user\s*=\s*await\s+requireBankAccess\s*\(\s*\)\s*;/,
  },
  {
    relativePath: "app/ogrenciler/yeni/page.tsx",
    label: "Yeni öğrenci sayfası admin-only",
    pattern: /requireAnyRole\(\s*"admin"\s*\)/,
  },
  {
    relativePath: "app/ogrenciler/yeni/actions.ts",
    label: "Yeni öğrenci action admin-only",
    pattern: /requireAnyRole\(\s*"admin"\s*\)/,
  },
  {
    relativePath: "app/siniflar/[id]/ogretmen-ata/page.tsx",
    label: "Öğretmen atama sayfası admin-only",
    pattern: /requireAnyRole\(\s*"admin"\s*\)/,
  },
  {
    relativePath: "app/siniflar/[id]/ogretmen-ata/actions.ts",
    label: "Öğretmen atama action admin-only",
    pattern: /requireAnyRole\(\s*"admin"\s*\)/,
  },
  {
    relativePath: "app/uyeler/[id]/page.tsx",
    label: "Üye detay sayfası admin-finance",
    pattern: /requireAnyRole\(\s*"admin"\s*,\s*"finance"\s*,?\s*\)/,
  },
  {
    relativePath: "app/uyeler/[id]/actions.ts",
    label: "Üye IBAN/SEPA action admin-finance",
    pattern: /requireAnyRole\(\s*"admin"\s*,\s*"finance"\s*,?\s*\)/,
  },
];

for (const expectation of routeAuthorizationExpectations) {
  const source = readRequired(expectation.relativePath);

  record(
    expectation.pattern.test(source),
    `${expectation.label}: guard dogrulandi.`,
    `${expectation.relativePath}: beklenen authorization guard bulunamadi.`,
  );
}
console.log("KUBIFO STAGING ROLE SMOKE STATIC AUDIT");
console.log("---------------------------------------");
console.log(`ChecksPassed       : ${checks.length}`);
console.log(`ProtectedEntrypoints: ${protectedEntryPoints.length}`);
console.log(`Failures           : ${failures.length}`);
console.log("NetworkRequestMade : False");
console.log("DatabaseWriteMade  : False");
console.log("PaidResourceCreated: False");

if (failures.length > 0) {
  console.error("\nFAILED\n");
  failures.forEach((failure) => console.error(`- ${failure}`));
  process.exitCode = 1;
} else {
  console.log("\nKUBIFO STAGING ROLE SMOKE STATIC AUDIT: PASSED");
  console.log("Manual staging role/scope smoke tests are still required.");
}
