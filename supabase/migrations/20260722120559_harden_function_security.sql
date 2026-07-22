-- KUBIFO trigger function security hardening
--
-- Trigger functions must not be callable directly by browser-facing roles.
-- Existing database triggers continue to execute normally.
--
-- An empty search_path prevents untrusted schema objects from shadowing
-- objects referenced by SECURITY DEFINER or trigger functions.

begin;

-- Explicitly lock down the search path of every application trigger function.
alter function public.handle_new_app_user()
  set search_path = '';

alter function public.prevent_audit_log_changes()
  set search_path = '';

alter function public.set_education_fee_plans_updated_at()
  set search_path = '';

alter function public.set_student_sepa_mandates_updated_at()
  set search_path = '';

alter function public.set_updated_at()
  set search_path = '';


-- Remove direct execution from browser-facing roles.
revoke execute
on function public.handle_new_app_user()
from PUBLIC, anon, authenticated;

revoke execute
on function public.prevent_audit_log_changes()
from PUBLIC, anon, authenticated;

revoke execute
on function public.set_education_fee_plans_updated_at()
from PUBLIC, anon, authenticated;

revoke execute
on function public.set_student_sepa_mandates_updated_at()
from PUBLIC, anon, authenticated;

revoke execute
on function public.set_updated_at()
from PUBLIC, anon, authenticated;


-- Keep trusted backend access explicit.
grant execute
on function public.handle_new_app_user()
to service_role;

grant execute
on function public.prevent_audit_log_changes()
to service_role;

grant execute
on function public.set_education_fee_plans_updated_at()
to service_role;

grant execute
on function public.set_student_sepa_mandates_updated_at()
to service_role;

grant execute
on function public.set_updated_at()
to service_role;

commit;