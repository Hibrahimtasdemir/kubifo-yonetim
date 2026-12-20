-- BANK-01B.1: Sparkasse bank statement import foundation.
-- Foundation only: no import, matching or payment posting RPC.
-- Sensitive bank information must be encrypted by the server before insertion.
-- No raw CSV file content is stored.

begin;

create table public.bank_import_batches (
  id uuid primary key default gen_random_uuid(),

  finance_account_id uuid not null
    references public.finance_accounts(id) on delete restrict,

  source_format text not null default 'sparkasse_csv'
    check (source_format = 'sparkasse_csv'),

  file_sha256 text not null
    check (file_sha256 ~ '^[a-f0-9]{64}$'),

  file_size_bytes bigint not null
    check (file_size_bytes > 0),

  row_count integer not null
    check (row_count >= 0),

  status text not null default 'imported'
    check (status in ('imported', 'reviewed', 'archived')),

  created_by_user_id uuid
    references auth.users(id) on delete set null,

  created_at timestamptz not null default now(),

  constraint bank_import_batches_file_unique
    unique (finance_account_id, file_sha256),

  constraint bank_import_batches_id_account_unique
    unique (id, finance_account_id)
);

create index bank_import_batches_created_idx
  on public.bank_import_batches (created_at desc);

create table public.bank_transactions (
  id uuid primary key default gen_random_uuid(),

  batch_id uuid not null,
  finance_account_id uuid not null,

  source_row_number integer not null
    check (source_row_number > 0),

  booking_date date not null,
  value_date date,

  amount numeric(12,2) not null
    check (amount <> 0),

  currency text not null default 'EUR'
    check (currency = 'EUR'),

  -- Optional stable bank transaction ID, stored as a keyed digest.
  bank_entry_id_hash text
    check (
      bank_entry_id_hash is null
      or bank_entry_id_hash ~ '^[a-f0-9]{64}$'
    ),

  -- Non-unique comparison fingerprint for possible duplicates.
  candidate_fingerprint text
    check (
      candidate_fingerprint is null
      or candidate_fingerprint ~ '^[a-f0-9]{64}$'
    ),

  -- Sensitive text is encrypted before database insertion.
  counterparty_name_encrypted text,
  counterparty_iban_encrypted text,
  counterparty_iban_hash text
    check (
      counterparty_iban_hash is null
      or counterparty_iban_hash ~ '^[a-f0-9]{64}$'
    ),

  remittance_encrypted text,

  status text not null default 'pending'
    check (
      status in (
        'pending',
        'needs_review',
        'partially_allocated',
        'allocated',
        'ignored'
      )
    ),

  reviewed_by_user_id uuid
    references auth.users(id) on delete set null,

  reviewed_at timestamptz,

  created_at timestamptz not null default now(),

  constraint bank_transactions_batch_account_fk
    foreign key (batch_id, finance_account_id)
    references public.bank_import_batches(id, finance_account_id)
    on delete restrict,

  constraint bank_transactions_batch_row_unique
    unique (batch_id, source_row_number)
);

-- Enforce exact deduplication only for reliable bank-issued IDs.
create unique index bank_transactions_bank_entry_unique
  on public.bank_transactions (
    finance_account_id,
    bank_entry_id_hash
  )
  where bank_entry_id_hash is not null;

create index bank_transactions_account_date_idx
  on public.bank_transactions (
    finance_account_id,
    booking_date desc
  );

create index bank_transactions_status_idx
  on public.bank_transactions (status, created_at desc);

create index bank_transactions_fingerprint_idx
  on public.bank_transactions (
    finance_account_id,
    candidate_fingerprint
  )
  where candidate_fingerprint is not null;

create table public.bank_transaction_allocations (
  id uuid primary key default gen_random_uuid(),

  transaction_id uuid not null
    references public.bank_transactions(id) on delete restrict,

  payment_id uuid not null
    references public.payments(id) on delete restrict,

  amount numeric(12,2) not null
    check (amount > 0),

  created_by_user_id uuid
    references auth.users(id) on delete set null,

  created_at timestamptz not null default now(),

  constraint bank_transaction_allocations_pair_unique
    unique (transaction_id, payment_id),

  constraint bank_transaction_allocations_payment_unique
    unique (payment_id)
);

create index bank_transaction_allocations_transaction_idx
  on public.bank_transaction_allocations (transaction_id);

-- No direct public/client access.
alter table public.bank_import_batches enable row level security;
alter table public.bank_transactions enable row level security;
alter table public.bank_transaction_allocations enable row level security;

revoke all on public.bank_import_batches
  from public, anon, authenticated;

revoke all on public.bank_transactions
  from public, anon, authenticated;

revoke all on public.bank_transaction_allocations
  from public, anon, authenticated;

grant select, insert, update, delete
  on public.bank_import_batches to service_role;

grant select, insert, update, delete
  on public.bank_transactions to service_role;

grant select, insert, update, delete
  on public.bank_transaction_allocations to service_role;

comment on table public.bank_import_batches is
  'BANK-01: Bank statement import batches without raw file content.';

comment on table public.bank_transactions is
  'BANK-01: Imported bank entries. Sensitive fields are app-encrypted.';

comment on table public.bank_transaction_allocations is
  'BANK-01: Links confirmed payments to imported bank entries.';

-- The atomic approval RPC will later validate:
-- 1. Bank account code = manual_bank.
-- 2. Positive incoming transactions only.
-- 3. Total allocations cannot exceed the bank amount.
-- 4. Payment method, posting status and transaction consistency.
-- 5. Concurrency locking and duplicate confirmation.
-- 6. Role authorization and auditable approval.
-- Until then, the application must not insert allocation records.

commit;