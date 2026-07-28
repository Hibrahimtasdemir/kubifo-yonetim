-- Publish the completed 6th grade / 11-year-old curriculum.
--
-- The program may only be published when all 40 curriculum weeks exist.

begin;

do $$
declare
  target_program_id uuid;
  defined_week_count integer;
begin
  select curriculum_programs.id
  into target_program_id
  from public.curriculum_programs
  join public.education_levels
    on education_levels.id = curriculum_programs.education_level_id
  join public.academic_years
    on academic_years.id = curriculum_programs.academic_year_id
  where education_levels.code = 'grade_6'
    and academic_years.label = '2026-2027'
    and curriculum_programs.version_number = 1;

  if target_program_id is null then
    raise exception
      'Target curriculum program grade_6 / 2026-2027 / version 1 was not found.';
  end if;

  select count(*)
  into defined_week_count
  from public.curriculum_weeks
  where curriculum_program_id = target_program_id;

  if defined_week_count <> 40 then
    raise exception
      'The grade 6 curriculum cannot be published. Expected 40 weeks, found %.',
      defined_week_count;
  end if;

  update public.curriculum_programs
  set
    status = 'published',
    notes = '40 haftalık müfredat içeriği tamamlanmış, kontrol edilmiş ve öğretmen kullanımına yayımlanmıştır. Kaynak dokümanda eksik olan alanlar editorial_completion_fields ve editorial_notes ile açıkça işaretlenmiştir.',
    updated_at = now()
  where id = target_program_id;
end;
$$;

commit;