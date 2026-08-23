-- KUBIFO Family Participation Center V1 foundation

create table if not exists public.family_participation_items (
  id uuid primary key default gen_random_uuid(),
  item_type text not null,
  external_url text,
  storage_bucket text,
  storage_path text,
  original_file_name text,
  mime_type text,
  file_size_bytes bigint,
  available_from date,
  due_date date,
  requires_acknowledgement boolean not null default false,
  status text not null default 'draft',
  published_at timestamptz,
  source_origin text not null default 'manual',
  source_reference text,
  created_by_user_id uuid not null references public.user_profiles(id) on delete restrict,
  updated_by_user_id uuid references public.user_profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint family_participation_items_type_check check (
    item_type in (
      'family_activity',
      'parent_bulletin',
      'tracking_sheet',
      'parent_meeting',
      'family_visit',
      'guide',
      'other'
    )
  ),
  constraint family_participation_items_location_check check (
    (external_url is not null and storage_path is null)
    or
    (
      external_url is null
      and storage_path is not null
      and storage_bucket is not null
    )
  ),
  constraint family_participation_items_dates_check check (
    available_from is null
    or due_date is null
    or due_date >= available_from
  ),
  constraint family_participation_items_status_check check (
    status in ('draft', 'published', 'archived')
  ),
  constraint family_participation_items_publish_check check (
    status <> 'published' or published_at is not null
  ),
  constraint family_participation_items_source_origin_check check (
    source_origin in ('manual', 'google_drive')
  ),
  constraint family_participation_items_source_reference_check check (
    source_reference is null
    or char_length(source_reference) <= 1000
  ),
  constraint family_participation_items_file_size_check check (
    file_size_bytes is null
    or file_size_bytes between 1 and 26214400
  )
);

comment on table public.family_participation_items is
  'Aile Katılım Merkezi için veliye yönelik etkinlik, bülten, takip çizelgesi, toplantı ve aile ziyareti içerikleri.';

create index if not exists family_participation_items_status_idx
  on public.family_participation_items (status, available_from desc, created_at desc);

create index if not exists family_participation_items_type_idx
  on public.family_participation_items (item_type, status, created_at desc);

create unique index if not exists family_participation_items_drive_reference_uidx
  on public.family_participation_items (source_reference)
  where source_origin = 'google_drive' and source_reference is not null;

drop trigger if exists set_family_participation_items_updated_at
  on public.family_participation_items;

create trigger set_family_participation_items_updated_at
  before update on public.family_participation_items
  for each row execute function public.set_updated_at();


create table if not exists public.family_participation_contents (
  item_id uuid not null references public.family_participation_items(id) on delete cascade,
  locale text not null,
  title text not null,
  description text,
  instructions text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  primary key (item_id, locale),

  constraint family_participation_contents_locale_check check (
    locale in ('tr', 'de')
  ),
  constraint family_participation_contents_title_check check (
    char_length(trim(title)) between 1 and 250
  ),
  constraint family_participation_contents_description_check check (
    description is null or char_length(description) <= 5000
  ),
  constraint family_participation_contents_instructions_check check (
    instructions is null or char_length(instructions) <= 5000
  )
);

drop trigger if exists set_family_participation_contents_updated_at
  on public.family_participation_contents;

create trigger set_family_participation_contents_updated_at
  before update on public.family_participation_contents
  for each row execute function public.set_updated_at();


create table if not exists public.family_participation_targets (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.family_participation_items(id) on delete cascade,
  target_type text not null,
  class_id uuid references public.classes(id) on delete cascade,
  created_at timestamptz not null default now(),

  constraint family_participation_targets_type_check check (
    target_type in ('all_guardians', 'class')
  ),
  constraint family_participation_targets_shape_check check (
    (target_type = 'all_guardians' and class_id is null)
    or
    (target_type = 'class' and class_id is not null)
  )
);

create unique index if not exists family_participation_targets_all_uidx
  on public.family_participation_targets (item_id)
  where target_type = 'all_guardians';

create unique index if not exists family_participation_targets_class_uidx
  on public.family_participation_targets (item_id, class_id)
  where target_type = 'class';

create index if not exists family_participation_targets_class_idx
  on public.family_participation_targets (class_id, item_id);


create table if not exists public.family_participation_user_states (
  item_id uuid not null references public.family_participation_items(id) on delete cascade,
  user_id uuid not null references public.user_profiles(id) on delete cascade,
  opened_at timestamptz,
  acknowledged_at timestamptz,
  updated_at timestamptz not null default now(),

  primary key (item_id, user_id)
);

create index if not exists family_participation_user_states_user_idx
  on public.family_participation_user_states (user_id, updated_at desc);

drop trigger if exists set_family_participation_user_states_updated_at
  on public.family_participation_user_states;

create trigger set_family_participation_user_states_updated_at
  before update on public.family_participation_user_states
  for each row execute function public.set_updated_at();


alter table public.family_participation_items enable row level security;
alter table public.family_participation_contents enable row level security;
alter table public.family_participation_targets enable row level security;
alter table public.family_participation_user_states enable row level security;

revoke all on table public.family_participation_items from anon, authenticated;
revoke all on table public.family_participation_contents from anon, authenticated;
revoke all on table public.family_participation_targets from anon, authenticated;
revoke all on table public.family_participation_user_states from anon, authenticated;

grant all on table public.family_participation_items to service_role;
grant all on table public.family_participation_contents to service_role;
grant all on table public.family_participation_targets to service_role;
grant all on table public.family_participation_user_states to service_role;

drop policy if exists family_participation_items_service_role_all
  on public.family_participation_items;
create policy family_participation_items_service_role_all
  on public.family_participation_items
  for all to service_role using (true) with check (true);

drop policy if exists family_participation_contents_service_role_all
  on public.family_participation_contents;
create policy family_participation_contents_service_role_all
  on public.family_participation_contents
  for all to service_role using (true) with check (true);

drop policy if exists family_participation_targets_service_role_all
  on public.family_participation_targets;
create policy family_participation_targets_service_role_all
  on public.family_participation_targets
  for all to service_role using (true) with check (true);

drop policy if exists family_participation_user_states_service_role_all
  on public.family_participation_user_states;
create policy family_participation_user_states_service_role_all
  on public.family_participation_user_states
  for all to service_role using (true) with check (true);