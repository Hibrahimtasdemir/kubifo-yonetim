-- KUBIFO class curriculum lesson calendar
--
-- This migration introduces:
--   * one lesson-date row per class curriculum week
--   * planned, cancelled and unscheduled calendar states
--   * manual date overrides without changing curriculum progress records
--
-- Multiple curriculum weeks may intentionally share the same lesson date.
-- This supports years with fewer available lesson days than curriculum weeks.
--
-- Browser-facing roles continue to have no direct table access.
-- Application access remains server-side through the service-role client.

begin;

create table if not exists public.class_curriculum_lesson_schedule (
  id uuid primary key default gen_random_uuid(),
  class_curriculum_assignment_id uuid not null
    references public.class_curriculum_assignments(id) on delete cascade,
  curriculum_week_id uuid not null
    references public.curriculum_weeks(id) on delete cascade,
  planned_date date,
  schedule_status text not null default 'unscheduled',
  is_manual boolean not null default false,
  admin_note text,
  created_by_user_id uuid references auth.users(id) on delete set null,
  last_updated_by_user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint class_curriculum_lesson_schedule_assignment_week_key
    unique (class_curriculum_assignment_id, curriculum_week_id),
  constraint class_curriculum_lesson_schedule_status_check
    check (schedule_status in ('planned', 'cancelled', 'unscheduled')),
  constraint class_curriculum_lesson_schedule_date_status_check
    check (
      (
        schedule_status = 'unscheduled'
        and planned_date is null
      )
      or
      (
        schedule_status in ('planned', 'cancelled')
        and planned_date is not null
      )
    ),
  constraint class_curriculum_lesson_schedule_note_length_check
    check (admin_note is null or length(admin_note) <= 500)
);

create index if not exists class_curriculum_lesson_schedule_assignment_idx
  on public.class_curriculum_lesson_schedule (
    class_curriculum_assignment_id,
    schedule_status,
    planned_date
  );

create index if not exists class_curriculum_lesson_schedule_week_idx
  on public.class_curriculum_lesson_schedule (curriculum_week_id);

create index if not exists class_curriculum_lesson_schedule_date_idx
  on public.class_curriculum_lesson_schedule (planned_date)
  where planned_date is not null;

drop trigger if exists class_curriculum_lesson_schedule_set_updated_at
  on public.class_curriculum_lesson_schedule;
create trigger class_curriculum_lesson_schedule_set_updated_at
before update on public.class_curriculum_lesson_schedule
for each row execute function public.set_updated_at();

alter table public.class_curriculum_lesson_schedule enable row level security;

revoke all privileges
on table public.class_curriculum_lesson_schedule
from PUBLIC, anon, authenticated;

grant all privileges
on table public.class_curriculum_lesson_schedule
to service_role;

commit;