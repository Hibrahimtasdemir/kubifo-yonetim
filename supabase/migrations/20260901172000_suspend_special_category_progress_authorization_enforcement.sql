begin;

drop trigger if exists
  student_curriculum_assessments_require_special_category_authorization
on public.student_curriculum_assessments;

drop trigger if exists
  student_memorization_progress_require_special_category_authorization
on public.student_memorization_progress;

drop trigger if exists
  student_quran_reading_logs_require_special_category_authorization
on public.student_quran_reading_logs;

drop trigger if exists
  student_quran_reading_profiles_require_special_category_authorization
on public.student_quran_reading_profiles;

drop trigger if exists
  student_quran_stage_progress_require_special_category_authorization
on public.student_quran_stage_progress;

drop trigger if exists
  student_tajweed_progress_require_special_category_authorization
on public.student_tajweed_progress;

comment on function public.prevent_unauthorized_special_category_progress_write()
is
  'Special-category authorization write enforcement is intentionally suspended at the trigger layer pending a future governance review. The function and authorization/governance foundation are retained for possible later reactivation.';

commit;
