export type FeeCandidate = {
  studentId: string;
  studentName: string;
  guardianNames: string[];
  remainingCents: number;
  feeStartMonth: string;
  isActive: boolean;
};

export type BankMovement = {
  amountCents: number;
  counterpartyName: string | null;
  remittanceInformation: string | null;
};

export type MatchResult = {
  status: "suggested" | "needs_review" | "unmatched";
  reason: string;
  studentId: string | null;
  forMonth: string | null;
};

const germanMonths: Record<string, string> = {
  januar: "01",
  februar: "02",
  marz: "03",
  maerz: "03",
  april: "04",
  mai: "05",
  juni: "06",
  juli: "07",
  august: "08",
  september: "09",
  oktober: "10",
  november: "11",
  dezember: "12",
};

function normalize(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ß/g, "ss")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function containsFullName(text: string, name: string): boolean {
  const cleanName = normalize(name);
  if (!cleanName || cleanName.split(" ").length < 2) {
    return false;
  }

  return (` ${normalize(text)} `).includes(` ${cleanName} `);
}

const monthNames =
  /\b(januar|februar|marz|maerz|april|mai|juni|juli|august|september|oktober|november|dezember)\b/g;

function explicitMonths(text: string): Set<string> {
  const normalized = normalize(text);
  const months = new Set<string>();

  const named =
    /\b(januar|februar|marz|maerz|april|mai|juni|juli|august|september|oktober|november|dezember)\s+(20\d{2})\b/g;

  for (const match of normalized.matchAll(named)) {
    months.add(`${match[2]}-${germanMonths[match[1]]}-01`);
  }

  // normalize() converts 12/2026, 12.2026 and 12-2026
  // into the same token sequence: "12 2026".
  const numeric = /\b(0?[1-9]|1[0-2])\s+(20\d{2})\b/g;

  for (const match of normalized.matchAll(numeric)) {
    months.add(`${match[2]}-${match[1].padStart(2, "0")}-01`);
  }

  return months;
}

export function resolveCourseFeeMonth(text: string): string | null {
  const months = explicitMonths(text);
  return months.size === 1 ? [...months][0] : null;
}

export type BankPeriodHint = {
  month: string | null;
  source: "explicit" | "month_name" | "booking_date" | "ambiguous";
};

export function getBankPeriodHint(
  purpose: string,
  bookingDate: string
): BankPeriodHint {
  const normalized = normalize(purpose);
  const explicit = explicitMonths(purpose);
  const namedMonths = new Set(
    [...normalized.matchAll(monthNames)].map(
      (match) => germanMonths[match[1]]
    )
  );

  if (explicit.size > 1 || namedMonths.size > 1) {
    return { month: null, source: "ambiguous" };
  }

  if (explicit.size === 1) {
    return {
      month: [...explicit][0],
      source: "explicit",
    };
  }

  if (!/^20\d{2}-(0[1-9]|1[0-2])-\d{2}$/.test(bookingDate)) {
    return { month: null, source: "ambiguous" };
  }

  const year = bookingDate.slice(0, 4);

  if (namedMonths.size === 1) {
    return {
      month: `${year}-${[...namedMonths][0]}-01`,
      source: "month_name",
    };
  }

  return {
    month: `${bookingDate.slice(0, 7)}-01`,
    source: "booking_date",
  };
}
function result(
  status: MatchResult["status"],
  reason: string,
  forMonth: string | null = null,
  studentId: string | null = null
): MatchResult {
  return { status, reason, studentId, forMonth };
}

export function matchCourseFee(
  movement: BankMovement,
  candidates: FeeCandidate[]
): MatchResult {
  if (
    !Number.isSafeInteger(movement.amountCents) ||
    movement.amountCents <= 0
  ) {
    return result("needs_review", "not_positive_income");
  }

  const purpose = movement.remittanceInformation ?? "";
  const payer = movement.counterpartyName ?? "";
  const forMonth = resolveCourseFeeMonth(purpose);

  if (!forMonth) {
    return result("needs_review", "month_missing_or_ambiguous");
  }

  const eligible = candidates.filter(
    (candidate) =>
      candidate.isActive &&
      candidate.feeStartMonth <= forMonth &&
      Number.isSafeInteger(candidate.remainingCents) &&
      candidate.remainingCents > 0
  );

  const explicit = eligible.filter(
    (candidate) =>
      containsFullName(purpose, candidate.studentName)
  );

  if (explicit.length > 1) {
    return result("needs_review", "multiple_students_named", forMonth);
  }

  let selected: FeeCandidate | null = null;

  if (explicit.length === 1) {
    selected = explicit[0];
  } else {
    const byPayer = eligible.filter(
      (candidate) =>
        containsFullName(payer, candidate.studentName) ||
        candidate.guardianNames.some(
          (guardian) => containsFullName(payer, guardian)
        )
    );

    if (byPayer.length > 1) {
      return result("needs_review", "shared_payer_or_guardian", forMonth);
    }

    if (byPayer.length === 1) {
      selected = byPayer[0];
    }
  }

  if (!selected) {
    return result("unmatched", "no_unique_student", forMonth);
  }

  if (movement.amountCents !== selected.remainingCents) {
    return result("needs_review", "amount_differs", forMonth);
  }

  return result(
    "suggested",
    "unique_name_month_amount",
    forMonth,
    selected.studentId
  );
}