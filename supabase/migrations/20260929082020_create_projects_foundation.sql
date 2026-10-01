begin;

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),

  title text not null,
  project_type text,
  status text not null default 'draft',

  short_description text,
  description text,
  objectives text,
  target_group text,
  location text,
  partner_organizations text,

  start_date date,
  end_date date,

  project_lead_user_id uuid references auth.users(id) on delete set null,
  project_lead_association_member_id uuid
    references public.association_members(id)
    on delete set null,

  created_by_user_id uuid references auth.users(id) on delete set null,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint projects_title_check
    check (length(trim(title)) > 0),

  constraint projects_status_check
    check (
      status in (
        'draft',
        'planned',
        'active',
        'completed',
        'archived',
        'cancelled'
      )
    ),

  constraint projects_date_check
    check (
      end_date is null
      or start_date is null
      or end_date >= start_date
    ),

  constraint projects_lead_source_check
    check (
      not (
        project_lead_user_id is not null
        and project_lead_association_member_id is not null
      )
    )
);

create table if not exists public.project_members (
  id uuid primary key default gen_random_uuid(),

  project_id uuid not null
    references public.projects(id)
    on delete cascade,

  user_id uuid
    references auth.users(id)
    on delete cascade,

  association_member_id uuid
    references public.association_members(id)
    on delete restrict,

  project_role text not null default 'member',
  responsibility text,
  is_active boolean not null default true,

  added_by_user_id uuid
    references auth.users(id)
    on delete set null,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint project_members_person_source_check
    check (
      (user_id is not null)
      <> (association_member_id is not null)
    ),

  constraint project_members_role_check
    check (
      project_role in (
        'owner',
        'manager',
        'member',
        'finance',
        'reviewer',
        'viewer'
      )
    )
);

create table if not exists public.project_documents (
  id uuid primary key default gen_random_uuid(),

  project_id uuid not null
    references public.projects(id)
    on delete cascade,

  document_type text not null default 'other',
  title text not null,
  original_file_name text not null,
  storage_path text not null unique,
  content_type text not null,
  file_size_bytes bigint not null,
  checksum_sha256 text,

  is_included_in_export boolean not null default false,
  sort_order integer not null default 0,

  uploaded_by_user_id uuid
    references auth.users(id)
    on delete set null,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint project_documents_title_check
    check (length(trim(title)) > 0),

  constraint project_documents_file_name_check
    check (length(trim(original_file_name)) > 0),

  constraint project_documents_storage_path_check
    check (length(trim(storage_path)) > 0),

  constraint project_documents_content_type_check
    check (length(trim(content_type)) > 0),

  constraint project_documents_size_check
    check (file_size_bytes > 0),

  constraint project_documents_sort_order_check
    check (sort_order >= 0)
);

create unique index if not exists project_members_project_user_unique
  on public.project_members(project_id, user_id)
  where user_id is not null;

create unique index if not exists project_members_project_association_member_unique
  on public.project_members(project_id, association_member_id)
  where association_member_id is not null;

create index if not exists projects_status_idx
  on public.projects(status);

create index if not exists projects_dates_idx
  on public.projects(start_date, end_date);

create index if not exists projects_lead_user_idx
  on public.projects(project_lead_user_id);

create index if not exists projects_lead_member_idx
  on public.projects(project_lead_association_member_id);

create index if not exists project_members_project_idx
  on public.project_members(project_id);

create index if not exists project_members_user_idx
  on public.project_members(user_id);

create index if not exists project_members_association_member_idx
  on public.project_members(association_member_id);

create index if not exists project_documents_project_sort_idx
  on public.project_documents(project_id, sort_order);

create trigger set_projects_updated_at
  before update on public.projects
  for each row
  execute function public.set_updated_at();

create trigger set_project_members_updated_at
  before update on public.project_members
  for each row
  execute function public.set_updated_at();

create trigger set_project_documents_updated_at
  before update on public.project_documents
  for each row
  execute function public.set_updated_at();

alter table public.projects enable row level security;
alter table public.project_members enable row level security;
alter table public.project_documents enable row level security;

revoke all privileges on table public.projects
  from public, anon, authenticated;

revoke all privileges on table public.project_members
  from public, anon, authenticated;

revoke all privileges on table public.project_documents
  from public, anon, authenticated;

grant all privileges on table public.projects
  to service_role;

grant all privileges on table public.project_members
  to service_role;

grant all privileges on table public.project_documents
  to service_role;

commit;