-- KUBIFO management board meeting minutes / protocol archive.
--
-- Meeting protocols are private internal documents. Application access is
-- server-side through the service-role client. Browser uploads use short-lived
-- signed upload tokens created only after the application permission check.

begin;

create table if not exists public.board_meeting_minutes (
  id uuid primary key default gen_random_uuid(),
  meeting_date date not null,
  title text not null,
  meeting_number text,
  location text,
  attendees text,
  summary text,
  status text not null default 'draft',
  storage_bucket text not null default 'board-meeting-minutes',
  storage_path text not null unique,
  original_file_name text not null,
  mime_type text not null,
  file_size_bytes bigint not null,
  created_by_user_id uuid references auth.users(id) on delete set null,
  finalized_by_user_id uuid references auth.users(id) on delete set null,
  finalized_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint board_meeting_minutes_title_length_check
    check (length(btrim(title)) between 2 and 200),

  constraint board_meeting_minutes_number_length_check
    check (meeting_number is null or length(meeting_number) <= 50),

  constraint board_meeting_minutes_location_length_check
    check (location is null or length(location) <= 200),

  constraint board_meeting_minutes_attendees_length_check
    check (attendees is null or length(attendees) <= 2000),

  constraint board_meeting_minutes_summary_length_check
    check (summary is null or length(summary) <= 3000),

  constraint board_meeting_minutes_status_check
    check (status in ('draft', 'final')),

  constraint board_meeting_minutes_storage_bucket_check
    check (storage_bucket = 'board-meeting-minutes'),

  constraint board_meeting_minutes_storage_path_length_check
    check (length(storage_path) between 1 and 1000),

  constraint board_meeting_minutes_original_file_name_length_check
    check (length(original_file_name) between 1 and 255),

  constraint board_meeting_minutes_mime_type_check
    check (
      mime_type in (
        'application/pdf',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      )
    ),

  constraint board_meeting_minutes_file_size_check
    check (file_size_bytes between 1 and 15728640),

  constraint board_meeting_minutes_finalization_check
    check (
      (
        status = 'final'
        and finalized_at is not null
      )
      or
      (
        status = 'draft'
        and finalized_at is null
        and finalized_by_user_id is null
      )
    )
);

create index if not exists board_meeting_minutes_date_idx
  on public.board_meeting_minutes (meeting_date desc, created_at desc);

create index if not exists board_meeting_minutes_status_idx
  on public.board_meeting_minutes (status, meeting_date desc);

drop trigger if exists board_meeting_minutes_set_updated_at
  on public.board_meeting_minutes;

create trigger board_meeting_minutes_set_updated_at
before update on public.board_meeting_minutes
for each row execute function public.set_updated_at();

alter table public.board_meeting_minutes enable row level security;

revoke all privileges
on table public.board_meeting_minutes
from PUBLIC, anon, authenticated;

grant all privileges
on table public.board_meeting_minutes
to service_role;

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'board-meeting-minutes',
  'board-meeting-minutes',
  false,
  15728640,
  array[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]::text[]
)
on conflict (id) do update
set
  name = excluded.name,
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

commit;