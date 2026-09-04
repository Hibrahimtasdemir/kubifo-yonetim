begin;

create or replace function public.prevent_unauthorized_special_category_progress_write()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_old_student_id uuid;
  v_new_student_id uuid;
begin
  if tg_op = 'INSERT' then
    v_new_student_id := new.student_id;

    if not public.has_active_student_special_category_authorization(
      v_new_student_id,
      'religious_education_progress',
      'learning_progress_tracking'
    ) then
      raise exception using
        errcode = 'P0001',
        message = 'SPECIAL_CATEGORY_AUTHORIZATION_REQUIRED';
    end if;

    return new;
  end if;

  if tg_op = 'UPDATE' then
    v_old_student_id := old.student_id;
    v_new_student_id := new.student_id;

    if not public.has_active_student_special_category_authorization(
      v_old_student_id,
      'religious_education_progress',
      'learning_progress_tracking'
    ) then
      raise exception using
        errcode = 'P0001',
        message = 'SPECIAL_CATEGORY_AUTHORIZATION_REQUIRED';
    end if;

    if v_new_student_id is distinct from v_old_student_id
      and not public.has_active_student_special_category_authorization(
        v_new_student_id,
        'religious_education_progress',
        'learning_progress_tracking'
      )
    then
      raise exception using
        errcode = 'P0001',
        message = 'SPECIAL_CATEGORY_AUTHORIZATION_REQUIRED';
    end if;

    return new;
  end if;

  raise exception 'Unsupported operation for special-category write guard.';
end;
$function$;

alter function public.prevent_unauthorized_special_category_progress_write()
  owner to postgres;

revoke all on function public.prevent_unauthorized_special_category_progress_write()
  from public, anon, authenticated;

drop trigger if exists
  student_curriculum_assessments_require_special_category_authorization
on public.student_curriculum_assessments;

create trigger
  student_curriculum_assessments_require_special_category_authorization
before insert or update
on public.student_curriculum_assessments
for each row
execute function public.prevent_unauthorized_special_category_progress_write();

drop trigger if exists
  student_memorization_progress_require_special_category_authorization
on public.student_memorization_progress;

create trigger
  student_memorization_progress_require_special_category_authorization
before insert or update
on public.student_memorization_progress
for each row
execute function public.prevent_unauthorized_special_category_progress_write();

drop trigger if exists
  student_quran_reading_logs_require_special_category_authorization
on public.student_quran_reading_logs;

create trigger
  student_quran_reading_logs_require_special_category_authorization
before insert or update
on public.student_quran_reading_logs
for each row
execute function public.prevent_unauthorized_special_category_progress_write();

drop trigger if exists
  student_quran_reading_profiles_require_special_category_authorization
on public.student_quran_reading_profiles;

create trigger
  student_quran_reading_profiles_require_special_category_authorization
before insert or update
on public.student_quran_reading_profiles
for each row
execute function public.prevent_unauthorized_special_category_progress_write();

drop trigger if exists
  student_quran_stage_progress_require_special_category_authorization
on public.student_quran_stage_progress;

create trigger
  student_quran_stage_progress_require_special_category_authorization
before insert or update
on public.student_quran_stage_progress
for each row
execute function public.prevent_unauthorized_special_category_progress_write();

drop trigger if exists
  student_tajweed_progress_require_special_category_authorization
on public.student_tajweed_progress;

create trigger
  student_tajweed_progress_require_special_category_authorization
before insert or update
on public.student_tajweed_progress
for each row
execute function public.prevent_unauthorized_special_category_progress_write();

comment on function public.prevent_unauthorized_special_category_progress_write()
is
  'Blocks INSERT and UPDATE of religious-education student progress unless the student has an active authorization for religious_education_progress / learning_progress_tracking. DELETE remains intentionally allowed for data minimization and controlled cleanup.';

commit;
