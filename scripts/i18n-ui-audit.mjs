import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const sourceRoots = ["app", "components"];
const extensions = new Set([".tsx", ".jsx"]);

const uiWords =
  /[ÇĞİÖŞÜçğıöşüÄÖÜäöüß]|(?:\b(?:Öğrenci|Öğretmen|Sınıf|Yönetim|Kaydet|İptal|Sil|Düzenle|Geri|Takvim|Kampanya|Bildirim|Veli|Aidat|Ödeme|Gider|Dernek|Üye|Bağışçı|Yoklama|Müfredat|Dönem|Schüler|Lehrkraft|Klasse|Speichern|Abbrechen|Löschen|Bearbeiten|Zurück|Kalender|Kampagne|Benachrichtigung|Mitglied|Spender|Anwesenheit|Lehrplan|Verein)\b)/;

const ignoreFragments = [
  "console.",
  "logger.",
  "summary:",
  "throw new Error(",
  "new Error(",
  "redirect(",
  "revalidatePath(",
  "metadata:",
  "description:",
  "title:",
  "className=",
  "href=",
  "import ",
  "from ",
  "aria-hidden=",
];

function walk(dir) {
  if (!fs.existsSync(dir)) return [];

  const files = [];

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (["node_modules", ".next", ".git"].includes(entry.name)) continue;

    const fullPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      files.push(...walk(fullPath));
    } else if (extensions.has(path.extname(entry.name))) {
      files.push(fullPath);
    }
  }

  return files;
}

function rel(filePath) {
  return path.relative(root, filePath).replaceAll("\\", "/");
}

function isLikelyUiLine(line) {
  const trimmed = line.trim();

  if (!trimmed) return false;
  if (trimmed.startsWith("//") || trimmed.startsWith("*")) return false;
  if (ignoreFragments.some((fragment) => trimmed.includes(fragment))) return false;
  if (!uiWords.test(trimmed)) return false;

  const looksLikeJsxText =
    />[^<{]*[A-Za-zÇĞİÖŞÜçğıöşüÄÖÜäöüß][^<{]*</.test(trimmed) ||
    /(?:placeholder|label|eyebrow|helperText|emptyTitle|emptyDescription|aria-label)\s*=\s*["']/.test(trimmed) ||
    /<option\b[^>]*>/.test(trimmed);

  const looksLikeDisplayObject =
    /(?:label|eyebrow|helperText|emptyTitle|emptyDescription)\s*:\s*["'`]/.test(trimmed);

  return looksLikeJsxText || looksLikeDisplayObject;
}

const files = sourceRoots.flatMap((dir) => walk(path.join(root, dir)));

const perFile = [];
const localeConditionalFiles = [];

for (const filePath of files) {
  const content = fs.readFileSync(filePath, "utf8");
  const lines = content.split(/\r?\n/);

  const usesTranslations =
    content.includes("useTranslations(") ||
    content.includes("getTranslations(");

  const usesLocale =
    content.includes("useLocale(") ||
    content.includes("getLocale(") ||
    /locale\s*===\s*["'](?:tr|de)["']/.test(content);

  if (usesLocale) {
    localeConditionalFiles.push(rel(filePath));
  }

  const hits = [];

  lines.forEach((line, index) => {
    if (isLikelyUiLine(line)) {
      hits.push({
        line: index + 1,
        text: line.trim().slice(0, 180),
      });
    }
  });

  if (hits.length > 0) {
    perFile.push({
      file: rel(filePath),
      usesTranslations,
      usesLocale,
      hits,
    });
  }
}

perFile.sort((a, b) => {
  if (a.usesTranslations !== b.usesTranslations) {
    return a.usesTranslations ? 1 : -1;
  }
  return b.hits.length - a.hits.length;
});

console.log("\nKUBIFO focused TR/DE UI audit");
console.log("============================\n");
console.log(`TSX/JSX files scanned: ${files.length}`);
console.log(`Files with likely hardcoded UI text: ${perFile.length}`);
console.log(`Files using locale conditionals: ${localeConditionalFiles.length}\n`);

console.log("Priority A — hardcoded UI without translation API");
console.log("------------------------------------------------");

const priorityA = perFile.filter((item) => !item.usesTranslations);

if (priorityA.length === 0) {
  console.log("✓ None");
} else {
  for (const item of priorityA) {
    console.log(`\n${item.file} (${item.hits.length})`);
    item.hits.slice(0, 20).forEach((hit) => {
      console.log(`  ${hit.line}: ${hit.text}`);
    });

    if (item.hits.length > 20) {
      console.log(`  ... ${item.hits.length - 20} more`);
    }
  }
}

console.log("\n\nPriority B — translation API exists, but hardcoded UI remains");
console.log("------------------------------------------------------------");

const priorityB = perFile.filter((item) => item.usesTranslations);

if (priorityB.length === 0) {
  console.log("✓ None");
} else {
  for (const item of priorityB) {
    console.log(`\n${item.file} (${item.hits.length})`);
    item.hits.slice(0, 12).forEach((hit) => {
      console.log(`  ${hit.line}: ${hit.text}`);
    });

    if (item.hits.length > 12) {
      console.log(`  ... ${item.hits.length - 12} more`);
    }
  }
}

console.log("\n\nLocale-conditional files");
console.log("------------------------");
localeConditionalFiles.sort().forEach((file) => console.log(`  - ${file}`));

console.log(
  "\nThis report intentionally focuses on visible JSX/UI copy. " +
  "Audit logs, server diagnostics and internal error strings are excluded."
);
