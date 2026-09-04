-- KUBIFO APP
-- GDPR-1B2A: reuse an existing primary guardian when registering a sibling.
--
-- Business rules:
--   * Existing guardian rows are never auto-merged by this migration.
--   * New guardian registrations keep the existing v1 behavior.
--   * Sibling registrations resolve the guardian from an active sibling
--     inside the database; guardian_id is never trusted from the browser.
--   * Exactly one primary guardian must exist for the selected sibling.
--   * The new child receives its own payment method and, when selected,
--     its own SEPA mandate while sharing the existing guardian record.
--   * create_student_registration_with_payment_v1 remains unchanged for
--     backward compatibility and rolling deployments.

begin;

create or replace function public.create_student_registration_with_payment_v2(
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
  p_created_by uuid,
  p_guardian_source text,
  p_sibling_student_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_guardian_source text;
  v_existing_guardian_ids uuid[];
  v_existing_guardian_id uuid;
  v_created_guardian_id uuid;
  v_student_id uuid;

  v_guardian_first_name text;
  v_guardian_last_name text;
  v_guardian_phone text;
  v_guardian_email text;
  v_guardian_street_address text;
  v_guardian_postal_code text;
  v_guardian_city text;

  v_result jsonb;
begin
  v_guardian_source :=
    lower(trim(coalesce(p_guardian_source, '')));

  if v_guardian_source not in ('new', 'sibling') then
    raise exception 'Guardian source must be new or sibling.';
  end if;

  if v_guardian_source = 'sibling' then
    if p_sibling_student_id is null then
      raise exception 'Sibling student is required when reusing a guardian.';
    end if;

    select array_agg(sg.guardian_id order by sg.guardian_id)
    into v_existing_guardian_ids
    from public.student_guardians as sg
    join public.students as sibling
      on sibling.id = sg.student_id
     and sibling.is_active = true
    where sg.student_id = p_sibling_student_id
      and sg.is_primary = true;

    if coalesce(cardinality(v_existing_guardian_ids), 0) <> 1 then
      raise exception 'Selected sibling must have exactly one primary guardian.';
    end if;

    v_existing_guardian_id := v_existing_guardian_ids[1];

    select
      g.first_name,
      g.last_name,
      g.phone,
      g.email,
      g.street_address,
      g.postal_code,
      g.city
    into
      v_guardian_first_name,
      v_guardian_last_name,
      v_guardian_phone,
      v_guardian_email,
      v_guardian_street_address,
      v_guardian_postal_code,
      v_guardian_city
    from public.guardians as g
    where g.id = v_existing_guardian_id
    for share;

    if not found then
      raise exception 'Primary guardian for selected sibling could not be resolved.';
    end if;
  else
    v_guardian_first_name := p_guardian_first_name;
    v_guardian_last_name := p_guardian_last_name;
    v_guardian_phone := p_guardian_phone;
    v_guardian_email := p_guardian_email;
    v_guardian_street_address := p_guardian_street_address;
    v_guardian_postal_code := p_guardian_postal_code;
    v_guardian_city := p_guardian_city;
  end if;

  v_result :=
    public.create_student_registration_with_payment_v1(
      p_student_first_name => p_student_first_name,
      p_student_last_name => p_student_last_name,
      p_birth_date => p_birth_date,
      p_student_notes => p_student_notes,
      p_school_name => p_school_name,
      p_school_grade => p_school_grade,
      p_guardian_first_name => v_guardian_first_name,
      p_guardian_last_name => v_guardian_last_name,
      p_guardian_phone => v_guardian_phone,
      p_guardian_email => v_guardian_email,
      p_guardian_street_address => v_guardian_street_address,
      p_guardian_postal_code => v_guardian_postal_code,
      p_guardian_city => v_guardian_city,
      p_course_id_1 => p_course_id_1,
      p_course_id_2 => p_course_id_2,
      p_course_id_3 => p_course_id_3,
      p_course_id_4 => p_course_id_4,
      p_class_id => p_class_id,
      p_fee_plan_id => p_fee_plan_id,
      p_fee_payment_method => p_fee_payment_method,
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

  v_student_id := nullif(v_result->>'student_id', '')::uuid;

  if v_student_id is null then
    raise exception 'Student registration did not return a student id.';
  end if;

  if v_guardian_source = 'sibling' then
    select sg.guardian_id
    into v_created_guardian_id
    from public.student_guardians as sg
    where sg.student_id = v_student_id
      and sg.is_primary = true;

    if v_created_guardian_id is null then
      raise exception 'New student primary guardian link could not be resolved.';
    end if;

    if v_created_guardian_id = v_existing_guardian_id then
      raise exception 'Unexpected guardian state while reusing sibling guardian.';
    end if;

    update public.student_guardians
    set guardian_id = v_existing_guardian_id
    where student_id = v_student_id
      and guardian_id = v_created_guardian_id
      and is_primary = true;

    if not found then
      raise exception 'New student could not be linked to the existing guardian.';
    end if;

    update public.student_sepa_mandates
    set guardian_id = v_existing_guardian_id
    where student_id = v_student_id
      and guardian_id = v_created_guardian_id;

    delete from public.guardians as g
    where g.id = v_created_guardian_id
      and not exists (
        select 1
        from public.student_guardians as sg
        where sg.guardian_id = g.id
      )
      and not exists (
        select 1
        from public.student_sepa_mandates as sm
        where sm.guardian_id = g.id
      )
      and not exists (
        select 1
        from public.user_profiles as up
        where up.guardian_id = g.id
      )
      and not exists (
        select 1
        from public.email_campaign_recipients as er
        where er.guardian_id = g.id
      );

    if not found then
      raise exception 'Temporary guardian created during sibling registration could not be removed safely.';
    end if;
  end if;

  return
    v_result ||
    jsonb_build_object(
      'guardian_source',
      v_guardian_source
    );
end;
$$;

alter function public.create_student_registration_with_payment_v2(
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
  text,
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
  uuid,
  text,
  uuid
)
owner to postgres;

revoke execute
on function public.create_student_registration_with_payment_v2(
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
  text,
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
  uuid,
  text,
  uuid
)
from PUBLIC, anon, authenticated;

grant execute
on function public.create_student_registration_with_payment_v2(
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
  text,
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
  uuid,
  text,
  uuid
)
to service_role;

comment on function public.create_student_registration_with_payment_v2(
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
  text,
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
  uuid,
  text,
  uuid
) is
  'Creates a student registration with cash or SEPA. Supports a new guardian or securely reuses the exactly-one primary guardian of an active sibling. Existing guardian rows are not auto-merged.';

commit;
