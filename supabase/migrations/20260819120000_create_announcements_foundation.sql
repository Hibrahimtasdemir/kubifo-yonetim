-- KUBIFO announcement foundation
-- Central in-app announcements for admins, teachers and future guardian portal.
-- Read tracking records first/last opening time and repeated opens per user.

create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  status text not null default 'draft',
  priority text not null default 'normal',
  publish_at timestamptz,
  expires_at timestamptz,
  created_by_user_id uuid not null
    references public.user_profiles(id) on delete restrict,
  published_by_user_id uuid
    references public.user_profiles(id) on delete set null,
  published_at timestamptz,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint announcements_status_check
    check (status in ('draft', 'published', 'archived')),
  constraint announcements_priority_check
    check (priority in ('normal', 'important', 'urgent')),
  constraint announcements_publish_window_check
    check (
      expires_at is null
      or publish_at is null
      or expires_at > publish_at
    ),
  constraint announcements_published_metadata_check
    check (
      status <> 'published'
      or published_at is not null
    ),
  constraint announcements_archived_metadata_check
    check (
      status <> 'archived'
      or archived_at is not null
    )
);

comment on table public.announcements is
  'Uygulama içi merkezi duyurular. İçerik ve hedefler ayrı tablolarda tutulur.';

comment on column public.announcements.publish_at is
  'Duyurunun hedef kullanıcılar için görünür olmaya başlayacağı zaman.';

comment on column public.announcements.expires_at is
  'Bu zamandan sonra duyuru aktif listelerde gösterilmez; geçmiş veri korunur.';

create table if not exists public.announcement_contents (
  id uuid primary key default gen_random_uuid(),
  announcement_id uuid not null
    references public.announcements(id) on delete cascade,
  locale text not null,
  title text not null,
  body text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint announcement_contents_locale_check
    check (locale in ('tr', 'de')),
  constraint announcement_contents_title_check
    check (char_length(trim(title)) between 1 and 250),
  constraint announcement_contents_body_check
    check (char_length(trim(body)) between 1 and 12000),
  constraint announcement_contents_unique_locale
    unique (announcement_id, locale)
);

comment on table public.announcement_contents is
  'Duyuruların Türkçe ve Almanca içerikleri.';

-- audience + optional class_id supports both global and class-scoped targeting.
create table if not exists public.announcement_targets (
  id uuid primary key default gen_random_uuid(),
  announcement_id uuid not null
    references public.announcements(id) on delete cascade,
  audience text not null,
  class_id uuid
    references public.classes(id) on delete restrict,
  created_at timestamptz not null default now(),

  constraint announcement_targets_audience_check
    check (audience in ('all', 'teachers', 'guardians'))
);

comment on table public.announcement_targets is
  'Duyurunun hedef kitlesi. class_id boşsa genel, doluysa sınıf kapsamlı hedeftir.';

create unique index if not exists announcement_targets_unique_scope_idx
  on public.announcement_targets (
    announcement_id,
    audience,
    coalesce(class_id, '00000000-0000-0000-0000-000000000000'::uuid)
  );

create table if not exists public.announcement_reads (
  id uuid primary key default gen_random_uuid(),
  announcement_id uuid not null
    references public.announcements(id) on delete cascade,
  user_id uuid not null
    references public.user_profiles(id) on delete cascade,
  first_read_at timestamptz not null default now(),
  last_read_at timestamptz not null default now(),
  open_count integer not null default 1,

  constraint announcement_reads_unique_user
    unique (announcement_id, user_id),
  constraint announcement_reads_open_count_check
    check (open_count between 1 and 1000000),
  constraint announcement_reads_time_order_check
    check (last_read_at >= first_read_at)
);

comment on table public.announcement_reads is
  'Bir kullanıcının duyuruyu gerçekten açtığı ilk/son zaman ve toplam açma sayısı.';

comment on column public.announcement_reads.open_count is
  'Aynı kullanıcının duyuru detayını kaç kez gerçekten açtığı.';

create index if not exists announcements_status_publish_idx
  on public.announcements (status, publish_at desc, created_at desc);

create index if not exists announcements_active_window_idx
  on public.announcements (publish_at, expires_at)
  where status = 'published';

create index if not exists announcement_contents_announcement_idx
  on public.announcement_contents (announcement_id, locale);

create index if not exists announcement_targets_announcement_idx
  on public.announcement_targets (announcement_id);

create index if not exists announcement_targets_audience_class_idx
  on public.announcement_targets (audience, class_id, announcement_id);

create index if not exists announcement_reads_announcement_idx
  on public.announcement_reads (announcement_id, first_read_at desc);

create index if not exists announcement_reads_user_idx
  on public.announcement_reads (user_id, last_read_at desc);

drop trigger if exists set_announcements_updated_at
  on public.announcements;
create trigger set_announcements_updated_at
  before update on public.announcements
  for each row execute function public.set_updated_at();

drop trigger if exists set_announcement_contents_updated_at
  on public.announcement_contents;
create trigger set_announcement_contents_updated_at
  before update on public.announcement_contents
  for each row execute function public.set_updated_at();

create or replace function public.record_announcement_read(
  p_announcement_id uuid,
  p_user_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.announcement_reads (
    announcement_id,
    user_id,
    first_read_at,
    last_read_at,
    open_count
  )
  values (
    p_announcement_id,
    p_user_id,
    now(),
    now(),
    1
  )
  on conflict (announcement_id, user_id)
  do update
  set
    last_read_at = now(),
    open_count = public.announcement_reads.open_count + 1;
end;
$$;

revoke all on function public.record_announcement_read(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.record_announcement_read(uuid, uuid)
  to service_role;

alter table public.announcements enable row level security;
alter table public.announcement_contents enable row level security;
alter table public.announcement_targets enable row level security;
alter table public.announcement_reads enable row level security;

revoke all on table public.announcements from anon, authenticated;
revoke all on table public.announcement_contents from anon, authenticated;
revoke all on table public.announcement_targets from anon, authenticated;
revoke all on table public.announcement_reads from anon, authenticated;

grant all on table public.announcements to service_role;
grant all on table public.announcement_contents to service_role;
grant all on table public.announcement_targets to service_role;
grant all on table public.announcement_reads to service_role;

drop policy if exists announcements_service_role_all
  on public.announcements;
create policy announcements_service_role_all
  on public.announcements
  for all to service_role
  using (true)
  with check (true);

drop policy if exists announcement_contents_service_role_all
  on public.announcement_contents;
create policy announcement_contents_service_role_all
  on public.announcement_contents
  for all to service_role
  using (true)
  with check (true);

drop policy if exists announcement_targets_service_role_all
  on public.announcement_targets;
create policy announcement_targets_service_role_all
  on public.announcement_targets
  for all to service_role
  using (true)
  with check (true);

drop policy if exists announcement_reads_service_role_all
  on public.announcement_reads;
create policy announcement_reads_service_role_all
  on public.announcement_reads
  for all to service_role
  using (true)
  with check (true);