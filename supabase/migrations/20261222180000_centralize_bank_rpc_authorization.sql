-- BANK-01D.2C.1
-- Centralize database-level bank RPC authorization.
-- Use actual assigned roles instead of the primary portal role.

begin;

create or replace function public.is_authorized_bank_actor(
    p_actor_user_id uuid
)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
begin

    if p_actor_user_id is null then
        return false;
    end if;

    -- Profile must be active and not pending.
    -- Lock the profile against concurrent changes.

    perform 1
    from public.user_profiles
    where id = p_actor_user_id
      and is_active = true
      and role <> 'pending'
    for share;

    if not found then
        return false;
    end if;

    -- Check and lock an actual assigned financial role.

    perform 1
    from public.user_roles
    where user_id = p_actor_user_id
      and role in ('admin', 'finance')
    order by role
    limit 1
    for share;

    return found;

end;
$$;

revoke all on function
    public.is_authorized_bank_actor(uuid)
from public, anon, authenticated;

grant execute on function
    public.is_authorized_bank_actor(uuid)
to service_role;

comment on function
    public.is_authorized_bank_actor(uuid)
is
    'BANK-01: Checks active non-pending profiles and actual assigned admin or finance roles.';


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
  if not public.is_authorized_bank_actor(p_actor_user_id) then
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

create or replace function public.approve_bank_course_fee_payment(
    p_transaction_id uuid,
    p_actor_user_id uuid,
    p_student_id uuid,
    p_for_month date
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare

    v_account_id uuid;

    v_transaction public.bank_transactions%rowtype;
    v_payment public.payments%rowtype;

    v_enrollment_count bigint;
    v_monthly_fee numeric;
    v_fee_start_date date;
    v_fee_end_date date;

    v_paid_amount numeric;
    v_remaining_amount numeric;

    v_payment_id uuid;
    v_allocation_id uuid;
    v_affected_rows bigint;

begin

    -- 1. Verify the authorized application actor.
    -- Same database-level role check as the import RPC.

    if not public.is_authorized_bank_actor(p_actor_user_id) then
        raise exception 'BANK_APPROVAL_FORBIDDEN';
    end if;

    -- 2. Validate identifiers and the fee period.

    if p_transaction_id is null
       or p_student_id is null
       or p_for_month is null then

        raise exception 'BANK_APPROVAL_INVALID_INPUT';

    end if;

    if not isfinite(p_for_month) then
        raise exception 'BANK_APPROVAL_INVALID_PERIOD';
    end if;

    if p_for_month <>
        date_trunc('month', p_for_month)::date
    then
        raise exception 'BANK_APPROVAL_INVALID_PERIOD';
    end if;

    if p_for_month < date '2000-01-01'
       or p_for_month > date '2099-12-01'
    then
        raise exception 'BANK_APPROVAL_INVALID_PERIOD';
    end if;

    -- 3. Identify the finance account.
    -- Lock the account before the transaction,
    -- using the same account lock as the import RPC.

    select finance_account_id
      into v_account_id
    from public.bank_transactions
    where id = p_transaction_id;

    if not found then
        raise exception 'BANK_APPROVAL_TRANSACTION_NOT_FOUND';
    end if;

    perform 1
    from public.finance_accounts
    where id = v_account_id
      and code = 'manual_bank'
      and is_active = true
    for update;

    if not found then
        raise exception 'BANK_APPROVAL_INVALID_ACCOUNT';
    end if;

    -- 4. Lock the bank transaction.

    select *
      into v_transaction
    from public.bank_transactions
    where id = p_transaction_id
    for update;

    if not found then
        raise exception 'BANK_APPROVAL_TRANSACTION_NOT_FOUND';
    end if;

    if v_transaction.finance_account_id
        is distinct from v_account_id
    then
        raise exception 'BANK_APPROVAL_ACCOUNT_CHANGED';
    end if;

    if v_transaction.currency <> 'EUR'
       or v_transaction.amount <= 0
    then
        raise exception 'BANK_APPROVAL_NOT_POSITIVE_INCOME';
    end if;

    if not isfinite(v_transaction.booking_date) then
        raise exception 'BANK_APPROVAL_INVALID_BOOKING_DATE';
    end if;

    -- 5. Validate batch status.

    perform 1
    from public.bank_import_batches
    where id = v_transaction.batch_id
      and finance_account_id = v_account_id
      and status in ('imported', 'reviewed')
    for share;

    if not found then
        raise exception 'BANK_APPROVAL_INVALID_BATCH';
    end if;

    -- 6. Prevent repeated allocation.

    if exists (
        select 1
        from public.bank_transaction_allocations
        where transaction_id = p_transaction_id
    ) then
        raise exception 'BANK_APPROVAL_ALREADY_ALLOCATED';
    end if;

    if v_transaction.status <> 'pending' then
        raise exception 'BANK_APPROVAL_INVALID_STATUS';
    end if;

    -- 7. Fail closed if duplicate comparison
    -- information is unavailable.

    if v_transaction.candidate_fingerprint is null then
        raise exception 'BANK_APPROVAL_FINGERPRINT_REQUIRED';
    end if;

    -- Check again across all imports.
    -- An older pending movement might have acquired
    -- a duplicate candidate through a later import.

    if exists (
        select 1
        from public.bank_transactions t
        where t.finance_account_id = v_account_id
          and t.candidate_fingerprint =
              v_transaction.candidate_fingerprint
          and t.id <> p_transaction_id
    ) then
        raise exception 'BANK_APPROVAL_DUPLICATE_REVIEW_REQUIRED';
    end if;

    -- 8. Serialize student/month payment creation.
    -- Use the same lock as the existing payment trigger.

    perform pg_advisory_xact_lock(
        hashtext(p_student_id::text),
        hashtext(p_for_month::text)
    );

    -- 9. Verify and lock the student.

    perform 1
    from public.students
    where id = p_student_id
      and is_active = true
      and profile_data_erased = false
    for update;

    if not found then
        raise exception 'BANK_APPROVAL_INVALID_STUDENT';
    end if;

    -- Lock the student's existing enrollment records.

    perform 1
    from public.enrollments
    where student_id = p_student_id
    order by id
    for update;

    select count(*)
      into v_enrollment_count
    from public.enrollments
    where student_id = p_student_id
      and is_active = true;

    if v_enrollment_count <> 1 then
        raise exception 'BANK_APPROVAL_AMBIGUOUS_ENROLLMENT';
    end if;

    select
        monthly_fee,
        start_date,
        end_date
    into
        v_monthly_fee,
        v_fee_start_date,
        v_fee_end_date
    from public.enrollments
    where student_id = p_student_id
      and is_active = true;

    if not found
       or v_monthly_fee is null
       or v_monthly_fee <= 0
       or v_monthly_fee <> round(v_monthly_fee, 2)
    then
        raise exception 'BANK_APPROVAL_INVALID_MONTHLY_FEE';
    end if;

    if p_for_month <
        date_trunc('month', v_fee_start_date)::date
    then
        raise exception 'BANK_APPROVAL_BEFORE_FEE_START';
    end if;

    if v_fee_end_date is not null
       and p_for_month >
           date_trunc('month', v_fee_end_date)::date
    then
        raise exception 'BANK_APPROVAL_AFTER_FEE_END';
    end if;

    -- 10. Calculate the current remaining balance.

    select coalesce(sum(amount), 0)
      into v_paid_amount
    from public.payments
    where student_id = p_student_id
      and payment_type = 'course_fee'
      and for_month = p_for_month
      and status = 'posted';

    v_remaining_amount :=
        greatest(
            round(v_monthly_fee, 2) -
            round(v_paid_amount, 2),
            0
        );

    if v_remaining_amount <= 0 then
        raise exception 'BANK_APPROVAL_ALREADY_PAID';
    end if;

    -- This package supports exact full remaining
    -- balance payments only.

    if v_transaction.amount <> v_remaining_amount then
        raise exception 'BANK_APPROVAL_AMOUNT_MISMATCH';
    end if;

    -- 11. Create the payment through the existing RPC.
    -- Preserve existing payment validation,
    -- overpayment protection and receipt numbering.

    v_payment_id := public.create_general_payment(
        p_student_id,
        null,
        null,
        'course_fee',
        'manual_bank',
        v_transaction.amount,
        v_transaction.booking_date,
        p_for_month,
        null,
        null
    );

    -- 12. Verify the resulting payment.

    select *
      into v_payment
    from public.payments
    where id = v_payment_id;

    if not found then
        raise exception 'BANK_APPROVAL_PAYMENT_NOT_CREATED';
    end if;

    if v_payment.student_id
          is distinct from p_student_id

       or v_payment.status
          is distinct from 'posted'

       or v_payment.payment_type
          is distinct from 'course_fee'

       or v_payment.payment_method
          is distinct from 'manual_bank'

       or v_payment.amount
          is distinct from v_transaction.amount

       or v_payment.payment_date
          is distinct from v_transaction.booking_date

       or v_payment.for_month
          is distinct from p_for_month

       or v_payment.receipt_number is null

    then
        raise exception 'BANK_APPROVAL_PAYMENT_INCONSISTENT';
    end if;

    -- 13. Link bank movement and payment.

    insert into public.bank_transaction_allocations (
        transaction_id,
        payment_id,
        amount,
        created_by_user_id
    )
    values (
        p_transaction_id,
        v_payment_id,
        v_transaction.amount,
        p_actor_user_id
    )
    returning id into v_allocation_id;

    -- 14. Mark the transaction as allocated.

    update public.bank_transactions
    set
        status = 'allocated',
        reviewed_by_user_id = p_actor_user_id,
        reviewed_at = now()
    where id = p_transaction_id
      and status = 'pending';

    get diagnostics v_affected_rows = row_count;

    if v_affected_rows <> 1 then
        raise exception 'BANK_APPROVAL_STATUS_UPDATE_FAILED';
    end if;

    -- 15. Write a privacy-safe audit record
    -- inside the same database transaction.
    -- Never include decrypted bank information,
    -- names, IBANs, remittance text or secrets.

    insert into public.audit_logs (
        actor_user_id,
        action,
        entity_type,
        entity_id,
        summary,
        metadata
    )
    values (
        p_actor_user_id,
        'payment_created',
        'payment',
        v_payment_id,
        'Ödeme kaydı oluşturuldu.',
        jsonb_build_object(
            'source', 'bank_import',
            'transaction_id', p_transaction_id,
            'allocation_id', v_allocation_id,
            'student_id', p_student_id,
            'amount', v_transaction.amount,
            'currency', 'EUR',
            'payment_date', v_transaction.booking_date,
            'for_month', p_for_month,
            'payment_type', 'course_fee',
            'payment_method', 'manual_bank'
        )
    );

    -- 16. Return only necessary result metadata.

    return jsonb_build_object(
        'transaction_id', p_transaction_id,
        'payment_id', v_payment_id,
        'allocation_id', v_allocation_id,
        'amount', v_transaction.amount,
        'for_month', p_for_month,
        'status', 'allocated'
    );

end;
$$;

create or replace function public.reverse_bank_course_fee_allocation(
    p_transaction_id uuid,
    p_actor_user_id uuid,
    p_reason text
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare

    v_account_id uuid;

    v_transaction public.bank_transactions%rowtype;
    v_allocation public.bank_transaction_allocations%rowtype;
    v_payment public.payments%rowtype;

    v_allocation_count bigint;
    v_affected_rows bigint;

    v_reason text;

begin

    -- Authorization.

    if not public.is_authorized_bank_actor(p_actor_user_id) then
        raise exception 'BANK_REVERSAL_FORBIDDEN';
    end if;

    -- Input validation.

    if p_transaction_id is null then
        raise exception 'BANK_REVERSAL_INVALID_INPUT';
    end if;

    v_reason := trim(coalesce(p_reason, ''));

    if char_length(v_reason) < 10
       or char_length(v_reason) > 500
    then
        raise exception 'BANK_REVERSAL_INVALID_REASON';
    end if;

    -- Identify finance account.

    select finance_account_id
      into v_account_id
    from public.bank_transactions
    where id = p_transaction_id;

    if not found then
        raise exception 'BANK_REVERSAL_TRANSACTION_NOT_FOUND';
    end if;

    -- Share the account locking protocol
    -- used by import and approval.
    --
    -- Inactive bank accounts are also eligible
    -- for a historical correction.

    perform 1
    from public.finance_accounts
    where id = v_account_id
      and code = 'manual_bank'
    for update;

    if not found then
        raise exception 'BANK_REVERSAL_INVALID_ACCOUNT';
    end if;

    -- Lock the bank movement.

    select *
      into v_transaction
    from public.bank_transactions
    where id = p_transaction_id
    for update;

    if not found then
        raise exception 'BANK_REVERSAL_TRANSACTION_NOT_FOUND';
    end if;

    if v_transaction.finance_account_id
        is distinct from v_account_id
    then
        raise exception 'BANK_REVERSAL_ACCOUNT_CHANGED';
    end if;

    if v_transaction.status <> 'allocated' then
        raise exception 'BANK_REVERSAL_INVALID_STATUS';
    end if;

    if v_transaction.currency <> 'EUR'
       or v_transaction.amount <= 0
    then
        raise exception 'BANK_REVERSAL_INVALID_AMOUNT';
    end if;

    -- Only one active full allocation is supported
    -- in the BANK-01D package.

    select count(*)
      into v_allocation_count
    from public.bank_transaction_allocations
    where transaction_id = p_transaction_id
      and reversed_at is null;

    if v_allocation_count <> 1 then
        raise exception 'BANK_REVERSAL_AMBIGUOUS_ALLOCATION';
    end if;

    select *
      into v_allocation
    from public.bank_transaction_allocations
    where transaction_id = p_transaction_id
      and reversed_at is null
    for update;

    if not found then
        raise exception 'BANK_REVERSAL_ALLOCATION_NOT_FOUND';
    end if;

    if v_allocation.amount <>
        v_transaction.amount
    then
        raise exception 'BANK_REVERSAL_AMOUNT_MISMATCH';
    end if;

    -- Lock the linked payment.

    select *
      into v_payment
    from public.payments
    where id = v_allocation.payment_id
    for update;

    if not found then
        raise exception 'BANK_REVERSAL_PAYMENT_NOT_FOUND';
    end if;

    -- Verify payment consistency.

    if v_payment.status <> 'posted'
       or v_payment.payment_type <> 'course_fee'
       or v_payment.payment_method <> 'manual_bank'
       or v_payment.student_id is null
       or v_payment.for_month is null
       or v_payment.amount <> v_allocation.amount
       or v_payment.payment_date <>
          v_transaction.booking_date
    then
        raise exception 'BANK_REVERSAL_PAYMENT_INCONSISTENT';
    end if;

    -- Serialize with other course-fee payments.

    perform pg_advisory_xact_lock(
        hashtext(v_payment.student_id::text),
        hashtext(v_payment.for_month::text)
    );

    -- Mark allocation as reversed.
    -- Do not delete allocation history.

    update public.bank_transaction_allocations
    set
        reversed_at = now(),
        reversed_by_user_id = p_actor_user_id
    where id = v_allocation.id
      and reversed_at is null;

    get diagnostics v_affected_rows = row_count;

    if v_affected_rows <> 1 then
        raise exception 'BANK_REVERSAL_ALLOCATION_UPDATE_FAILED';
    end if;

    -- Use the existing payment cancellation RPC.
    -- The protection trigger now permits this
    -- cancellation because the allocation is reversed.

    perform public.cancel_payment(
        v_payment.id,
        v_reason
    );

    if not exists (
        select 1
        from public.payments
        where id = v_payment.id
          and status = 'cancelled'
          and cancelled_at is not null
          and cancellation_reason = v_reason
    ) then
        raise exception 'BANK_REVERSAL_PAYMENT_CANCELLATION_FAILED';
    end if;

    -- Return the original bank movement to review.

    update public.bank_transactions
    set
        status = 'needs_review',
        reviewed_by_user_id = p_actor_user_id,
        reviewed_at = now()
    where id = p_transaction_id
      and status = 'allocated';

    get diagnostics v_affected_rows = row_count;

    if v_affected_rows <> 1 then
        raise exception 'BANK_REVERSAL_STATUS_UPDATE_FAILED';
    end if;

    -- Atomic privacy-safe audit record.

    insert into public.audit_logs (
        actor_user_id,
        action,
        entity_type,
        entity_id,
        summary,
        metadata
    )
    values (
        p_actor_user_id,
        'payment_cancelled',
        'payment',
        v_payment.id,
        'Banka hareketiyle eşleştirilen ödeme iptal edildi.',
        jsonb_build_object(
            'source', 'bank_import_reversal',
            'transaction_id', p_transaction_id,
            'allocation_id', v_allocation.id,
            'student_id', v_payment.student_id,
            'amount', v_payment.amount,
            'currency', 'EUR',
            'for_month', v_payment.for_month,
            'status', 'needs_review'
        )
    );

    return jsonb_build_object(
        'transaction_id', p_transaction_id,
        'payment_id', v_payment.id,
        'allocation_id', v_allocation.id,
        'status', 'needs_review',
        'payment_status', 'cancelled'
    );

end;
$$;

revoke all on function public.import_bank_statement(
    uuid, uuid, text, bigint, jsonb
)
from public, anon, authenticated;

grant execute on function public.import_bank_statement(
    uuid, uuid, text, bigint, jsonb
)
to service_role;

revoke all on function public.approve_bank_course_fee_payment(
    uuid, uuid, uuid, date
)
from public, anon, authenticated;

grant execute on function public.approve_bank_course_fee_payment(
    uuid, uuid, uuid, date
)
to service_role;

revoke all on function public.reverse_bank_course_fee_allocation(
    uuid, uuid, text
)
from public, anon, authenticated;

grant execute on function public.reverse_bank_course_fee_allocation(
    uuid, uuid, text
)
to service_role;

commit;