-- Student learning progress foundation
-- Tracks one assessment per student, curriculum week and subject area.
-- The absence of a row means "not assessed yet".

create table if not exists public.student_curriculum_assessments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null
    references public.students(id) on delete cascade,
  enrollment_id uuid not null
    references public.enrollments(id) on delete restrict,
  class_id uuid not null
    references public.classes(id) on delete restrict,
  class_curriculum_assignment_id uuid not null
    references public.class_curriculum_assignments(id) on delete restrict,
  curriculum_program_id uuid not null
    references public.curriculum_programs(id) on delete restrict,
  curriculum_week_id uuid not null
    references public.curriculum_weeks(id) on delete restrict,
  week_number smallint not null,
  subject_area text not null,
  topic_snapshot text not null,
  class_name_snapshot text not null,
  curriculum_title_snapshot text not null,
  academic_year_snapshot text not null,
  status text not null,
  teacher_note text,
  assessed_by_user_id uuid
    references public.user_profiles(id) on delete set null,
  assessed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint student_curriculum_assessments_week_number_check
    check (week_number between 1 and 60),
  constraint student_curriculum_assessments_subject_area_check
    check (subject_area in ('itikat', 'siyer', 'ahlak', 'ibadet')),
  constraint student_curriculum_assessments_status_check
    check (status in ('developing', 'achieved', 'review_needed')),
  constraint student_curriculum_assessments_topic_snapshot_check
    check (char_length(trim(topic_snapshot)) between 1 and 2000),
  constraint student_curriculum_assessments_class_name_snapshot_check
    check (char_length(trim(class_name_snapshot)) between 1 and 200),
  constraint student_curriculum_assessments_curriculum_title_snapshot_check
    check (char_length(trim(curriculum_title_snapshot)) between 1 and 300),
  constraint student_curriculum_assessments_academic_year_snapshot_check
    check (char_length(trim(academic_year_snapshot)) between 1 and 50),
  constraint student_curriculum_assessments_teacher_note_check
    check (teacher_note is null or char_length(teacher_note) <= 1000),
  constraint student_curriculum_assessments_unique_subject
    unique (
      student_id,
      class_curriculum_assignment_id,
      curriculum_week_id,
      subject_area
    )
);

comment on table public.student_curriculum_assessments is
  'Öğrencinin sınıf müfredatındaki hafta ve ders alanı bazlı bireysel gelişim değerlendirmesi.';
comment on column public.student_curriculum_assessments.topic_snapshot is
  'Değerlendirme anındaki müfredat konu metni. Müfredat sonradan değişse de geçmiş kayıt anlaşılır kalır.';
comment on column public.student_curriculum_assessments.status is
  'developing, achieved veya review_needed. Kayıt yoksa henüz değerlendirilmemiş kabul edilir.';
comment on column public.student_curriculum_assessments.teacher_note is
  'En fazla 1000 karakterlik kısa öğretmen değerlendirme notu.';

create index if not exists student_curriculum_assessments_student_idx
  on public.student_curriculum_assessments (student_id, assessed_at desc);

create index if not exists student_curriculum_assessments_class_week_idx
  on public.student_curriculum_assessments (
    class_id,
    curriculum_week_id,
    subject_area
  );

create index if not exists student_curriculum_assessments_status_idx
  on public.student_curriculum_assessments (status, assessed_at desc);

drop trigger if exists set_student_curriculum_assessments_updated_at
  on public.student_curriculum_assessments;

create trigger set_student_curriculum_assessments_updated_at
  before update on public.student_curriculum_assessments
  for each row
  execute function public.set_updated_at();

alter table public.student_curriculum_assessments enable row level security;

revoke all on table public.student_curriculum_assessments
  from anon, authenticated;

grant all on table public.student_curriculum_assessments
  to service_role;

drop policy if exists student_curriculum_assessments_service_role_all
  on public.student_curriculum_assessments;

create policy student_curriculum_assessments_service_role_all
  on public.student_curriculum_assessments
  for all
  to service_role
  using (true)
  with check (true);