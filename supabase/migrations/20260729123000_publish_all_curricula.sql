-- Publish all complete KUBIFO curriculum programs for the 2026-2027 academic year.
--
-- "published" is the database status used for programs that have been reviewed,
-- are ready for teacher use, and may be assigned to classes. The UI presents
-- this status as "Kullanıma Açık" / "Freigegeben".
--
-- This migration is intentionally strict:
--   * all six expected education levels must have a version 1 program,
--   * every program must contain exactly 40 weeks,
--   * every week must contain the four mandatory core areas,
--   * only after all validations pass are the programs published.

begin;

do $$
declare
  invalid_programs text;
begin
  with expected_levels(code) as (
    values
      ('preschool_grade_1'),
      ('grade_2'),
      ('grade_3'),
      ('grade_4'),
      ('grade_5'),
      ('grade_6')
  ),
  program_checks as (
    select
      expected_levels.code,
      curriculum_programs.id as program_id,
      curriculum_programs.total_weeks,
      count(curriculum_weeks.id) as actual_week_count,
      count(*) filter (
        where curriculum_weeks.id is not null
          and (
            nullif(btrim(curriculum_weeks.itikat_content), '') is null
            or nullif(btrim(curriculum_weeks.siyer_content), '') is null
            or nullif(btrim(curriculum_weeks.ahlak_content), '') is null
            or nullif(btrim(curriculum_weeks.ibadet_content), '') is null
          )
      ) as incomplete_week_count
    from expected_levels
    left join public.education_levels
      on education_levels.code = expected_levels.code
    left join public.academic_years
      on academic_years.label = '2026-2027'
    left join public.curriculum_programs
      on curriculum_programs.education_level_id = education_levels.id
     and curriculum_programs.academic_year_id = academic_years.id
     and curriculum_programs.version_number = 1
    left join public.curriculum_weeks
      on curriculum_weeks.curriculum_program_id = curriculum_programs.id
    group by
      expected_levels.code,
      curriculum_programs.id,
      curriculum_programs.total_weeks
  )
  select string_agg(
    format(
      '%s [program=%s, hedef=%s, mevcut=%s, eksik_alanli_hafta=%s]',
      code,
      coalesce(program_id::text, 'yok'),
      coalesce(total_weeks::text, 'yok'),
      actual_week_count,
      incomplete_week_count
    ),
    '; '
    order by code
  )
  into invalid_programs
  from program_checks
  where program_id is null
     or total_weeks <> 40
     or actual_week_count <> 40
     or incomplete_week_count <> 0;

  if invalid_programs is not null then
    raise exception
      'Curriculum publication stopped because one or more programs are incomplete: %',
      invalid_programs;
  end if;
end;
$$;

update public.curriculum_programs
set
  status = 'published',
  notes = nullif(
    btrim(
      replace(
        coalesce(notes, ''),
        ' Öğretmen incelemesi tamamlanıncaya kadar program taslak durumunda tutulur.',
        ''
      )
    ),
    ''
  ),
  updated_at = now()
where id in (
  select curriculum_programs.id
  from public.curriculum_programs
  join public.education_levels
    on education_levels.id = curriculum_programs.education_level_id
  join public.academic_years
    on academic_years.id = curriculum_programs.academic_year_id
  where education_levels.code in (
      'preschool_grade_1',
      'grade_2',
      'grade_3',
      'grade_4',
      'grade_5',
      'grade_6'
    )
    and academic_years.label = '2026-2027'
    and curriculum_programs.version_number = 1
);

do $$
declare
  published_count integer;
begin
  select count(*)
  into published_count
  from public.curriculum_programs
  join public.education_levels
    on education_levels.id = curriculum_programs.education_level_id
  join public.academic_years
    on academic_years.id = curriculum_programs.academic_year_id
  where education_levels.code in (
      'preschool_grade_1',
      'grade_2',
      'grade_3',
      'grade_4',
      'grade_5',
      'grade_6'
    )
    and academic_years.label = '2026-2027'
    and curriculum_programs.version_number = 1
    and curriculum_programs.status = 'published';

  if published_count <> 6 then
    raise exception
      'Expected 6 published curriculum programs, found %.',
      published_count;
  end if;
end;
$$;

commit;