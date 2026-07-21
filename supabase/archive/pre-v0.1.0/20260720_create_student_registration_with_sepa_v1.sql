-- KUBIFO APP
-- Öğrenci kaydı + SEPA mandatını tek transaction içinde oluşturur.
--
-- Ön koşullar:
-- 1. create_student_registration_v2 fonksiyonu mevcut olmalıdır.
-- 2. education_fee_plans tablosu mevcut olmalıdır.
-- 3. student_sepa_mandates tablosu mevcut olmalıdır.

create or replace function public.create_student_registration_with_sepa_v1(
  p_student_first_name text,
  p_student_last_name text,
  p_birth_date date,
  p_student_notes text,
  p_school_name text,
  p_school_grade text,
  p_guardian_first_name text,
  p_guardian_last_name text,
  p_guardian_phone text,
  p_guardian_email text,
  p_guardian_street_address text,
  p_guardian_postal_code text,
  p_guardian_city text,
  p_course_id_1 uuid,
  p_course_id_2 uuid,
  p_course_id_3 uuid,
  p_course_id_4 uuid,
  p_class_id uuid,
  p_fee_plan_id uuid,
  p_gdpr_consent boolean,
  p_registration_date date,
  p_mandate_reference text,
  p_account_holder text,
  p_iban_encrypted text,
  p_iban_last4 text,
  p_iban_country_code text,
  p_iban_hash text,
  p_bic text,
  p_bank_name text,
  p_mandate_place text,
  p_mandate_signed_date date,
  p_authorization_version text,
  p_sepa_consent boolean,
  p_created_by uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_student_id uuid;
  v_guardian_id uuid;
  v_mandate_id uuid;

  v_academic_year text;
  v_monthly_fee numeric(12, 2);
  v_registration_fee numeric(12, 2);
  v_annual_material_fee numeric(12, 2);
  v_collection_day smallint;
  v_initial_total numeric(12, 2);
begin
  if coalesce(p_gdpr_consent, false) is not true then
    raise exception 'GDPR consent is required.';
  end if;

  if coalesce(p_sepa_consent, false) is not true then
    raise exception 'SEPA mandate consent is required.';
  end if;

  select
    academic_year,
    monthly_fee,
    registration_fee,
    annual_material_fee,
    collection_day
  into
    v_academic_year,
    v_monthly_fee,
    v_registration_fee,
    v_annual_material_fee,
    v_collection_day
  from public.education_fee_plans
  where id = p_fee_plan_id
    and is_active = true
    and p_registration_date
      between valid_from and valid_until
  for share;

  if not found then
    raise exception
      'Active fee plan not found or registration date is outside its validity period.';
  end if;

  v_initial_total :=
    v_monthly_fee +
    v_registration_fee +
    v_annual_material_fee;

  v_student_id :=
    public.create_student_registration_v2(
      p_student_first_name =>
        p_student_first_name,
      p_student_last_name =>
        p_student_last_name,
      p_birth_date =>
        p_birth_date,
      p_student_notes =>
        p_student_notes,
      p_school_name =>
        p_school_name,
      p_school_grade =>
        p_school_grade,
      p_guardian_first_name =>
        p_guardian_first_name,
      p_guardian_last_name =>
        p_guardian_last_name,
      p_guardian_phone =>
        p_guardian_phone,
      p_guardian_email =>
        p_guardian_email,
      p_guardian_street_address =>
        p_guardian_street_address,
      p_guardian_postal_code =>
        p_guardian_postal_code,
      p_guardian_city =>
        p_guardian_city,
      p_course_id_1 =>
        p_course_id_1,
      p_course_id_2 =>
        p_course_id_2,
      p_course_id_3 =>
        p_course_id_3,
      p_course_id_4 =>
        p_course_id_4,
      p_class_id =>
        p_class_id,
      p_monthly_fee =>
        v_monthly_fee,
      p_registration_fee =>
        v_registration_fee,
      p_annual_material_fee =>
        v_annual_material_fee,
      p_gdpr_consent =>
        p_gdpr_consent,
      p_registration_date =>
        p_registration_date
    );

  select
    sg.guardian_id
  into
    v_guardian_id
  from public.student_guardians sg
  where sg.student_id =
    v_student_id
    and sg.is_primary = true
  limit 1;

  if v_guardian_id is null then
    raise exception
      'Primary guardian could not be resolved after student registration.';
  end if;

  insert into public.student_sepa_mandates (
    student_id,
    guardian_id,
    fee_plan_id,
    mandate_reference,
    account_holder,
    iban_encrypted,
    iban_last4,
    iban_country_code,
    iban_hash,
    bic,
    bank_name,
    mandate_place,
    mandate_signed_date,
    collection_day,
    mandate_type,
    authorization_version,
    is_active,
    created_by,
    updated_by
  )
  values (
    v_student_id,
    v_guardian_id,
    p_fee_plan_id,
    upper(trim(p_mandate_reference)),
    trim(p_account_holder),
    p_iban_encrypted,
    upper(trim(p_iban_last4)),
    upper(trim(p_iban_country_code)),
    lower(trim(p_iban_hash)),
    nullif(
      upper(
        regexp_replace(
          coalesce(p_bic, ''),
          '\s+',
          '',
          'g'
        )
      ),
      ''
    ),
    nullif(trim(p_bank_name), ''),
    trim(p_mandate_place),
    p_mandate_signed_date,
    v_collection_day,
    'recurring',
    trim(p_authorization_version),
    true,
    p_created_by,
    p_created_by
  )
  returning id
  into v_mandate_id;

  return jsonb_build_object(
    'student_id',
      v_student_id,
    'mandate_id',
      v_mandate_id,
    'mandate_reference',
      upper(trim(p_mandate_reference)),
    'fee_plan_id',
      p_fee_plan_id,
    'academic_year',
      v_academic_year,
    'monthly_fee',
      v_monthly_fee,
    'registration_fee',
      v_registration_fee,
    'annual_material_fee',
      v_annual_material_fee,
    'initial_total',
      v_initial_total,
    'collection_day',
      v_collection_day,
    'iban_last4',
      upper(trim(p_iban_last4)),
    'iban_country_code',
      upper(trim(p_iban_country_code))
  );
end;
$$;

revoke all on function
  public.create_student_registration_with_sepa_v1(
    text,
    text,
    date,
    text,
    text,
    text,
    text,
    text,
    text,
    text,
    text,
    text,
    text,
    uuid,
    uuid,
    uuid,
    uuid,
    uuid,
    uuid,
    boolean,
    date,
    text,
    text,
    text,
    text,
    text,
    text,
    text,
    text,
    text,
    date,
    text,
    boolean,
    uuid
  )
from public, anon, authenticated;

grant execute on function
  public.create_student_registration_with_sepa_v1(
    text,
    text,
    date,
    text,
    text,
    text,
    text,
    text,
    text,
    text,
    text,
    text,
    text,
    uuid,
    uuid,
    uuid,
    uuid,
    uuid,
    uuid,
    boolean,
    date,
    text,
    text,
    text,
    text,
    text,
    text,
    text,
    text,
    text,
    date,
    text,
    boolean,
    uuid
  )
to service_role;

comment on function
  public.create_student_registration_with_sepa_v1(
    text,
    text,
    date,
    text,
    text,
    text,
    text,
    text,
    text,
    text,
    text,
    text,
    text,
    uuid,
    uuid,
    uuid,
    uuid,
    uuid,
    uuid,
    boolean,
    date,
    text,
    text,
    text,
    text,
    text,
    text,
    text,
    text,
    text,
    date,
    text,
    boolean,
    uuid
  )
is
  'Öğrenci, veli bağlantısı, eğitim kaydı, kayıt detayları ve şifreli SEPA mandatını tek transaction içinde oluşturur.';