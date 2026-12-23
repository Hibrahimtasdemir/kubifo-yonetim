-- BANK-01D.2B
-- Atomic reversal of an exact course-fee bank allocation.
-- Keep the original bank movement, payment and allocation history.

begin;

-- 1. Add reversal history.

alter table public.bank_transaction_allocations
    add column reversed_at timestamptz,
    add column reversed_by_user_id uuid
        references auth.users(id)
        on delete set null;

alter table public.bank_transaction_allocations
    add constraint bank_allocations_reversal_state_check
    check (
        reversed_at is not null
        or reversed_by_user_id is null
    );

comment on column
    public.bank_transaction_allocations.reversed_at
is
    'Null for an active allocation. Timestamp for a reversed historical allocation.';

comment on column
    public.bank_transaction_allocations.reversed_by_user_id
is
    'Authorized user who reversed the allocation.';


-- 2. Protect linked payments.
-- Allow cancellation only after the allocation
-- has been marked as reversed.

create or replace function
    public.protect_bank_allocated_payment()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin

    if exists (
        select 1
        from public.bank_transaction_allocations
        where payment_id = old.id
    ) then

        -- Allow the dedicated reversal RPC to
        -- cancel the payment after marking its
        -- allocation as reversed.

        if old.status = 'posted'
           and new.status = 'cancelled'
           and new.cancelled_at is not null
           and nullif(
               trim(new.cancellation_reason),
               ''
           ) is not null

           and (
               new.student_id,
               new.payment_type,
               new.payment_method,
               new.amount,
               new.payment_date,
               new.for_month
           ) is not distinct from (
               old.student_id,
               old.payment_type,
               old.payment_method,
               old.amount,
               old.payment_date,
               old.for_month
           )

           and not exists (
               select 1
               from public.bank_transaction_allocations
               where payment_id = old.id
                 and reversed_at is null
           )
        then

            return new;

        end if;

        -- Active and historical linked payments
        -- must retain their financial information.

        if (
            new.status,
            new.student_id,
            new.payment_type,
            new.payment_method,
            new.amount,
            new.payment_date,
            new.for_month
        ) is distinct from (
            old.status,
            old.student_id,
            old.payment_type,
            old.payment_method,
            old.amount,
            old.payment_date,
            old.for_month
        ) then

            raise exception
                'BANK_ALLOCATED_PAYMENT_REQUIRES_REVERSAL';

        end if;

    end if;

    return new;

end;
$$;

revoke all on function
    public.protect_bank_allocated_payment()
from public, anon, authenticated;

grant execute on function
    public.protect_bank_allocated_payment()
to service_role;


-- 3. Create the atomic reversal RPC.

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

    perform 1
    from public.user_profiles
    where id = p_actor_user_id
      and is_active = true
      and role in ('admin', 'finance')
    for share;

    if not found then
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

revoke all on function
    public.reverse_bank_course_fee_allocation(
        uuid, uuid, text
    )
from public, anon, authenticated;

grant execute on function
    public.reverse_bank_course_fee_allocation(
        uuid, uuid, text
    )
to service_role;

comment on function
    public.reverse_bank_course_fee_allocation(
        uuid, uuid, text
    )
is
    'BANK-01D: Atomically reverses an allocation, cancels the payment, returns the bank movement to review and preserves audit history.';

commit;