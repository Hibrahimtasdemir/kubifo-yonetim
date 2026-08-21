-- KUBIFO Resource Library V1 foundation

create table if not exists public.education_resources (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  resource_type text not null,
  resource_category text not null,
  subject_area text not null default 'general',
  age_min smallint,
  age_max smallint,
  external_url text,
  storage_bucket text,
  storage_path text,
  original_file_name text,
  mime_type text,
  file_size_bytes bigint,
  usage_note text,
  owner_user_id uuid not null references public.user_profiles(id) on delete restrict,
  visibility text not null default 'private',
  approval_status text not null default 'draft',
  submitted_at timestamptz,
  reviewed_at timestamptz,
  reviewed_by_user_id uuid references public.user_profiles(id) on delete set null,
  review_note text,
  status text not null default 'active',
  source_origin text not null default 'manual',
  source_reference text,
  created_by_user_id uuid not null references public.user_profiles(id) on delete restrict,
  updated_by_user_id uuid references public.user_profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint education_resources_title_check check (char_length(trim(title)) between 1 and 250),
  constraint education_resources_description_check check (description is null or char_length(description) <= 5000),
  constraint education_resources_type_check check (resource_type in ('image','word','excel','pdf','presentation','video','website','youtube','other')),
  constraint education_resources_category_check check (resource_category in ('lesson_plan','worksheet','game','visual','video','teacher_guide','classroom_material','family_activity','other')),
  constraint education_resources_subject_check check (subject_area in ('general','itikat','siyer','ahlak','ibadet','quran','tajweed','turkish')),
  constraint education_resources_age_min_check check (age_min is null or age_min between 3 and 25),
  constraint education_resources_age_max_check check (age_max is null or age_max between 3 and 25),
  constraint education_resources_age_range_check check (age_min is null or age_max is null or age_max >= age_min),
  constraint education_resources_location_check check (
    (external_url is not null and storage_path is null)
    or
    (external_url is null and storage_path is not null and storage_bucket is not null)
  ),
  constraint education_resources_usage_note_check check (usage_note is null or char_length(usage_note) <= 3000),
  constraint education_resources_visibility_check check (visibility in ('private','central')),
  constraint education_resources_approval_status_check check (approval_status in ('draft','pending','approved','rejected')),
  constraint education_resources_visibility_approval_check check (visibility <> 'central' or approval_status = 'approved'),
  constraint education_resources_review_note_check check (review_note is null or char_length(review_note) <= 2000),
  constraint education_resources_status_check check (status in ('active','inactive')),
  constraint education_resources_source_origin_check check (source_origin in ('manual','google_drive')),
  constraint education_resources_source_reference_check check (source_reference is null or char_length(source_reference) <= 1000),
  constraint education_resources_file_size_check check (file_size_bytes is null or file_size_bytes between 1 and 26214400)
);

comment on table public.education_resources is
  'Öğretmen kişisel kaynakları ve yönetici onaylı merkezi eğitim kaynak kütüphanesi.';

create index if not exists education_resources_owner_idx
  on public.education_resources (owner_user_id, status, updated_at desc);

create index if not exists education_resources_library_idx
  on public.education_resources (visibility, approval_status, status, updated_at desc);

create index if not exists education_resources_filter_idx
  on public.education_resources (subject_area, resource_category, resource_type, status);

create index if not exists education_resources_age_idx
  on public.education_resources (age_min, age_max);

create index if not exists education_resources_pending_idx
  on public.education_resources (approval_status, submitted_at desc)
  where approval_status = 'pending';

create unique index if not exists education_resources_drive_reference_uidx
  on public.education_resources (source_reference)
  where source_origin = 'google_drive' and source_reference is not null;

drop trigger if exists set_education_resources_updated_at on public.education_resources;
create trigger set_education_resources_updated_at
  before update on public.education_resources
  for each row execute function public.set_updated_at();

create table if not exists public.education_resource_tags (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  normalized_name text not null unique,
  created_at timestamptz not null default now(),
  constraint education_resource_tags_name_check check (char_length(trim(name)) between 1 and 80),
  constraint education_resource_tags_normalized_name_check check (char_length(trim(normalized_name)) between 1 and 80)
);

create table if not exists public.education_resource_tag_links (
  resource_id uuid not null references public.education_resources(id) on delete cascade,
  tag_id uuid not null references public.education_resource_tags(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (resource_id, tag_id)
);

create index if not exists education_resource_tag_links_tag_idx
  on public.education_resource_tag_links (tag_id, resource_id);

alter table public.education_resources enable row level security;
alter table public.education_resource_tags enable row level security;
alter table public.education_resource_tag_links enable row level security;

revoke all on table public.education_resources from anon, authenticated;
revoke all on table public.education_resource_tags from anon, authenticated;
revoke all on table public.education_resource_tag_links from anon, authenticated;

grant all on table public.education_resources to service_role;
grant all on table public.education_resource_tags to service_role;
grant all on table public.education_resource_tag_links to service_role;

drop policy if exists education_resources_service_role_all on public.education_resources;
create policy education_resources_service_role_all on public.education_resources
  for all to service_role using (true) with check (true);

drop policy if exists education_resource_tags_service_role_all on public.education_resource_tags;
create policy education_resource_tags_service_role_all on public.education_resource_tags
  for all to service_role using (true) with check (true);

drop policy if exists education_resource_tag_links_service_role_all on public.education_resource_tag_links;
create policy education_resource_tag_links_service_role_all on public.education_resource_tag_links
  for all to service_role using (true) with check (true);