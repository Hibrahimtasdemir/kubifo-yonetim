-- Simplifies student memorization tracking to three UI states:
-- no row = not started, learning, and memorized.
-- Existing "with_help" and "review_needed" records are preserved as
-- "learning" so teacher notes and historical dates remain intact.

begin;

update public.student_memorization_progress
set
  status = 'learning',
  last_reviewed_at = coalesce(last_reviewed_at, current_date),
  updated_at = now()
where status in ('with_help', 'review_needed');

alter table public.student_memorization_progress
  drop constraint if exists student_memorization_progress_status_check;

alter table public.student_memorization_progress
  add constraint student_memorization_progress_status_check
  check (status in ('learning', 'memorized'));

comment on column public.student_memorization_progress.status is
  'learning veya memorized. Kayıt yoksa başlanmadı kabul edilir.';

commit;