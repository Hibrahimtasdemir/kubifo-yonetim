-- KUBIFO curriculum lesson preparation and resource management
--
-- Adds one shared preparation per class curriculum week, two fixed lesson
-- sections and reusable external/file resources stored in a private bucket.
--
-- Browser-facing roles continue to have no direct table access. All
-- authorization remains in application pages/server actions through the
-- service-role client. File uploads use short-lived signed upload tokens.

begin;

create table if not exists public.class_curriculum_week_preparations (
  id uuid primary key default gen_random_uuid(),
  class_curriculum_assignment_id uuid not null
    references public.class_curriculum_assignments(id) on delete cascade,
  curriculum_week_id uuid not null
    references public.curriculum_weeks(id) on delete cascade,
  status text not null default 'draft',
  created_by_user_id uuid references auth.users(id) on delete set null,
  last_updated_by_user_id uuid references auth.users(id) on delete set null,
  completed_by_user_id uuid references auth.users(id) on delete set null,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint class_curriculum_week_preparations_assignment_week_key
    unique (class_curriculum_assignment_id, curriculum_week_id),
  constraint class_curriculum_week_preparations_status_check
    check (status in ('draft', 'completed')),
  constraint class_curriculum_week_preparations_completion_check
    check (
      (
        status = 'completed'
        and completed_at is not null
        and completed_by_user_id is not null
      )
      or
      (
        status = 'draft'
        and completed_at is null
        and completed_by_user_id is null
      )
    )
);

create table if not exists public.class_curriculum_week_preparation_sections (
  id uuid primary key default gen_random_uuid(),
  preparation_id uuid not null
    references public.class_curriculum_week_preparations(id) on delete cascade,
  section_type text not null,
  lesson_topic text,
  learning_outcomes text,
  teaching_methods text,
  resource_usage_notes text,
  duration_minutes integer not null default 45,
  duration_plan text,
  attention_grabber text,
  motivation text,
  lesson_transition text,
  lesson_flow text,
  important_considerations text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint class_curriculum_week_preparation_sections_preparation_type_key
    unique (preparation_id, section_type),
  constraint class_curriculum_week_preparation_sections_type_check
    check (section_type in ('ibadet_siyer', 'ahlak_itikat')),
  constraint class_curriculum_week_preparation_sections_duration_check
    check (duration_minutes between 1 and 90),
  constraint class_curriculum_week_preparation_sections_sort_check
    check (sort_order between 0 and 10),
  constraint class_curriculum_week_preparation_sections_text_length_check
    check (
      (lesson_topic is null or length(lesson_topic) <= 500)
      and (learning_outcomes is null or length(learning_outcomes) <= 4000)
      and (teaching_methods is null or length(teaching_methods) <= 3000)
      and (resource_usage_notes is null or length(resource_usage_notes) <= 3000)
      and (duration_plan is null or length(duration_plan) <= 3000)
      and (attention_grabber is null or length(attention_grabber) <= 3000)
      and (motivation is null or length(motivation) <= 3000)
      and (lesson_transition is null or length(lesson_transition) <= 3000)
      and (lesson_flow is null or length(lesson_flow) <= 8000)
      and (
        important_considerations is null
        or length(important_considerations) <= 4000
      )
    )
);

create table if not exists public.class_curriculum_week_preparation_resources (
  id uuid primary key default gen_random_uuid(),
  section_id uuid not null
    references public.class_curriculum_week_preparation_sections(id)
    on delete cascade,
  resource_kind text not null,
  resource_type text not null,
  title text not null,
  external_url text,
  storage_bucket text,
  storage_path text,
  original_file_name text,
  mime_type text,
  file_size_bytes bigint,
  usage_note text,
  sort_order integer not null default 0,
  created_by_user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint class_curriculum_week_preparation_resources_kind_check
    check (resource_kind in ('file', 'external_link')),
  constraint class_curriculum_week_preparation_resources_type_check
    check (
      resource_type in (
        'image',
        'word',
        'excel',
        'pdf',
        'presentation',
        'video',
        'website',
        'youtube',
        'other'
      )
    ),
  constraint class_curriculum_week_preparation_resources_payload_check
    check (
      (
        resource_kind = 'file'
        and storage_bucket is not null
        and storage_path is not null
        and original_file_name is not null
        and external_url is null
      )
      or
      (
        resource_kind = 'external_link'
        and external_url is not null
        and storage_bucket is null
        and storage_path is null
        and original_file_name is null
        and mime_type is null
        and file_size_bytes is null
      )
    ),
  constraint class_curriculum_week_preparation_resources_length_check
    check (
      length(title) between 1 and 200
      and (external_url is null or length(external_url) <= 2000)
      and (storage_bucket is null or length(storage_bucket) <= 100)
      and (storage_path is null or length(storage_path) <= 1000)
      and (original_file_name is null or length(original_file_name) <= 255)
      and (mime_type is null or length(mime_type) <= 150)
      and (usage_note is null or length(usage_note) <= 1500)
      and (file_size_bytes is null or file_size_bytes between 1 and 26214400)
      and sort_order between 0 and 1000
    )
);

create index if not exists class_curriculum_week_preparations_assignment_idx
  on public.class_curriculum_week_preparations (
    class_curriculum_assignment_id,
    status,
    updated_at desc
  );

create index if not exists class_curriculum_week_preparations_week_idx
  on public.class_curriculum_week_preparations (curriculum_week_id);

create index if not exists class_curriculum_week_preparation_sections_prep_idx
  on public.class_curriculum_week_preparation_sections (
    preparation_id,
    sort_order
  );

create index if not exists class_curriculum_week_preparation_resources_section_idx
  on public.class_curriculum_week_preparation_resources (
    section_id,
    sort_order,
    created_at
  );

create index if not exists class_curriculum_week_preparation_resources_type_idx
  on public.class_curriculum_week_preparation_resources (resource_type);

drop trigger if exists class_curriculum_week_preparations_set_updated_at
  on public.class_curriculum_week_preparations;
create trigger class_curriculum_week_preparations_set_updated_at
before update on public.class_curriculum_week_preparations
for each row execute function public.set_updated_at();

drop trigger if exists class_curriculum_week_preparation_sections_set_updated_at
  on public.class_curriculum_week_preparation_sections;
create trigger class_curriculum_week_preparation_sections_set_updated_at
before update on public.class_curriculum_week_preparation_sections
for each row execute function public.set_updated_at();

drop trigger if exists class_curriculum_week_preparation_resources_set_updated_at
  on public.class_curriculum_week_preparation_resources;
create trigger class_curriculum_week_preparation_resources_set_updated_at
before update on public.class_curriculum_week_preparation_resources
for each row execute function public.set_updated_at();

alter table public.class_curriculum_week_preparations enable row level security;
alter table public.class_curriculum_week_preparation_sections enable row level security;
alter table public.class_curriculum_week_preparation_resources enable row level security;

revoke all privileges
on table
  public.class_curriculum_week_preparations,
  public.class_curriculum_week_preparation_sections,
  public.class_curriculum_week_preparation_resources
from PUBLIC, anon, authenticated;

grant all privileges
on table
  public.class_curriculum_week_preparations,
  public.class_curriculum_week_preparation_sections,
  public.class_curriculum_week_preparation_resources
to service_role;

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'curriculum-resources',
  'curriculum-resources',
  false,
  26214400,
  array[
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'video/mp4',
    'video/webm',
    'video/quicktime'
  ]::text[]
)
on conflict (id) do update
set
  name = excluded.name,
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

commit;
