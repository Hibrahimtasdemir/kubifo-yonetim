import "server-only";


import { requireBankAccess } from "@/lib/bank-import/require-bank-access";
import { supabaseAdmin } from "@/lib/supabase/admin";

import {
  decryptBankField,
  type BankRowContext,
} from "@/lib/security/bank-import";

const STATUSES = [
  "pending",
  "needs_review",
  "partially_allocated",
  "allocated",
  "ignored",
] as const;

export type BankTransactionStatus =
  (typeof STATUSES)[number];

export type BankTransactionDirection =
  | "incoming"
  | "outgoing";

export type BankTransactionSearchParams = {
  page?: string | string[];
  batchId?: string | string[];
  dateFrom?: string | string[];
  dateTo?: string | string[];
  direction?: string | string[];
  status?: string | string[];
};

export type BankTransactionFilters = {
  batchId: string;
  dateFrom: string;
  dateTo: string;
  direction: BankTransactionDirection | "";
  status: BankTransactionStatus | "";
};

export type BankTransactionListItem = {
  id: string;
  batchId: string;
  financeAccountId: string;
  sourceRowNumber: number;

  bookingDate: string;
  valueDate: string | null;

  amountCents: number;
  currency: "EUR";

  counterpartyName: string | null;
  remittanceInformation: string | null;

  status: BankTransactionStatus;

  reviewedAt: string | null;
  createdAt: string;
};

export type BankTransactionSummary = {
  totalCount: number;
  incomingCents: string;
  outgoingCents: string;
  needsReviewCount: number;
};

export type BankTransactionListResult =
  | {
      ok: true;
      filters: BankTransactionFilters;
      page: number;
      pageSize: number;
      totalCount: number;
      totalPages: number;
      summary: BankTransactionSummary;
      transactions: BankTransactionListItem[];
    }
  | {
      ok: false;
      filters: BankTransactionFilters;
      error: "invalid_filters";
    };

type BankTransactionRow = {
  id: string;
  batch_id: string;
  finance_account_id: string;
  source_row_number: number;

  booking_date: string;
  value_date: string | null;

  amount: number | string;
  currency: "EUR";

  counterparty_name_encrypted: string | null;
  remittance_encrypted: string | null;

  status: BankTransactionStatus;

  reviewed_at: string | null;
  created_at: string;
};

type BankImportBatchRow = {
  id: string;
  finance_account_id: string;
  file_sha256: string;
};

type BankTransactionSummaryRow = {
  total_count: number | string;
  incoming_cents: string;
  outgoing_cents: string;
  needs_review_count: number | string;
};

const PAGE_SIZE = 25;
const MAX_PAGE = 10_000;

function normalizePage(
  value: string | string[] | undefined
): number {
  if (
    typeof value !== "string" ||
    !/^[1-9]\d*$/.test(value)
  ) {
    return 1;
  }

  const page = Number(value);

  if (
    !Number.isSafeInteger(page) ||
    page > MAX_PAGE
  ) {
    return 1;
  }

  return page;
}

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  if (value.startsWith("0000-")) {
    return false;
  }

  const date = new Date(
    `${value}T00:00:00Z`
  );

  return (
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function isValidStatus(
  value: string
): value is BankTransactionStatus {
  return STATUSES.some(
    (status) => status === value
  );
}

function parseFilters(
  params: BankTransactionSearchParams
): {
  filters: BankTransactionFilters;
  valid: boolean;
} {
  let valid = true;

  function read(
    value: string | string[] | undefined
  ): string {
    if (value === undefined) {
      return "";
    }

    if (typeof value !== "string") {
      valid = false;
      return "";
    }

    return value;
  }

  const rawBatchId = read(params.batchId);

  const validBatchId =
    !rawBatchId ||
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      rawBatchId
    );

  if (!validBatchId) {
    valid = false;
  }

  const batchId = validBatchId
    ? rawBatchId.toLowerCase()
    : "";

  const dateFrom = read(params.dateFrom);
  const dateTo = read(params.dateTo);
  const direction = read(params.direction);
  const status = read(params.status);

  const validFrom =
    !dateFrom || isValidDate(dateFrom);

  const validTo =
    !dateTo || isValidDate(dateTo);

  const normalizedDirection =
    direction === "incoming" ||
    direction === "outgoing"
      ? direction
      : "";

  const normalizedStatus =
    isValidStatus(status)
      ? status
      : "";

  if (!validFrom || !validTo) {
    valid = false;
  }

  if (
    direction &&
    !normalizedDirection
  ) {
    valid = false;
  }

  if (
    status &&
    !normalizedStatus
  ) {
    valid = false;
  }

  if (
    validFrom &&
    validTo &&
    dateFrom &&
    dateTo &&
    dateFrom > dateTo
  ) {
    valid = false;
  }

  return {
    valid,

    filters: {
      batchId,
      dateFrom: validFrom ? dateFrom : "",
      dateTo: validTo ? dateTo : "",
      direction: normalizedDirection,
      status: normalizedStatus,
    },
  };
}

function toAmountCents(
  amount: number | string
): number {
  const numericAmount = Number(amount);

  if (!Number.isFinite(numericAmount)) {
    throw new Error(
      "Invalid stored bank transaction amount."
    );
  }

  const cents = Math.round(
    numericAmount * 100
  );

  if (
    !Number.isSafeInteger(cents) ||
    cents === 0 ||
    Math.abs(cents) > 999_999_999_999
  ) {
    throw new Error(
      "Invalid stored bank transaction amount."
    );
  }

  return cents;
}

function parseSummary(
  row: BankTransactionSummaryRow
): BankTransactionSummary {
  const totalCount = Number(
    row.total_count
  );

  const needsReviewCount = Number(
    row.needs_review_count
  );

  if (
    !Number.isSafeInteger(totalCount) ||
    totalCount < 0 ||
    !Number.isSafeInteger(needsReviewCount) ||
    needsReviewCount < 0 ||
    needsReviewCount > totalCount ||
    typeof row.incoming_cents !== "string" ||
    typeof row.outgoing_cents !== "string" ||
    !/^\d+$/.test(row.incoming_cents) ||
    !/^\d+$/.test(row.outgoing_cents)
  ) {
    throw new Error(
      "Invalid bank transaction summary."
    );
  }

  return {
    totalCount,
    incomingCents: row.incoming_cents,
    outgoingCents: row.outgoing_cents,
    needsReviewCount,
  };
}

export async function getBankTransactions(
  params: BankTransactionSearchParams = {}
): Promise<BankTransactionListResult> {

  await requireBankAccess();

  const { filters, valid } =
    parseFilters(params);

  if (!valid) {
    return {
      ok: false,
      filters,
      error: "invalid_filters",
    };
  }

  const page = normalizePage(params.page);

  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  let query = supabaseAdmin
    .from("bank_transactions")
    .select(
      `
        id,
        batch_id,
        finance_account_id,
        source_row_number,
        booking_date,
        value_date,
        amount,
        currency,
        counterparty_name_encrypted,
        remittance_encrypted,
        status,
        reviewed_at,
        created_at
      `
    );

  if (filters.batchId) {
    query = query.eq(
      "batch_id",
      filters.batchId
    );
  }

  if (filters.dateFrom) {
    query = query.gte(
      "booking_date",
      filters.dateFrom
    );
  }

  if (filters.dateTo) {
    query = query.lte(
      "booking_date",
      filters.dateTo
    );
  }

  if (filters.direction === "incoming") {
    query = query.gt("amount", 0);
  }

  if (filters.direction === "outgoing") {
    query = query.lt("amount", 0);
  }

  if (filters.status) {
    query = query.eq(
      "status",
      filters.status
    );
  }

  const [
    transactionsResult,
    summaryResult,
  ] = await Promise.all([

    query
      .order("booking_date", {
        ascending: false,
      })
      .order("created_at", {
        ascending: false,
      })
      .order("source_row_number", {
        ascending: true,
      })
      .order("id", {
        ascending: true,
      })
      .range(from, to),

    supabaseAdmin.rpc(
      "get_bank_transaction_summary_scoped",
      {
        p_batch_id:
          filters.batchId || null,

        p_date_from:
          filters.dateFrom || null,

        p_date_to:
          filters.dateTo || null,

        p_direction:
          filters.direction || null,

        p_status:
          filters.status || null,
      }
    ),

  ]);

  if (transactionsResult.error) {
    throw new Error(
      "Unable to load bank transactions."
    );
  }

  if (
    summaryResult.error ||
    !Array.isArray(summaryResult.data) ||
    summaryResult.data.length !== 1
  ) {
    throw new Error(
      "Unable to load bank transaction summary."
    );
  }

  const summary = parseSummary(
    summaryResult.data[0] as BankTransactionSummaryRow
  );

  const rows = (
    transactionsResult.data ?? []
  ) as BankTransactionRow[];

  const totalCount = summary.totalCount;

  const totalPages = Math.ceil(
    totalCount / PAGE_SIZE
  );

  if (rows.length === 0) {
    return {
      ok: true,
      filters,
      page,
      pageSize: PAGE_SIZE,
      totalCount,
      totalPages,
      summary,
      transactions: [],
    };
  }

  const batchIds = [
    ...new Set(
      rows.map((row) => row.batch_id)
    ),
  ];

  const {
    data: batchesData,
    error: batchesError,
  } = await supabaseAdmin
    .from("bank_import_batches")
    .select(
      `
        id,
        finance_account_id,
        file_sha256
      `
    )
    .in("id", batchIds);

  if (batchesError) {
    throw new Error(
      "Unable to load bank import batches."
    );
  }

  const batches =
    (batchesData ?? []) as BankImportBatchRow[];

  const batchesById = new Map(
    batches.map((batch) => [
      batch.id,
      batch,
    ])
  );

  let transactions: BankTransactionListItem[];

  try {
    transactions = rows.map((row) => {
      const batch = batchesById.get(
        row.batch_id
      );

      if (
        !batch ||
        batch.finance_account_id !==
          row.finance_account_id
      ) {
        throw new Error(
          "Invalid bank transaction context."
        );
      }

      const context: BankRowContext = {
        financeAccountId:
          row.finance_account_id,

        fileSha256:
          batch.file_sha256,

        sourceRowNumber:
          row.source_row_number,
      };

      return {
        id: row.id,

        batchId: row.batch_id,

        financeAccountId:
          row.finance_account_id,

        sourceRowNumber:
          row.source_row_number,

        bookingDate:
          row.booking_date,

        valueDate:
          row.value_date,

        amountCents:
          toAmountCents(row.amount),

        currency:
          row.currency,

        counterpartyName:
          decryptBankField(
            row.counterparty_name_encrypted,
            "counterparty_name",
            context
          ),

        remittanceInformation:
          decryptBankField(
            row.remittance_encrypted,
            "remittance",
            context
          ),

        status:
          row.status,

        reviewedAt:
          row.reviewed_at,

        createdAt:
          row.created_at,
      };
    });
  } catch {
    throw new Error(
      "Unable to read stored bank transaction data."
    );
  }

  return {
    ok: true,
    filters,
    page,
    pageSize: PAGE_SIZE,
    totalCount,
    totalPages,
    summary,
    transactions,
  };
}