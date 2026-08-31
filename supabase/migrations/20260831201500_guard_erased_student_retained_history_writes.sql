begin;

create or replace function public.prevent_erased_student_retained_history_write()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_old_student_erased boolean := false;
  v_new_student_erased boolean := false;
begin
  if tg_op = 'INSERT' then
    select coalesce(s.profile_data_erased, false)
    into v_new_student_erased
    from public.students as s
    where s.id = new.student_id;

    if not found then
      raise exception 'Student not found for retained-history write.';
    end if;

    if v_new_student_erased then
      raise exception 'Retained student history cannot be created for a profile-erased student.';
    end if;

    return new;
  end if;

  if tg_op = 'UPDATE' then
    select coalesce(s.profile_data_erased, false)
    into v_old_student_erased
    from public.students as s
    where s.id = old.student_id;

    if not found then
      raise exception 'Original student not found for retained-history update.';
    end if;

    select coalesce(s.profile_data_erased, false)
    into v_new_student_erased
    from public.students as s
    where s.id = new.student_id;

    if not found then
      raise exception 'Target student not found for retained-history update.';
    end if;

    if v_old_student_erased or v_new_student_erased then
      raise exception 'Retained student history is immutable after student profile erasure.';
    end if;

    return new;
  end if;

  raise exception 'Unsupported retained-history trigger operation: %.', tg_op;
end;
$function$;

alter function public.prevent_erased_student_retained_history_write()
  owner to postgres;

revoke all on function public.prevent_erased_student_retained_history_write()
  from public, anon, authenticated;

comment on function public.prevent_erased_student_retained_history_write()
is
  'Blocks new or changed retained operational/educational history for profile-erased students while leaving existing rows intact.';

-- Operational / educational retained history becomes immutable after profile erasure.
drop trigger if exists attendance_records_block_erased_student_history_write on public.attendance_records;
create trigger attendance_records_block_erased_student_history_write
before insert or update on public.attendance_records
for each row execute function public.prevent_erased_student_retained_history_write();

drop trigger if exists enrollments_block_erased_student_history_write on public.enrollments;
create trigger enrollments_block_erased_student_history_write
before insert or update on public.enrollments
for each row execute function public.prevent_erased_student_retained_history_write();

drop trigger if exists student_course_selections_block_erased_student_history_write on public.student_course_selections;
create trigger student_course_selections_block_erased_student_history_write
before insert or update on public.student_course_selections
for each row execute function public.prevent_erased_student_retained_history_write();

drop trigger if exists student_curriculum_assessments_block_erased_student_history_write on public.student_curriculum_assessments;
create trigger student_curriculum_assessments_block_erased_student_history_write
before insert or update on public.student_curriculum_assessments
for each row execute function public.prevent_erased_student_retained_history_write();

drop trigger if exists student_memorization_progress_block_erased_student_history_write on public.student_memorization_progress;
create trigger student_memorization_progress_block_erased_student_history_write
before insert or update on public.student_memorization_progress
for each row execute function public.prevent_erased_student_retained_history_write();

drop trigger if exists student_quran_reading_logs_block_erased_student_history_write on public.student_quran_reading_logs;
create trigger student_quran_reading_logs_block_erased_student_history_write
before insert or update on public.student_quran_reading_logs
for each row execute function public.prevent_erased_student_retained_history_write();

drop trigger if exists student_quran_reading_profiles_block_erased_student_history_write on public.student_quran_reading_profiles;
create trigger student_quran_reading_profiles_block_erased_student_history_write
before insert or update on public.student_quran_reading_profiles
for each row execute function public.prevent_erased_student_retained_history_write();

drop trigger if exists student_quran_stage_progress_block_erased_student_history_write on public.student_quran_stage_progress;
create trigger student_quran_stage_progress_block_erased_student_history_write
before insert or update on public.student_quran_stage_progress
for each row execute function public.prevent_erased_student_retained_history_write();

drop trigger if exists student_tajweed_progress_block_erased_student_history_write on public.student_tajweed_progress;
create trigger student_tajweed_progress_block_erased_student_history_write
before insert or update on public.student_tajweed_progress
for each row execute function public.prevent_erased_student_retained_history_write();

drop trigger if exists student_family_campaign_progress_block_erased_student_history_write on public.student_family_campaign_task_progress;
create trigger student_family_campaign_progress_block_erased_student_history_write
before insert or update on public.student_family_campaign_task_progress
for each row execute function public.prevent_erased_student_retained_history_write();

drop trigger if exists student_registration_details_block_erased_student_history_write on public.student_registration_details;
create trigger student_registration_details_block_erased_student_history_write
before insert or update on public.student_registration_details
for each row execute function public.prevent_erased_student_retained_history_write();

drop trigger if exists student_guardians_block_erased_student_history_write on public.student_guardians;
create trigger student_guardians_block_erased_student_history_write
before insert or update on public.student_guardians
for each row execute function public.prevent_erased_student_retained_history_write();

create or replace function public.prevent_erased_student_new_financial_link()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_student_erased boolean := false;
begin
  if new.student_id is null then
    return new;
  end if;

  select coalesce(s.profile_data_erased, false)
  into v_student_erased
  from public.students as s
  where s.id = new.student_id;

  if not found then
    raise exception 'Student not found for financial link.';
  end if;

  if v_student_erased then
    raise exception 'New financial relationship cannot be linked to a profile-erased student.';
  end if;

  return new;
end;
$function$;

alter function public.prevent_erased_student_new_financial_link()
  owner to postgres;

revoke all on function public.prevent_erased_student_new_financial_link()
  from public, anon, authenticated;

comment on function public.prevent_erased_student_new_financial_link()
is
  'Blocks new or reassigned payment/SEPA relationships to profile-erased students while preserving lifecycle updates on already-retained financial records.';

drop trigger if exists payments_block_erased_student_new_financial_link on public.payments;
create trigger payments_block_erased_student_new_financial_link
before insert or update of student_id on public.payments
for each row execute function public.prevent_erased_student_new_financial_link();

drop trigger if exists student_sepa_mandates_block_erased_student_new_financial_link on public.student_sepa_mandates;
create trigger student_sepa_mandates_block_erased_student_new_financial_link
before insert or update of student_id on public.student_sepa_mandates
for each row execute function public.prevent_erased_student_new_financial_link();

commit;
