-- Multi-role user foundation
-- user_profiles.role mevcut davranışla uyumluluk için primary/default role olarak korunur.
-- user_roles bir kullanıcının tüm aktif uygulama rollerini tutar.

create table if not exists public.user_roles (
  user_id uuid not null
    references public.user_profiles(id)
    on delete cascade,

  role public.app_user_role not null,

  created_at timestamptz not null
    default now(),

  constraint user_roles_pkey
    primary key (user_id, role),

  constraint user_roles_pending_not_assignable
    check (role <> 'pending'::public.app_user_role)
);

create index if not exists user_roles_role_idx
  on public.user_roles(role);

alter table public.user_roles
  enable row level security;

-- Bu tablo sadece server-side supabaseAdmin üzerinden yönetilir.
revoke all
  on table public.user_roles
  from anon, authenticated;

grant select, insert, update, delete
  on table public.user_roles
  to service_role;

-- Mevcut tek-rol kullanıcılarını yeni modele taşı.
insert into public.user_roles (
  user_id,
  role
)
select
  id,
  role
from public.user_profiles
where role <> 'pending'::public.app_user_role
on conflict (user_id, role) do nothing;