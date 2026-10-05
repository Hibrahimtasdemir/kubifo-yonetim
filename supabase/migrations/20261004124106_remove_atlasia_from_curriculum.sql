begin;

alter table public.curriculum_weeks
  drop constraint if exists curriculum_weeks_atlasia_not_blank;

alter table public.curriculum_weeks
  drop column if exists atlasia_content;

alter table public.curriculum_programs
  drop column if exists atlasia_reference_academic_year,
  drop column if exists atlasia_uses_previous_year;

commit;