export const MAX_BULK_DRIVE_MAPPING_LENGTH = 50_000;
export const MAX_BULK_DRIVE_MAPPING_LINES = 100;

const DRIVE_FOLDER_PATH_PATTERN =
  /^\/drive(?:\/u\/\d+)?\/folders\/([A-Za-z0-9_-]+)\/?$/;

export type BulkDriveMappingErrorCode =
  | "input-too-large"
  | "too-many-lines"
  | "missing-separator"
  | "invalid-week"
  | "unknown-week"
  | "duplicate-week"
  | "invalid-url";

export type BulkDriveMappingError = {
  lineNumber: number | null;
  code: BulkDriveMappingErrorCode;
  rawWeek?: string;
  duplicateOfLine?: number;
};

export type BulkDriveMapping = {
  lineNumber: number;
  weekNumber: number;
  folderId: string;
  folderUrl: string;
};

export type BulkDriveMappingParseResult = {
  rows: BulkDriveMapping[];
  errors: BulkDriveMappingError[];
  untouchedCount: number;
};

export function normalizeDriveFolderUrl(value: string) {
  try {
    const url = new URL(value.trim());

    if (
      url.protocol !== "https:" ||
      url.hostname.toLowerCase() !== "drive.google.com"
    ) {
      return null;
    }

    const match = url.pathname.match(DRIVE_FOLDER_PATH_PATTERN);
    const folderId = match?.[1] ?? "";

    if (folderId.length < 10 || folderId.length > 200) {
      return null;
    }

    return {
      folderId,
      folderUrl: "https://drive.google.com/drive/folders/" + folderId,
    };
  } catch {
    return null;
  }
}

function findSeparatorIndex(line: string) {
  const semicolonIndex = line.indexOf(";");
  const tabIndex = line.indexOf("\t");

  if (semicolonIndex === -1) {
    return tabIndex;
  }

  if (tabIndex === -1) {
    return semicolonIndex;
  }

  return Math.min(semicolonIndex, tabIndex);
}

export function parseBulkDriveMappings(
  value: string,
  validWeekNumbers: readonly number[],
): BulkDriveMappingParseResult {
  const validWeeks = new Set(validWeekNumbers);
  const errors: BulkDriveMappingError[] = [];
  const rows: BulkDriveMapping[] = [];

  if (value.length > MAX_BULK_DRIVE_MAPPING_LENGTH) {
    return {
      rows,
      errors: [{ lineNumber: null, code: "input-too-large" }],
      untouchedCount: validWeeks.size,
    };
  }

  const inputLines = value
    .split(/\r?\n/)
    .map((raw, index) => ({ raw, lineNumber: index + 1 }))
    .filter(({ raw }) => raw.trim().length > 0);

  if (inputLines.length > MAX_BULK_DRIVE_MAPPING_LINES) {
    return {
      rows,
      errors: [{ lineNumber: null, code: "too-many-lines" }],
      untouchedCount: validWeeks.size,
    };
  }

  const firstLineByWeek = new Map<number, number>();

  for (const { raw, lineNumber } of inputLines) {
    const line = raw.trim();
    const separatorIndex = findSeparatorIndex(line);

    if (separatorIndex <= 0 || separatorIndex === line.length - 1) {
      errors.push({ lineNumber, code: "missing-separator" });
      continue;
    }

    const rawWeek = line.slice(0, separatorIndex).trim();
    const rawUrl = line.slice(separatorIndex + 1).trim();

    if (!/^\d{1,2}$/.test(rawWeek)) {
      errors.push({ lineNumber, code: "invalid-week", rawWeek });
      continue;
    }

    const weekNumber = Number(rawWeek);

    if (!validWeeks.has(weekNumber)) {
      errors.push({ lineNumber, code: "unknown-week", rawWeek });
      continue;
    }

    const duplicateOfLine = firstLineByWeek.get(weekNumber);

    if (duplicateOfLine !== undefined) {
      errors.push({
        lineNumber,
        code: "duplicate-week",
        rawWeek,
        duplicateOfLine,
      });
      continue;
    }

    firstLineByWeek.set(weekNumber, lineNumber);

    const normalized = normalizeDriveFolderUrl(rawUrl);

    if (!normalized) {
      errors.push({ lineNumber, code: "invalid-url", rawWeek });
      continue;
    }

    rows.push({
      lineNumber,
      weekNumber,
      folderId: normalized.folderId,
      folderUrl: normalized.folderUrl,
    });
  }

  return {
    rows,
    errors,
    untouchedCount: Math.max(validWeeks.size - rows.length, 0),
  };
}
