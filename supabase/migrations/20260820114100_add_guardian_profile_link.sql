-- Link one authenticated app user profile to one existing guardian record.
-- Existing guardians/student_guardians remain the source of truth for family relations.

alter table public.user_profiles
  add column if not exists guardian_id uuid;

alter table public.user_profiles
  drop constraint if exists user_profiles_guardian_id_fkey;

alter table public.user_profiles
  add constraint user_profiles_guardian_id_fkey
  foreign key (guardian_id)
  references public.guardians(id)
  on delete set null;

create unique index if not exists user_profiles_guardian_id_unique
  on public.user_profiles (guardian_id)
  where guardian_id is not null;

alter table public.user_profiles
  drop constraint if exists guardian_role_requires_guardian;

alter table public.user_profiles
  add constraint guardian_role_requires_guardian
  check (
    role <> 'guardian'::public.app_user_role
    or guardian_id is not null
  );

comment on column public.user_profiles.guardian_id is
  'Existing guardian record linked to a guardian-role authenticated user.';