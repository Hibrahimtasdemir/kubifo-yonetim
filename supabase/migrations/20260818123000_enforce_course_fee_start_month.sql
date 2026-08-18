-- Prevent course-fee payments for months before the student's fee liability starts.
-- Applies to both student-detail payment flow (create_payment)
-- and general payment flow (create_general_payment).

begin;

create or replace function public.create_payment(
  p_student_id uuid,
  p_payment_type text,
  p_payment_method text,
  p_amount numeric,
  p_payment_date date,
  p_for_month date,
  p_note text,
  p_payer_name text
)
returns uuid
language plpgsql
set search_path to 'public'
as $$
declare
  v_payment_id uuid;
  v_payer_name text;
  v_for_month date;
  v_fee_start_date date;
begin
  if p_payment_type is null or p_payment_type not in (
    'course_fee',
    'membership_fee',
    'donation',
    'other'
  ) then
    raise exception 'Geçerli bir ödeme türü seçilmedi.';
  end if;

  if p_payment_method is null or p_payment_method not in (
    'cash',
    'manual_bank'
  ) then
    raise exception 'Geçerli bir ödeme yöntemi seçilmedi.';
  end if;

  if p_amount is null or p_amount <= 0 then
    raise exception 'Ödeme tutarı sıfırdan büyük olmalıdır.';
  end if;

  if p_payment_type = 'course_fee' then
    if p_student_id is null then
      raise exception 'Eğitim aidatı için öğrenci seçilmelidir.';
    end if;

    select
      concat_ws(' ', s.first_name, s.last_name),
      e.start_date
    into
      v_payer_name,
      v_fee_start_date
    from public.students s
    join public.enrollments e
      on e.student_id = s.id
     and e.is_active = true
    where s.id = p_student_id
      and s.is_active = true;

    if not found then
      raise exception 'Öğrenci bulunamadı, aktif değil veya aktif eğitim kaydı yok.';
    end if;

    if p_for_month is null then
      raise exception 'Eğitim aidatı için ödeme ayı seçilmelidir.';
    end if;

    v_for_month := date_trunc('month', p_for_month)::date;

    if v_for_month < date_trunc('month', v_fee_start_date)::date then
      raise exception 'Eğitim aidatı öğrencinin aidat başlangıç ayından önce kaydedilemez.';
    end if;
  else
    v_for_month := null;

    if p_student_id is not null then
      select concat_ws(' ', first_name, last_name)
      into v_payer_name
      from public.students
      where id = p_student_id;

      if not found then
        raise exception 'Seçilen öğrenci bulunamadı.';
      end if;
    else
      v_payer_name := nullif(trim(p_payer_name), '');

      if v_payer_name is null then
        raise exception 'Ödeyen kişinin adı boş bırakılamaz.';
      end if;
    end if;
  end if;

  insert into public.payments (
    student_id,
    payer_name,
    payment_type,
    payment_method,
    amount,
    payment_date,
    for_month,
    note
  )
  values (
    p_student_id,
    v_payer_name,
    p_payment_type,
    p_payment_method,
    round(p_amount, 2),
    coalesce(p_payment_date, current_date),
    v_for_month,
    nullif(trim(p_note), '')
  )
  returning id into v_payment_id;

  return v_payment_id;
end;
$$;

alter function public.create_payment(
  uuid,
  text,
  text,
  numeric,
  date,
  date,
  text,
  text
) owner to postgres;

revoke execute
on function public.create_payment(
  uuid,
  text,
  text,
  numeric,
  date,
  date,
  text,
  text
)
from PUBLIC, anon, authenticated;

grant execute
on function public.create_payment(
  uuid,
  text,
  text,
  numeric,
  date,
  date,
  text,
  text
)
to service_role;

create or replace function public.create_general_payment(
  p_student_id uuid,
  p_association_member_id uuid,
  p_donor_id uuid,
  p_payment_type text,
  p_payment_method text,
  p_amount numeric,
  p_payment_date date,
  p_for_month date,
  p_note text,
  p_payer_name text
)
returns uuid
language plpgsql
set search_path to 'public'
as $$
declare
  v_payment_id uuid;
  v_student_id uuid;
  v_association_member_id uuid;
  v_donor_id uuid;
  v_payer_name text;
  v_for_month date;
  v_fee_start_date date;
begin
  if p_payment_type is null or p_payment_type not in (
    'course_fee',
    'membership_fee',
    'donation',
    'other'
  ) then
    raise exception 'Geçerli bir ödeme türü seçilmedi.';
  end if;

  if p_payment_method is null or p_payment_method not in (
    'cash',
    'manual_bank'
  ) then
    raise exception 'Geçerli bir ödeme yöntemi seçilmedi.';
  end if;

  if p_amount is null or p_amount <= 0 then
    raise exception 'Ödeme tutarı sıfırdan büyük olmalıdır.';
  end if;

  if p_payment_date is null then
    raise exception 'Ödeme tarihi zorunludur.';
  end if;

  if p_payment_type = 'course_fee' then
    if p_student_id is null then
      raise exception 'Eğitim aidatı için öğrenci seçilmelidir.';
    end if;

    if p_association_member_id is not null or p_donor_id is not null then
      raise exception 'Eğitim aidatında üye veya bağışçı bağlantısı kullanılamaz.';
    end if;

    select
      s.id,
      concat_ws(' ', s.first_name, s.last_name),
      e.start_date
    into
      v_student_id,
      v_payer_name,
      v_fee_start_date
    from public.students s
    join public.enrollments e
      on e.student_id = s.id
     and e.is_active = true
    where s.id = p_student_id
      and s.is_active = true;

    if not found then
      raise exception 'Öğrenci bulunamadı, aktif değil veya aktif eğitim kaydı yok.';
    end if;

    if p_for_month is null then
      raise exception 'Eğitim aidatı için ödeme ayı seçilmelidir.';
    end if;

    v_for_month := date_trunc('month', p_for_month)::date;

    if v_for_month < date_trunc('month', v_fee_start_date)::date then
      raise exception 'Eğitim aidatı öğrencinin aidat başlangıç ayından önce kaydedilemez.';
    end if;

  elsif p_payment_type = 'membership_fee' then
    if p_association_member_id is null then
      raise exception 'Üyelik aidatı için üye seçilmelidir.';
    end if;

    if p_student_id is not null or p_donor_id is not null then
      raise exception 'Üyelik aidatında öğrenci veya bağışçı bağlantısı kullanılamaz.';
    end if;

    select
      m.id,
      concat_ws(' ', m.first_name, m.last_name)
    into
      v_association_member_id,
      v_payer_name
    from public.association_members m
    where m.id = p_association_member_id
      and m.status = 'active'
      and m.deleted_at is null;

    if not found then
      raise exception 'Üye bulunamadı veya aktif değil.';
    end if;

    if p_for_month is null then
      raise exception 'Üyelik aidatı için ödeme ayı seçilmelidir.';
    end if;

    v_for_month := date_trunc('month', p_for_month)::date;

  elsif p_payment_type = 'donation' then
    if p_donor_id is null then
      raise exception 'Bağış kaydı için bağışçı seçilmelidir.';
    end if;

    if p_student_id is not null or p_association_member_id is not null then
      raise exception 'Bağış kaydında öğrenci veya üye bağlantısı kullanılamaz.';
    end if;

    select
      d.id,
      d.display_name
    into
      v_donor_id,
      v_payer_name
    from public.donors d
    where d.id = p_donor_id
      and d.is_active = true
      and d.deleted_at is null;

    if not found then
      raise exception 'Bağışçı bulunamadı veya aktif değil.';
    end if;

    if p_for_month is null then
      raise exception 'Bağış kaydı için ödeme ayı seçilmelidir.';
    end if;

    v_for_month := date_trunc('month', p_for_month)::date;

  else
    if
      p_student_id is not null
      or p_association_member_id is not null
      or p_donor_id is not null
    then
      raise exception 'Diğer gelir kaydında öğrenci, üye veya bağışçı bağlantısı kullanılamaz.';
    end if;

    v_payer_name := nullif(trim(p_payer_name), '');

    if v_payer_name is null then
      raise exception 'Ödeyen kişi veya kurum adı boş bırakılamaz.';
    end if;

    v_for_month := null;
  end if;

  insert into public.payments (
    student_id,
    association_member_id,
    donor_id,
    payer_name,
    payment_type,
    payment_method,
    amount,
    payment_date,
    for_month,
    note
  )
  values (
    v_student_id,
    v_association_member_id,
    v_donor_id,
    v_payer_name,
    p_payment_type,
    p_payment_method,
    round(p_amount, 2),
    p_payment_date,
    v_for_month,
    nullif(trim(p_note), '')
  )
  returning id into v_payment_id;

  return v_payment_id;
end;
$$;

alter function public.create_general_payment(
  uuid,
  uuid,
  uuid,
  text,
  text,
  numeric,
  date,
  date,
  text,
  text
) owner to postgres;

revoke execute
on function public.create_general_payment(
  uuid,
  uuid,
  uuid,
  text,
  text,
  numeric,
  date,
  date,
  text,
  text
)
from PUBLIC, anon, authenticated;

grant execute
on function public.create_general_payment(
  uuid,
  uuid,
  uuid,
  text,
  text,
  numeric,
  date,
  date,
  text,
  text
)
to service_role;

commit;