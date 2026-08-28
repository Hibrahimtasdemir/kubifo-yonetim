-- KUBIFO trigger execution hardening
--
-- Application business operations run through trusted Next.js server code
-- using the Supabase secret/service-role client.
--
-- This trigger function is invoked internally by PostgreSQL when course-fee
-- payments are written. Browser-facing roles must not have direct EXECUTE
-- privilege on it.

begin;

revoke execute
on function public.enforce_course_fee_payment_limit()
from PUBLIC, anon, authenticated;

grant execute
on function public.enforce_course_fee_payment_limit()
to service_role;

commit;
