import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const messagesDir = path.join(root, "messages");
const sourceRoots = ["app", "components"];
const extensions = new Set([".ts", ".tsx", ".js", ".jsx"]);

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function flattenKeys(value, prefix = "", result = new Map()) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    result.set(prefix, value);
    return result;
  }

  for (const [key, child] of Object.entries(value)) {
    const next = prefix ? `${prefix}.${key}` : key;
    flattenKeys(child, next, result);
  }

  return result;
}

function walk(dir) {
  if (!fs.existsSync(dir)) return [];

  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    if (["node_modules", ".next", ".git"].includes(entry.name)) continue;

    const fullPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      files.push(...walk(fullPath));
      continue;
    }

    if (extensions.has(path.extname(entry.name))) {
      files.push(fullPath);
    }
  }

  return files;
}

function relative(filePath) {
  return path.relative(root, filePath).replaceAll("\\", "/");
}

const tr = flattenKeys(readJson(path.join(messagesDir, "tr.json")));
const de = flattenKeys(readJson(path.join(messagesDir, "de.json")));

const trKeys = new Set(tr.keys());
const deKeys = new Set(de.keys());

const missingInDe = [...trKeys].filter((key) => !deKeys.has(key)).sort();
const missingInTr = [...deKeys].filter((key) => !trKeys.has(key)).sort();

const typeMismatches = [...trKeys]
  .filter((key) => deKeys.has(key))
  .filter((key) => typeof tr.get(key) !== typeof de.get(key))
  .sort();

const localeConditionalRegex =
  /locale\s*===\s*["']de["']|locale\s*===\s*["']tr["']|useLocale\(\)/;

const turkishUiRegex =
  /[ÇĞİÖŞÜçğıöşü]|(?:\b(?:Öğrenci|Öğretmen|Sınıf|Yönetim|Kaydet|İptal|Sil|Düzenle|Geri|Takvim|Kampanya|Bildirim|Veli|Aidat|Ödeme|Gider|Dernek|Üye|Bağışçı|Yoklama|Müfredat|Dönem)\b)/;

const germanUiRegex =
  /[ÄÖÜäöüß]|(?:\b(?:Schüler|Lehrkraft|Klasse|Speichern|Abbrechen|Löschen|Bearbeiten|Zurück|Kalender|Kampagne|Benachrichtigung|Mitglied|Spender|Anwesenheit|Lehrplan|Verein)\b)/;

const sourceFiles = sourceRoots.flatMap((dir) => walk(path.join(root, dir)));

const localeConditionalFiles = [];
const possibleHardcodedUi = [];

for (const filePath of sourceFiles) {
  const content = fs.readFileSync(filePath, "utf8");
  const lines = content.split(/\r?\n/);

  if (localeConditionalRegex.test(content)) {
    localeConditionalFiles.push(relative(filePath));
  }

  lines.forEach((line, index) => {
    const trimmed = line.trim();

    if (
      !trimmed ||
      trimmed.startsWith("//") ||
      trimmed.startsWith("*") ||
      trimmed.includes("console.") ||
      trimmed.includes("className=") ||
      trimmed.includes("import ") ||
      trimmed.includes("from ") ||
      trimmed.includes("href=")
    ) {
      return;
    }

    if (turkishUiRegex.test(line) || germanUiRegex.test(line)) {
      possibleHardcodedUi.push({
        file: relative(filePath),
        line: index + 1,
        text: trimmed.slice(0, 180),
      });
    }
  });
}

console.log("\nKUBIFO TR/DE i18n audit");
console.log("=======================\n");

console.log(`TR leaf keys: ${trKeys.size}`);
console.log(`DE leaf keys: ${deKeys.size}`);
console.log(`Source files scanned: ${sourceFiles.length}\n`);

if (missingInDe.length === 0) {
  console.log("✓ DE missing keys: 0");
} else {
  console.log(`✗ DE missing keys: ${missingInDe.length}`);
  missingInDe.forEach((key) => console.log(`  - ${key}`));
}

console.log("");

if (missingInTr.length === 0) {
  console.log("✓ TR missing keys: 0");
} else {
  console.log(`✗ TR missing keys: ${missingInTr.length}`);
  missingInTr.forEach((key) => console.log(`  - ${key}`));
}

console.log("");

if (typeMismatches.length === 0) {
  console.log("✓ Translation value type mismatches: 0");
} else {
  console.log(`✗ Translation value type mismatches: ${typeMismatches.length}`);
  typeMismatches.forEach((key) => console.log(`  - ${key}`));
}

console.log(`\nLocale-conditional source files: ${localeConditionalFiles.length}`);
localeConditionalFiles.sort().forEach((file) => console.log(`  - ${file}`));

console.log(`\nPossible hardcoded TR/DE UI lines: ${possibleHardcodedUi.length}`);

for (const item of possibleHardcodedUi.slice(0, 250)) {
  console.log(`  - ${item.file}:${item.line}  ${item.text}`);
}

if (possibleHardcodedUi.length > 250) {
  console.log(`  ... ${possibleHardcodedUi.length - 250} more line(s) omitted`);
}

console.log(
  "\nNote: hardcoded-text detection is intentionally heuristic and needs manual review."
);

if (missingInDe.length > 0 || missingInTr.length > 0 || typeMismatches.length > 0) {
  process.exitCode = 1;
}
