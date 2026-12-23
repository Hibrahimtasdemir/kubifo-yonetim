-- BANK-01D.2A
-- Atomic approval of an exact course-fee bank payment.
-- No partial or multi-student allocations.
-- No automatic approval.
-- Linked payment cancellation requires a dedicated reversal flow.

begin;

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

    perform 1
    from public.user_profiles
    where id = p_actor_user_id
      and is_active = true
      and role in ('admin', 'finance')
    for share;

    if not found then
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

revoke all on function
    public.approve_bank_course_fee_payment(
        uuid, uuid, uuid, date
    )
from public, anon, authenticated;

grant execute on function
    public.approve_bank_course_fee_payment(
        uuid, uuid, uuid, date
    )
to service_role;

comment on function
    public.approve_bank_course_fee_payment(
        uuid, uuid, uuid, date
    )
is
    'BANK-01D: Atomically approves an exact course-fee bank payment, creates its allocation and writes an audit record.';


-- BANK-01D temporary consistency boundary.
-- Existing generic payment updates must not
-- invalidate a bank allocation.
--
-- Dedicated bank allocation reversal will be
-- implemented before exposing payment approval.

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

create trigger trg_protect_bank_allocated_payment
before update of
    status,
    student_id,
    payment_type,
    payment_method,
    amount,
    payment_date,
    for_month
on public.payments
for each row
execute function public.protect_bank_allocated_payment();

commit;