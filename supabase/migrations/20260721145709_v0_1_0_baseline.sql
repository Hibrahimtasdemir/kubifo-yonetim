


SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;


COMMENT ON SCHEMA "public" IS 'standard public schema';



CREATE EXTENSION IF NOT EXISTS "btree_gist" WITH SCHEMA "public";






CREATE EXTENSION IF NOT EXISTS "pg_stat_statements" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "supabase_vault" WITH SCHEMA "vault";






CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA "extensions";






CREATE TYPE "public"."app_user_role" AS ENUM (
    'admin',
    'finance',
    'teacher',
    'pending'
);


ALTER TYPE "public"."app_user_role" OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."cancel_payment"("p_payment_id" "uuid", "p_cancellation_reason" "text") RETURNS "void"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public'
    AS $$
begin
  if p_payment_id is null then
    raise exception 'Ödeme kaydı belirtilmedi.';
  end if;

  if coalesce(trim(p_cancellation_reason), '') = '' then
    raise exception 'İptal sebebi boş bırakılamaz.';
  end if;

  if not exists (
    select 1
    from public.payments
    where id = p_payment_id
  ) then
    raise exception 'Ödeme kaydı bulunamadı.';
  end if;

  if exists (
    select 1
    from public.payments
    where id = p_payment_id
      and status = 'cancelled'
  ) then
    raise exception 'Bu ödeme zaten iptal edilmiş.';
  end if;

  update public.payments
  set
    status = 'cancelled',
    cancelled_at = now(),
    cancellation_reason = trim(p_cancellation_reason)
  where id = p_payment_id;
end;
$$;


ALTER FUNCTION "public"."cancel_payment"("p_payment_id" "uuid", "p_cancellation_reason" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."create_payment"("p_student_id" "uuid", "p_payment_type" "text", "p_payment_method" "text", "p_amount" numeric, "p_payment_date" "date", "p_for_month" "date", "p_note" "text", "p_payer_name" "text") RETURNS "uuid"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public'
    AS $$
declare
  v_payment_id uuid;
  v_payer_name text;
  v_for_month date;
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
      raise exception 'Kurs aidatı için öğrenci seçilmelidir.';
    end if;

    select concat_ws(' ', first_name, last_name)
    into v_payer_name
    from public.students
    where id = p_student_id;

    if not found then
      raise exception 'Öğrenci bulunamadı.';
    end if;

    if p_for_month is null then
      raise exception 'Kurs aidatı için ödeme ayı seçilmelidir.';
    end if;

    v_for_month := date_trunc('month', p_for_month)::date;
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


ALTER FUNCTION "public"."create_payment"("p_student_id" "uuid", "p_payment_type" "text", "p_payment_method" "text", "p_amount" numeric, "p_payment_date" "date", "p_for_month" "date", "p_note" "text", "p_payer_name" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."create_student_registration"("p_student_first_name" "text", "p_student_last_name" "text", "p_birth_date" "date", "p_student_notes" "text", "p_guardian_first_name" "text", "p_guardian_last_name" "text", "p_guardian_phone" "text", "p_guardian_email" "text", "p_course_id" "uuid", "p_class_id" "uuid", "p_monthly_fee" numeric) RETURNS "uuid"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public'
    AS $$
declare
  v_student_id uuid;
  v_guardian_id uuid;
begin
  if coalesce(trim(p_student_first_name), '') = '' then
    raise exception 'Öğrenci adı boş bırakılamaz.';
  end if;

  if coalesce(trim(p_student_last_name), '') = '' then
    raise exception 'Öğrenci soyadı boş bırakılamaz.';
  end if;

  if coalesce(trim(p_guardian_first_name), '') = '' then
    raise exception 'Veli adı boş bırakılamaz.';
  end if;

  if coalesce(trim(p_guardian_last_name), '') = '' then
    raise exception 'Veli soyadı boş bırakılamaz.';
  end if;

  if coalesce(trim(p_guardian_phone), '') = '' then
    raise exception 'Veli telefon numarası boş bırakılamaz.';
  end if;

  if p_monthly_fee is null or p_monthly_fee < 0 then
    raise exception 'Aidat tutarı geçerli olmalıdır.';
  end if;

  if not exists (
    select 1
    from public.courses
    where id = p_course_id
      and is_active = true
  ) then
    raise exception 'Geçerli bir kurs seçilmedi.';
  end if;

  if p_class_id is null or not exists (
    select 1
    from public.classes
    where id = p_class_id
      and is_active = true
  ) then
    raise exception 'Geçerli bir sınıf seçilmedi.';
  end if;

  insert into public.guardians (
    first_name,
    last_name,
    phone,
    email
  )
  values (
    trim(p_guardian_first_name),
    trim(p_guardian_last_name),
    trim(p_guardian_phone),
    nullif(trim(p_guardian_email), '')
  )
  returning id into v_guardian_id;

  insert into public.students (
    first_name,
    last_name,
    birth_date,
    notes
  )
  values (
    trim(p_student_first_name),
    trim(p_student_last_name),
    p_birth_date,
    nullif(trim(p_student_notes), '')
  )
  returning id into v_student_id;

  insert into public.student_guardians (
    student_id,
    guardian_id,
    relationship,
    is_primary
  )
  values (
    v_student_id,
    v_guardian_id,
    'Veli',
    true
  );

  insert into public.enrollments (
    student_id,
    course_id,
    class_id,
    monthly_fee,
    start_date,
    is_active
  )
  values (
    v_student_id,
    p_course_id,
    p_class_id,
    p_monthly_fee,
    current_date,
    true
  );

  return v_student_id;
end;
$$;


ALTER FUNCTION "public"."create_student_registration"("p_student_first_name" "text", "p_student_last_name" "text", "p_birth_date" "date", "p_student_notes" "text", "p_guardian_first_name" "text", "p_guardian_last_name" "text", "p_guardian_phone" "text", "p_guardian_email" "text", "p_course_id" "uuid", "p_class_id" "uuid", "p_monthly_fee" numeric) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."create_student_registration_v2"("p_student_first_name" "text", "p_student_last_name" "text", "p_birth_date" "date", "p_student_notes" "text", "p_school_name" "text", "p_school_grade" "text", "p_guardian_first_name" "text", "p_guardian_last_name" "text", "p_guardian_phone" "text", "p_guardian_email" "text", "p_guardian_street_address" "text", "p_guardian_postal_code" "text", "p_guardian_city" "text", "p_course_id_1" "uuid", "p_course_id_2" "uuid", "p_course_id_3" "uuid", "p_course_id_4" "uuid", "p_class_id" "uuid", "p_monthly_fee" numeric, "p_registration_fee" numeric, "p_annual_material_fee" numeric, "p_gdpr_consent" boolean, "p_registration_date" "date") RETURNS "uuid"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  v_student_id uuid;
  v_guardian_id uuid;
  v_registration_date date;
begin
  if coalesce(trim(p_student_first_name), '') = ''
    or coalesce(trim(p_student_last_name), '') = ''
    or coalesce(trim(p_guardian_first_name), '') = ''
    or coalesce(trim(p_guardian_last_name), '') = ''
    or coalesce(trim(p_guardian_phone), '') = ''
    or p_course_id_1 is null
    or p_class_id is null
    or p_monthly_fee is null
    or p_monthly_fee < 0
  then
    raise exception 'Zorunlu kayıt alanları eksik veya geçersiz.';
  end if;

  if coalesce(p_registration_fee, 0) < 0
    or coalesce(p_annual_material_fee, 0) < 0
  then
    raise exception 'Ücret alanları negatif olamaz.';
  end if;

  if coalesce(p_gdpr_consent, false) is not true then
    raise exception 'Veri koruma onayı gereklidir.';
  end if;

  v_registration_date := coalesce(p_registration_date, current_date);

  insert into public.students (
    first_name,
    last_name,
    birth_date,
    notes,
    is_active
  )
  values (
    trim(p_student_first_name),
    trim(p_student_last_name),
    p_birth_date,
    nullif(trim(p_student_notes), ''),
    true
  )
  returning id into v_student_id;

  insert into public.guardians (
    first_name,
    last_name,
    phone,
    email,
    street_address,
    postal_code,
    city
  )
  values (
    trim(p_guardian_first_name),
    trim(p_guardian_last_name),
    trim(p_guardian_phone),
    nullif(trim(p_guardian_email), ''),
    nullif(trim(p_guardian_street_address), ''),
    nullif(trim(p_guardian_postal_code), ''),
    nullif(trim(p_guardian_city), '')
  )
  returning id into v_guardian_id;

  insert into public.student_guardians (
    student_id,
    guardian_id,
    relationship,
    is_primary
  )
  values (
    v_student_id,
    v_guardian_id,
    'Erziehungsberechtigte/r',
    true
  );

  -- İlk kurs, mevcut sistemdeki ana kayıt/enrollment olarak kullanılır.
  insert into public.enrollments (
    student_id,
    course_id,
    class_id,
    monthly_fee,
    start_date,
    is_active
  )
  values (
    v_student_id,
    p_course_id_1,
    p_class_id,
    p_monthly_fee,
    v_registration_date,
    true
  );

  -- Formdaki 1., 2., 3. ve 4. kurs alanları
  insert into public.student_course_selections (
    student_id,
    course_id,
    position
  )
  select
    v_student_id,
    selection.course_id,
    selection.position
  from (
    values
      (p_course_id_1, 1::smallint),
      (p_course_id_2, 2::smallint),
      (p_course_id_3, 3::smallint),
      (p_course_id_4, 4::smallint)
  ) as selection(course_id, position)
  where selection.course_id is not null
  on conflict (student_id, course_id) do nothing;

  insert into public.student_registration_details (
    student_id,
    school_name,
    school_grade,
    registration_fee,
    annual_material_fee,
    gdpr_consent,
    gdpr_consent_date,
    registration_date
  )
  values (
    v_student_id,
    nullif(trim(p_school_name), ''),
    nullif(trim(p_school_grade), ''),
    coalesce(p_registration_fee, 0),
    coalesce(p_annual_material_fee, 20),
    true,
    v_registration_date,
    v_registration_date
  );

  return v_student_id;
end;
$$;


ALTER FUNCTION "public"."create_student_registration_v2"("p_student_first_name" "text", "p_student_last_name" "text", "p_birth_date" "date", "p_student_notes" "text", "p_school_name" "text", "p_school_grade" "text", "p_guardian_first_name" "text", "p_guardian_last_name" "text", "p_guardian_phone" "text", "p_guardian_email" "text", "p_guardian_street_address" "text", "p_guardian_postal_code" "text", "p_guardian_city" "text", "p_course_id_1" "uuid", "p_course_id_2" "uuid", "p_course_id_3" "uuid", "p_course_id_4" "uuid", "p_class_id" "uuid", "p_monthly_fee" numeric, "p_registration_fee" numeric, "p_annual_material_fee" numeric, "p_gdpr_consent" boolean, "p_registration_date" "date") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."create_student_registration_with_sepa_v1"("p_student_first_name" "text", "p_student_last_name" "text", "p_birth_date" "date", "p_student_notes" "text", "p_school_name" "text", "p_school_grade" "text", "p_guardian_first_name" "text", "p_guardian_last_name" "text", "p_guardian_phone" "text", "p_guardian_email" "text", "p_guardian_street_address" "text", "p_guardian_postal_code" "text", "p_guardian_city" "text", "p_course_id_1" "uuid", "p_course_id_2" "uuid", "p_course_id_3" "uuid", "p_course_id_4" "uuid", "p_class_id" "uuid", "p_fee_plan_id" "uuid", "p_gdpr_consent" boolean, "p_registration_date" "date", "p_mandate_reference" "text", "p_account_holder" "text", "p_iban_encrypted" "text", "p_iban_last4" "text", "p_iban_country_code" "text", "p_iban_hash" "text", "p_bic" "text", "p_bank_name" "text", "p_mandate_place" "text", "p_mandate_signed_date" "date", "p_authorization_version" "text", "p_sepa_consent" boolean, "p_created_by" "uuid") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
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


ALTER FUNCTION "public"."create_student_registration_with_sepa_v1"("p_student_first_name" "text", "p_student_last_name" "text", "p_birth_date" "date", "p_student_notes" "text", "p_school_name" "text", "p_school_grade" "text", "p_guardian_first_name" "text", "p_guardian_last_name" "text", "p_guardian_phone" "text", "p_guardian_email" "text", "p_guardian_street_address" "text", "p_guardian_postal_code" "text", "p_guardian_city" "text", "p_course_id_1" "uuid", "p_course_id_2" "uuid", "p_course_id_3" "uuid", "p_course_id_4" "uuid", "p_class_id" "uuid", "p_fee_plan_id" "uuid", "p_gdpr_consent" boolean, "p_registration_date" "date", "p_mandate_reference" "text", "p_account_holder" "text", "p_iban_encrypted" "text", "p_iban_last4" "text", "p_iban_country_code" "text", "p_iban_hash" "text", "p_bic" "text", "p_bank_name" "text", "p_mandate_place" "text", "p_mandate_signed_date" "date", "p_authorization_version" "text", "p_sepa_consent" boolean, "p_created_by" "uuid") OWNER TO "postgres";


COMMENT ON FUNCTION "public"."create_student_registration_with_sepa_v1"("p_student_first_name" "text", "p_student_last_name" "text", "p_birth_date" "date", "p_student_notes" "text", "p_school_name" "text", "p_school_grade" "text", "p_guardian_first_name" "text", "p_guardian_last_name" "text", "p_guardian_phone" "text", "p_guardian_email" "text", "p_guardian_street_address" "text", "p_guardian_postal_code" "text", "p_guardian_city" "text", "p_course_id_1" "uuid", "p_course_id_2" "uuid", "p_course_id_3" "uuid", "p_course_id_4" "uuid", "p_class_id" "uuid", "p_fee_plan_id" "uuid", "p_gdpr_consent" boolean, "p_registration_date" "date", "p_mandate_reference" "text", "p_account_holder" "text", "p_iban_encrypted" "text", "p_iban_last4" "text", "p_iban_country_code" "text", "p_iban_hash" "text", "p_bic" "text", "p_bank_name" "text", "p_mandate_place" "text", "p_mandate_signed_date" "date", "p_authorization_version" "text", "p_sepa_consent" boolean, "p_created_by" "uuid") IS 'Öğrenci, veli bağlantısı, eğitim kaydı, kayıt detayları ve şifreli SEPA mandatını tek transaction içinde oluşturur.';



CREATE OR REPLACE FUNCTION "public"."deactivate_student"("p_student_id" "uuid", "p_inactive_date" "date", "p_reason" "text", "p_actor_user_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  if p_inactive_date is null then
    raise exception 'Ayrılma tarihi zorunludur.';
  end if;

  if coalesce(trim(p_reason), '') = '' then
    raise exception 'Pasife alma nedeni zorunludur.';
  end if;

  update public.students
  set
    is_active = false,
    inactive_at = p_inactive_date,
    inactive_reason = trim(p_reason),
    deactivated_by_user_id = p_actor_user_id
  where id = p_student_id
    and is_active = true;

  if not found then
    raise exception 'Öğrenci bulunamadı veya zaten pasif durumda.';
  end if;

  update public.enrollments
  set
    is_active = false,
    end_date = greatest(start_date, p_inactive_date)
  where student_id = p_student_id
    and is_active = true;
end;
$$;


ALTER FUNCTION "public"."deactivate_student"("p_student_id" "uuid", "p_inactive_date" "date", "p_reason" "text", "p_actor_user_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."deactivate_teacher"("p_teacher_id" "uuid", "p_inactive_date" "date", "p_reason" "text", "p_actor_user_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  if p_inactive_date is null then
    raise exception 'Ayrılma tarihi zorunludur.';
  end if;

  if coalesce(trim(p_reason), '') = '' then
    raise exception 'Pasife alma nedeni zorunludur.';
  end if;

  update public.teachers
  set
    is_active = false,
    inactive_at = p_inactive_date,
    inactive_reason = trim(p_reason),
    deactivated_by_user_id = p_actor_user_id
  where id = p_teacher_id
    and is_active = true;

  if not found then
    raise exception 'Öğretmen bulunamadı veya zaten pasif durumda.';
  end if;

  update public.class_teacher_assignments
  set
    is_active = false,
    inactive_at = p_inactive_date,
    inactive_reason = trim(p_reason),
    deactivated_by_user_id = p_actor_user_id
  where teacher_id = p_teacher_id
    and is_active = true;

  update public.user_profiles
  set is_active = false
  where teacher_id = p_teacher_id
    and role = 'teacher';
end;
$$;


ALTER FUNCTION "public"."deactivate_teacher"("p_teacher_id" "uuid", "p_inactive_date" "date", "p_reason" "text", "p_actor_user_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."handle_new_app_user"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
begin
  insert into public.user_profiles (
    id,
    full_name,
    role,
    is_active
  )
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    'pending',
    false
  )
  on conflict (id) do nothing;

  return new;
end;
$$;


ALTER FUNCTION "public"."handle_new_app_user"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."prevent_audit_log_changes"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
begin
  raise exception 'Audit kayıtları değiştirilemez veya silinemez.';
end;
$$;


ALTER FUNCTION "public"."prevent_audit_log_changes"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."restore_student"("p_student_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  update public.students
  set
    is_active = true,
    inactive_at = null,
    inactive_reason = null,
    deactivated_by_user_id = null
  where id = p_student_id
    and is_active = false;

  if not found then
    raise exception 'Öğrenci bulunamadı veya zaten aktif durumda.';
  end if;
end;
$$;


ALTER FUNCTION "public"."restore_student"("p_student_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."restore_teacher"("p_teacher_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  update public.teachers
  set
    is_active = true,
    inactive_at = null,
    inactive_reason = null,
    deactivated_by_user_id = null
  where id = p_teacher_id
    and is_active = false;

  if not found then
    raise exception 'Öğretmen bulunamadı veya zaten aktif durumda.';
  end if;
end;
$$;


ALTER FUNCTION "public"."restore_teacher"("p_teacher_id" "uuid") OWNER TO "postgres";

SET default_tablespace = '';

SET default_table_access_method = "heap";


CREATE TABLE IF NOT EXISTS "public"."education_fee_plans" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "academic_year" "text" NOT NULL,
    "monthly_fee" numeric(12,2) DEFAULT 0 NOT NULL,
    "registration_fee" numeric(12,2) DEFAULT 0 NOT NULL,
    "annual_material_fee" numeric(12,2) DEFAULT 0 NOT NULL,
    "collection_day" smallint DEFAULT 1 NOT NULL,
    "valid_from" "date" NOT NULL,
    "valid_until" "date" NOT NULL,
    "note" "text",
    "is_active" boolean DEFAULT false NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "education_fee_plans_academic_year_format_check" CHECK (("academic_year" ~ '^[0-9]{4}/[0-9]{4}$'::"text")),
    CONSTRAINT "education_fee_plans_collection_day_check" CHECK ((("collection_day" >= 1) AND ("collection_day" <= 28))),
    CONSTRAINT "education_fee_plans_date_range_check" CHECK (("valid_until" >= "valid_from")),
    CONSTRAINT "education_fee_plans_material_fee_check" CHECK (("annual_material_fee" >= (0)::numeric)),
    CONSTRAINT "education_fee_plans_monthly_fee_check" CHECK (("monthly_fee" >= (0)::numeric)),
    CONSTRAINT "education_fee_plans_registration_fee_check" CHECK (("registration_fee" >= (0)::numeric))
);


ALTER TABLE "public"."education_fee_plans" OWNER TO "postgres";


COMMENT ON TABLE "public"."education_fee_plans" IS 'Yeni öğrenci kayıtlarında varsayılan olarak kullanılacak yıllık eğitim ücret tarifeleri.';



COMMENT ON COLUMN "public"."education_fee_plans"."monthly_fee" IS 'Aylık Eğitim Aidatı.';



COMMENT ON COLUMN "public"."education_fee_plans"."registration_fee" IS 'Bir defaya mahsus kayıt ücreti / Anmeldegebühr.';



COMMENT ON COLUMN "public"."education_fee_plans"."annual_material_fee" IS 'Yıllık materyal ücreti.';



COMMENT ON COLUMN "public"."education_fee_plans"."collection_day" IS 'Aylık SEPA tahsilat günü. 1 ile 28 arasında tutulur.';



CREATE OR REPLACE FUNCTION "public"."save_education_fee_plan"("p_plan_id" "uuid", "p_academic_year" "text", "p_monthly_fee" numeric, "p_registration_fee" numeric, "p_annual_material_fee" numeric, "p_collection_day" smallint, "p_valid_from" "date", "p_valid_until" "date", "p_note" "text", "p_is_active" boolean) RETURNS "public"."education_fee_plans"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  v_plan public.education_fee_plans;
begin
  if p_valid_until < p_valid_from then
    raise exception 'Geçerlilik bitiş tarihi başlangıç tarihinden önce olamaz.';
  end if;

  if p_collection_day < 1 or p_collection_day > 28 then
    raise exception 'Tahsilat günü 1 ile 28 arasında olmalıdır.';
  end if;

  if
    p_monthly_fee < 0
    or p_registration_fee < 0
    or p_annual_material_fee < 0
  then
    raise exception 'Ücret tutarları negatif olamaz.';
  end if;

  if p_plan_id is null then
    insert into public.education_fee_plans (
      academic_year,
      monthly_fee,
      registration_fee,
      annual_material_fee,
      collection_day,
      valid_from,
      valid_until,
      note,
      is_active
    )
    values (
      p_academic_year,
      p_monthly_fee,
      p_registration_fee,
      p_annual_material_fee,
      p_collection_day,
      p_valid_from,
      p_valid_until,
      nullif(trim(p_note), ''),
      false
    )
    returning * into v_plan;
  else
    update public.education_fee_plans
    set
      academic_year = p_academic_year,
      monthly_fee = p_monthly_fee,
      registration_fee = p_registration_fee,
      annual_material_fee = p_annual_material_fee,
      collection_day = p_collection_day,
      valid_from = p_valid_from,
      valid_until = p_valid_until,
      note = nullif(trim(p_note), '')
    where id = p_plan_id
    returning * into v_plan;

    if v_plan.id is null then
      raise exception 'Ücret tarifesi bulunamadı.';
    end if;
  end if;

  if p_is_active then
    update public.education_fee_plans
    set is_active = false
    where is_active = true
      and id <> v_plan.id;

    update public.education_fee_plans
    set is_active = true
    where id = v_plan.id
    returning * into v_plan;
  else
    update public.education_fee_plans
    set is_active = false
    where id = v_plan.id
    returning * into v_plan;
  end if;

  return v_plan;
end;
$$;


ALTER FUNCTION "public"."save_education_fee_plan"("p_plan_id" "uuid", "p_academic_year" "text", "p_monthly_fee" numeric, "p_registration_fee" numeric, "p_annual_material_fee" numeric, "p_collection_day" smallint, "p_valid_from" "date", "p_valid_until" "date", "p_note" "text", "p_is_active" boolean) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."set_education_fee_plan_status"("p_plan_id" "uuid", "p_is_active" boolean) RETURNS "public"."education_fee_plans"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  v_plan public.education_fee_plans;
begin
  if p_is_active then
    update public.education_fee_plans
    set is_active = false
    where is_active = true
      and id <> p_plan_id;
  end if;

  update public.education_fee_plans
  set is_active = p_is_active
  where id = p_plan_id
  returning * into v_plan;

  if v_plan.id is null then
    raise exception 'Ücret tarifesi bulunamadı.';
  end if;

  return v_plan;
end;
$$;


ALTER FUNCTION "public"."set_education_fee_plan_status"("p_plan_id" "uuid", "p_is_active" boolean) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."set_education_fee_plans_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public'
    AS $$
begin
  new.updated_at = now();
  return new;
end;
$$;


ALTER FUNCTION "public"."set_education_fee_plans_updated_at"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."set_student_sepa_mandates_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public'
    AS $$
begin
  new.updated_at = now();
  return new;
end;
$$;


ALTER FUNCTION "public"."set_student_sepa_mandates_updated_at"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."set_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
begin
  new.updated_at = now();
  return new;
end;
$$;


ALTER FUNCTION "public"."set_updated_at"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_or_create_student_registration"("p_student_id" "uuid", "p_guardian_id" "uuid", "p_student_first_name" "text", "p_student_last_name" "text", "p_birth_date" "date", "p_student_notes" "text", "p_guardian_first_name" "text", "p_guardian_last_name" "text", "p_guardian_phone" "text", "p_guardian_email" "text", "p_course_id" "uuid", "p_class_id" "uuid", "p_monthly_fee" numeric, "p_enrollment_start_date" "date") RETURNS "uuid"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public'
    AS $$
declare
  v_enrollment_id uuid;
begin
  if not exists (
    select 1
    from students
    where id = p_student_id
      and is_active = true
  ) then
    raise exception 'Aktif öğrenci bulunamadı veya öğrenci pasif durumda.';
  end if;

  if not exists (
    select 1
    from student_guardians
    where student_id = p_student_id
      and guardian_id = p_guardian_id
      and is_primary = true
  ) then
    raise exception 'Öğrencinin birincil veli bağlantısı bulunamadı.';
  end if;

  if not exists (
    select 1
    from courses
    where id = p_course_id
      and is_active = true
  ) then
    raise exception 'Seçilen kurs bulunamadı veya aktif değil.';
  end if;

  if not exists (
    select 1
    from classes
    where id = p_class_id
      and is_active = true
  ) then
    raise exception 'Seçilen sınıf bulunamadı veya aktif değil.';
  end if;

  if p_monthly_fee < 0 then
    raise exception 'Aylık aidat negatif olamaz.';
  end if;

  update students
  set
    first_name = p_student_first_name,
    last_name = p_student_last_name,
    birth_date = p_birth_date,
    notes = p_student_notes
  where id = p_student_id;

  update guardians
  set
    first_name = p_guardian_first_name,
    last_name = p_guardian_last_name,
    phone = p_guardian_phone,
    email = p_guardian_email
  where id = p_guardian_id;

  select id
  into v_enrollment_id
  from enrollments
  where student_id = p_student_id
    and is_active = true
  order by start_date desc
  limit 1;

  if v_enrollment_id is not null then
    update enrollments
    set
      course_id = p_course_id,
      class_id = p_class_id,
      monthly_fee = p_monthly_fee
    where id = v_enrollment_id;
  else
    insert into enrollments (
      student_id,
      course_id,
      class_id,
      monthly_fee,
      start_date,
      end_date,
      is_active
    )
    values (
      p_student_id,
      p_course_id,
      p_class_id,
      p_monthly_fee,
      coalesce(p_enrollment_start_date, current_date),
      null,
      true
    )
    returning id into v_enrollment_id;
  end if;

  return v_enrollment_id;
end;
$$;


ALTER FUNCTION "public"."update_or_create_student_registration"("p_student_id" "uuid", "p_guardian_id" "uuid", "p_student_first_name" "text", "p_student_last_name" "text", "p_birth_date" "date", "p_student_notes" "text", "p_guardian_first_name" "text", "p_guardian_last_name" "text", "p_guardian_phone" "text", "p_guardian_email" "text", "p_course_id" "uuid", "p_class_id" "uuid", "p_monthly_fee" numeric, "p_enrollment_start_date" "date") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_student_registration"("p_student_id" "uuid", "p_guardian_id" "uuid", "p_enrollment_id" "uuid", "p_student_first_name" "text", "p_student_last_name" "text", "p_birth_date" "date", "p_student_notes" "text", "p_guardian_first_name" "text", "p_guardian_last_name" "text", "p_guardian_phone" "text", "p_guardian_email" "text", "p_course_id" "uuid", "p_class_id" "uuid", "p_monthly_fee" numeric) RETURNS "void"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public'
    AS $$
begin
  if coalesce(trim(p_student_first_name), '') = '' then
    raise exception 'Öğrenci adı boş bırakılamaz.';
  end if;

  if coalesce(trim(p_student_last_name), '') = '' then
    raise exception 'Öğrenci soyadı boş bırakılamaz.';
  end if;

  if coalesce(trim(p_guardian_first_name), '') = '' then
    raise exception 'Veli adı boş bırakılamaz.';
  end if;

  if coalesce(trim(p_guardian_last_name), '') = '' then
    raise exception 'Veli soyadı boş bırakılamaz.';
  end if;

  if coalesce(trim(p_guardian_phone), '') = '' then
    raise exception 'Veli telefon numarası boş bırakılamaz.';
  end if;

  if p_monthly_fee is null or p_monthly_fee < 0 then
    raise exception 'Aidat tutarı geçerli olmalıdır.';
  end if;

  if not exists (
    select 1
    from public.students
    where id = p_student_id
  ) then
    raise exception 'Öğrenci bulunamadı.';
  end if;

  if not exists (
    select 1
    from public.student_guardians
    where student_id = p_student_id
      and guardian_id = p_guardian_id
      and is_primary = true
  ) then
    raise exception 'Bu öğrenciye ait ana veli kaydı bulunamadı.';
  end if;

  if not exists (
    select 1
    from public.enrollments
    where id = p_enrollment_id
      and student_id = p_student_id
      and is_active = true
  ) then
    raise exception 'Aktif kurs kaydı bulunamadı.';
  end if;

  if not exists (
    select 1
    from public.courses
    where id = p_course_id
      and is_active = true
  ) then
    raise exception 'Geçerli bir kurs seçilmedi.';
  end if;

  if p_class_id is null or not exists (
    select 1
    from public.classes
    where id = p_class_id
      and is_active = true
  ) then
    raise exception 'Geçerli bir sınıf seçilmedi.';
  end if;

  update public.students
  set
    first_name = trim(p_student_first_name),
    last_name = trim(p_student_last_name),
    birth_date = p_birth_date,
    notes = nullif(trim(p_student_notes), '')
  where id = p_student_id;

  update public.guardians
  set
    first_name = trim(p_guardian_first_name),
    last_name = trim(p_guardian_last_name),
    phone = trim(p_guardian_phone),
    email = nullif(trim(p_guardian_email), '')
  where id = p_guardian_id;

  update public.enrollments
  set
    course_id = p_course_id,
    class_id = p_class_id,
    monthly_fee = p_monthly_fee
  where id = p_enrollment_id;
end;
$$;


ALTER FUNCTION "public"."update_student_registration"("p_student_id" "uuid", "p_guardian_id" "uuid", "p_enrollment_id" "uuid", "p_student_first_name" "text", "p_student_last_name" "text", "p_birth_date" "date", "p_student_notes" "text", "p_guardian_first_name" "text", "p_guardian_last_name" "text", "p_guardian_phone" "text", "p_guardian_email" "text", "p_course_id" "uuid", "p_class_id" "uuid", "p_monthly_fee" numeric) OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."association_members" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "member_number" "text",
    "first_name" "text" NOT NULL,
    "last_name" "text" NOT NULL,
    "phone" "text",
    "email" "text",
    "street_address" "text",
    "postal_code" "text",
    "city" "text",
    "joined_date" "date" DEFAULT CURRENT_DATE NOT NULL,
    "membership_fee_amount" numeric(12,2) DEFAULT 0 NOT NULL,
    "membership_fee_period" "text" DEFAULT 'yearly'::"text" NOT NULL,
    "status" "text" DEFAULT 'active'::"text" NOT NULL,
    "inactive_at" "date",
    "inactive_reason" "text",
    "note" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "created_by_user_id" "uuid",
    "deleted_at" timestamp with time zone,
    "deletion_reason" "text",
    "deleted_by_user_id" "uuid",
    "personal_data_erased" boolean DEFAULT false NOT NULL,
    CONSTRAINT "association_members_membership_fee_amount_check" CHECK (("membership_fee_amount" >= (0)::numeric)),
    CONSTRAINT "association_members_membership_fee_period_check" CHECK (("membership_fee_period" = ANY (ARRAY['monthly'::"text", 'yearly'::"text"]))),
    CONSTRAINT "association_members_status_check" CHECK (("status" = ANY (ARRAY['active'::"text", 'inactive'::"text"])))
);


ALTER TABLE "public"."association_members" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."attendance_records" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "class_id" "uuid" NOT NULL,
    "student_id" "uuid" NOT NULL,
    "attendance_date" "date" NOT NULL,
    "status" "text" DEFAULT 'present'::"text" NOT NULL,
    "note" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "attendance_records_status_check" CHECK (("status" = ANY (ARRAY['present'::"text", 'absent'::"text", 'excused'::"text", 'late'::"text"])))
);


ALTER TABLE "public"."attendance_records" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."audit_logs" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "occurred_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "actor_user_id" "uuid",
    "action" "text" NOT NULL,
    "entity_type" "text" NOT NULL,
    "entity_id" "uuid",
    "summary" "text" NOT NULL,
    "metadata" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL
);


ALTER TABLE "public"."audit_logs" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."board_assignments" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "position_id" "uuid" NOT NULL,
    "member_id" "uuid" NOT NULL,
    "start_date" "date" DEFAULT CURRENT_DATE NOT NULL,
    "end_date" "date",
    "note" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "board_assignment_valid_period" CHECK ((("end_date" IS NULL) OR ("end_date" >= "start_date")))
);


ALTER TABLE "public"."board_assignments" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."board_members" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "full_name" "text" NOT NULL,
    "phone" "text",
    "email" "text",
    "note" "text",
    "is_active" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."board_members" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."board_positions" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "title" "text" NOT NULL,
    "responsibilities" "text" NOT NULL,
    "description" "text",
    "hierarchy_level" integer DEFAULT 2 NOT NULL,
    "sort_order" integer DEFAULT 0 NOT NULL,
    "is_active" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "board_positions_hierarchy_level_check" CHECK ((("hierarchy_level" >= 1) AND ("hierarchy_level" <= 10)))
);


ALTER TABLE "public"."board_positions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."class_teacher_assignments" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "class_id" "uuid" NOT NULL,
    "teacher_id" "uuid" NOT NULL,
    "assignment_role" "text" NOT NULL,
    "is_active" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "inactive_at" "date",
    "inactive_reason" "text",
    "deactivated_by_user_id" "uuid",
    CONSTRAINT "class_teacher_assignments_assignment_role_check" CHECK (("assignment_role" = ANY (ARRAY['responsible_tdb'::"text", 'quran_teacher'::"text"])))
);


ALTER TABLE "public"."class_teacher_assignments" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."classes" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" "text" NOT NULL,
    "academic_year" "text" DEFAULT '2026-2027'::"text" NOT NULL,
    "meeting_day" "text" DEFAULT 'Cumartesi'::"text" NOT NULL,
    "start_time" time without time zone DEFAULT '10:30:00'::time without time zone NOT NULL,
    "end_time" time without time zone DEFAULT '13:30:00'::time without time zone NOT NULL,
    "room" "text",
    "notes" "text",
    "is_active" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "classes_time_check" CHECK (("end_time" > "start_time"))
);


ALTER TABLE "public"."classes" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."courses" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" "text" NOT NULL,
    "age_group" "text",
    "default_monthly_fee" numeric(10,2) DEFAULT 0 NOT NULL,
    "is_active" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "courses_default_monthly_fee_check" CHECK (("default_monthly_fee" >= (0)::numeric))
);


ALTER TABLE "public"."courses" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."donors" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "donor_type" "text" DEFAULT 'person'::"text" NOT NULL,
    "display_name" "text" NOT NULL,
    "contact_person_name" "text",
    "phone" "text",
    "email" "text",
    "street_address" "text",
    "postal_code" "text",
    "city" "text",
    "is_active" boolean DEFAULT true NOT NULL,
    "note" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "created_by_user_id" "uuid",
    "deleted_at" timestamp with time zone,
    "deletion_reason" "text",
    "deleted_by_user_id" "uuid",
    "personal_data_erased" boolean DEFAULT false NOT NULL,
    CONSTRAINT "donors_donor_type_check" CHECK (("donor_type" = ANY (ARRAY['person'::"text", 'organization'::"text"])))
);


ALTER TABLE "public"."donors" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."enrollments" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "student_id" "uuid" NOT NULL,
    "course_id" "uuid" NOT NULL,
    "monthly_fee" numeric(10,2) NOT NULL,
    "start_date" "date" DEFAULT CURRENT_DATE NOT NULL,
    "end_date" "date",
    "is_active" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "class_id" "uuid",
    CONSTRAINT "enrollment_end_date_check" CHECK ((("end_date" IS NULL) OR ("end_date" >= "start_date"))),
    CONSTRAINT "enrollments_monthly_fee_check" CHECK (("monthly_fee" >= (0)::numeric))
);


ALTER TABLE "public"."enrollments" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."expense_categories" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "sort_order" integer DEFAULT 0 NOT NULL,
    "is_active" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."expense_categories" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."expenses" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "category_id" "uuid" NOT NULL,
    "expense_date" "date" NOT NULL,
    "amount" numeric(12,2) NOT NULL,
    "payment_method" "text" NOT NULL,
    "payee_name" "text" NOT NULL,
    "reference_number" "text",
    "note" "text",
    "status" "text" DEFAULT 'posted'::"text" NOT NULL,
    "cancelled_at" timestamp with time zone,
    "cancellation_reason" "text",
    "cancelled_by_user_id" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "created_by_user_id" "uuid",
    CONSTRAINT "expenses_amount_check" CHECK (("amount" > (0)::numeric)),
    CONSTRAINT "expenses_payment_method_check" CHECK (("payment_method" = ANY (ARRAY['cash'::"text", 'manual_bank'::"text"]))),
    CONSTRAINT "expenses_status_check" CHECK (("status" = ANY (ARRAY['posted'::"text", 'cancelled'::"text"])))
);


ALTER TABLE "public"."expenses" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."facility_areas" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "capacity" integer,
    "is_active" boolean DEFAULT true NOT NULL,
    "sort_order" integer DEFAULT 0 NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "facility_areas_capacity_check" CHECK ((("capacity" IS NULL) OR ("capacity" > 0)))
);


ALTER TABLE "public"."facility_areas" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."facility_bookings" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "area_id" "uuid" NOT NULL,
    "usage_date" "date" NOT NULL,
    "start_time" time without time zone NOT NULL,
    "end_time" time without time zone NOT NULL,
    "purpose" "text" NOT NULL,
    "responsible_name" "text" NOT NULL,
    "responsible_phone" "text" NOT NULL,
    "responsible_email" "text",
    "note" "text",
    "status" "text" DEFAULT 'planned'::"text" NOT NULL,
    "created_by_user_id" "uuid",
    "cancelled_at" timestamp with time zone,
    "cancellation_reason" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "facility_booking_valid_time" CHECK (("end_time" > "start_time")),
    CONSTRAINT "facility_bookings_status_check" CHECK (("status" = ANY (ARRAY['planned'::"text", 'confirmed'::"text", 'cancelled'::"text"])))
);


ALTER TABLE "public"."facility_bookings" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."finance_accounts" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "code" "text" NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "sort_order" integer DEFAULT 0 NOT NULL,
    "is_active" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "opening_balance" numeric(12,2) DEFAULT 0 NOT NULL,
    "opening_balance_date" "date" DEFAULT CURRENT_DATE NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_by_user_id" "uuid",
    CONSTRAINT "finance_accounts_code_check" CHECK (("code" = ANY (ARRAY['cash'::"text", 'manual_bank'::"text"])))
);


ALTER TABLE "public"."finance_accounts" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."finance_opening_balances" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "account_id" "uuid" NOT NULL,
    "balance_date" "date" NOT NULL,
    "amount" numeric(12,2) NOT NULL,
    "note" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "created_by_user_id" "uuid",
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_by_user_id" "uuid"
);


ALTER TABLE "public"."finance_opening_balances" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."guardians" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "first_name" "text" NOT NULL,
    "last_name" "text" NOT NULL,
    "phone" "text" NOT NULL,
    "email" "text",
    "notes" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "street_address" "text",
    "postal_code" "text",
    "city" "text"
);


ALTER TABLE "public"."guardians" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "public"."payment_receipt_number_seq"
    START WITH 1000
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "public"."payment_receipt_number_seq" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."payments" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "student_id" "uuid",
    "payer_name" "text" NOT NULL,
    "payment_type" "text" NOT NULL,
    "payment_method" "text" NOT NULL,
    "amount" numeric(10,2) NOT NULL,
    "payment_date" "date" DEFAULT CURRENT_DATE NOT NULL,
    "for_month" "date",
    "note" "text",
    "receipt_number" "text" DEFAULT ((('KUB-'::"text" || "to_char"((CURRENT_DATE)::timestamp with time zone, 'YYYY'::"text")) || '-'::"text") || "lpad"(("nextval"('"public"."payment_receipt_number_seq"'::"regclass"))::"text", 6, '0'::"text")) NOT NULL,
    "status" "text" DEFAULT 'posted'::"text" NOT NULL,
    "cancelled_at" timestamp with time zone,
    "cancellation_reason" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "association_member_id" "uuid",
    "donor_id" "uuid",
    CONSTRAINT "payments_amount_check" CHECK (("amount" > (0)::numeric)),
    CONSTRAINT "payments_course_fee_student_check" CHECK ((("payment_type" <> 'course_fee'::"text") OR ("student_id" IS NOT NULL))),
    CONSTRAINT "payments_payment_method_check" CHECK (("payment_method" = ANY (ARRAY['cash'::"text", 'manual_bank'::"text"]))),
    CONSTRAINT "payments_payment_type_check" CHECK (("payment_type" = ANY (ARRAY['course_fee'::"text", 'membership_fee'::"text", 'donation'::"text", 'other'::"text"]))),
    CONSTRAINT "payments_status_cancelled_check" CHECK (((("status" = 'posted'::"text") AND ("cancelled_at" IS NULL)) OR (("status" = 'cancelled'::"text") AND ("cancelled_at" IS NOT NULL)))),
    CONSTRAINT "payments_status_check" CHECK (("status" = ANY (ARRAY['posted'::"text", 'cancelled'::"text"])))
);


ALTER TABLE "public"."payments" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."student_course_selections" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "student_id" "uuid" NOT NULL,
    "course_id" "uuid" NOT NULL,
    "position" smallint NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "student_course_selections_position_check" CHECK ((("position" >= 1) AND ("position" <= 4)))
);


ALTER TABLE "public"."student_course_selections" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."student_guardians" (
    "student_id" "uuid" NOT NULL,
    "guardian_id" "uuid" NOT NULL,
    "relationship" "text" DEFAULT 'Veli'::"text" NOT NULL,
    "is_primary" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."student_guardians" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."student_registration_details" (
    "student_id" "uuid" NOT NULL,
    "school_name" "text",
    "school_grade" "text",
    "registration_fee" numeric(10,2) DEFAULT 0 NOT NULL,
    "annual_material_fee" numeric(10,2) DEFAULT 20 NOT NULL,
    "gdpr_consent" boolean DEFAULT false NOT NULL,
    "gdpr_consent_date" "date",
    "registration_date" "date" DEFAULT CURRENT_DATE NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "student_registration_details_annual_material_fee_check" CHECK (("annual_material_fee" >= (0)::numeric)),
    CONSTRAINT "student_registration_details_registration_fee_check" CHECK (("registration_fee" >= (0)::numeric))
);


ALTER TABLE "public"."student_registration_details" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."student_sepa_mandates" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "student_id" "uuid" NOT NULL,
    "guardian_id" "uuid",
    "fee_plan_id" "uuid",
    "mandate_reference" character varying(35) NOT NULL,
    "account_holder" character varying(150) NOT NULL,
    "iban_encrypted" "text" NOT NULL,
    "iban_last4" character(4) NOT NULL,
    "iban_country_code" character(2) NOT NULL,
    "iban_hash" character(64) NOT NULL,
    "bic" character varying(11),
    "bank_name" character varying(150),
    "mandate_place" character varying(150) NOT NULL,
    "mandate_signed_date" "date" NOT NULL,
    "collection_day" smallint DEFAULT 1 NOT NULL,
    "mandate_type" "text" DEFAULT 'recurring'::"text" NOT NULL,
    "authorization_version" character varying(50) DEFAULT 'KUBIFO_SEPA_CORE_V1'::character varying NOT NULL,
    "is_active" boolean DEFAULT true NOT NULL,
    "revoked_at" timestamp with time zone,
    "revoked_reason" character varying(500),
    "created_by" "uuid",
    "updated_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "student_sepa_mandates_account_holder_check" CHECK ((("char_length"(TRIM(BOTH FROM "account_holder")) >= 2) AND ("char_length"(TRIM(BOTH FROM "account_holder")) <= 150))),
    CONSTRAINT "student_sepa_mandates_bic_check" CHECK ((("bic" IS NULL) OR (("bic")::"text" ~ '^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$'::"text"))),
    CONSTRAINT "student_sepa_mandates_collection_day_check" CHECK ((("collection_day" >= 1) AND ("collection_day" <= 28))),
    CONSTRAINT "student_sepa_mandates_iban_country_check" CHECK (("iban_country_code" ~ '^[A-Z]{2}$'::"text")),
    CONSTRAINT "student_sepa_mandates_iban_hash_check" CHECK (("iban_hash" ~ '^[a-f0-9]{64}$'::"text")),
    CONSTRAINT "student_sepa_mandates_iban_last4_check" CHECK (("iban_last4" ~ '^[0-9A-Z]{4}$'::"text")),
    CONSTRAINT "student_sepa_mandates_reference_length_check" CHECK ((("char_length"(TRIM(BOTH FROM "mandate_reference")) >= 1) AND ("char_length"(TRIM(BOTH FROM "mandate_reference")) <= 35))),
    CONSTRAINT "student_sepa_mandates_revocation_check" CHECK (((("is_active" = true) AND ("revoked_at" IS NULL)) OR ("is_active" = false))),
    CONSTRAINT "student_sepa_mandates_type_check" CHECK (("mandate_type" = ANY (ARRAY['recurring'::"text", 'one_off'::"text"])))
);


ALTER TABLE "public"."student_sepa_mandates" OWNER TO "postgres";


COMMENT ON TABLE "public"."student_sepa_mandates" IS 'Öğrencilerin SEPA Basislastschrift mandat geçmişi. Tam IBAN yalnızca şifreli saklanır.';



COMMENT ON COLUMN "public"."student_sepa_mandates"."mandate_reference" IS 'En fazla 35 karakter uzunluğunda benzersiz SEPA mandat referansı.';



COMMENT ON COLUMN "public"."student_sepa_mandates"."iban_encrypted" IS 'AES-256-GCM ile şifrelenmiş ve sürümlendirilmiş IBAN yükü.';



COMMENT ON COLUMN "public"."student_sepa_mandates"."iban_last4" IS 'Liste ve detay ekranlarında güvenli gösterim için IBAN son dört karakteri.';



COMMENT ON COLUMN "public"."student_sepa_mandates"."iban_hash" IS 'Tam IBAN gösterilmeden eşleşme ve mükerrerlik kontrolü için HMAC-SHA256 özeti.';



COMMENT ON COLUMN "public"."student_sepa_mandates"."collection_day" IS 'Aylık tahsilat günü. Ay sonu sorunlarını önlemek için 1 ile 28 arasında tutulur.';



COMMENT ON COLUMN "public"."student_sepa_mandates"."authorization_version" IS 'Veli tarafından kabul edilen SEPA mandat metninin sürümü.';



COMMENT ON COLUMN "public"."student_sepa_mandates"."created_by" IS 'Kaydı oluşturan uygulama kullanıcısının UUID değeri. Hassas kullanıcı tablolarına FK kurulmaz.';



CREATE TABLE IF NOT EXISTS "public"."students" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "first_name" "text" NOT NULL,
    "last_name" "text" NOT NULL,
    "birth_date" "date",
    "notes" "text",
    "is_active" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "inactive_at" "date",
    "inactive_reason" "text",
    "deactivated_by_user_id" "uuid"
);


ALTER TABLE "public"."students" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."teachers" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "display_name" "text" NOT NULL,
    "phone" "text",
    "email" "text",
    "notes" "text",
    "is_active" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "inactive_at" "date",
    "inactive_reason" "text",
    "deactivated_by_user_id" "uuid"
);


ALTER TABLE "public"."teachers" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."user_profiles" (
    "id" "uuid" NOT NULL,
    "full_name" "text" DEFAULT ''::"text" NOT NULL,
    "role" "public"."app_user_role" DEFAULT 'pending'::"public"."app_user_role" NOT NULL,
    "teacher_id" "uuid",
    "is_active" boolean DEFAULT false NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "teacher_role_requires_teacher" CHECK ((("role" <> 'teacher'::"public"."app_user_role") OR ("teacher_id" IS NOT NULL)))
);


ALTER TABLE "public"."user_profiles" OWNER TO "postgres";


ALTER TABLE ONLY "public"."association_members"
    ADD CONSTRAINT "association_members_member_number_key" UNIQUE ("member_number");



ALTER TABLE ONLY "public"."association_members"
    ADD CONSTRAINT "association_members_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."attendance_records"
    ADD CONSTRAINT "attendance_records_class_id_student_id_attendance_date_key" UNIQUE ("class_id", "student_id", "attendance_date");



ALTER TABLE ONLY "public"."attendance_records"
    ADD CONSTRAINT "attendance_records_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."audit_logs"
    ADD CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."board_assignments"
    ADD CONSTRAINT "board_assignments_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."board_members"
    ADD CONSTRAINT "board_members_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."board_positions"
    ADD CONSTRAINT "board_positions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."board_positions"
    ADD CONSTRAINT "board_positions_title_key" UNIQUE ("title");



ALTER TABLE ONLY "public"."class_teacher_assignments"
    ADD CONSTRAINT "class_teacher_assignments_class_id_teacher_id_assignment_ro_key" UNIQUE ("class_id", "teacher_id", "assignment_role");



ALTER TABLE ONLY "public"."class_teacher_assignments"
    ADD CONSTRAINT "class_teacher_assignments_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."classes"
    ADD CONSTRAINT "classes_name_key" UNIQUE ("name");



ALTER TABLE ONLY "public"."classes"
    ADD CONSTRAINT "classes_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."courses"
    ADD CONSTRAINT "courses_name_key" UNIQUE ("name");



ALTER TABLE ONLY "public"."courses"
    ADD CONSTRAINT "courses_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."donors"
    ADD CONSTRAINT "donors_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."education_fee_plans"
    ADD CONSTRAINT "education_fee_plans_academic_year_unique" UNIQUE ("academic_year");



ALTER TABLE ONLY "public"."education_fee_plans"
    ADD CONSTRAINT "education_fee_plans_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."enrollments"
    ADD CONSTRAINT "enrollments_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."expense_categories"
    ADD CONSTRAINT "expense_categories_name_key" UNIQUE ("name");



ALTER TABLE ONLY "public"."expense_categories"
    ADD CONSTRAINT "expense_categories_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."expenses"
    ADD CONSTRAINT "expenses_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."facility_areas"
    ADD CONSTRAINT "facility_areas_name_key" UNIQUE ("name");



ALTER TABLE ONLY "public"."facility_areas"
    ADD CONSTRAINT "facility_areas_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."facility_bookings"
    ADD CONSTRAINT "facility_bookings_no_overlap" EXCLUDE USING "gist" ("area_id" WITH =, "tsrange"(("usage_date" + "start_time"), ("usage_date" + "end_time"), '[)'::"text") WITH &&) WHERE (("status" = ANY (ARRAY['planned'::"text", 'confirmed'::"text"])));



ALTER TABLE ONLY "public"."facility_bookings"
    ADD CONSTRAINT "facility_bookings_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."finance_accounts"
    ADD CONSTRAINT "finance_accounts_code_key" UNIQUE ("code");



ALTER TABLE ONLY "public"."finance_accounts"
    ADD CONSTRAINT "finance_accounts_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."finance_opening_balances"
    ADD CONSTRAINT "finance_opening_balances_account_id_key" UNIQUE ("account_id");



ALTER TABLE ONLY "public"."finance_opening_balances"
    ADD CONSTRAINT "finance_opening_balances_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."guardians"
    ADD CONSTRAINT "guardians_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."payments"
    ADD CONSTRAINT "payments_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."payments"
    ADD CONSTRAINT "payments_receipt_number_key" UNIQUE ("receipt_number");



ALTER TABLE ONLY "public"."student_course_selections"
    ADD CONSTRAINT "student_course_selections_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."student_course_selections"
    ADD CONSTRAINT "student_course_selections_student_id_course_id_key" UNIQUE ("student_id", "course_id");



ALTER TABLE ONLY "public"."student_course_selections"
    ADD CONSTRAINT "student_course_selections_student_id_position_key" UNIQUE ("student_id", "position");



ALTER TABLE ONLY "public"."student_guardians"
    ADD CONSTRAINT "student_guardians_pkey" PRIMARY KEY ("student_id", "guardian_id");



ALTER TABLE ONLY "public"."student_registration_details"
    ADD CONSTRAINT "student_registration_details_pkey" PRIMARY KEY ("student_id");



ALTER TABLE ONLY "public"."student_sepa_mandates"
    ADD CONSTRAINT "student_sepa_mandates_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."student_sepa_mandates"
    ADD CONSTRAINT "student_sepa_mandates_reference_unique" UNIQUE ("mandate_reference");



ALTER TABLE ONLY "public"."students"
    ADD CONSTRAINT "students_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."teachers"
    ADD CONSTRAINT "teachers_display_name_key" UNIQUE ("display_name");



ALTER TABLE ONLY "public"."teachers"
    ADD CONSTRAINT "teachers_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."user_profiles"
    ADD CONSTRAINT "user_profiles_pkey" PRIMARY KEY ("id");



CREATE INDEX "association_members_deleted_at_idx" ON "public"."association_members" USING "btree" ("deleted_at");



CREATE INDEX "association_members_name_idx" ON "public"."association_members" USING "btree" ("last_name", "first_name");



CREATE INDEX "association_members_status_idx" ON "public"."association_members" USING "btree" ("status");



CREATE INDEX "attendance_records_class_date_idx" ON "public"."attendance_records" USING "btree" ("class_id", "attendance_date");



CREATE INDEX "attendance_records_student_date_idx" ON "public"."attendance_records" USING "btree" ("student_id", "attendance_date");



CREATE INDEX "audit_logs_actor_user_id_idx" ON "public"."audit_logs" USING "btree" ("actor_user_id");



CREATE INDEX "audit_logs_entity_idx" ON "public"."audit_logs" USING "btree" ("entity_type", "entity_id");



CREATE INDEX "audit_logs_occurred_at_idx" ON "public"."audit_logs" USING "btree" ("occurred_at" DESC);



CREATE INDEX "board_assignments_active_idx" ON "public"."board_assignments" USING "btree" ("end_date");



CREATE INDEX "board_assignments_member_id_idx" ON "public"."board_assignments" USING "btree" ("member_id");



CREATE UNIQUE INDEX "board_assignments_one_active_position_idx" ON "public"."board_assignments" USING "btree" ("position_id") WHERE ("end_date" IS NULL);



CREATE INDEX "donors_deleted_at_idx" ON "public"."donors" USING "btree" ("deleted_at");



CREATE INDEX "donors_display_name_idx" ON "public"."donors" USING "btree" ("display_name");



CREATE INDEX "donors_is_active_idx" ON "public"."donors" USING "btree" ("is_active");



CREATE UNIQUE INDEX "education_fee_plans_one_active_idx" ON "public"."education_fee_plans" USING "btree" ("is_active") WHERE ("is_active" = true);



CREATE INDEX "education_fee_plans_validity_idx" ON "public"."education_fee_plans" USING "btree" ("valid_from" DESC, "valid_until" DESC);



CREATE INDEX "enrollments_class_id_index" ON "public"."enrollments" USING "btree" ("class_id");



CREATE INDEX "expenses_category_id_idx" ON "public"."expenses" USING "btree" ("category_id");



CREATE INDEX "expenses_expense_date_idx" ON "public"."expenses" USING "btree" ("expense_date" DESC);



CREATE INDEX "expenses_status_idx" ON "public"."expenses" USING "btree" ("status");



CREATE INDEX "facility_bookings_area_date_idx" ON "public"."facility_bookings" USING "btree" ("area_id", "usage_date");



CREATE INDEX "facility_bookings_status_idx" ON "public"."facility_bookings" USING "btree" ("status");



CREATE INDEX "facility_bookings_usage_date_idx" ON "public"."facility_bookings" USING "btree" ("usage_date");



CREATE UNIQUE INDEX "finance_accounts_code_unique_idx" ON "public"."finance_accounts" USING "btree" ("code");



CREATE INDEX "finance_opening_balances_account_id_idx" ON "public"."finance_opening_balances" USING "btree" ("account_id");



CREATE UNIQUE INDEX "one_active_responsible_teacher_per_class" ON "public"."class_teacher_assignments" USING "btree" ("class_id") WHERE (("assignment_role" = 'responsible_tdb'::"text") AND ("is_active" = true));



CREATE INDEX "payments_association_member_id_idx" ON "public"."payments" USING "btree" ("association_member_id");



CREATE INDEX "payments_donor_id_idx" ON "public"."payments" USING "btree" ("donor_id");



CREATE INDEX "student_course_selections_student_id_idx" ON "public"."student_course_selections" USING "btree" ("student_id");



CREATE INDEX "student_sepa_mandates_active_collection_idx" ON "public"."student_sepa_mandates" USING "btree" ("collection_day", "student_id") WHERE ("is_active" = true);



CREATE INDEX "student_sepa_mandates_guardian_idx" ON "public"."student_sepa_mandates" USING "btree" ("guardian_id");



CREATE INDEX "student_sepa_mandates_iban_hash_idx" ON "public"."student_sepa_mandates" USING "btree" ("iban_hash");



CREATE UNIQUE INDEX "student_sepa_mandates_one_active_per_student_idx" ON "public"."student_sepa_mandates" USING "btree" ("student_id") WHERE ("is_active" = true);



CREATE INDEX "student_sepa_mandates_student_history_idx" ON "public"."student_sepa_mandates" USING "btree" ("student_id", "created_at" DESC);



CREATE UNIQUE INDEX "user_profiles_teacher_id_unique" ON "public"."user_profiles" USING "btree" ("teacher_id") WHERE ("teacher_id" IS NOT NULL);



CREATE OR REPLACE TRIGGER "audit_logs_immutable" BEFORE DELETE OR UPDATE ON "public"."audit_logs" FOR EACH ROW EXECUTE FUNCTION "public"."prevent_audit_log_changes"();



CREATE OR REPLACE TRIGGER "classes_set_updated_at" BEFORE UPDATE ON "public"."classes" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "courses_set_updated_at" BEFORE UPDATE ON "public"."courses" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "enrollments_set_updated_at" BEFORE UPDATE ON "public"."enrollments" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "guardians_set_updated_at" BEFORE UPDATE ON "public"."guardians" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "payments_set_updated_at" BEFORE UPDATE ON "public"."payments" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "set_attendance_records_updated_at" BEFORE UPDATE ON "public"."attendance_records" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "set_board_assignments_updated_at" BEFORE UPDATE ON "public"."board_assignments" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "set_board_members_updated_at" BEFORE UPDATE ON "public"."board_members" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "set_board_positions_updated_at" BEFORE UPDATE ON "public"."board_positions" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "set_education_fee_plans_updated_at" BEFORE UPDATE ON "public"."education_fee_plans" FOR EACH ROW EXECUTE FUNCTION "public"."set_education_fee_plans_updated_at"();



CREATE OR REPLACE TRIGGER "set_facility_areas_updated_at" BEFORE UPDATE ON "public"."facility_areas" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "set_facility_bookings_updated_at" BEFORE UPDATE ON "public"."facility_bookings" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "set_student_registration_details_updated_at" BEFORE UPDATE ON "public"."student_registration_details" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "set_student_sepa_mandates_updated_at" BEFORE UPDATE ON "public"."student_sepa_mandates" FOR EACH ROW EXECUTE FUNCTION "public"."set_student_sepa_mandates_updated_at"();



CREATE OR REPLACE TRIGGER "set_user_profiles_updated_at" BEFORE UPDATE ON "public"."user_profiles" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "students_set_updated_at" BEFORE UPDATE ON "public"."students" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "teachers_set_updated_at" BEFORE UPDATE ON "public"."teachers" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



ALTER TABLE ONLY "public"."association_members"
    ADD CONSTRAINT "association_members_created_by_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."association_members"
    ADD CONSTRAINT "association_members_deleted_by_user_id_fkey" FOREIGN KEY ("deleted_by_user_id") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."attendance_records"
    ADD CONSTRAINT "attendance_records_class_id_fkey" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE RESTRICT;



ALTER TABLE ONLY "public"."attendance_records"
    ADD CONSTRAINT "attendance_records_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE RESTRICT;



ALTER TABLE ONLY "public"."audit_logs"
    ADD CONSTRAINT "audit_logs_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."board_assignments"
    ADD CONSTRAINT "board_assignments_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "public"."board_members"("id") ON DELETE RESTRICT;



ALTER TABLE ONLY "public"."board_assignments"
    ADD CONSTRAINT "board_assignments_position_id_fkey" FOREIGN KEY ("position_id") REFERENCES "public"."board_positions"("id") ON DELETE RESTRICT;



ALTER TABLE ONLY "public"."class_teacher_assignments"
    ADD CONSTRAINT "class_teacher_assignments_class_id_fkey" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."class_teacher_assignments"
    ADD CONSTRAINT "class_teacher_assignments_deactivated_by_user_id_fkey" FOREIGN KEY ("deactivated_by_user_id") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."class_teacher_assignments"
    ADD CONSTRAINT "class_teacher_assignments_teacher_id_fkey" FOREIGN KEY ("teacher_id") REFERENCES "public"."teachers"("id") ON DELETE RESTRICT;



ALTER TABLE ONLY "public"."donors"
    ADD CONSTRAINT "donors_created_by_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."donors"
    ADD CONSTRAINT "donors_deleted_by_user_id_fkey" FOREIGN KEY ("deleted_by_user_id") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."enrollments"
    ADD CONSTRAINT "enrollments_class_id_fkey" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE RESTRICT;



ALTER TABLE ONLY "public"."enrollments"
    ADD CONSTRAINT "enrollments_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id");



ALTER TABLE ONLY "public"."enrollments"
    ADD CONSTRAINT "enrollments_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."expenses"
    ADD CONSTRAINT "expenses_cancelled_by_user_id_fkey" FOREIGN KEY ("cancelled_by_user_id") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."expenses"
    ADD CONSTRAINT "expenses_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "public"."expense_categories"("id") ON DELETE RESTRICT;



ALTER TABLE ONLY "public"."expenses"
    ADD CONSTRAINT "expenses_created_by_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."facility_bookings"
    ADD CONSTRAINT "facility_bookings_area_id_fkey" FOREIGN KEY ("area_id") REFERENCES "public"."facility_areas"("id") ON DELETE RESTRICT;



ALTER TABLE ONLY "public"."facility_bookings"
    ADD CONSTRAINT "facility_bookings_created_by_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."finance_accounts"
    ADD CONSTRAINT "finance_accounts_updated_by_user_id_fkey" FOREIGN KEY ("updated_by_user_id") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."finance_opening_balances"
    ADD CONSTRAINT "finance_opening_balances_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "public"."finance_accounts"("id") ON DELETE RESTRICT;



ALTER TABLE ONLY "public"."finance_opening_balances"
    ADD CONSTRAINT "finance_opening_balances_created_by_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."finance_opening_balances"
    ADD CONSTRAINT "finance_opening_balances_updated_by_user_id_fkey" FOREIGN KEY ("updated_by_user_id") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."payments"
    ADD CONSTRAINT "payments_association_member_id_fkey" FOREIGN KEY ("association_member_id") REFERENCES "public"."association_members"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."payments"
    ADD CONSTRAINT "payments_donor_id_fkey" FOREIGN KEY ("donor_id") REFERENCES "public"."donors"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."payments"
    ADD CONSTRAINT "payments_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE RESTRICT;



ALTER TABLE ONLY "public"."student_course_selections"
    ADD CONSTRAINT "student_course_selections_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE RESTRICT;



ALTER TABLE ONLY "public"."student_course_selections"
    ADD CONSTRAINT "student_course_selections_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."student_guardians"
    ADD CONSTRAINT "student_guardians_guardian_id_fkey" FOREIGN KEY ("guardian_id") REFERENCES "public"."guardians"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."student_guardians"
    ADD CONSTRAINT "student_guardians_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."student_registration_details"
    ADD CONSTRAINT "student_registration_details_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."student_sepa_mandates"
    ADD CONSTRAINT "student_sepa_mandates_fee_plan_id_fkey" FOREIGN KEY ("fee_plan_id") REFERENCES "public"."education_fee_plans"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."student_sepa_mandates"
    ADD CONSTRAINT "student_sepa_mandates_guardian_id_fkey" FOREIGN KEY ("guardian_id") REFERENCES "public"."guardians"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."student_sepa_mandates"
    ADD CONSTRAINT "student_sepa_mandates_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON UPDATE CASCADE ON DELETE RESTRICT;



ALTER TABLE ONLY "public"."students"
    ADD CONSTRAINT "students_deactivated_by_user_id_fkey" FOREIGN KEY ("deactivated_by_user_id") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."teachers"
    ADD CONSTRAINT "teachers_deactivated_by_user_id_fkey" FOREIGN KEY ("deactivated_by_user_id") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."user_profiles"
    ADD CONSTRAINT "user_profiles_id_fkey" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."user_profiles"
    ADD CONSTRAINT "user_profiles_teacher_id_fkey" FOREIGN KEY ("teacher_id") REFERENCES "public"."teachers"("id") ON DELETE SET NULL;



ALTER TABLE "public"."association_members" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."attendance_records" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."audit_logs" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."board_assignments" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."board_members" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."board_positions" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."class_teacher_assignments" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."classes" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."courses" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."donors" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."education_fee_plans" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."enrollments" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."expense_categories" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."expenses" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."facility_areas" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."facility_bookings" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."finance_accounts" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."finance_opening_balances" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."guardians" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."payments" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."student_course_selections" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."student_guardians" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."student_registration_details" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."student_sepa_mandates" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."students" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."teachers" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."user_profiles" ENABLE ROW LEVEL SECURITY;




ALTER PUBLICATION "supabase_realtime" OWNER TO "postgres";


GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";



GRANT ALL ON FUNCTION "public"."gbtreekey16_in"("cstring") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbtreekey16_in"("cstring") TO "anon";
GRANT ALL ON FUNCTION "public"."gbtreekey16_in"("cstring") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbtreekey16_in"("cstring") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbtreekey16_out"("public"."gbtreekey16") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbtreekey16_out"("public"."gbtreekey16") TO "anon";
GRANT ALL ON FUNCTION "public"."gbtreekey16_out"("public"."gbtreekey16") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbtreekey16_out"("public"."gbtreekey16") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbtreekey2_in"("cstring") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbtreekey2_in"("cstring") TO "anon";
GRANT ALL ON FUNCTION "public"."gbtreekey2_in"("cstring") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbtreekey2_in"("cstring") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbtreekey2_out"("public"."gbtreekey2") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbtreekey2_out"("public"."gbtreekey2") TO "anon";
GRANT ALL ON FUNCTION "public"."gbtreekey2_out"("public"."gbtreekey2") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbtreekey2_out"("public"."gbtreekey2") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbtreekey32_in"("cstring") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbtreekey32_in"("cstring") TO "anon";
GRANT ALL ON FUNCTION "public"."gbtreekey32_in"("cstring") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbtreekey32_in"("cstring") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbtreekey32_out"("public"."gbtreekey32") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbtreekey32_out"("public"."gbtreekey32") TO "anon";
GRANT ALL ON FUNCTION "public"."gbtreekey32_out"("public"."gbtreekey32") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbtreekey32_out"("public"."gbtreekey32") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbtreekey4_in"("cstring") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbtreekey4_in"("cstring") TO "anon";
GRANT ALL ON FUNCTION "public"."gbtreekey4_in"("cstring") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbtreekey4_in"("cstring") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbtreekey4_out"("public"."gbtreekey4") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbtreekey4_out"("public"."gbtreekey4") TO "anon";
GRANT ALL ON FUNCTION "public"."gbtreekey4_out"("public"."gbtreekey4") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbtreekey4_out"("public"."gbtreekey4") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbtreekey8_in"("cstring") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbtreekey8_in"("cstring") TO "anon";
GRANT ALL ON FUNCTION "public"."gbtreekey8_in"("cstring") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbtreekey8_in"("cstring") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbtreekey8_out"("public"."gbtreekey8") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbtreekey8_out"("public"."gbtreekey8") TO "anon";
GRANT ALL ON FUNCTION "public"."gbtreekey8_out"("public"."gbtreekey8") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbtreekey8_out"("public"."gbtreekey8") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbtreekey_var_in"("cstring") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbtreekey_var_in"("cstring") TO "anon";
GRANT ALL ON FUNCTION "public"."gbtreekey_var_in"("cstring") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbtreekey_var_in"("cstring") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbtreekey_var_out"("public"."gbtreekey_var") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbtreekey_var_out"("public"."gbtreekey_var") TO "anon";
GRANT ALL ON FUNCTION "public"."gbtreekey_var_out"("public"."gbtreekey_var") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbtreekey_var_out"("public"."gbtreekey_var") TO "service_role";






















































































































































REVOKE ALL ON FUNCTION "public"."cancel_payment"("p_payment_id" "uuid", "p_cancellation_reason" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."cancel_payment"("p_payment_id" "uuid", "p_cancellation_reason" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."cancel_payment"("p_payment_id" "uuid", "p_cancellation_reason" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."cancel_payment"("p_payment_id" "uuid", "p_cancellation_reason" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."cash_dist"("money", "money") TO "postgres";
GRANT ALL ON FUNCTION "public"."cash_dist"("money", "money") TO "anon";
GRANT ALL ON FUNCTION "public"."cash_dist"("money", "money") TO "authenticated";
GRANT ALL ON FUNCTION "public"."cash_dist"("money", "money") TO "service_role";



REVOKE ALL ON FUNCTION "public"."create_payment"("p_student_id" "uuid", "p_payment_type" "text", "p_payment_method" "text", "p_amount" numeric, "p_payment_date" "date", "p_for_month" "date", "p_note" "text", "p_payer_name" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."create_payment"("p_student_id" "uuid", "p_payment_type" "text", "p_payment_method" "text", "p_amount" numeric, "p_payment_date" "date", "p_for_month" "date", "p_note" "text", "p_payer_name" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."create_payment"("p_student_id" "uuid", "p_payment_type" "text", "p_payment_method" "text", "p_amount" numeric, "p_payment_date" "date", "p_for_month" "date", "p_note" "text", "p_payer_name" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."create_payment"("p_student_id" "uuid", "p_payment_type" "text", "p_payment_method" "text", "p_amount" numeric, "p_payment_date" "date", "p_for_month" "date", "p_note" "text", "p_payer_name" "text") TO "service_role";



REVOKE ALL ON FUNCTION "public"."create_student_registration"("p_student_first_name" "text", "p_student_last_name" "text", "p_birth_date" "date", "p_student_notes" "text", "p_guardian_first_name" "text", "p_guardian_last_name" "text", "p_guardian_phone" "text", "p_guardian_email" "text", "p_course_id" "uuid", "p_class_id" "uuid", "p_monthly_fee" numeric) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."create_student_registration"("p_student_first_name" "text", "p_student_last_name" "text", "p_birth_date" "date", "p_student_notes" "text", "p_guardian_first_name" "text", "p_guardian_last_name" "text", "p_guardian_phone" "text", "p_guardian_email" "text", "p_course_id" "uuid", "p_class_id" "uuid", "p_monthly_fee" numeric) TO "anon";
GRANT ALL ON FUNCTION "public"."create_student_registration"("p_student_first_name" "text", "p_student_last_name" "text", "p_birth_date" "date", "p_student_notes" "text", "p_guardian_first_name" "text", "p_guardian_last_name" "text", "p_guardian_phone" "text", "p_guardian_email" "text", "p_course_id" "uuid", "p_class_id" "uuid", "p_monthly_fee" numeric) TO "authenticated";
GRANT ALL ON FUNCTION "public"."create_student_registration"("p_student_first_name" "text", "p_student_last_name" "text", "p_birth_date" "date", "p_student_notes" "text", "p_guardian_first_name" "text", "p_guardian_last_name" "text", "p_guardian_phone" "text", "p_guardian_email" "text", "p_course_id" "uuid", "p_class_id" "uuid", "p_monthly_fee" numeric) TO "service_role";



REVOKE ALL ON FUNCTION "public"."create_student_registration_v2"("p_student_first_name" "text", "p_student_last_name" "text", "p_birth_date" "date", "p_student_notes" "text", "p_school_name" "text", "p_school_grade" "text", "p_guardian_first_name" "text", "p_guardian_last_name" "text", "p_guardian_phone" "text", "p_guardian_email" "text", "p_guardian_street_address" "text", "p_guardian_postal_code" "text", "p_guardian_city" "text", "p_course_id_1" "uuid", "p_course_id_2" "uuid", "p_course_id_3" "uuid", "p_course_id_4" "uuid", "p_class_id" "uuid", "p_monthly_fee" numeric, "p_registration_fee" numeric, "p_annual_material_fee" numeric, "p_gdpr_consent" boolean, "p_registration_date" "date") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."create_student_registration_v2"("p_student_first_name" "text", "p_student_last_name" "text", "p_birth_date" "date", "p_student_notes" "text", "p_school_name" "text", "p_school_grade" "text", "p_guardian_first_name" "text", "p_guardian_last_name" "text", "p_guardian_phone" "text", "p_guardian_email" "text", "p_guardian_street_address" "text", "p_guardian_postal_code" "text", "p_guardian_city" "text", "p_course_id_1" "uuid", "p_course_id_2" "uuid", "p_course_id_3" "uuid", "p_course_id_4" "uuid", "p_class_id" "uuid", "p_monthly_fee" numeric, "p_registration_fee" numeric, "p_annual_material_fee" numeric, "p_gdpr_consent" boolean, "p_registration_date" "date") TO "service_role";



REVOKE ALL ON FUNCTION "public"."create_student_registration_with_sepa_v1"("p_student_first_name" "text", "p_student_last_name" "text", "p_birth_date" "date", "p_student_notes" "text", "p_school_name" "text", "p_school_grade" "text", "p_guardian_first_name" "text", "p_guardian_last_name" "text", "p_guardian_phone" "text", "p_guardian_email" "text", "p_guardian_street_address" "text", "p_guardian_postal_code" "text", "p_guardian_city" "text", "p_course_id_1" "uuid", "p_course_id_2" "uuid", "p_course_id_3" "uuid", "p_course_id_4" "uuid", "p_class_id" "uuid", "p_fee_plan_id" "uuid", "p_gdpr_consent" boolean, "p_registration_date" "date", "p_mandate_reference" "text", "p_account_holder" "text", "p_iban_encrypted" "text", "p_iban_last4" "text", "p_iban_country_code" "text", "p_iban_hash" "text", "p_bic" "text", "p_bank_name" "text", "p_mandate_place" "text", "p_mandate_signed_date" "date", "p_authorization_version" "text", "p_sepa_consent" boolean, "p_created_by" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."create_student_registration_with_sepa_v1"("p_student_first_name" "text", "p_student_last_name" "text", "p_birth_date" "date", "p_student_notes" "text", "p_school_name" "text", "p_school_grade" "text", "p_guardian_first_name" "text", "p_guardian_last_name" "text", "p_guardian_phone" "text", "p_guardian_email" "text", "p_guardian_street_address" "text", "p_guardian_postal_code" "text", "p_guardian_city" "text", "p_course_id_1" "uuid", "p_course_id_2" "uuid", "p_course_id_3" "uuid", "p_course_id_4" "uuid", "p_class_id" "uuid", "p_fee_plan_id" "uuid", "p_gdpr_consent" boolean, "p_registration_date" "date", "p_mandate_reference" "text", "p_account_holder" "text", "p_iban_encrypted" "text", "p_iban_last4" "text", "p_iban_country_code" "text", "p_iban_hash" "text", "p_bic" "text", "p_bank_name" "text", "p_mandate_place" "text", "p_mandate_signed_date" "date", "p_authorization_version" "text", "p_sepa_consent" boolean, "p_created_by" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."date_dist"("date", "date") TO "postgres";
GRANT ALL ON FUNCTION "public"."date_dist"("date", "date") TO "anon";
GRANT ALL ON FUNCTION "public"."date_dist"("date", "date") TO "authenticated";
GRANT ALL ON FUNCTION "public"."date_dist"("date", "date") TO "service_role";



REVOKE ALL ON FUNCTION "public"."deactivate_student"("p_student_id" "uuid", "p_inactive_date" "date", "p_reason" "text", "p_actor_user_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."deactivate_student"("p_student_id" "uuid", "p_inactive_date" "date", "p_reason" "text", "p_actor_user_id" "uuid") TO "service_role";



REVOKE ALL ON FUNCTION "public"."deactivate_teacher"("p_teacher_id" "uuid", "p_inactive_date" "date", "p_reason" "text", "p_actor_user_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."deactivate_teacher"("p_teacher_id" "uuid", "p_inactive_date" "date", "p_reason" "text", "p_actor_user_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."float4_dist"(real, real) TO "postgres";
GRANT ALL ON FUNCTION "public"."float4_dist"(real, real) TO "anon";
GRANT ALL ON FUNCTION "public"."float4_dist"(real, real) TO "authenticated";
GRANT ALL ON FUNCTION "public"."float4_dist"(real, real) TO "service_role";



GRANT ALL ON FUNCTION "public"."float8_dist"(double precision, double precision) TO "postgres";
GRANT ALL ON FUNCTION "public"."float8_dist"(double precision, double precision) TO "anon";
GRANT ALL ON FUNCTION "public"."float8_dist"(double precision, double precision) TO "authenticated";
GRANT ALL ON FUNCTION "public"."float8_dist"(double precision, double precision) TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_bit_compress"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_bit_compress"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_bit_compress"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_bit_compress"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_bit_consistent"("internal", bit, smallint, "oid", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_bit_consistent"("internal", bit, smallint, "oid", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_bit_consistent"("internal", bit, smallint, "oid", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_bit_consistent"("internal", bit, smallint, "oid", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_bit_penalty"("internal", "internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_bit_penalty"("internal", "internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_bit_penalty"("internal", "internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_bit_penalty"("internal", "internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_bit_picksplit"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_bit_picksplit"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_bit_picksplit"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_bit_picksplit"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_bit_same"("public"."gbtreekey_var", "public"."gbtreekey_var", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_bit_same"("public"."gbtreekey_var", "public"."gbtreekey_var", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_bit_same"("public"."gbtreekey_var", "public"."gbtreekey_var", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_bit_same"("public"."gbtreekey_var", "public"."gbtreekey_var", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_bit_union"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_bit_union"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_bit_union"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_bit_union"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_bool_compress"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_bool_compress"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_bool_compress"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_bool_compress"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_bool_consistent"("internal", boolean, smallint, "oid", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_bool_consistent"("internal", boolean, smallint, "oid", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_bool_consistent"("internal", boolean, smallint, "oid", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_bool_consistent"("internal", boolean, smallint, "oid", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_bool_fetch"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_bool_fetch"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_bool_fetch"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_bool_fetch"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_bool_penalty"("internal", "internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_bool_penalty"("internal", "internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_bool_penalty"("internal", "internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_bool_penalty"("internal", "internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_bool_picksplit"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_bool_picksplit"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_bool_picksplit"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_bool_picksplit"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_bool_same"("public"."gbtreekey2", "public"."gbtreekey2", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_bool_same"("public"."gbtreekey2", "public"."gbtreekey2", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_bool_same"("public"."gbtreekey2", "public"."gbtreekey2", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_bool_same"("public"."gbtreekey2", "public"."gbtreekey2", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_bool_union"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_bool_union"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_bool_union"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_bool_union"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_bpchar_compress"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_bpchar_compress"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_bpchar_compress"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_bpchar_compress"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_bpchar_consistent"("internal", character, smallint, "oid", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_bpchar_consistent"("internal", character, smallint, "oid", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_bpchar_consistent"("internal", character, smallint, "oid", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_bpchar_consistent"("internal", character, smallint, "oid", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_bytea_compress"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_bytea_compress"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_bytea_compress"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_bytea_compress"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_bytea_consistent"("internal", "bytea", smallint, "oid", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_bytea_consistent"("internal", "bytea", smallint, "oid", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_bytea_consistent"("internal", "bytea", smallint, "oid", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_bytea_consistent"("internal", "bytea", smallint, "oid", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_bytea_penalty"("internal", "internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_bytea_penalty"("internal", "internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_bytea_penalty"("internal", "internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_bytea_penalty"("internal", "internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_bytea_picksplit"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_bytea_picksplit"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_bytea_picksplit"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_bytea_picksplit"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_bytea_same"("public"."gbtreekey_var", "public"."gbtreekey_var", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_bytea_same"("public"."gbtreekey_var", "public"."gbtreekey_var", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_bytea_same"("public"."gbtreekey_var", "public"."gbtreekey_var", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_bytea_same"("public"."gbtreekey_var", "public"."gbtreekey_var", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_bytea_union"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_bytea_union"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_bytea_union"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_bytea_union"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_cash_compress"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_cash_compress"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_cash_compress"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_cash_compress"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_cash_consistent"("internal", "money", smallint, "oid", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_cash_consistent"("internal", "money", smallint, "oid", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_cash_consistent"("internal", "money", smallint, "oid", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_cash_consistent"("internal", "money", smallint, "oid", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_cash_distance"("internal", "money", smallint, "oid", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_cash_distance"("internal", "money", smallint, "oid", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_cash_distance"("internal", "money", smallint, "oid", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_cash_distance"("internal", "money", smallint, "oid", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_cash_fetch"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_cash_fetch"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_cash_fetch"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_cash_fetch"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_cash_penalty"("internal", "internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_cash_penalty"("internal", "internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_cash_penalty"("internal", "internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_cash_penalty"("internal", "internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_cash_picksplit"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_cash_picksplit"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_cash_picksplit"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_cash_picksplit"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_cash_same"("public"."gbtreekey16", "public"."gbtreekey16", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_cash_same"("public"."gbtreekey16", "public"."gbtreekey16", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_cash_same"("public"."gbtreekey16", "public"."gbtreekey16", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_cash_same"("public"."gbtreekey16", "public"."gbtreekey16", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_cash_union"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_cash_union"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_cash_union"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_cash_union"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_date_compress"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_date_compress"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_date_compress"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_date_compress"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_date_consistent"("internal", "date", smallint, "oid", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_date_consistent"("internal", "date", smallint, "oid", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_date_consistent"("internal", "date", smallint, "oid", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_date_consistent"("internal", "date", smallint, "oid", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_date_distance"("internal", "date", smallint, "oid", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_date_distance"("internal", "date", smallint, "oid", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_date_distance"("internal", "date", smallint, "oid", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_date_distance"("internal", "date", smallint, "oid", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_date_fetch"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_date_fetch"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_date_fetch"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_date_fetch"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_date_penalty"("internal", "internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_date_penalty"("internal", "internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_date_penalty"("internal", "internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_date_penalty"("internal", "internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_date_picksplit"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_date_picksplit"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_date_picksplit"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_date_picksplit"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_date_same"("public"."gbtreekey8", "public"."gbtreekey8", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_date_same"("public"."gbtreekey8", "public"."gbtreekey8", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_date_same"("public"."gbtreekey8", "public"."gbtreekey8", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_date_same"("public"."gbtreekey8", "public"."gbtreekey8", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_date_union"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_date_union"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_date_union"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_date_union"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_decompress"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_decompress"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_decompress"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_decompress"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_enum_compress"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_enum_compress"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_enum_compress"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_enum_compress"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_enum_consistent"("internal", "anyenum", smallint, "oid", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_enum_consistent"("internal", "anyenum", smallint, "oid", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_enum_consistent"("internal", "anyenum", smallint, "oid", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_enum_consistent"("internal", "anyenum", smallint, "oid", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_enum_fetch"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_enum_fetch"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_enum_fetch"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_enum_fetch"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_enum_penalty"("internal", "internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_enum_penalty"("internal", "internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_enum_penalty"("internal", "internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_enum_penalty"("internal", "internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_enum_picksplit"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_enum_picksplit"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_enum_picksplit"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_enum_picksplit"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_enum_same"("public"."gbtreekey8", "public"."gbtreekey8", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_enum_same"("public"."gbtreekey8", "public"."gbtreekey8", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_enum_same"("public"."gbtreekey8", "public"."gbtreekey8", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_enum_same"("public"."gbtreekey8", "public"."gbtreekey8", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_enum_union"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_enum_union"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_enum_union"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_enum_union"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_float4_compress"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_float4_compress"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_float4_compress"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_float4_compress"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_float4_consistent"("internal", real, smallint, "oid", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_float4_consistent"("internal", real, smallint, "oid", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_float4_consistent"("internal", real, smallint, "oid", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_float4_consistent"("internal", real, smallint, "oid", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_float4_distance"("internal", real, smallint, "oid", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_float4_distance"("internal", real, smallint, "oid", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_float4_distance"("internal", real, smallint, "oid", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_float4_distance"("internal", real, smallint, "oid", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_float4_fetch"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_float4_fetch"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_float4_fetch"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_float4_fetch"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_float4_penalty"("internal", "internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_float4_penalty"("internal", "internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_float4_penalty"("internal", "internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_float4_penalty"("internal", "internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_float4_picksplit"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_float4_picksplit"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_float4_picksplit"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_float4_picksplit"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_float4_same"("public"."gbtreekey8", "public"."gbtreekey8", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_float4_same"("public"."gbtreekey8", "public"."gbtreekey8", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_float4_same"("public"."gbtreekey8", "public"."gbtreekey8", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_float4_same"("public"."gbtreekey8", "public"."gbtreekey8", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_float4_union"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_float4_union"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_float4_union"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_float4_union"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_float8_compress"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_float8_compress"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_float8_compress"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_float8_compress"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_float8_consistent"("internal", double precision, smallint, "oid", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_float8_consistent"("internal", double precision, smallint, "oid", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_float8_consistent"("internal", double precision, smallint, "oid", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_float8_consistent"("internal", double precision, smallint, "oid", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_float8_distance"("internal", double precision, smallint, "oid", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_float8_distance"("internal", double precision, smallint, "oid", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_float8_distance"("internal", double precision, smallint, "oid", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_float8_distance"("internal", double precision, smallint, "oid", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_float8_fetch"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_float8_fetch"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_float8_fetch"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_float8_fetch"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_float8_penalty"("internal", "internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_float8_penalty"("internal", "internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_float8_penalty"("internal", "internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_float8_penalty"("internal", "internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_float8_picksplit"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_float8_picksplit"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_float8_picksplit"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_float8_picksplit"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_float8_same"("public"."gbtreekey16", "public"."gbtreekey16", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_float8_same"("public"."gbtreekey16", "public"."gbtreekey16", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_float8_same"("public"."gbtreekey16", "public"."gbtreekey16", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_float8_same"("public"."gbtreekey16", "public"."gbtreekey16", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_float8_union"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_float8_union"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_float8_union"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_float8_union"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_inet_compress"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_inet_compress"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_inet_compress"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_inet_compress"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_inet_consistent"("internal", "inet", smallint, "oid", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_inet_consistent"("internal", "inet", smallint, "oid", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_inet_consistent"("internal", "inet", smallint, "oid", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_inet_consistent"("internal", "inet", smallint, "oid", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_inet_penalty"("internal", "internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_inet_penalty"("internal", "internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_inet_penalty"("internal", "internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_inet_penalty"("internal", "internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_inet_picksplit"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_inet_picksplit"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_inet_picksplit"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_inet_picksplit"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_inet_same"("public"."gbtreekey16", "public"."gbtreekey16", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_inet_same"("public"."gbtreekey16", "public"."gbtreekey16", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_inet_same"("public"."gbtreekey16", "public"."gbtreekey16", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_inet_same"("public"."gbtreekey16", "public"."gbtreekey16", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_inet_union"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_inet_union"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_inet_union"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_inet_union"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_int2_compress"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_int2_compress"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_int2_compress"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_int2_compress"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_int2_consistent"("internal", smallint, smallint, "oid", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_int2_consistent"("internal", smallint, smallint, "oid", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_int2_consistent"("internal", smallint, smallint, "oid", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_int2_consistent"("internal", smallint, smallint, "oid", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_int2_distance"("internal", smallint, smallint, "oid", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_int2_distance"("internal", smallint, smallint, "oid", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_int2_distance"("internal", smallint, smallint, "oid", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_int2_distance"("internal", smallint, smallint, "oid", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_int2_fetch"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_int2_fetch"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_int2_fetch"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_int2_fetch"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_int2_penalty"("internal", "internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_int2_penalty"("internal", "internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_int2_penalty"("internal", "internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_int2_penalty"("internal", "internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_int2_picksplit"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_int2_picksplit"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_int2_picksplit"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_int2_picksplit"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_int2_same"("public"."gbtreekey4", "public"."gbtreekey4", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_int2_same"("public"."gbtreekey4", "public"."gbtreekey4", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_int2_same"("public"."gbtreekey4", "public"."gbtreekey4", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_int2_same"("public"."gbtreekey4", "public"."gbtreekey4", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_int2_union"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_int2_union"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_int2_union"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_int2_union"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_int4_compress"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_int4_compress"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_int4_compress"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_int4_compress"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_int4_consistent"("internal", integer, smallint, "oid", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_int4_consistent"("internal", integer, smallint, "oid", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_int4_consistent"("internal", integer, smallint, "oid", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_int4_consistent"("internal", integer, smallint, "oid", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_int4_distance"("internal", integer, smallint, "oid", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_int4_distance"("internal", integer, smallint, "oid", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_int4_distance"("internal", integer, smallint, "oid", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_int4_distance"("internal", integer, smallint, "oid", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_int4_fetch"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_int4_fetch"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_int4_fetch"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_int4_fetch"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_int4_penalty"("internal", "internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_int4_penalty"("internal", "internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_int4_penalty"("internal", "internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_int4_penalty"("internal", "internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_int4_picksplit"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_int4_picksplit"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_int4_picksplit"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_int4_picksplit"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_int4_same"("public"."gbtreekey8", "public"."gbtreekey8", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_int4_same"("public"."gbtreekey8", "public"."gbtreekey8", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_int4_same"("public"."gbtreekey8", "public"."gbtreekey8", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_int4_same"("public"."gbtreekey8", "public"."gbtreekey8", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_int4_union"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_int4_union"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_int4_union"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_int4_union"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_int8_compress"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_int8_compress"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_int8_compress"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_int8_compress"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_int8_consistent"("internal", bigint, smallint, "oid", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_int8_consistent"("internal", bigint, smallint, "oid", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_int8_consistent"("internal", bigint, smallint, "oid", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_int8_consistent"("internal", bigint, smallint, "oid", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_int8_distance"("internal", bigint, smallint, "oid", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_int8_distance"("internal", bigint, smallint, "oid", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_int8_distance"("internal", bigint, smallint, "oid", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_int8_distance"("internal", bigint, smallint, "oid", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_int8_fetch"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_int8_fetch"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_int8_fetch"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_int8_fetch"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_int8_penalty"("internal", "internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_int8_penalty"("internal", "internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_int8_penalty"("internal", "internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_int8_penalty"("internal", "internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_int8_picksplit"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_int8_picksplit"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_int8_picksplit"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_int8_picksplit"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_int8_same"("public"."gbtreekey16", "public"."gbtreekey16", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_int8_same"("public"."gbtreekey16", "public"."gbtreekey16", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_int8_same"("public"."gbtreekey16", "public"."gbtreekey16", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_int8_same"("public"."gbtreekey16", "public"."gbtreekey16", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_int8_union"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_int8_union"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_int8_union"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_int8_union"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_intv_compress"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_intv_compress"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_intv_compress"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_intv_compress"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_intv_consistent"("internal", interval, smallint, "oid", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_intv_consistent"("internal", interval, smallint, "oid", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_intv_consistent"("internal", interval, smallint, "oid", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_intv_consistent"("internal", interval, smallint, "oid", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_intv_decompress"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_intv_decompress"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_intv_decompress"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_intv_decompress"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_intv_distance"("internal", interval, smallint, "oid", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_intv_distance"("internal", interval, smallint, "oid", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_intv_distance"("internal", interval, smallint, "oid", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_intv_distance"("internal", interval, smallint, "oid", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_intv_fetch"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_intv_fetch"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_intv_fetch"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_intv_fetch"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_intv_penalty"("internal", "internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_intv_penalty"("internal", "internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_intv_penalty"("internal", "internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_intv_penalty"("internal", "internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_intv_picksplit"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_intv_picksplit"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_intv_picksplit"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_intv_picksplit"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_intv_same"("public"."gbtreekey32", "public"."gbtreekey32", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_intv_same"("public"."gbtreekey32", "public"."gbtreekey32", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_intv_same"("public"."gbtreekey32", "public"."gbtreekey32", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_intv_same"("public"."gbtreekey32", "public"."gbtreekey32", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_intv_union"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_intv_union"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_intv_union"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_intv_union"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_macad8_compress"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_macad8_compress"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_macad8_compress"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_macad8_compress"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_macad8_consistent"("internal", "macaddr8", smallint, "oid", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_macad8_consistent"("internal", "macaddr8", smallint, "oid", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_macad8_consistent"("internal", "macaddr8", smallint, "oid", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_macad8_consistent"("internal", "macaddr8", smallint, "oid", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_macad8_fetch"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_macad8_fetch"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_macad8_fetch"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_macad8_fetch"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_macad8_penalty"("internal", "internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_macad8_penalty"("internal", "internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_macad8_penalty"("internal", "internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_macad8_penalty"("internal", "internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_macad8_picksplit"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_macad8_picksplit"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_macad8_picksplit"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_macad8_picksplit"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_macad8_same"("public"."gbtreekey16", "public"."gbtreekey16", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_macad8_same"("public"."gbtreekey16", "public"."gbtreekey16", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_macad8_same"("public"."gbtreekey16", "public"."gbtreekey16", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_macad8_same"("public"."gbtreekey16", "public"."gbtreekey16", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_macad8_union"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_macad8_union"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_macad8_union"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_macad8_union"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_macad_compress"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_macad_compress"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_macad_compress"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_macad_compress"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_macad_consistent"("internal", "macaddr", smallint, "oid", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_macad_consistent"("internal", "macaddr", smallint, "oid", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_macad_consistent"("internal", "macaddr", smallint, "oid", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_macad_consistent"("internal", "macaddr", smallint, "oid", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_macad_fetch"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_macad_fetch"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_macad_fetch"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_macad_fetch"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_macad_penalty"("internal", "internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_macad_penalty"("internal", "internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_macad_penalty"("internal", "internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_macad_penalty"("internal", "internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_macad_picksplit"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_macad_picksplit"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_macad_picksplit"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_macad_picksplit"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_macad_same"("public"."gbtreekey16", "public"."gbtreekey16", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_macad_same"("public"."gbtreekey16", "public"."gbtreekey16", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_macad_same"("public"."gbtreekey16", "public"."gbtreekey16", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_macad_same"("public"."gbtreekey16", "public"."gbtreekey16", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_macad_union"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_macad_union"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_macad_union"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_macad_union"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_numeric_compress"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_numeric_compress"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_numeric_compress"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_numeric_compress"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_numeric_consistent"("internal", numeric, smallint, "oid", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_numeric_consistent"("internal", numeric, smallint, "oid", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_numeric_consistent"("internal", numeric, smallint, "oid", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_numeric_consistent"("internal", numeric, smallint, "oid", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_numeric_penalty"("internal", "internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_numeric_penalty"("internal", "internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_numeric_penalty"("internal", "internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_numeric_penalty"("internal", "internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_numeric_picksplit"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_numeric_picksplit"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_numeric_picksplit"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_numeric_picksplit"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_numeric_same"("public"."gbtreekey_var", "public"."gbtreekey_var", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_numeric_same"("public"."gbtreekey_var", "public"."gbtreekey_var", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_numeric_same"("public"."gbtreekey_var", "public"."gbtreekey_var", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_numeric_same"("public"."gbtreekey_var", "public"."gbtreekey_var", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_numeric_union"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_numeric_union"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_numeric_union"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_numeric_union"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_oid_compress"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_oid_compress"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_oid_compress"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_oid_compress"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_oid_consistent"("internal", "oid", smallint, "oid", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_oid_consistent"("internal", "oid", smallint, "oid", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_oid_consistent"("internal", "oid", smallint, "oid", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_oid_consistent"("internal", "oid", smallint, "oid", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_oid_distance"("internal", "oid", smallint, "oid", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_oid_distance"("internal", "oid", smallint, "oid", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_oid_distance"("internal", "oid", smallint, "oid", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_oid_distance"("internal", "oid", smallint, "oid", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_oid_fetch"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_oid_fetch"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_oid_fetch"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_oid_fetch"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_oid_penalty"("internal", "internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_oid_penalty"("internal", "internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_oid_penalty"("internal", "internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_oid_penalty"("internal", "internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_oid_picksplit"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_oid_picksplit"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_oid_picksplit"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_oid_picksplit"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_oid_same"("public"."gbtreekey8", "public"."gbtreekey8", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_oid_same"("public"."gbtreekey8", "public"."gbtreekey8", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_oid_same"("public"."gbtreekey8", "public"."gbtreekey8", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_oid_same"("public"."gbtreekey8", "public"."gbtreekey8", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_oid_union"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_oid_union"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_oid_union"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_oid_union"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_text_compress"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_text_compress"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_text_compress"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_text_compress"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_text_consistent"("internal", "text", smallint, "oid", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_text_consistent"("internal", "text", smallint, "oid", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_text_consistent"("internal", "text", smallint, "oid", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_text_consistent"("internal", "text", smallint, "oid", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_text_penalty"("internal", "internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_text_penalty"("internal", "internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_text_penalty"("internal", "internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_text_penalty"("internal", "internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_text_picksplit"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_text_picksplit"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_text_picksplit"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_text_picksplit"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_text_same"("public"."gbtreekey_var", "public"."gbtreekey_var", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_text_same"("public"."gbtreekey_var", "public"."gbtreekey_var", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_text_same"("public"."gbtreekey_var", "public"."gbtreekey_var", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_text_same"("public"."gbtreekey_var", "public"."gbtreekey_var", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_text_union"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_text_union"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_text_union"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_text_union"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_time_compress"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_time_compress"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_time_compress"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_time_compress"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_time_consistent"("internal", time without time zone, smallint, "oid", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_time_consistent"("internal", time without time zone, smallint, "oid", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_time_consistent"("internal", time without time zone, smallint, "oid", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_time_consistent"("internal", time without time zone, smallint, "oid", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_time_distance"("internal", time without time zone, smallint, "oid", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_time_distance"("internal", time without time zone, smallint, "oid", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_time_distance"("internal", time without time zone, smallint, "oid", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_time_distance"("internal", time without time zone, smallint, "oid", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_time_fetch"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_time_fetch"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_time_fetch"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_time_fetch"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_time_penalty"("internal", "internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_time_penalty"("internal", "internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_time_penalty"("internal", "internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_time_penalty"("internal", "internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_time_picksplit"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_time_picksplit"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_time_picksplit"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_time_picksplit"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_time_same"("public"."gbtreekey16", "public"."gbtreekey16", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_time_same"("public"."gbtreekey16", "public"."gbtreekey16", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_time_same"("public"."gbtreekey16", "public"."gbtreekey16", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_time_same"("public"."gbtreekey16", "public"."gbtreekey16", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_time_union"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_time_union"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_time_union"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_time_union"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_timetz_compress"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_timetz_compress"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_timetz_compress"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_timetz_compress"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_timetz_consistent"("internal", time with time zone, smallint, "oid", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_timetz_consistent"("internal", time with time zone, smallint, "oid", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_timetz_consistent"("internal", time with time zone, smallint, "oid", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_timetz_consistent"("internal", time with time zone, smallint, "oid", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_ts_compress"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_ts_compress"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_ts_compress"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_ts_compress"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_ts_consistent"("internal", timestamp without time zone, smallint, "oid", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_ts_consistent"("internal", timestamp without time zone, smallint, "oid", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_ts_consistent"("internal", timestamp without time zone, smallint, "oid", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_ts_consistent"("internal", timestamp without time zone, smallint, "oid", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_ts_distance"("internal", timestamp without time zone, smallint, "oid", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_ts_distance"("internal", timestamp without time zone, smallint, "oid", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_ts_distance"("internal", timestamp without time zone, smallint, "oid", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_ts_distance"("internal", timestamp without time zone, smallint, "oid", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_ts_fetch"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_ts_fetch"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_ts_fetch"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_ts_fetch"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_ts_penalty"("internal", "internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_ts_penalty"("internal", "internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_ts_penalty"("internal", "internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_ts_penalty"("internal", "internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_ts_picksplit"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_ts_picksplit"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_ts_picksplit"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_ts_picksplit"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_ts_same"("public"."gbtreekey16", "public"."gbtreekey16", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_ts_same"("public"."gbtreekey16", "public"."gbtreekey16", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_ts_same"("public"."gbtreekey16", "public"."gbtreekey16", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_ts_same"("public"."gbtreekey16", "public"."gbtreekey16", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_ts_union"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_ts_union"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_ts_union"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_ts_union"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_tstz_compress"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_tstz_compress"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_tstz_compress"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_tstz_compress"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_tstz_consistent"("internal", timestamp with time zone, smallint, "oid", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_tstz_consistent"("internal", timestamp with time zone, smallint, "oid", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_tstz_consistent"("internal", timestamp with time zone, smallint, "oid", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_tstz_consistent"("internal", timestamp with time zone, smallint, "oid", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_tstz_distance"("internal", timestamp with time zone, smallint, "oid", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_tstz_distance"("internal", timestamp with time zone, smallint, "oid", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_tstz_distance"("internal", timestamp with time zone, smallint, "oid", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_tstz_distance"("internal", timestamp with time zone, smallint, "oid", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_uuid_compress"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_uuid_compress"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_uuid_compress"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_uuid_compress"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_uuid_consistent"("internal", "uuid", smallint, "oid", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_uuid_consistent"("internal", "uuid", smallint, "oid", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_uuid_consistent"("internal", "uuid", smallint, "oid", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_uuid_consistent"("internal", "uuid", smallint, "oid", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_uuid_fetch"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_uuid_fetch"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_uuid_fetch"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_uuid_fetch"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_uuid_penalty"("internal", "internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_uuid_penalty"("internal", "internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_uuid_penalty"("internal", "internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_uuid_penalty"("internal", "internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_uuid_picksplit"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_uuid_picksplit"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_uuid_picksplit"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_uuid_picksplit"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_uuid_same"("public"."gbtreekey32", "public"."gbtreekey32", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_uuid_same"("public"."gbtreekey32", "public"."gbtreekey32", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_uuid_same"("public"."gbtreekey32", "public"."gbtreekey32", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_uuid_same"("public"."gbtreekey32", "public"."gbtreekey32", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_uuid_union"("internal", "internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_uuid_union"("internal", "internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_uuid_union"("internal", "internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_uuid_union"("internal", "internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_var_decompress"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_var_decompress"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_var_decompress"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_var_decompress"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."gbt_var_fetch"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."gbt_var_fetch"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."gbt_var_fetch"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."gbt_var_fetch"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."handle_new_app_user"() TO "anon";
GRANT ALL ON FUNCTION "public"."handle_new_app_user"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."handle_new_app_user"() TO "service_role";



GRANT ALL ON FUNCTION "public"."int2_dist"(smallint, smallint) TO "postgres";
GRANT ALL ON FUNCTION "public"."int2_dist"(smallint, smallint) TO "anon";
GRANT ALL ON FUNCTION "public"."int2_dist"(smallint, smallint) TO "authenticated";
GRANT ALL ON FUNCTION "public"."int2_dist"(smallint, smallint) TO "service_role";



GRANT ALL ON FUNCTION "public"."int4_dist"(integer, integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."int4_dist"(integer, integer) TO "anon";
GRANT ALL ON FUNCTION "public"."int4_dist"(integer, integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."int4_dist"(integer, integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."int8_dist"(bigint, bigint) TO "postgres";
GRANT ALL ON FUNCTION "public"."int8_dist"(bigint, bigint) TO "anon";
GRANT ALL ON FUNCTION "public"."int8_dist"(bigint, bigint) TO "authenticated";
GRANT ALL ON FUNCTION "public"."int8_dist"(bigint, bigint) TO "service_role";



GRANT ALL ON FUNCTION "public"."interval_dist"(interval, interval) TO "postgres";
GRANT ALL ON FUNCTION "public"."interval_dist"(interval, interval) TO "anon";
GRANT ALL ON FUNCTION "public"."interval_dist"(interval, interval) TO "authenticated";
GRANT ALL ON FUNCTION "public"."interval_dist"(interval, interval) TO "service_role";



GRANT ALL ON FUNCTION "public"."oid_dist"("oid", "oid") TO "postgres";
GRANT ALL ON FUNCTION "public"."oid_dist"("oid", "oid") TO "anon";
GRANT ALL ON FUNCTION "public"."oid_dist"("oid", "oid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."oid_dist"("oid", "oid") TO "service_role";



GRANT ALL ON FUNCTION "public"."prevent_audit_log_changes"() TO "anon";
GRANT ALL ON FUNCTION "public"."prevent_audit_log_changes"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."prevent_audit_log_changes"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."restore_student"("p_student_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."restore_student"("p_student_id" "uuid") TO "service_role";



REVOKE ALL ON FUNCTION "public"."restore_teacher"("p_teacher_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."restore_teacher"("p_teacher_id" "uuid") TO "service_role";



GRANT ALL ON TABLE "public"."education_fee_plans" TO "service_role";



REVOKE ALL ON FUNCTION "public"."save_education_fee_plan"("p_plan_id" "uuid", "p_academic_year" "text", "p_monthly_fee" numeric, "p_registration_fee" numeric, "p_annual_material_fee" numeric, "p_collection_day" smallint, "p_valid_from" "date", "p_valid_until" "date", "p_note" "text", "p_is_active" boolean) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."save_education_fee_plan"("p_plan_id" "uuid", "p_academic_year" "text", "p_monthly_fee" numeric, "p_registration_fee" numeric, "p_annual_material_fee" numeric, "p_collection_day" smallint, "p_valid_from" "date", "p_valid_until" "date", "p_note" "text", "p_is_active" boolean) TO "service_role";



REVOKE ALL ON FUNCTION "public"."set_education_fee_plan_status"("p_plan_id" "uuid", "p_is_active" boolean) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."set_education_fee_plan_status"("p_plan_id" "uuid", "p_is_active" boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."set_education_fee_plans_updated_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."set_education_fee_plans_updated_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."set_education_fee_plans_updated_at"() TO "service_role";



GRANT ALL ON FUNCTION "public"."set_student_sepa_mandates_updated_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."set_student_sepa_mandates_updated_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."set_student_sepa_mandates_updated_at"() TO "service_role";



GRANT ALL ON FUNCTION "public"."set_updated_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."set_updated_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."set_updated_at"() TO "service_role";



GRANT ALL ON FUNCTION "public"."time_dist"(time without time zone, time without time zone) TO "postgres";
GRANT ALL ON FUNCTION "public"."time_dist"(time without time zone, time without time zone) TO "anon";
GRANT ALL ON FUNCTION "public"."time_dist"(time without time zone, time without time zone) TO "authenticated";
GRANT ALL ON FUNCTION "public"."time_dist"(time without time zone, time without time zone) TO "service_role";



GRANT ALL ON FUNCTION "public"."ts_dist"(timestamp without time zone, timestamp without time zone) TO "postgres";
GRANT ALL ON FUNCTION "public"."ts_dist"(timestamp without time zone, timestamp without time zone) TO "anon";
GRANT ALL ON FUNCTION "public"."ts_dist"(timestamp without time zone, timestamp without time zone) TO "authenticated";
GRANT ALL ON FUNCTION "public"."ts_dist"(timestamp without time zone, timestamp without time zone) TO "service_role";



GRANT ALL ON FUNCTION "public"."tstz_dist"(timestamp with time zone, timestamp with time zone) TO "postgres";
GRANT ALL ON FUNCTION "public"."tstz_dist"(timestamp with time zone, timestamp with time zone) TO "anon";
GRANT ALL ON FUNCTION "public"."tstz_dist"(timestamp with time zone, timestamp with time zone) TO "authenticated";
GRANT ALL ON FUNCTION "public"."tstz_dist"(timestamp with time zone, timestamp with time zone) TO "service_role";



REVOKE ALL ON FUNCTION "public"."update_or_create_student_registration"("p_student_id" "uuid", "p_guardian_id" "uuid", "p_student_first_name" "text", "p_student_last_name" "text", "p_birth_date" "date", "p_student_notes" "text", "p_guardian_first_name" "text", "p_guardian_last_name" "text", "p_guardian_phone" "text", "p_guardian_email" "text", "p_course_id" "uuid", "p_class_id" "uuid", "p_monthly_fee" numeric, "p_enrollment_start_date" "date") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."update_or_create_student_registration"("p_student_id" "uuid", "p_guardian_id" "uuid", "p_student_first_name" "text", "p_student_last_name" "text", "p_birth_date" "date", "p_student_notes" "text", "p_guardian_first_name" "text", "p_guardian_last_name" "text", "p_guardian_phone" "text", "p_guardian_email" "text", "p_course_id" "uuid", "p_class_id" "uuid", "p_monthly_fee" numeric, "p_enrollment_start_date" "date") TO "anon";
GRANT ALL ON FUNCTION "public"."update_or_create_student_registration"("p_student_id" "uuid", "p_guardian_id" "uuid", "p_student_first_name" "text", "p_student_last_name" "text", "p_birth_date" "date", "p_student_notes" "text", "p_guardian_first_name" "text", "p_guardian_last_name" "text", "p_guardian_phone" "text", "p_guardian_email" "text", "p_course_id" "uuid", "p_class_id" "uuid", "p_monthly_fee" numeric, "p_enrollment_start_date" "date") TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_or_create_student_registration"("p_student_id" "uuid", "p_guardian_id" "uuid", "p_student_first_name" "text", "p_student_last_name" "text", "p_birth_date" "date", "p_student_notes" "text", "p_guardian_first_name" "text", "p_guardian_last_name" "text", "p_guardian_phone" "text", "p_guardian_email" "text", "p_course_id" "uuid", "p_class_id" "uuid", "p_monthly_fee" numeric, "p_enrollment_start_date" "date") TO "service_role";



REVOKE ALL ON FUNCTION "public"."update_student_registration"("p_student_id" "uuid", "p_guardian_id" "uuid", "p_enrollment_id" "uuid", "p_student_first_name" "text", "p_student_last_name" "text", "p_birth_date" "date", "p_student_notes" "text", "p_guardian_first_name" "text", "p_guardian_last_name" "text", "p_guardian_phone" "text", "p_guardian_email" "text", "p_course_id" "uuid", "p_class_id" "uuid", "p_monthly_fee" numeric) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."update_student_registration"("p_student_id" "uuid", "p_guardian_id" "uuid", "p_enrollment_id" "uuid", "p_student_first_name" "text", "p_student_last_name" "text", "p_birth_date" "date", "p_student_notes" "text", "p_guardian_first_name" "text", "p_guardian_last_name" "text", "p_guardian_phone" "text", "p_guardian_email" "text", "p_course_id" "uuid", "p_class_id" "uuid", "p_monthly_fee" numeric) TO "anon";
GRANT ALL ON FUNCTION "public"."update_student_registration"("p_student_id" "uuid", "p_guardian_id" "uuid", "p_enrollment_id" "uuid", "p_student_first_name" "text", "p_student_last_name" "text", "p_birth_date" "date", "p_student_notes" "text", "p_guardian_first_name" "text", "p_guardian_last_name" "text", "p_guardian_phone" "text", "p_guardian_email" "text", "p_course_id" "uuid", "p_class_id" "uuid", "p_monthly_fee" numeric) TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_student_registration"("p_student_id" "uuid", "p_guardian_id" "uuid", "p_enrollment_id" "uuid", "p_student_first_name" "text", "p_student_last_name" "text", "p_birth_date" "date", "p_student_notes" "text", "p_guardian_first_name" "text", "p_guardian_last_name" "text", "p_guardian_phone" "text", "p_guardian_email" "text", "p_course_id" "uuid", "p_class_id" "uuid", "p_monthly_fee" numeric) TO "service_role";


















GRANT ALL ON TABLE "public"."association_members" TO "service_role";



GRANT ALL ON TABLE "public"."attendance_records" TO "service_role";



GRANT ALL ON TABLE "public"."audit_logs" TO "service_role";



GRANT ALL ON TABLE "public"."board_assignments" TO "service_role";



GRANT ALL ON TABLE "public"."board_members" TO "service_role";



GRANT ALL ON TABLE "public"."board_positions" TO "service_role";



GRANT ALL ON TABLE "public"."class_teacher_assignments" TO "service_role";



GRANT ALL ON TABLE "public"."classes" TO "service_role";



GRANT ALL ON TABLE "public"."courses" TO "anon";
GRANT ALL ON TABLE "public"."courses" TO "authenticated";
GRANT ALL ON TABLE "public"."courses" TO "service_role";



GRANT ALL ON TABLE "public"."donors" TO "service_role";



GRANT ALL ON TABLE "public"."enrollments" TO "anon";
GRANT ALL ON TABLE "public"."enrollments" TO "authenticated";
GRANT ALL ON TABLE "public"."enrollments" TO "service_role";



GRANT ALL ON TABLE "public"."expense_categories" TO "service_role";



GRANT ALL ON TABLE "public"."expenses" TO "service_role";



GRANT ALL ON TABLE "public"."facility_areas" TO "service_role";



GRANT ALL ON TABLE "public"."facility_bookings" TO "service_role";



GRANT ALL ON TABLE "public"."finance_accounts" TO "service_role";



GRANT ALL ON TABLE "public"."finance_opening_balances" TO "service_role";



GRANT ALL ON TABLE "public"."guardians" TO "anon";
GRANT ALL ON TABLE "public"."guardians" TO "authenticated";
GRANT ALL ON TABLE "public"."guardians" TO "service_role";



GRANT ALL ON SEQUENCE "public"."payment_receipt_number_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."payment_receipt_number_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."payment_receipt_number_seq" TO "service_role";



GRANT ALL ON TABLE "public"."payments" TO "service_role";



GRANT ALL ON TABLE "public"."student_course_selections" TO "service_role";



GRANT ALL ON TABLE "public"."student_guardians" TO "anon";
GRANT ALL ON TABLE "public"."student_guardians" TO "authenticated";
GRANT ALL ON TABLE "public"."student_guardians" TO "service_role";



GRANT ALL ON TABLE "public"."student_registration_details" TO "service_role";



GRANT ALL ON TABLE "public"."student_sepa_mandates" TO "service_role";



GRANT ALL ON TABLE "public"."students" TO "anon";
GRANT ALL ON TABLE "public"."students" TO "authenticated";
GRANT ALL ON TABLE "public"."students" TO "service_role";



GRANT ALL ON TABLE "public"."teachers" TO "service_role";



GRANT ALL ON TABLE "public"."user_profiles" TO "service_role";









ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "service_role";































drop extension if exists "pg_net";

revoke references on table "public"."association_members" from "anon";

revoke trigger on table "public"."association_members" from "anon";

revoke truncate on table "public"."association_members" from "anon";

revoke references on table "public"."association_members" from "authenticated";

revoke trigger on table "public"."association_members" from "authenticated";

revoke truncate on table "public"."association_members" from "authenticated";

revoke references on table "public"."attendance_records" from "anon";

revoke trigger on table "public"."attendance_records" from "anon";

revoke truncate on table "public"."attendance_records" from "anon";

revoke references on table "public"."attendance_records" from "authenticated";

revoke trigger on table "public"."attendance_records" from "authenticated";

revoke truncate on table "public"."attendance_records" from "authenticated";

revoke references on table "public"."audit_logs" from "anon";

revoke trigger on table "public"."audit_logs" from "anon";

revoke truncate on table "public"."audit_logs" from "anon";

revoke references on table "public"."audit_logs" from "authenticated";

revoke trigger on table "public"."audit_logs" from "authenticated";

revoke truncate on table "public"."audit_logs" from "authenticated";

revoke references on table "public"."board_assignments" from "anon";

revoke trigger on table "public"."board_assignments" from "anon";

revoke truncate on table "public"."board_assignments" from "anon";

revoke references on table "public"."board_assignments" from "authenticated";

revoke trigger on table "public"."board_assignments" from "authenticated";

revoke truncate on table "public"."board_assignments" from "authenticated";

revoke references on table "public"."board_members" from "anon";

revoke trigger on table "public"."board_members" from "anon";

revoke truncate on table "public"."board_members" from "anon";

revoke references on table "public"."board_members" from "authenticated";

revoke trigger on table "public"."board_members" from "authenticated";

revoke truncate on table "public"."board_members" from "authenticated";

revoke references on table "public"."board_positions" from "anon";

revoke trigger on table "public"."board_positions" from "anon";

revoke truncate on table "public"."board_positions" from "anon";

revoke references on table "public"."board_positions" from "authenticated";

revoke trigger on table "public"."board_positions" from "authenticated";

revoke truncate on table "public"."board_positions" from "authenticated";

revoke references on table "public"."class_teacher_assignments" from "anon";

revoke trigger on table "public"."class_teacher_assignments" from "anon";

revoke truncate on table "public"."class_teacher_assignments" from "anon";

revoke references on table "public"."class_teacher_assignments" from "authenticated";

revoke trigger on table "public"."class_teacher_assignments" from "authenticated";

revoke truncate on table "public"."class_teacher_assignments" from "authenticated";

revoke references on table "public"."classes" from "anon";

revoke trigger on table "public"."classes" from "anon";

revoke truncate on table "public"."classes" from "anon";

revoke references on table "public"."classes" from "authenticated";

revoke trigger on table "public"."classes" from "authenticated";

revoke truncate on table "public"."classes" from "authenticated";

revoke references on table "public"."donors" from "anon";

revoke trigger on table "public"."donors" from "anon";

revoke truncate on table "public"."donors" from "anon";

revoke references on table "public"."donors" from "authenticated";

revoke trigger on table "public"."donors" from "authenticated";

revoke truncate on table "public"."donors" from "authenticated";

revoke references on table "public"."education_fee_plans" from "anon";

revoke trigger on table "public"."education_fee_plans" from "anon";

revoke truncate on table "public"."education_fee_plans" from "anon";

revoke references on table "public"."education_fee_plans" from "authenticated";

revoke trigger on table "public"."education_fee_plans" from "authenticated";

revoke truncate on table "public"."education_fee_plans" from "authenticated";

revoke references on table "public"."expense_categories" from "anon";

revoke trigger on table "public"."expense_categories" from "anon";

revoke truncate on table "public"."expense_categories" from "anon";

revoke references on table "public"."expense_categories" from "authenticated";

revoke trigger on table "public"."expense_categories" from "authenticated";

revoke truncate on table "public"."expense_categories" from "authenticated";

revoke references on table "public"."expenses" from "anon";

revoke trigger on table "public"."expenses" from "anon";

revoke truncate on table "public"."expenses" from "anon";

revoke references on table "public"."expenses" from "authenticated";

revoke trigger on table "public"."expenses" from "authenticated";

revoke truncate on table "public"."expenses" from "authenticated";

revoke references on table "public"."facility_areas" from "anon";

revoke trigger on table "public"."facility_areas" from "anon";

revoke truncate on table "public"."facility_areas" from "anon";

revoke references on table "public"."facility_areas" from "authenticated";

revoke trigger on table "public"."facility_areas" from "authenticated";

revoke truncate on table "public"."facility_areas" from "authenticated";

revoke references on table "public"."facility_bookings" from "anon";

revoke trigger on table "public"."facility_bookings" from "anon";

revoke truncate on table "public"."facility_bookings" from "anon";

revoke references on table "public"."facility_bookings" from "authenticated";

revoke trigger on table "public"."facility_bookings" from "authenticated";

revoke truncate on table "public"."facility_bookings" from "authenticated";

revoke references on table "public"."finance_accounts" from "anon";

revoke trigger on table "public"."finance_accounts" from "anon";

revoke truncate on table "public"."finance_accounts" from "anon";

revoke references on table "public"."finance_accounts" from "authenticated";

revoke trigger on table "public"."finance_accounts" from "authenticated";

revoke truncate on table "public"."finance_accounts" from "authenticated";

revoke references on table "public"."finance_opening_balances" from "anon";

revoke trigger on table "public"."finance_opening_balances" from "anon";

revoke truncate on table "public"."finance_opening_balances" from "anon";

revoke references on table "public"."finance_opening_balances" from "authenticated";

revoke trigger on table "public"."finance_opening_balances" from "authenticated";

revoke truncate on table "public"."finance_opening_balances" from "authenticated";

revoke references on table "public"."payments" from "anon";

revoke trigger on table "public"."payments" from "anon";

revoke truncate on table "public"."payments" from "anon";

revoke references on table "public"."payments" from "authenticated";

revoke trigger on table "public"."payments" from "authenticated";

revoke truncate on table "public"."payments" from "authenticated";

revoke references on table "public"."student_course_selections" from "anon";

revoke trigger on table "public"."student_course_selections" from "anon";

revoke truncate on table "public"."student_course_selections" from "anon";

revoke references on table "public"."student_course_selections" from "authenticated";

revoke trigger on table "public"."student_course_selections" from "authenticated";

revoke truncate on table "public"."student_course_selections" from "authenticated";

revoke references on table "public"."student_registration_details" from "anon";

revoke trigger on table "public"."student_registration_details" from "anon";

revoke truncate on table "public"."student_registration_details" from "anon";

revoke references on table "public"."student_registration_details" from "authenticated";

revoke trigger on table "public"."student_registration_details" from "authenticated";

revoke truncate on table "public"."student_registration_details" from "authenticated";

revoke references on table "public"."student_sepa_mandates" from "anon";

revoke trigger on table "public"."student_sepa_mandates" from "anon";

revoke truncate on table "public"."student_sepa_mandates" from "anon";

revoke references on table "public"."student_sepa_mandates" from "authenticated";

revoke trigger on table "public"."student_sepa_mandates" from "authenticated";

revoke truncate on table "public"."student_sepa_mandates" from "authenticated";

revoke references on table "public"."teachers" from "anon";

revoke trigger on table "public"."teachers" from "anon";

revoke truncate on table "public"."teachers" from "anon";

revoke references on table "public"."teachers" from "authenticated";

revoke trigger on table "public"."teachers" from "authenticated";

revoke truncate on table "public"."teachers" from "authenticated";

revoke references on table "public"."user_profiles" from "anon";

revoke trigger on table "public"."user_profiles" from "anon";

revoke truncate on table "public"."user_profiles" from "anon";

revoke references on table "public"."user_profiles" from "authenticated";

revoke trigger on table "public"."user_profiles" from "authenticated";

revoke truncate on table "public"."user_profiles" from "authenticated";

CREATE TRIGGER on_auth_user_created_profile AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_app_user();


