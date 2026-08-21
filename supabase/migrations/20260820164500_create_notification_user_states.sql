-- KUBIFO notification user state foundation
-- Keeps notification read state separate from source-specific analytics.
-- Example: "mark all as read" must not increment announcement open analytics.

create table if not exists public.notification_user_states (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null
    references public.user_profiles(id) on delete cascade,
  notification_type text not null,
  source_id uuid not null,
  read_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint notification_user_states_type_check
    check (char_length(trim(notification_type)) between 1 and 80),

  constraint notification_user_states_unique_source
    unique (user_id, notification_type, source_id)
);

comment on table public.notification_user_states is
  'Kullanıcı bazlı genel bildirim okundu durumu. Kaynak modül analitiklerinden ayrı tutulur.';

comment on column public.notification_user_states.notification_type is
  'Bildirim sağlayıcı türü. V1: announcement. Gelecekte attendance, payment vb. eklenebilir.';

comment on column public.notification_user_states.source_id is
  'Bildirim kaynağı kaydının UUID değeri. Polimorfik olduğu için doğrudan FK kullanılmaz.';

create index if not exists notification_user_states_user_read_idx
  on public.notification_user_states (user_id, read_at desc);

create index if not exists notification_user_states_source_idx
  on public.notification_user_states (
    notification_type,
    source_id,
    user_id
  );

drop trigger if exists set_notification_user_states_updated_at
  on public.notification_user_states;

create trigger set_notification_user_states_updated_at
  before update on public.notification_user_states
  for each row execute function public.set_updated_at();

alter table public.notification_user_states enable row level security;

revoke all on table public.notification_user_states
  from anon, authenticated;

grant all on table public.notification_user_states
  to service_role;

drop policy if exists notification_user_states_service_role_all
  on public.notification_user_states;

create policy notification_user_states_service_role_all
  on public.notification_user_states
  for all to service_role
  using (true)
  with check (true);