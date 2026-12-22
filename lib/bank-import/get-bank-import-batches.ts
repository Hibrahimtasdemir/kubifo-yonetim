import "server-only";


import { requireBankAccess } from "@/lib/bank-import/require-bank-access";
import { supabaseAdmin } from "@/lib/supabase/admin";

export type BankImportBatchStatus =
  | "imported"
  | "reviewed"
  | "archived";

export type BankImportBatchListItem = {
  id: string;
  financeAccountName: string;
  sourceFormat: "sparkasse_csv";
  rowCount: number;
  status: BankImportBatchStatus;
  createdAt: string;
};

export type BankImportBatchListResult = {
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  batches: BankImportBatchListItem[];
};

type BankImportBatchRow = {
  id: string;
  finance_account_id: string;
  source_format: "sparkasse_csv";
  row_count: number;
  status: BankImportBatchStatus;
  created_at: string;
};

type FinanceAccountRow = {
  id: string;
  name: string;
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

export async function getBankImportBatches(
  requestedPage?: string | string[]
): Promise<BankImportBatchListResult> {

  await requireBankAccess();

  const page = normalizePage(requestedPage);

  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  const {
    data,
    error,
    count,
  } = await supabaseAdmin
    .from("bank_import_batches")
    .select(
      `
        id,
        finance_account_id,
        source_format,
        row_count,
        status,
        created_at
      `,
      { count: "exact" }
    )
    .order("created_at", {
      ascending: false,
    })
    .order("id", {
      ascending: true,
    })
    .range(from, to);

  if (error || count === null) {
    throw new Error(
      "Unable to load bank import batches."
    );
  }

  const rows =
    (data ?? []) as BankImportBatchRow[];

  const totalCount = count;

  const totalPages = Math.ceil(
    totalCount / PAGE_SIZE
  );

  if (rows.length === 0) {
    return {
      page,
      pageSize: PAGE_SIZE,
      totalCount,
      totalPages,
      batches: [],
    };
  }

  const accountIds = [
    ...new Set(
      rows.map(
        (row) => row.finance_account_id
      )
    ),
  ];

  const {
    data: accountsData,
    error: accountsError,
  } = await supabaseAdmin
    .from("finance_accounts")
    .select("id, name")
    .in("id", accountIds);

  if (accountsError) {
    throw new Error(
      "Unable to load bank account information."
    );
  }

  const accounts =
    (accountsData ?? []) as FinanceAccountRow[];

  const accountsById = new Map(
    accounts.map((account) => [
      account.id,
      account.name,
    ])
  );

  const batches =
    rows.map((row): BankImportBatchListItem => {

      const accountName = accountsById.get(
        row.finance_account_id
      );

      if (accountName === undefined) {
        throw new Error(
          "Invalid bank import account context."
        );
      }

      return {
        id: row.id,

        financeAccountName: accountName,

        sourceFormat:
          row.source_format,

        rowCount:
          row.row_count,

        status:
          row.status,

        createdAt:
          row.created_at,
      };
    });

  return {
    page,
    pageSize: PAGE_SIZE,
    totalCount,
    totalPages,
    batches,
  };
}