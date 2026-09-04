begin;

create table if not exists public.student_special_category_authorizations (
  id uuid primary key default gen_random_uuid(),

  student_id uuid not null
    references public.students(id)
    on update cascade
    on delete restrict,

  category_code text not null,
  purpose_code text not null,

  status text not null default 'review_required',

  legal_basis_code text,
  evidence_version text,

  authorized_by_guardian_id uuid
    references public.guardians(id)
    on update cascade
    on delete restrict,

  recorded_by_user_id uuid,
  granted_at timestamptz,

  withdrawn_at timestamptz,
  withdrawal_reason_code text,
  withdrawn_by_user_id uuid,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint student_special_category_authorizations_category_code_check
    check (
      category_code ~ '^[a-z0-9_:-]{3,64}$'
    ),

  constraint student_special_category_authorizations_purpose_code_check
    check (
      purpose_code ~ '^[a-z0-9_:-]{3,64}$'
    ),

  constraint student_special_category_authorizations_status_check
    check (
      status in (
        'review_required',
        'active',
        'withdrawn'
      )
    ),

  constraint student_special_category_authorizations_legal_basis_code_check
    check (
      legal_basis_code is null
      or legal_basis_code ~ '^[a-z0-9_:-]{3,64}$'
    ),

  constraint student_special_category_authorizations_evidence_version_check
    check (
      evidence_version is null
      or evidence_version ~ '^[A-Za-z0-9_.:-]{3,96}$'
    ),

  constraint student_special_category_authorizations_withdrawal_reason_check
    check (
      withdrawal_reason_code is null
      or withdrawal_reason_code ~ '^[a-z0-9_:-]{3,64}$'
    ),

  constraint student_special_category_authorizations_state_check
    check (
      (
        status = 'review_required'
        and legal_basis_code is null
        and evidence_version is null
        and granted_at is null
        and withdrawn_at is null
        and withdrawal_reason_code is null
        and withdrawn_by_user_id is null
      )
      or
      (
        status = 'active'
        and legal_basis_code is not null
        and evidence_version is not null
        and recorded_by_user_id is not null
        and granted_at is not null
        and withdrawn_at is null
        and withdrawal_reason_code is null
        and withdrawn_by_user_id is null
      )
      or
      (
        status = 'withdrawn'
        and legal_basis_code is not null
        and evidence_version is not null
        and recorded_by_user_id is not null
        and granted_at is not null
        and withdrawn_at is not null
        and withdrawal_reason_code is not null
        and withdrawn_by_user_id is not null
        and withdrawn_at >= granted_at
      )
    )
);

create unique index if not exists
  student_special_category_authorizations_one_active_per_scope
on public.student_special_category_authorizations (
  student_id,
  category_code,
  purpose_code
)
where status = 'active';

create unique index if not exists
  student_special_category_authorizations_one_review_per_scope
on public.student_special_category_authorizations (
  student_id,
  category_code,
  purpose_code
)
where status = 'review_required';

create index if not exists
  student_special_category_authorizations_student_lookup
on public.student_special_category_authorizations (
  student_id,
  status
);

create index if not exists
  student_special_category_authorizations_guardian_lookup
on public.student_special_category_authorizations (
  authorized_by_guardian_id
)
where authorized_by_guardian_id is not null;

create or replace function public.enforce_student_special_category_authorization_invariants()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_student_erased boolean := false;
begin
  if tg_op = 'DELETE' then
    raise exception 'Special-category authorization evidence cannot be deleted.';
  end if;

  if tg_op = 'UPDATE'
    and old.status = 'withdrawn'
  then
    raise exception 'Withdrawn special-category authorization evidence is immutable.';
  end if;

  if tg_op = 'UPDATE'
    and old.status = 'active'
  then
    if new.student_id is distinct from old.student_id
      or new.category_code is distinct from old.category_code
      or new.purpose_code is distinct from old.purpose_code
      or new.legal_basis_code is distinct from old.legal_basis_code
      or new.evidence_version is distinct from old.evidence_version
      or new.authorized_by_guardian_id is distinct from old.authorized_by_guardian_id
      or new.recorded_by_user_id is distinct from old.recorded_by_user_id
      or new.granted_at is distinct from old.granted_at
    then
      raise exception 'Active special-category authorization evidence fields are immutable.';
    end if;

    if new.status not in ('active', 'withdrawn') then
      raise exception 'Active special-category authorization may only remain active or be withdrawn.';
    end if;
  end if;

  if tg_op = 'UPDATE'
    and old.status = 'review_required'
    and new.status = 'withdrawn'
  then
    raise exception 'Review-required special-category authorization cannot be withdrawn directly.';
  end if;

  select s.profile_data_erased
  into v_student_erased
  from public.students as s
  where s.id = new.student_id;

  if not found then
    raise exception 'Student not found for special-category authorization.';
  end if;

  if new.status = 'active' and v_student_erased then
    raise exception 'Profile-erased student cannot receive active special-category authorization.';
  end if;

  if new.status in ('active', 'withdrawn')
    and new.recorded_by_user_id is not null
    and not exists (
      select 1
      from auth.users
      where id = new.recorded_by_user_id
    )
  then
    raise exception 'Recorded-by user does not exist.';
  end if;

  if new.status = 'withdrawn'
    and new.withdrawn_by_user_id is not null
    and not exists (
      select 1
      from auth.users
      where id = new.withdrawn_by_user_id
    )
  then
    raise exception 'Withdrawn-by user does not exist.';
  end if;

  if new.authorized_by_guardian_id is not null
    and not exists (
      select 1
      from public.student_guardians as sg
      join public.guardians as g
        on g.id = sg.guardian_id
      where sg.student_id = new.student_id
        and sg.guardian_id = new.authorized_by_guardian_id
        and g.profile_data_erased = false
    )
  then
    raise exception 'Authorization guardian must be a current non-erased guardian linked to the student.';
  end if;

  new.updated_at := now();

  return new;
end;
$function$;

alter function public.enforce_student_special_category_authorization_invariants()
  owner to postgres;

revoke all on function public.enforce_student_special_category_authorization_invariants()
  from public, anon, authenticated;

drop trigger if exists
  student_special_category_authorizations_enforce_invariants
on public.student_special_category_authorizations;

create trigger
  student_special_category_authorizations_enforce_invariants
before insert or update or delete
on public.student_special_category_authorizations
for each row
execute function public.enforce_student_special_category_authorization_invariants();

create or replace function public.has_active_student_special_category_authorization(
  p_student_id uuid,
  p_category_code text,
  p_purpose_code text
)
returns boolean
language sql
stable
security definer
set search_path = public
as $function$
  select exists (
    select 1
    from public.student_special_category_authorizations as a
    join public.students as s
      on s.id = a.student_id
    where a.student_id = p_student_id
      and a.category_code = p_category_code
      and a.purpose_code = p_purpose_code
      and a.status = 'active'
      and s.profile_data_erased = false
  );
$function$;

alter function public.has_active_student_special_category_authorization(uuid, text, text)
  owner to postgres;

revoke all on function public.has_active_student_special_category_authorization(uuid, text, text)
  from public, anon, authenticated;

grant execute on function public.has_active_student_special_category_authorization(uuid, text, text)
  to service_role;

alter table public.student_special_category_authorizations
  enable row level security;

drop policy if exists
  student_special_category_authorizations_service_role_all
on public.student_special_category_authorizations;

create policy
  student_special_category_authorizations_service_role_all
on public.student_special_category_authorizations
for all
to service_role
using (true)
with check (true);

revoke all on table public.student_special_category_authorizations
  from anon, authenticated;

grant select, insert, update
on table public.student_special_category_authorizations
to service_role;

comment on table public.student_special_category_authorizations
is
  'Evidence and lifecycle state for student special-category data processing. This table does not itself choose or validate the legal basis for KUBIFO; legal_basis_code must be supplied by an approved governance workflow before a record can become active.';

comment on column public.student_special_category_authorizations.category_code
is
  'Operational category code for the special-category processing scope. No default is provided.';

comment on column public.student_special_category_authorizations.purpose_code
is
  'Operational purpose code for the processing scope. No default is provided.';

comment on column public.student_special_category_authorizations.legal_basis_code
is
  'Governance-approved legal-basis code. No default or fixed legal basis is assumed by the database.';

comment on column public.student_special_category_authorizations.evidence_version
is
  'Version identifier for the approved evidence/policy/consent text applicable to this authorization.';

comment on column public.student_special_category_authorizations.authorized_by_guardian_id
is
  'Optional guardian linked to the student whose authorization evidence applies. Null is permitted because not every lawful basis necessarily depends on guardian consent.';

comment on function public.has_active_student_special_category_authorization(uuid, text, text)
is
  'Returns true only when a non-erased student has an active special-category authorization for the exact category and purpose scope.';

commit;
