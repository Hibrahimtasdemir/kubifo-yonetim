-- KUBIFO APP
-- GDPR-1B1 deletion safety hardening.
--
-- Business rules:
--   * Protected student history must block permanent deletion.
--   * Tajweed progress and family-campaign task progress are protected history.
--   * Deleting a student must never automatically delete guardian records.
--   * Guardian lifecycle/erasure is handled separately after sibling, portal,
--     finance, communication and retention checks.

begin;

create or replace function public.delete_student_permanently_atomic(
  p_student_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_payment_count integer := 0;
  v_attendance_count integer := 0;
  v_sepa_mandate_count integer := 0;
  v_learning_assessment_count integer := 0;
  v_memorization_progress_count integer := 0;
  v_quran_stage_progress_count integer := 0;
  v_quran_reading_profile_count integer := 0;
  v_quran_reading_log_count integer := 0;
  v_tajweed_progress_count integer := 0;
  v_family_campaign_progress_count integer := 0;
  v_protected_history_count integer := 0;

  v_enrollment_count integer := 0;
  v_guardian_link_count integer := 0;
  v_registration_detail_count integer := 0;
  v_course_selection_count integer := 0;
  v_preserved_guardian_count integer := 0;
  v_orphan_guardian_count integer := 0;

  v_guardian_ids uuid[];
  v_deleted_student_id uuid;
begin
  if p_student_id is null then
    raise exception 'Öğrenci kaydı belirtilmedi.';
  end if;

  if not exists (
    select 1
    from public.students
    where id = p_student_id
  ) then
    raise exception 'Öğrenci bulunamadı.';
  end if;

  select count(*)::integer into v_payment_count
  from public.payments where student_id = p_student_id;

  select count(*)::integer into v_attendance_count
  from public.attendance_records where student_id = p_student_id;

  select count(*)::integer into v_sepa_mandate_count
  from public.student_sepa_mandates where student_id = p_student_id;

  select count(*)::integer into v_learning_assessment_count
  from public.student_curriculum_assessments where student_id = p_student_id;

  select count(*)::integer into v_memorization_progress_count
  from public.student_memorization_progress where student_id = p_student_id;

  select count(*)::integer into v_quran_stage_progress_count
  from public.student_quran_stage_progress where student_id = p_student_id;

  select count(*)::integer into v_quran_reading_profile_count
  from public.student_quran_reading_profiles where student_id = p_student_id;

  select count(*)::integer into v_quran_reading_log_count
  from public.student_quran_reading_logs where student_id = p_student_id;

  select count(*)::integer into v_tajweed_progress_count
  from public.student_tajweed_progress where student_id = p_student_id;

  select count(*)::integer into v_family_campaign_progress_count
  from public.student_family_campaign_task_progress
  where student_id = p_student_id;

  v_protected_history_count :=
    v_payment_count +
    v_attendance_count +
    v_sepa_mandate_count +
    v_learning_assessment_count +
    v_memorization_progress_count +
    v_quran_stage_progress_count +
    v_quran_reading_profile_count +
    v_quran_reading_log_count +
    v_tajweed_progress_count +
    v_family_campaign_progress_count;

  if v_protected_history_count > 0 then
    return jsonb_build_object(
      'deleted', false,
      'reason', 'protected_history',
      'protected_history_count', v_protected_history_count,
      'payment_count', v_payment_count,
      'attendance_count', v_attendance_count,
      'sepa_mandate_count', v_sepa_mandate_count,
      'learning_assessment_count', v_learning_assessment_count,
      'memorization_progress_count', v_memorization_progress_count,
      'quran_stage_progress_count', v_quran_stage_progress_count,
      'quran_reading_profile_count', v_quran_reading_profile_count,
      'quran_reading_log_count', v_quran_reading_log_count,
      'tajweed_progress_count', v_tajweed_progress_count,
      'family_campaign_progress_count', v_family_campaign_progress_count
    );
  end if;

  select count(*)::integer into v_enrollment_count
  from public.enrollments where student_id = p_student_id;

  select count(*)::integer into v_guardian_link_count
  from public.student_guardians where student_id = p_student_id;

  select count(*)::integer into v_registration_detail_count
  from public.student_registration_details where student_id = p_student_id;

  select count(*)::integer into v_course_selection_count
  from public.student_course_selections where student_id = p_student_id;

  select array_agg(distinct guardian_id)
  into v_guardian_ids
  from public.student_guardians
  where student_id = p_student_id;

  delete from public.students
  where id = p_student_id
  returning id into v_deleted_student_id;

  if v_deleted_student_id is null then
    raise exception 'Öğrenci tamamen silinemedi.';
  end if;

  if v_guardian_ids is not null then
    select count(*)::integer
    into v_preserved_guardian_count
    from public.guardians as g
    where g.id = any(v_guardian_ids);

    select count(*)::integer
    into v_orphan_guardian_count
    from public.guardians as g
    where g.id = any(v_guardian_ids)
      and not exists (
        select 1
        from public.student_guardians as sg
        where sg.guardian_id = g.id
      );
  end if;

  return jsonb_build_object(
    'deleted', true,
    'reason', 'deleted',
    'protected_history_count', 0,
    'payment_count', 0,
    'attendance_count', 0,
    'sepa_mandate_count', 0,
    'learning_assessment_count', 0,
    'memorization_progress_count', 0,
    'quran_stage_progress_count', 0,
    'quran_reading_profile_count', 0,
    'quran_reading_log_count', 0,
    'tajweed_progress_count', 0,
    'family_campaign_progress_count', 0,
    'deleted_enrollment_count', v_enrollment_count,
    'deleted_guardian_link_count', v_guardian_link_count,
    'deleted_registration_detail_count', v_registration_detail_count,
    'deleted_course_selection_count', v_course_selection_count,
    'deleted_orphan_guardian_count', 0,
    'preserved_guardian_count', v_preserved_guardian_count,
    'orphan_guardian_count', v_orphan_guardian_count
  );
end;
$$;

alter function public.delete_student_permanently_atomic(uuid)
owner to postgres;

revoke execute
on function public.delete_student_permanently_atomic(uuid)
from PUBLIC, anon, authenticated;

grant execute
on function public.delete_student_permanently_atomic(uuid)
to service_role;

comment on function public.delete_student_permanently_atomic(uuid) is
  'Permanently deletes only students without protected history. Tajweed and family-campaign progress block deletion. Guardian records are always preserved for separate lifecycle review.';

commit;
