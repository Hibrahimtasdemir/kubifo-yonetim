-- BANK-01B.2c: Allow sparse original source row numbers.
-- Import only. No payments, allocations or receipts.

begin;

create or replace function public.import_bank_statement(
  p_finance_account_id uuid,
  p_actor_user_id uuid,
  p_file_sha256 text,
  p_file_size_bytes bigint,
  p_rows jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_batch_id uuid;
  v_row_count integer;
  v_existing_row_count integer;
  v_inserted_count integer;
  v_review_count integer;
  v_distinct_row_count integer;
  v_min_row integer;
  v_max_row integer;

begin

  -- 1. Authorization
  perform 1
  from public.user_profiles
  where id = p_actor_user_id
    and is_active = true
    and role in ('admin', 'finance')
  for share;

  if not found then
    raise exception 'BANK_IMPORT_FORBIDDEN';
  end if;

  -- 2. Validate file metadata
  if p_file_sha256 is null
    or p_file_sha256 !~ '^[a-f0-9]{64}$'
  then
    raise exception 'BANK_IMPORT_INVALID_FILE_HASH';
  end if;

  if p_file_size_bytes is null
    or p_file_size_bytes <= 0
    or p_file_size_bytes > 700000
  then
    raise exception 'BANK_IMPORT_INVALID_FILE_SIZE';
  end if;

  if jsonb_typeof(p_rows) is distinct from 'array' then
    raise exception 'BANK_IMPORT_INVALID_ROWS';
  end if;

  v_row_count := jsonb_array_length(p_rows);

  if v_row_count < 1 or v_row_count > 20000 then
    raise exception 'BANK_IMPORT_INVALID_ROW_COUNT';
  end if;

  -- 3. Validate and lock finance account.
  -- Serialize imports for the same account.

  perform 1
  from public.finance_accounts
  where id = p_finance_account_id
    and code = 'manual_bank'
    and is_active = true
  for update;

  if not found then
    raise exception 'BANK_IMPORT_INVALID_ACCOUNT';
  end if;

  -- 4. Exact duplicate file detection

  select id, row_count
    into v_batch_id, v_existing_row_count
  from public.bank_import_batches
  where finance_account_id = p_finance_account_id
    and file_sha256 = p_file_sha256;

  if found then
    return jsonb_build_object(
      'batch_id', v_batch_id,
      'already_imported', true,
      'existing_row_count', v_existing_row_count,
      'imported_count', 0,
      'review_count', 0
    );
  end if;

  -- 5. Validate every incoming record.

  if exists (
    select 1
    from jsonb_to_recordset(p_rows) as r(
      source_row_number integer,
      booking_date date,
      value_date date,
      amount_cents bigint,
      currency text,
      candidate_fingerprint text,
      counterparty_name_encrypted text,
      counterparty_iban_encrypted text,
      counterparty_iban_hash text,
      remittance_encrypted text
    )
    where
      r.source_row_number is null
      or r.source_row_number < 2

      or r.booking_date is null
      or not isfinite(r.booking_date)

      or (
        r.value_date is not null
        and not isfinite(r.value_date)
      )

      or r.amount_cents is null
      or r.amount_cents = 0

      or r.amount_cents
        not between -999999999999 and 999999999999

      or r.currency is distinct from 'EUR'

      or r.candidate_fingerprint is null
      or r.candidate_fingerprint
        !~ '^[a-f0-9]{64}$'

      or (
        r.counterparty_iban_hash is not null
        and (
          r.counterparty_iban_hash
            !~ '^[a-f0-9]{64}$'
          or r.counterparty_iban_encrypted is null
        )
      )

      or (
        r.counterparty_name_encrypted is not null
        and r.counterparty_name_encrypted
          !~ '^v1\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]+$'
      )

      or (
        r.counterparty_iban_encrypted is not null
        and r.counterparty_iban_encrypted
          !~ '^v1\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]+$'
      )

      or (
        r.remittance_encrypted is not null
        and r.remittance_encrypted
          !~ '^v1\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]+$'
      )
  ) then
    raise exception 'BANK_IMPORT_INVALID_TRANSACTION';
  end if;

  -- 6. Validate source record numbering.

  select
    count(distinct r.source_row_number),
    min(r.source_row_number),
    max(r.source_row_number)
  into
    v_distinct_row_count,
    v_min_row,
    v_max_row
  from jsonb_to_recordset(p_rows) as r(
    source_row_number integer
  );

  if v_distinct_row_count <> v_row_count
    or v_min_row < 2
    or v_max_row > 20001
  then
    raise exception 'BANK_IMPORT_INVALID_ROW_NUMBERS';
  end if;

  -- 7. Create import batch.

  insert into public.bank_import_batches (
    finance_account_id,
    source_format,
    file_sha256,
    file_size_bytes,
    row_count,
    status,
    created_by_user_id
  )
  values (
    p_finance_account_id,
    'sparkasse_csv',
    p_file_sha256,
    p_file_size_bytes,
    v_row_count,
    'imported',
    p_actor_user_id
  )
  returning id into v_batch_id;

  -- 8. Insert transactions.
  -- Similar entries must never be silently discarded.

  with incoming as (
    select
      r.*,
      count(*) over (
        partition by r.candidate_fingerprint
      ) as fingerprint_count
    from jsonb_to_recordset(p_rows) as r(
      source_row_number integer,
      booking_date date,
      value_date date,
      amount_cents bigint,
      currency text,
      candidate_fingerprint text,
      counterparty_name_encrypted text,
      counterparty_iban_encrypted text,
      counterparty_iban_hash text,
      remittance_encrypted text
    )
  ),
  inserted as (
    insert into public.bank_transactions (
      batch_id,
      finance_account_id,
      source_row_number,
      booking_date,
      value_date,
      amount,
      currency,
      bank_entry_id_hash,
      candidate_fingerprint,
      counterparty_name_encrypted,
      counterparty_iban_encrypted,
      counterparty_iban_hash,
      remittance_encrypted,
      status
    )
    select
      v_batch_id,
      p_finance_account_id,
      i.source_row_number,
      i.booking_date,
      i.value_date,
      i.amount_cents::numeric / 100,
      i.currency,
      null,
      i.candidate_fingerprint,
      i.counterparty_name_encrypted,
      i.counterparty_iban_encrypted,
      i.counterparty_iban_hash,
      i.remittance_encrypted,

      case
        when i.amount_cents < 0
          then 'needs_review'

        when i.fingerprint_count > 1
          then 'needs_review'

        when exists (
          select 1
          from public.bank_transactions as existing
          where existing.finance_account_id
            = p_finance_account_id
            and existing.candidate_fingerprint
              = i.candidate_fingerprint
        )
          then 'needs_review'

        else 'pending'
      end

    from incoming as i

    returning status
  )
  select
    count(*),
    count(*) filter (
      where status = 'needs_review'
    )
  into
    v_inserted_count,
    v_review_count
  from inserted;

  -- 9. Verify complete import.

  if v_inserted_count <> v_row_count then
    raise exception 'BANK_IMPORT_INCOMPLETE';
  end if;

  -- 10. Return non-sensitive metadata only.

  return jsonb_build_object(
    'batch_id', v_batch_id,
    'already_imported', false,
    'imported_count', v_inserted_count,
    'review_count', v_review_count
  );

end;
$$;

-- Server-side execution only.

revoke all on function public.import_bank_statement(
  uuid, uuid, text, bigint, jsonb
)
from public, anon, authenticated;

grant execute on function public.import_bank_statement(
  uuid, uuid, text, bigint, jsonb
)
to service_role;

comment on function public.import_bank_statement(
  uuid, uuid, text, bigint, jsonb
) is
  'BANK-01: Atomic encrypted bank statement import. Does not create payments or allocations.';

commit;