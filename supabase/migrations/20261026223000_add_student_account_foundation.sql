-- KUBIFO Paket 4A-1: student role and 1:1 account/student mapping.
-- Staging first. This migration does not create accounts or assign roles.

alter type public.app_user_role add value if not exists 'student';

create table if not exists public.student_accounts (
  user_id uuid not null references public.user_profiles(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  created_at timestamptz not null default now(),
  created_by_user_id uuid references public.user_profiles(id) on delete set null,
  constraint student_accounts_pkey primary key (user_id),
  constraint student_accounts_student_id_key unique (student_id)
);

comment on table public.student_accounts is
  'Server-managed, one-to-one mapping of an auth-linked user profile to its student record. A student role alone conveys no student-data access.';

create index if not exists student_accounts_student_id_idx
  on public.student_accounts (student_id);

alter table public.student_accounts enable row level security;

-- No anon/authenticated grants or policies: mapping is exclusively managed
-- by server service-role code after verifying student/guardian/role scope.
revoke all on table public.student_accounts from public, anon, authenticated;
grant select, insert, update, delete on table public.student_accounts to service_role;
