-- Prevent education course-fee overpayments for the same student and fee month.
--
-- Partial payments are allowed.
-- However, the total amount of POSTED course-fee payments for a student/month
-- must never exceed the student's active enrollment monthly_fee.
--
-- This protection applies at database level, independently of which
-- application payment flow creates the payment.

begin;

create or replace function public.enforce_course_fee_payment_limit()
returns trigger
language plpgsql
set search_path to 'public'
as $$
declare
  v_monthly_fee numeric;
  v_paid_amount numeric := 0;
  v_remaining_amount numeric := 0;
begin
  -- Only posted education-aidat payments are relevant.
  -- Cancelled payments must not consume the monthly balance.
  if
    new.payment_type <> 'course_fee'
    or new.status <> 'posted'
  then
    return new;
  end if;

  if new.student_id is null then
    raise exception
      'Eğitim aidatı için öğrenci seçilmelidir.';
  end if;

  if new.for_month is null then
    raise exception
      'Eğitim aidatı için ödeme ayı seçilmelidir.';
  end if;

  -- Always store/compare the first day of the selected fee month.
  new.for_month :=
    date_trunc(
      'month',
      new.for_month
    )::date;

  -- Serialize checks for the same student/month.
  -- This reduces the risk of two simultaneous requests both
  -- passing the remaining-balance check.
  perform pg_advisory_xact_lock(
    hashtext(new.student_id::text),
    hashtext(new.for_month::text)
  );

  select
    e.monthly_fee
  into
    v_monthly_fee
  from public.enrollments e
  join public.students s
    on s.id = e.student_id
  where e.student_id = new.student_id
    and e.is_active = true
    and s.is_active = true;

  if not found then
    raise exception
      'Öğrenci bulunamadı, aktif değil veya aktif eğitim kaydı yok.';
  end if;

  select
    coalesce(
      sum(p.amount),
      0
    )
  into
    v_paid_amount
  from public.payments p
  where p.student_id = new.student_id
    and p.payment_type = 'course_fee'
    and p.for_month = new.for_month
    and p.status = 'posted'
    and (
      new.id is null
      or p.id <> new.id
    );

  v_remaining_amount :=
    greatest(
      round(
        coalesce(
          v_monthly_fee,
          0
        ),
        2
      )
      -
      round(
        coalesce(
          v_paid_amount,
          0
        ),
        2
      ),
      0
    );

  if v_remaining_amount <= 0 then
    raise exception
      'Seçilen ayın eğitim aidatı zaten tamamen ödenmiş.';
  end if;

  if round(new.amount, 2) > v_remaining_amount then
    raise exception
      'Seçilen ay için kalan eğitim aidatı % EUR. Daha yüksek tutar kaydedilemez.',
      v_remaining_amount;
  end if;

  return new;
end;
$$;

alter function public.enforce_course_fee_payment_limit()
owner to postgres;

drop trigger if exists trg_enforce_course_fee_payment_limit
on public.payments;

create trigger trg_enforce_course_fee_payment_limit
before insert or update of
  student_id,
  payment_type,
  amount,
  for_month,
  status
on public.payments
for each row
execute function public.enforce_course_fee_payment_limit();

commit;