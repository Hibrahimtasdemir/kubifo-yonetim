-- KUBIFO APP
-- GDPR-1B2C1: Guardian profile erasure / retention foundation.
--
-- Scope:
--   * Adds explicit guardian profile-erasure lifecycle metadata.
--   * Preserves historical student_guardians links.
--   * Blocks erasure while any linked student is active.
--   * Deactivates linked guardian portal profiles.
--   * Revokes active student SEPA mandates but preserves retained
--     financial mandate fields for separate retention governance.
--   * Scrubs guardian email-recipient snapshot PII.
--   * Prevents erased guardian records from being rehydrated or reused.
--   * Writes a PII-minimized audit event inside the same transaction.
--
-- Deliberately out of scope:
--   * auth.users email / user_metadata cleanup (handled in 1B2C2).
--   * payments.payer_name cleanup (no guardian FK; unsafe to infer by name).
--   * statutory retention periods (must be governed separately).

begin;

alter table public.guardians
  add column profile_data_erased boolean not null default false,
  add column profile_data_erased_at timestamptz null,
  add column profile_data_erasure_reason_code text null,
  add column profile_data_erased_by_user_id uuid null;

alter table public.guardians
  add constraint guardians_profile_erasure_reason_code_check
  check (
    profile_data_erasure_reason_code is null
    or profile_data_erasure_reason_code ~ '^[a-z0-9_:-]{3,64}$'
  );

alter table public.guardians
  add constraint guardians_profile_erasure_state_check
  check (
    (
      profile_data_erased = false
      and profile_data_erased_at is null
      and profile_data_erasure_reason_code is null
      and profile_data_erased_by_user_id is null
    )
    or
    (
      profile_data_erased = true
      and profile_data_erased_at is not null
      and profile_data_erasure_reason_code is not null
      and profile_data_erased_by_user_id is not null
      and first_name = 'Silinmiş'
      and last_name = 'Veli'
      and phone = 'ERASED'
      and email is null
      and notes is null
      and street_address is null
      and postal_code is null
      and city is null
    )
  );

comment on column public.guardians.profile_data_erased is
  'True when direct guardian profile PII has been anonymized. This does not imply that legally retained financial snapshots or auth.users data have been erased.';

comment on column public.guardians.profile_data_erased_at is
  'Timestamp when direct guardian profile PII was anonymized.';

comment on column public.guardians.profile_data_erasure_reason_code is
  'Operational non-PII reason code for guardian profile anonymization.';

comment on column public.guardians.profile_data_erased_by_user_id is
  'Actor user UUID that initiated guardian profile anonymization. Kept without a foreign key so later account deletion cannot invalidate lifecycle history.';


create or replace function public.enforce_guardian_profile_erasure_invariants()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if old.profile_data_erased then
    if
      new.profile_data_erased is distinct from old.profile_data_erased
      or new.profile_data_erased_at is distinct from old.profile_data_erased_at
      or new.profile_data_erasure_reason_code is distinct from old.profile_data_erasure_reason_code
      or new.profile_data_erased_by_user_id is distinct from old.profile_data_erased_by_user_id
      or new.first_name is distinct from old.first_name
      or new.last_name is distinct from old.last_name
      or new.phone is distinct from old.phone
      or new.email is distinct from old.email
      or new.notes is distinct from old.notes
      or new.street_address is distinct from old.street_address
      or new.postal_code is distinct from old.postal_code
      or new.city is distinct from old.city
    then
      raise exception 'Anonimleştirilmiş veli profili tekrar kişisel veriyle doldurulamaz.';
    end if;

    return new;
  end if;

  if new.profile_data_erased and not old.profile_data_erased then
    if exists (
      select 1
      from public.student_guardians as sg
      join public.students as s
        on s.id = sg.student_id
      where sg.guardian_id = new.id
        and s.is_active = true
    ) then
      raise exception 'Aktif öğrenci bağlantısı bulunan veli profili anonimleştirilemez.';
    end if;

    if exists (
      select 1
      from public.user_profiles as up
      where up.guardian_id = new.id
        and (
          up.is_active = true
          or up.full_name <> 'Silinmiş Veli'
        )
    ) then
      raise exception 'Aktif veya anonimleştirilmemiş portal profili bulunan veli profili anonimleştirilemez.';
    end if;

    if exists (
      select 1
      from public.student_sepa_mandates as sm
      where sm.guardian_id = new.id
        and sm.is_active = true
    ) then
      raise exception 'Aktif SEPA talimatı bulunan veli profili anonimleştirilemez.';
    end if;

    if exists (
      select 1
      from public.email_campaign_recipients as er
      where er.guardian_id = new.id
        and (
          er.recipient_name <> 'Silinmiş Veli'
          or er.email_address !~ '^erased-[0-9a-f]{32}@example[.]invalid$'
          or er.source_label is not null
          or er.failure_message is not null
          or er.delivery_status = 'pending'
        )
    ) then
      raise exception 'Anonimleştirilmemiş e-posta alıcı geçmişi bulunan veli profili anonimleştirilemez.';
    end if;
  end if;

  return new;
end;
$$;

alter function public.enforce_guardian_profile_erasure_invariants()
owner to postgres;

revoke execute
on function public.enforce_guardian_profile_erasure_invariants()
from PUBLIC, anon, authenticated;

drop trigger if exists guardians_profile_erasure_invariants
on public.guardians;

create trigger guardians_profile_erasure_invariants
before update of
  profile_data_erased,
  profile_data_erased_at,
  profile_data_erasure_reason_code,
  profile_data_erased_by_user_id,
  first_name,
  last_name,
  phone,
  email,
  notes,
  street_address,
  postal_code,
  city
on public.guardians
for each row
execute function public.enforce_guardian_profile_erasure_invariants();


create or replace function public.prevent_active_student_erased_guardian_link()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if exists (
    select 1
    from public.guardians as g
    join public.students as s
      on s.id = new.student_id
    where g.id = new.guardian_id
      and g.profile_data_erased = true
      and s.is_active = true
  ) then
    raise exception 'Aktif öğrenci anonimleştirilmiş veli kaydına bağlanamaz.';
  end if;

  return new;
end;
$$;

alter function public.prevent_active_student_erased_guardian_link()
owner to postgres;

revoke execute
on function public.prevent_active_student_erased_guardian_link()
from PUBLIC, anon, authenticated;

drop trigger if exists student_guardians_block_erased_guardian_for_active_student
on public.student_guardians;

create trigger student_guardians_block_erased_guardian_for_active_student
before insert or update of student_id, guardian_id
on public.student_guardians
for each row
execute function public.prevent_active_student_erased_guardian_link();


create or replace function public.prevent_student_activation_with_erased_guardian()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if
    new.is_active = true
    and old.is_active = false
    and exists (
      select 1
      from public.student_guardians as sg
      join public.guardians as g
        on g.id = sg.guardian_id
      where sg.student_id = new.id
        and g.profile_data_erased = true
    )
  then
    raise exception 'Anonimleştirilmiş veli bağlantısı bulunan öğrenci yeniden aktifleştirilemez. Önce geçerli veli bağlantısı kurulmalıdır.';
  end if;

  return new;
end;
$$;

alter function public.prevent_student_activation_with_erased_guardian()
owner to postgres;

revoke execute
on function public.prevent_student_activation_with_erased_guardian()
from PUBLIC, anon, authenticated;

drop trigger if exists students_block_activation_with_erased_guardian
on public.students;

create trigger students_block_activation_with_erased_guardian
before update of is_active
on public.students
for each row
execute function public.prevent_student_activation_with_erased_guardian();


create or replace function public.prevent_erased_guardian_portal_reactivation()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if
    new.guardian_id is not null
    and new.is_active = true
    and exists (
      select 1
      from public.guardians as g
      where g.id = new.guardian_id
        and g.profile_data_erased = true
    )
  then
    raise exception 'Anonimleştirilmiş veli kaydına aktif portal hesabı bağlanamaz.';
  end if;

  return new;
end;
$$;

alter function public.prevent_erased_guardian_portal_reactivation()
owner to postgres;

revoke execute
on function public.prevent_erased_guardian_portal_reactivation()
from PUBLIC, anon, authenticated;

drop trigger if exists user_profiles_block_erased_guardian_activation
on public.user_profiles;

create trigger user_profiles_block_erased_guardian_activation
before insert or update of guardian_id, is_active
on public.user_profiles
for each row
execute function public.prevent_erased_guardian_portal_reactivation();


create or replace function public.prevent_erased_guardian_sepa_reactivation()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if
    new.guardian_id is not null
    and new.is_active = true
    and exists (
      select 1
      from public.guardians as g
      where g.id = new.guardian_id
        and g.profile_data_erased = true
    )
  then
    raise exception 'Anonimleştirilmiş veli kaydı için aktif SEPA talimatı oluşturulamaz.';
  end if;

  return new;
end;
$$;

alter function public.prevent_erased_guardian_sepa_reactivation()
owner to postgres;

revoke execute
on function public.prevent_erased_guardian_sepa_reactivation()
from PUBLIC, anon, authenticated;

drop trigger if exists student_sepa_mandates_block_erased_guardian_activation
on public.student_sepa_mandates;

create trigger student_sepa_mandates_block_erased_guardian_activation
before insert or update of guardian_id, is_active
on public.student_sepa_mandates
for each row
execute function public.prevent_erased_guardian_sepa_reactivation();


create or replace function public.prevent_erased_guardian_email_rehydration()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if
    new.recipient_type = 'guardian'
    and new.guardian_id is not null
    and exists (
      select 1
      from public.guardians as g
      where g.id = new.guardian_id
        and g.profile_data_erased = true
    )
  then
    raise exception 'Anonimleştirilmiş veli kaydı için yeni kişisel e-posta alıcı verisi oluşturulamaz.';
  end if;

  return new;
end;
$$;

alter function public.prevent_erased_guardian_email_rehydration()
owner to postgres;

revoke execute
on function public.prevent_erased_guardian_email_rehydration()
from PUBLIC, anon, authenticated;

drop trigger if exists email_campaign_recipients_block_erased_guardian_rehydration
on public.email_campaign_recipients;

create trigger email_campaign_recipients_block_erased_guardian_rehydration
before insert or update of
  guardian_id,
  recipient_type,
  recipient_name,
  email_address,
  source_label
on public.email_campaign_recipients
for each row
execute function public.prevent_erased_guardian_email_rehydration();


create or replace function public.anonymize_guardian_profile_atomic(
  p_guardian_id uuid,
  p_reason_code text,
  p_actor_user_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_now timestamptz := clock_timestamp();
  v_reason_code text := lower(trim(coalesce(p_reason_code, '')));

  v_already_erased boolean;
  v_student_link_count integer := 0;
  v_active_student_count integer := 0;
  v_portal_profile_count integer := 0;
  v_sepa_mandate_count integer := 0;
  v_sepa_revoked_count integer := 0;
  v_email_recipient_count integer := 0;
begin
  if p_guardian_id is null then
    raise exception 'Veli kimliği zorunludur.';
  end if;

  if p_actor_user_id is null then
    raise exception 'İşlemi yapan kullanıcı kimliği zorunludur.';
  end if;

  if not exists (
    select 1
    from auth.users as au
    where au.id = p_actor_user_id
  ) then
    raise exception 'İşlemi yapan kullanıcı bulunamadı.';
  end if;

  if v_reason_code !~ '^[a-z0-9_:-]{3,64}$' then
    raise exception 'Geçerli bir operasyonel anonimleştirme neden kodu zorunludur.';
  end if;

  select g.profile_data_erased
  into v_already_erased
  from public.guardians as g
  where g.id = p_guardian_id
  for update;

  if not found then
    raise exception 'Veli kaydı bulunamadı.';
  end if;

  if v_already_erased then
    raise exception 'Veli profili daha önce anonimleştirilmiş.';
  end if;

  select
    count(*)::integer,
    count(*) filter (
      where s.is_active = true
    )::integer
  into
    v_student_link_count,
    v_active_student_count
  from public.student_guardians as sg
  join public.students as s
    on s.id = sg.student_id
  where sg.guardian_id = p_guardian_id;

  if v_active_student_count > 0 then
    raise exception 'Aktif öğrenci bağlantısı bulunan veli profili anonimleştirilemez.';
  end if;

  select count(*)::integer
  into v_portal_profile_count
  from public.user_profiles as up
  where up.guardian_id = p_guardian_id;

  select count(*)::integer
  into v_sepa_mandate_count
  from public.student_sepa_mandates as sm
  where sm.guardian_id = p_guardian_id;

  select count(*)::integer
  into v_email_recipient_count
  from public.email_campaign_recipients as er
  where er.guardian_id = p_guardian_id;

  update public.user_profiles
  set
    full_name = 'Silinmiş Veli',
    is_active = false,
    updated_at = v_now
  where guardian_id = p_guardian_id;

  update public.student_sepa_mandates
  set
    is_active = false,
    revoked_at = coalesce(revoked_at, v_now),
    revoked_reason = coalesce(
      nullif(trim(revoked_reason), ''),
      'Veli profil verileri anonimleştirildi.'
    ),
    updated_by = p_actor_user_id,
    updated_at = v_now
  where guardian_id = p_guardian_id
    and is_active = true;

  get diagnostics v_sepa_revoked_count = row_count;

  update public.email_campaign_recipients
  set
    recipient_name = 'Silinmiş Veli',
    email_address = (
      'erased-'
      || replace(id::text, '-', '')
      || '@example.invalid'
    ),
    source_label = null,
    delivery_status = case
      when delivery_status = 'pending'
        then 'skipped'
      else delivery_status
    end,
    failure_code = case
      when delivery_status = 'pending'
        then 'guardian_profile_erased'
      else failure_code
    end,
    failure_message = null,
    updated_at = v_now
  where guardian_id = p_guardian_id;

  update public.guardians
  set
    first_name = 'Silinmiş',
    last_name = 'Veli',
    phone = 'ERASED',
    email = null,
    notes = null,
    street_address = null,
    postal_code = null,
    city = null,
    profile_data_erased = true,
    profile_data_erased_at = v_now,
    profile_data_erasure_reason_code = v_reason_code,
    profile_data_erased_by_user_id = p_actor_user_id,
    updated_at = v_now
  where id = p_guardian_id;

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
    'guardian_profile_anonymized',
    'guardian',
    p_guardian_id,
    'Veli profil verileri anonimleştirildi; ayrı saklama kapsamındaki finansal kayıtlar korunuyor.',
    jsonb_build_object(
      'profile_data_erased', true,
      'reason_code', v_reason_code,
      'student_link_count', v_student_link_count,
      'active_student_count', v_active_student_count,
      'portal_profile_count', v_portal_profile_count,
      'sepa_mandate_count', v_sepa_mandate_count,
      'sepa_revoked_count', v_sepa_revoked_count,
      'email_recipient_count', v_email_recipient_count,
      'auth_user_cleanup_required', (v_portal_profile_count > 0),
      'financial_snapshot_retained', true
    )
  );

  return jsonb_build_object(
    'guardian_id', p_guardian_id,
    'profile_data_erased', true,
    'student_link_count', v_student_link_count,
    'active_student_count', v_active_student_count,
    'portal_profile_count', v_portal_profile_count,
    'sepa_mandate_count', v_sepa_mandate_count,
    'sepa_revoked_count', v_sepa_revoked_count,
    'email_recipient_count', v_email_recipient_count,
    'auth_user_cleanup_required', (v_portal_profile_count > 0),
    'financial_snapshot_retained', true
  );
end;
$$;

alter function public.anonymize_guardian_profile_atomic(
  uuid,
  text,
  uuid
)
owner to postgres;

revoke execute
on function public.anonymize_guardian_profile_atomic(
  uuid,
  text,
  uuid
)
from PUBLIC, anon, authenticated;

grant execute
on function public.anonymize_guardian_profile_atomic(
  uuid,
  text,
  uuid
)
to service_role;

comment on function public.anonymize_guardian_profile_atomic(
  uuid,
  text,
  uuid
) is
  'Atomically anonymizes direct guardian profile PII only when no linked student is active. It preserves student_guardians history, deactivates portal profiles, revokes active student SEPA mandates, scrubs guardian email recipient snapshots, writes a PII-minimized audit event, and intentionally retains financial mandate/payment snapshots plus auth.users data for separate retention/auth cleanup workflows.';

commit;
