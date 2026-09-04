begin;

create table if not exists public.special_category_processing_policies (
  id uuid primary key default gen_random_uuid(),

  category_code text not null,
  purpose_code text not null,
  legal_basis_code text not null,
  evidence_version text not null,

  requires_guardian_authorization boolean not null default false,

  status text not null,

  approved_by_user_id uuid not null,
  approved_at timestamptz not null,

  retired_by_user_id uuid,
  retired_at timestamptz,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint special_category_processing_policies_category_code_check
    check (
      category_code ~ '^[a-z0-9_:-]{3,64}$'
    ),

  constraint special_category_processing_policies_purpose_code_check
    check (
      purpose_code ~ '^[a-z0-9_:-]{3,64}$'
    ),

  constraint special_category_processing_policies_legal_basis_code_check
    check (
      legal_basis_code ~ '^[a-z0-9_:-]{3,64}$'
    ),

  constraint special_category_processing_policies_evidence_version_check
    check (
      evidence_version ~ '^[A-Za-z0-9_.:-]{3,96}$'
    ),

  constraint special_category_processing_policies_status_check
    check (
      status in (
        'approved',
        'retired'
      )
    ),

  constraint special_category_processing_policies_state_check
    check (
      (
        status = 'approved'
        and retired_by_user_id is null
        and retired_at is null
      )
      or
      (
        status = 'retired'
        and retired_by_user_id is not null
        and retired_at is not null
        and retired_at >= approved_at
      )
    )
);

create unique index if not exists
  special_category_processing_policies_one_approved_per_scope
on public.special_category_processing_policies (
  category_code,
  purpose_code
)
where status = 'approved';

create index if not exists
  special_category_processing_policies_scope_lookup
on public.special_category_processing_policies (
  category_code,
  purpose_code,
  status
);

create or replace function public.enforce_special_category_processing_policy_invariants()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
begin
  if tg_op = 'DELETE' then
    raise exception 'Special-category governance policy evidence cannot be deleted.';
  end if;

  if tg_op = 'UPDATE'
    and old.status = 'retired'
  then
    raise exception 'Retired special-category governance policy is immutable.';
  end if;

  if tg_op = 'UPDATE'
    and old.status = 'approved'
  then
    if new.category_code is distinct from old.category_code
      or new.purpose_code is distinct from old.purpose_code
      or new.legal_basis_code is distinct from old.legal_basis_code
      or new.evidence_version is distinct from old.evidence_version
      or new.requires_guardian_authorization is distinct from old.requires_guardian_authorization
      or new.approved_by_user_id is distinct from old.approved_by_user_id
      or new.approved_at is distinct from old.approved_at
    then
      raise exception 'Approved special-category governance policy evidence fields are immutable.';
    end if;

    if new.status not in ('approved', 'retired') then
      raise exception 'Approved special-category governance policy may only remain approved or be retired.';
    end if;
  end if;

  if not exists (
    select 1
    from auth.users
    where id = new.approved_by_user_id
  ) then
    raise exception 'Policy approver user does not exist.';
  end if;

  if new.status = 'retired'
    and not exists (
      select 1
      from auth.users
      where id = new.retired_by_user_id
    )
  then
    raise exception 'Policy retirement user does not exist.';
  end if;

  new.updated_at := now();

  return new;
end;
$function$;

alter function public.enforce_special_category_processing_policy_invariants()
  owner to postgres;

revoke all on function public.enforce_special_category_processing_policy_invariants()
  from public, anon, authenticated;

drop trigger if exists
  special_category_processing_policies_enforce_invariants
on public.special_category_processing_policies;

create trigger
  special_category_processing_policies_enforce_invariants
before insert or update or delete
on public.special_category_processing_policies
for each row
execute function public.enforce_special_category_processing_policy_invariants();

alter table public.special_category_processing_policies
  enable row level security;

drop policy if exists
  special_category_processing_policies_service_role_all
on public.special_category_processing_policies;

create policy
  special_category_processing_policies_service_role_all
on public.special_category_processing_policies
for all
to service_role
using (true)
with check (true);

revoke all on table public.special_category_processing_policies
  from anon, authenticated;

grant select, insert, update
on table public.special_category_processing_policies
to service_role;

create or replace function public.activate_student_special_category_authorization_atomic(
  p_authorization_id uuid,
  p_policy_id uuid,
  p_authorized_by_guardian_id uuid,
  p_actor_user_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_authorization public.student_special_category_authorizations%rowtype;
  v_policy public.special_category_processing_policies%rowtype;
begin
  if p_authorization_id is null then
    raise exception 'Authorization id is required.';
  end if;

  if p_policy_id is null then
    raise exception 'Governance policy id is required.';
  end if;

  if p_actor_user_id is null then
    raise exception 'Actor user id is required.';
  end if;

  if not exists (
    select 1
    from auth.users
    where id = p_actor_user_id
  ) then
    raise exception 'Actor user does not exist.';
  end if;

  select *
  into v_authorization
  from public.student_special_category_authorizations
  where id = p_authorization_id
  for update;

  if not found then
    raise exception 'Special-category authorization not found.';
  end if;

  if v_authorization.status <> 'review_required' then
    raise exception 'Only review-required authorization can be activated.';
  end if;

  select *
  into v_policy
  from public.special_category_processing_policies
  where id = p_policy_id
  for share;

  if not found then
    raise exception 'Governance policy not found.';
  end if;

  if v_policy.status <> 'approved' then
    raise exception 'Governance policy is not approved.';
  end if;

  if v_policy.category_code <> v_authorization.category_code
    or v_policy.purpose_code <> v_authorization.purpose_code
  then
    raise exception 'Governance policy scope does not match authorization scope.';
  end if;

  if v_policy.requires_guardian_authorization
    and p_authorized_by_guardian_id is null
  then
    raise exception 'Approved governance policy requires guardian authorization evidence.';
  end if;

  if p_authorized_by_guardian_id is not null
    and not exists (
      select 1
      from public.student_guardians as sg
      join public.guardians as g
        on g.id = sg.guardian_id
      where sg.student_id = v_authorization.student_id
        and sg.guardian_id = p_authorized_by_guardian_id
        and g.profile_data_erased = false
    )
  then
    raise exception 'Authorization guardian must be a current non-erased guardian linked to the student.';
  end if;

  update public.student_special_category_authorizations
  set
    status = 'active',
    legal_basis_code = v_policy.legal_basis_code,
    evidence_version = v_policy.evidence_version,
    authorized_by_guardian_id = p_authorized_by_guardian_id,
    recorded_by_user_id = p_actor_user_id,
    granted_at = now()
  where id = p_authorization_id
  returning *
  into v_authorization;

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
    'student_special_category_authorization_activated',
    'student_special_category_authorization',
    v_authorization.id,
    'Öğrenci özel kategori veri işleme yetkilendirmesi governance policy ile aktive edildi.',
    jsonb_build_object(
      'student_id', v_authorization.student_id,
      'category_code', v_authorization.category_code,
      'purpose_code', v_authorization.purpose_code,
      'policy_id', v_policy.id,
      'legal_basis_code', v_policy.legal_basis_code,
      'evidence_version', v_policy.evidence_version,
      'guardian_evidence_recorded', p_authorized_by_guardian_id is not null
    )
  );

  return jsonb_build_object(
    'authorization_id', v_authorization.id,
    'student_id', v_authorization.student_id,
    'status', v_authorization.status,
    'category_code', v_authorization.category_code,
    'purpose_code', v_authorization.purpose_code,
    'policy_id', v_policy.id,
    'legal_basis_code', v_authorization.legal_basis_code,
    'evidence_version', v_authorization.evidence_version,
    'guardian_evidence_recorded', v_authorization.authorized_by_guardian_id is not null
  );
end;
$function$;

alter function public.activate_student_special_category_authorization_atomic(uuid, uuid, uuid, uuid)
  owner to postgres;

revoke all on function public.activate_student_special_category_authorization_atomic(uuid, uuid, uuid, uuid)
  from public, anon, authenticated;

grant execute on function public.activate_student_special_category_authorization_atomic(uuid, uuid, uuid, uuid)
  to service_role;

create or replace function public.withdraw_student_special_category_authorization_atomic(
  p_authorization_id uuid,
  p_reason_code text,
  p_actor_user_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_authorization public.student_special_category_authorizations%rowtype;
begin
  if p_authorization_id is null then
    raise exception 'Authorization id is required.';
  end if;

  if p_actor_user_id is null then
    raise exception 'Actor user id is required.';
  end if;

  if coalesce(trim(p_reason_code), '') !~ '^[a-z0-9_:-]{3,64}$' then
    raise exception 'A valid withdrawal reason code is required.';
  end if;

  if not exists (
    select 1
    from auth.users
    where id = p_actor_user_id
  ) then
    raise exception 'Actor user does not exist.';
  end if;

  select *
  into v_authorization
  from public.student_special_category_authorizations
  where id = p_authorization_id
  for update;

  if not found then
    raise exception 'Special-category authorization not found.';
  end if;

  if v_authorization.status <> 'active' then
    raise exception 'Only active authorization can be withdrawn.';
  end if;

  update public.student_special_category_authorizations
  set
    status = 'withdrawn',
    withdrawn_at = now(),
    withdrawal_reason_code = trim(p_reason_code),
    withdrawn_by_user_id = p_actor_user_id
  where id = p_authorization_id
  returning *
  into v_authorization;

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
    'student_special_category_authorization_withdrawn',
    'student_special_category_authorization',
    v_authorization.id,
    'Öğrenci özel kategori veri işleme yetkilendirmesi geri çekildi.',
    jsonb_build_object(
      'student_id', v_authorization.student_id,
      'category_code', v_authorization.category_code,
      'purpose_code', v_authorization.purpose_code,
      'legal_basis_code', v_authorization.legal_basis_code,
      'evidence_version', v_authorization.evidence_version,
      'reason_code', v_authorization.withdrawal_reason_code
    )
  );

  return jsonb_build_object(
    'authorization_id', v_authorization.id,
    'student_id', v_authorization.student_id,
    'status', v_authorization.status,
    'category_code', v_authorization.category_code,
    'purpose_code', v_authorization.purpose_code,
    'legal_basis_code', v_authorization.legal_basis_code,
    'evidence_version', v_authorization.evidence_version,
    'reason_code', v_authorization.withdrawal_reason_code
  );
end;
$function$;

alter function public.withdraw_student_special_category_authorization_atomic(uuid, text, uuid)
  owner to postgres;

revoke all on function public.withdraw_student_special_category_authorization_atomic(uuid, text, uuid)
  from public, anon, authenticated;

grant execute on function public.withdraw_student_special_category_authorization_atomic(uuid, text, uuid)
  to service_role;

with legacy_students as (
  select distinct student_id
  from (
    select student_id
    from public.student_curriculum_assessments

    union all

    select student_id
    from public.student_memorization_progress

    union all

    select student_id
    from public.student_quran_reading_logs

    union all

    select student_id
    from public.student_quran_reading_profiles

    union all

    select student_id
    from public.student_quran_stage_progress

    union all

    select student_id
    from public.student_tajweed_progress
  ) as progress
),
inserted as (
  insert into public.student_special_category_authorizations (
    student_id,
    category_code,
    purpose_code,
    status
  )
  select
    s.id,
    'religious_education_progress',
    'learning_progress_tracking',
    'review_required'
  from legacy_students as legacy
  join public.students as s
    on s.id = legacy.student_id
  where s.profile_data_erased = false
    and not exists (
      select 1
      from public.student_special_category_authorizations as existing
      where existing.student_id = s.id
        and existing.category_code = 'religious_education_progress'
        and existing.purpose_code = 'learning_progress_tracking'
        and existing.status in (
          'review_required',
          'active'
        )
    )
  returning id, student_id, category_code, purpose_code
)
insert into public.audit_logs (
  actor_user_id,
  action,
  entity_type,
  entity_id,
  summary,
  metadata
)
select
  null,
  'student_special_category_legacy_review_queued',
  'student_special_category_authorization',
  inserted.id,
  'Mevcut özel kategoriyle ilişkili öğrenci ilerleme kaydı governance inceleme kuyruğuna alındı.',
  jsonb_build_object(
    'student_id', inserted.student_id,
    'category_code', inserted.category_code,
    'purpose_code', inserted.purpose_code,
    'status', 'review_required',
    'legacy_review', true
  )
from inserted;

comment on table public.special_category_processing_policies
is
  'Governance-approved policy catalogue for special-category processing. This migration intentionally creates no approved policy row and assumes no legal basis.';

comment on column public.special_category_processing_policies.legal_basis_code
is
  'Governance-approved legal basis code. The database defines no legal-basis default or legal interpretation.';

comment on column public.special_category_processing_policies.evidence_version
is
  'Version identifier for the governance-approved consent/policy/evidence text or decision applicable to the processing scope.';

comment on function public.activate_student_special_category_authorization_atomic(uuid, uuid, uuid, uuid)
is
  'Activates a review-required student authorization only when an approved governance policy exists for the exact scope. No legal basis is chosen by default.';

comment on function public.withdraw_student_special_category_authorization_atomic(uuid, text, uuid)
is
  'Withdraws an active special-category authorization and writes a PII-minimized immutable audit event.';

commit;
