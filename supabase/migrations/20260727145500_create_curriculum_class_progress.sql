-- KUBIFO curriculum class assignment and weekly progress
--
-- This migration introduces:
--   * one active annual curriculum assignment per class
--   * class-specific weekly curriculum completion tracking
--   * completion actor, completion time and teacher note metadata
--
-- Browser-facing roles continue to have no direct table access.
-- Application access remains server-side through the service-role client.

begin;

create table if not exists public.class_curriculum_assignments (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  curriculum_program_id uuid not null references public.curriculum_programs(id) on delete restrict,
  assigned_by_user_id uuid references auth.users(id) on delete set null,
  assigned_at timestamptz not null default now(),
  ended_at timestamptz,
  is_active boolean not null default true,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint class_curriculum_assignments_notes_length_check
    check (notes is null or length(notes) <= 1000),
  constraint class_curriculum_assignments_end_date_check
    check (ended_at is null or ended_at >= assigned_at)
);

create table if not exists public.class_curriculum_week_progress (
  id uuid primary key default gen_random_uuid(),
  class_curriculum_assignment_id uuid not null
    references public.class_curriculum_assignments(id) on delete cascade,
  curriculum_week_id uuid not null
    references public.curriculum_weeks(id) on delete cascade,
  is_completed boolean not null default false,
  completed_at timestamptz,
  completed_by_user_id uuid references auth.users(id) on delete set null,
  last_updated_by_user_id uuid references auth.users(id) on delete set null,
  teacher_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint class_curriculum_week_progress_assignment_week_key
    unique (class_curriculum_assignment_id, curriculum_week_id),
  constraint class_curriculum_week_progress_note_length_check
    check (teacher_note is null or length(teacher_note) <= 1000),
  constraint class_curriculum_week_progress_completion_metadata_check
    check (
      (is_completed = true and completed_at is not null)
      or
      (is_completed = false and completed_at is null and completed_by_user_id is null)
    )
);

create unique index if not exists class_curriculum_assignments_one_active_per_class_idx
  on public.class_curriculum_assignments (class_id)
  where is_active = true;

create index if not exists class_curriculum_assignments_program_idx
  on public.class_curriculum_assignments (curriculum_program_id, is_active);

create index if not exists class_curriculum_assignments_class_idx
  on public.class_curriculum_assignments (class_id, is_active);

create index if not exists class_curriculum_week_progress_assignment_idx
  on public.class_curriculum_week_progress (
    class_curriculum_assignment_id,
    is_completed,
    updated_at desc
  );

create index if not exists class_curriculum_week_progress_week_idx
  on public.class_curriculum_week_progress (curriculum_week_id);

drop trigger if exists class_curriculum_assignments_set_updated_at
  on public.class_curriculum_assignments;
create trigger class_curriculum_assignments_set_updated_at
before update on public.class_curriculum_assignments
for each row execute function public.set_updated_at();

drop trigger if exists class_curriculum_week_progress_set_updated_at
  on public.class_curriculum_week_progress;
create trigger class_curriculum_week_progress_set_updated_at
before update on public.class_curriculum_week_progress
for each row execute function public.set_updated_at();

alter table public.class_curriculum_assignments enable row level security;
alter table public.class_curriculum_week_progress enable row level security;

revoke all privileges
on table
  public.class_curriculum_assignments,
  public.class_curriculum_week_progress
from PUBLIC, anon, authenticated;

grant all privileges
on table
  public.class_curriculum_assignments,
  public.class_curriculum_week_progress
to service_role;

commit;