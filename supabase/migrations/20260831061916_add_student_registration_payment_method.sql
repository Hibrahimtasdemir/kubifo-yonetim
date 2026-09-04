-- KUBIFO APP
-- Student registration payment method: cash or SEPA.
--
-- Business rules:
--   * Every new registration explicitly selects a fee payment method.
--   * Cash registration does not collect or require bank/SEPA data.
--   * SEPA registration keeps the existing encrypted mandate flow.
--   * Existing registrations with a SEPA mandate are safely backfilled to 'sepa'.
--   * Legacy registrations without a mandate remain NULL because their historic
--     payment preference cannot be inferred reliably.

begin;

alter table public.student_registration_details
add column if not exists fee_payment_method text;

alter table public.student_registration_details
drop constraint if exists student_registration_details_fee_payment_method_check;

alter table public.student_registration_details
add constraint student_registration_details_fee_payment_method_check
check (
  fee_payment_method is null
  or fee_payment_method in ('cash', 'sepa')
);

comment on column public.student_registration_details.fee_payment_method is
  'Agreed education-fee payment method at registration time: cash or sepa. NULL is reserved for legacy records where the historic method is unknown.';

update public.student_registration_details as details
set fee_payment_method = 'sepa'
where details.fee_payment_method is null
  and exists (
    select 1
    from public.student_sepa_mandates as mandate
    where mandate.student_id = details.student_id
  );

create or replace function public.create_student_registration_with_payment_v1(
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
  p_fee_payment_method text,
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
set search_path to 'public'
as $$
declare
  v_student_id uuid;
  v_guardian_id uuid;
  v_mandate_id uuid;
  v_payment_method text;
  v_academic_year text;
  v_monthly_fee numeric(12, 2);
  v_registration_fee numeric(12, 2);
  v_annual_material_fee numeric(12, 2);
  v_collection_day smallint;
  v_fee_plan_valid_from date;
  v_fee_plan_valid_until date;
  v_fee_start_date date;
  v_initial_total numeric(12, 2);
begin
  v_payment_method := lower(trim(coalesce(p_fee_payment_method, '')));

  if v_payment_method not in ('cash', 'sepa') then
    raise exception 'Payment method must be cash or sepa.';
  end if;

  if coalesce(p_gdpr_consent, false) is not true then
    raise exception 'GDPR consent is required.';
  end if;

  if p_registration_date is null then
    raise exception 'Registration date is required.';
  end if;

  if v_payment_method = 'sepa' then
    if coalesce(p_sepa_consent, false) is not true then
      raise exception 'SEPA mandate consent is required.';
    end if;

    if nullif(trim(coalesce(p_mandate_reference, '')), '') is null
      or nullif(trim(coalesce(p_account_holder, '')), '') is null
      or nullif(trim(coalesce(p_iban_encrypted, '')), '') is null
      or nullif(trim(coalesce(p_iban_last4, '')), '') is null
      or nullif(trim(coalesce(p_iban_country_code, '')), '') is null
      or nullif(trim(coalesce(p_iban_hash, '')), '') is null
      or nullif(trim(coalesce(p_mandate_place, '')), '') is null
      or p_mandate_signed_date is null
      or nullif(trim(coalesce(p_authorization_version, '')), '') is null
    then
      raise exception 'SEPA mandate data is incomplete.';
    end if;
  end if;

  select
    academic_year,
    monthly_fee,
    registration_fee,
    annual_material_fee,
    collection_day,
    valid_from,
    valid_until
  into
    v_academic_year,
    v_monthly_fee,
    v_registration_fee,
    v_annual_material_fee,
    v_collection_day,
    v_fee_plan_valid_from,
    v_fee_plan_valid_until
  from public.education_fee_plans
  where id = p_fee_plan_id
    and is_active = true
  for share;

  if not found then
    raise exception 'Active fee plan not found.';
  end if;

  if p_registration_date > v_fee_plan_valid_until then
    raise exception 'Registration date is after the active fee plan validity period.';
  end if;

  v_fee_start_date := greatest(
    p_registration_date,
    v_fee_plan_valid_from
  );

  v_initial_total :=
    v_monthly_fee +
    v_registration_fee +
    v_annual_material_fee;

  v_student_id := public.create_student_registration_v2(
    p_student_first_name => p_student_first_name,
    p_student_last_name => p_student_last_name,
    p_birth_date => p_birth_date,
    p_student_notes => p_student_notes,
    p_school_name => p_school_name,
    p_school_grade => p_school_grade,
    p_guardian_first_name => p_guardian_first_name,
    p_guardian_last_name => p_guardian_last_name,
    p_guardian_phone => p_guardian_phone,
    p_guardian_email => p_guardian_email,
    p_guardian_street_address => p_guardian_street_address,
    p_guardian_postal_code => p_guardian_postal_code,
    p_guardian_city => p_guardian_city,
    p_course_id_1 => p_course_id_1,
    p_course_id_2 => p_course_id_2,
    p_course_id_3 => p_course_id_3,
    p_course_id_4 => p_course_id_4,
    p_class_id => p_class_id,
    p_monthly_fee => v_monthly_fee,
    p_registration_fee => v_registration_fee,
    p_annual_material_fee => v_annual_material_fee,
    p_gdpr_consent => p_gdpr_consent,
    p_registration_date => p_registration_date
  );

  update public.enrollments
  set start_date = v_fee_start_date
  where student_id = v_student_id
    and is_active = true;

  update public.student_registration_details
  set fee_payment_method = v_payment_method
  where student_id = v_student_id;

  if not found then
    raise exception 'Student registration details could not be resolved after registration.';
  end if;

  if v_payment_method = 'sepa' then
    select sg.guardian_id
    into v_guardian_id
    from public.student_guardians as sg
    where sg.student_id = v_student_id
      and sg.is_primary = true
    limit 1;

    if v_guardian_id is null then
      raise exception 'Primary guardian could not be resolved after student registration.';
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
    returning id into v_mandate_id;
  end if;

  return jsonb_build_object(
    'student_id', v_student_id,
    'payment_method', v_payment_method,
    'mandate_id', v_mandate_id,
    'mandate_reference',
      case
        when v_payment_method = 'sepa'
          then upper(trim(p_mandate_reference))
        else null
      end,
    'fee_plan_id', p_fee_plan_id,
    'academic_year', v_academic_year,
    'monthly_fee', v_monthly_fee,
    'registration_fee', v_registration_fee,
    'annual_material_fee', v_annual_material_fee,
    'initial_total', v_initial_total,
    'collection_day', v_collection_day,
    'fee_start_date', v_fee_start_date,
    'iban_last4',
      case
        when v_payment_method = 'sepa'
          then upper(trim(p_iban_last4))
        else null
      end,
    'iban_country_code',
      case
        when v_payment_method = 'sepa'
          then upper(trim(p_iban_country_code))
        else null
      end
  );
end;
$$;

alter function public.create_student_registration_with_payment_v1(
  text, text, date, text, text, text, text, text, text, text, text, text, text,
  uuid, uuid, uuid, uuid, uuid, uuid, text, boolean, date, text, text, text,
  text, text, text, text, text, text, date, text, boolean, uuid
) owner to postgres;

revoke execute
on function public.create_student_registration_with_payment_v1(
  text, text, date, text, text, text, text, text, text, text, text, text, text,
  uuid, uuid, uuid, uuid, uuid, uuid, text, boolean, date, text, text, text,
  text, text, text, text, text, text, date, text, boolean, uuid
)
from PUBLIC, anon, authenticated;

grant execute
on function public.create_student_registration_with_payment_v1(
  text, text, date, text, text, text, text, text, text, text, text, text, text,
  uuid, uuid, uuid, uuid, uuid, uuid, text, boolean, date, text, text, text,
  text, text, text, text, text, text, date, text, boolean, uuid
)
to service_role;

comment on function public.create_student_registration_with_payment_v1(
  text, text, date, text, text, text, text, text, text, text, text, text, text,
  uuid, uuid, uuid, uuid, uuid, uuid, text, boolean, date, text, text, text,
  text, text, text, text, text, text, date, text, boolean, uuid
) is
  'Creates student, guardian link, enrollment and registration details atomically. Cash requires no bank data. SEPA additionally creates the encrypted mandate in the same transaction.';

-- Backward compatibility:
-- Keep the previous SEPA-only RPC safe during rolling deployment. Older
-- application code can continue calling it, but the registration is routed
-- through the new payment-aware RPC and is explicitly stored as 'sepa'.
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
set search_path to 'public'
as $$
begin
  return public.create_student_registration_with_payment_v1(
    p_student_first_name => p_student_first_name,
    p_student_last_name => p_student_last_name,
    p_birth_date => p_birth_date,
    p_student_notes => p_student_notes,
    p_school_name => p_school_name,
    p_school_grade => p_school_grade,
    p_guardian_first_name => p_guardian_first_name,
    p_guardian_last_name => p_guardian_last_name,
    p_guardian_phone => p_guardian_phone,
    p_guardian_email => p_guardian_email,
    p_guardian_street_address => p_guardian_street_address,
    p_guardian_postal_code => p_guardian_postal_code,
    p_guardian_city => p_guardian_city,
    p_course_id_1 => p_course_id_1,
    p_course_id_2 => p_course_id_2,
    p_course_id_3 => p_course_id_3,
    p_course_id_4 => p_course_id_4,
    p_class_id => p_class_id,
    p_fee_plan_id => p_fee_plan_id,
    p_fee_payment_method => 'sepa',
    p_gdpr_consent => p_gdpr_consent,
    p_registration_date => p_registration_date,
    p_mandate_reference => p_mandate_reference,
    p_account_holder => p_account_holder,
    p_iban_encrypted => p_iban_encrypted,
    p_iban_last4 => p_iban_last4,
    p_iban_country_code => p_iban_country_code,
    p_iban_hash => p_iban_hash,
    p_bic => p_bic,
    p_bank_name => p_bank_name,
    p_mandate_place => p_mandate_place,
    p_mandate_signed_date => p_mandate_signed_date,
    p_authorization_version => p_authorization_version,
    p_sepa_consent => p_sepa_consent,
    p_created_by => p_created_by
  );
end;
$$;

alter function public.create_student_registration_with_sepa_v1(
  text, text, date, text, text, text, text, text, text, text, text, text, text,
  uuid, uuid, uuid, uuid, uuid, uuid, boolean, date, text, text, text, text,
  text, text, text, text, text, date, text, boolean, uuid
) owner to postgres;

revoke execute
on function public.create_student_registration_with_sepa_v1(
  text, text, date, text, text, text, text, text, text, text, text, text, text,
  uuid, uuid, uuid, uuid, uuid, uuid, boolean, date, text, text, text, text,
  text, text, text, text, text, date, text, boolean, uuid
)
from PUBLIC, anon, authenticated;

grant execute
on function public.create_student_registration_with_sepa_v1(
  text, text, date, text, text, text, text, text, text, text, text, text, text,
  uuid, uuid, uuid, uuid, uuid, uuid, boolean, date, text, text, text, text,
  text, text, text, text, text, date, text, boolean, uuid
)
to service_role;

comment on function public.create_student_registration_with_sepa_v1(
  text, text, date, text, text, text, text, text, text, text, text, text, text,
  uuid, uuid, uuid, uuid, uuid, uuid, boolean, date, text, text, text, text,
  text, text, text, text, text, date, text, boolean, uuid
) is
  'Backward-compatible SEPA-only registration RPC. Delegates to create_student_registration_with_payment_v1 with fee_payment_method=sepa.';

commit;
