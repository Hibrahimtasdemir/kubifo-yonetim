-- Paket 4B-1: 40-week learning diary data foundation.
-- Staging only until reviewed. No backfill or automatic record generation.

create table public.learning_diary_weeks (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete restrict,
  academic_year_id uuid not null references public.academic_years(id) on delete restrict,
  week_number smallint not null check (week_number between 1 and 40),
  week_start_date date,
  status text not null default 'draft' check (
    status in ('draft','submitted','changes_requested','parent_approved','teacher_reviewed')
  ),
  book_title text,
  book_page_target integer check (book_page_target is null or book_page_target between 0 and 10000),
  surah_dua_target text,
  student_note text,
  parent_note text,
  teacher_note text,
  submitted_at timestamptz,
  parent_approved_at timestamptz,
  parent_approved_by uuid references public.user_profiles(id) on delete set null,
  teacher_reviewed_at timestamptz,
  teacher_reviewed_by uuid references public.user_profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint learning_diary_weeks_student_year_week_unique
    unique (student_id, academic_year_id, week_number),
  constraint learning_diary_weeks_book_title_size check (book_title is null or char_length(book_title) <= 300),
  constraint learning_diary_weeks_target_size check (surah_dua_target is null or char_length(surah_dua_target) <= 500),
  constraint learning_diary_weeks_student_note_size check (student_note is null or char_length(student_note) <= 4000),
  constraint learning_diary_weeks_parent_note_size check (parent_note is null or char_length(parent_note) <= 4000),
  constraint learning_diary_weeks_teacher_note_size check (teacher_note is null or char_length(teacher_note) <= 4000)
);

create table public.learning_diary_days (
  id uuid primary key default gen_random_uuid(),
  diary_week_id uuid not null references public.learning_diary_weeks(id) on delete cascade,
  day_of_week smallint not null check (day_of_week between 1 and 7),
  quran_pages integer check (quran_pages is null or quran_pages between 0 and 1000),
  book_pages integer check (book_pages is null or book_pages between 0 and 1000),
  memorization_review boolean,
  prayer_fajr boolean,
  prayer_dhuhr boolean,
  prayer_asr boolean,
  prayer_maghrib boolean,
  prayer_isha boolean,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint learning_diary_days_week_day_unique unique (diary_week_id, day_of_week)
);

create table public.learning_diary_events (
  id uuid primary key default gen_random_uuid(),
  diary_week_id uuid not null references public.learning_diary_weeks(id) on delete cascade,
  actor_user_id uuid references public.user_profiles(id) on delete set null,
  action text not null check (action in (
    'created','updated','submitted','changes_requested','parent_approved',
    'teacher_reviewed','reopened'
  )),
  from_status text,
  to_status text,
  note text check (note is null or char_length(note) <= 4000),
  created_at timestamptz not null default now(),
  constraint learning_diary_events_from_status_check check (
    from_status is null or from_status in ('draft','submitted','changes_requested','parent_approved','teacher_reviewed')
  ),
  constraint learning_diary_events_to_status_check check (
    to_status is null or to_status in ('draft','submitted','changes_requested','parent_approved','teacher_reviewed')
  )
);

create index learning_diary_weeks_year_week_idx
  on public.learning_diary_weeks(academic_year_id, week_number);
create index learning_diary_days_week_idx
  on public.learning_diary_days(diary_week_id);
create index learning_diary_events_week_created_idx
  on public.learning_diary_events(diary_week_id, created_at desc);

-- Sensitive child and religious-practice data: fail closed by default.
-- Service-role server code will use explicit role, ownership, class scope and consent checks.
alter table public.learning_diary_weeks enable row level security;
alter table public.learning_diary_days enable row level security;
alter table public.learning_diary_events enable row level security;

revoke all on table public.learning_diary_weeks from public, anon, authenticated;
revoke all on table public.learning_diary_days from public, anon, authenticated;
revoke all on table public.learning_diary_events from public, anon, authenticated;

-- Avoid accidental schema exposure through default grants; no client RLS policies yet.
-- Future writes MUST use authenticated server actions and explicit validation.
