-- KUBIFO direct RPC access hardening
--
-- Application data operations run through trusted Next.js server code
-- using the Supabase secret/service-role client.
--
-- Browser-side anon and authenticated roles must not call application
-- business RPC functions directly.
--
-- Trigger-only functions are intentionally handled separately.

begin;

-- Payment RPCs
revoke execute
on function public.cancel_payment(uuid, text)
from PUBLIC, anon, authenticated;

grant execute
on function public.cancel_payment(uuid, text)
to service_role;


revoke execute
on function public.create_payment(
  uuid,
  text,
  text,
  numeric,
  date,
  date,
  text,
  text
)
from PUBLIC, anon, authenticated;

grant execute
on function public.create_payment(
  uuid,
  text,
  text,
  numeric,
  date,
  date,
  text,
  text
)
to service_role;


-- Legacy student registration RPC
revoke execute
on function public.create_student_registration(
  text,
  text,
  date,
  text,
  text,
  text,
  text,
  text,
  uuid,
  uuid,
  numeric
)
from PUBLIC, anon, authenticated;

grant execute
on function public.create_student_registration(
  text,
  text,
  date,
  text,
  text,
  text,
  text,
  text,
  uuid,
  uuid,
  numeric
)
to service_role;


-- Student registration v2 RPC
revoke execute
on function public.create_student_registration_v2(
  text,
  text,
  date,
  text,
  text,
  text,
  text,
  text,
  text,
  text,
  text,
  text,
  text,
  uuid,
  uuid,
  uuid,
  uuid,
  uuid,
  numeric,
  numeric,
  numeric,
  boolean,
  date
)
from PUBLIC, anon, authenticated;

grant execute
on function public.create_student_registration_v2(
  text,
  text,
  date,
  text,
  text,
  text,
  text,
  text,
  text,
  text,
  text,
  text,
  text,
  uuid,
  uuid,
  uuid,
  uuid,
  uuid,
  numeric,
  numeric,
  numeric,
  boolean,
  date
)
to service_role;


-- Student registration with encrypted SEPA mandate
revoke execute
on function public.create_student_registration_with_sepa_v1(
  text,
  text,
  date,
  text,
  text,
  text,
  text,
  text,
  text,
  text,
  text,
  text,
  text,
  uuid,
  uuid,
  uuid,
  uuid,
  uuid,
  uuid,
  boolean,
  date,
  text,
  text,
  text,
  text,
  text,
  text,
  text,
  text,
  text,
  date,
  text,
  boolean,
  uuid
)
from PUBLIC, anon, authenticated;

grant execute
on function public.create_student_registration_with_sepa_v1(
  text,
  text,
  date,
  text,
  text,
  text,
  text,
  text,
  text,
  text,
  text,
  text,
  text,
  uuid,
  uuid,
  uuid,
  uuid,
  uuid,
  uuid,
  boolean,
  date,
  text,
  text,
  text,
  text,
  text,
  text,
  text,
  text,
  text,
  date,
  text,
  boolean,
  uuid
)
to service_role;


-- Student lifecycle RPCs
revoke execute
on function public.deactivate_student(uuid, date, text, uuid)
from PUBLIC, anon, authenticated;

grant execute
on function public.deactivate_student(uuid, date, text, uuid)
to service_role;


revoke execute
on function public.restore_student(uuid)
from PUBLIC, anon, authenticated;

grant execute
on function public.restore_student(uuid)
to service_role;


-- Teacher lifecycle RPCs
revoke execute
on function public.deactivate_teacher(uuid, date, text, uuid)
from PUBLIC, anon, authenticated;

grant execute
on function public.deactivate_teacher(uuid, date, text, uuid)
to service_role;


revoke execute
on function public.restore_teacher(uuid)
from PUBLIC, anon, authenticated;

grant execute
on function public.restore_teacher(uuid)
to service_role;


-- Education fee plan RPCs
revoke execute
on function public.save_education_fee_plan(
  uuid,
  text,
  numeric,
  numeric,
  numeric,
  smallint,
  date,
  date,
  text,
  boolean
)
from PUBLIC, anon, authenticated;

grant execute
on function public.save_education_fee_plan(
  uuid,
  text,
  numeric,
  numeric,
  numeric,
  smallint,
  date,
  date,
  text,
  boolean
)
to service_role;


revoke execute
on function public.set_education_fee_plan_status(uuid, boolean)
from PUBLIC, anon, authenticated;

grant execute
on function public.set_education_fee_plan_status(uuid, boolean)
to service_role;


-- Student update RPCs
revoke execute
on function public.update_or_create_student_registration(
  uuid,
  uuid,
  text,
  text,
  date,
  text,
  text,
  text,
  text,
  text,
  uuid,
  uuid,
  numeric,
  date
)
from PUBLIC, anon, authenticated;

grant execute
on function public.update_or_create_student_registration(
  uuid,
  uuid,
  text,
  text,
  date,
  text,
  text,
  text,
  text,
  text,
  uuid,
  uuid,
  numeric,
  date
)
to service_role;


revoke execute
on function public.update_student_registration(
  uuid,
  uuid,
  uuid,
  text,
  text,
  date,
  text,
  text,
  text,
  text,
  text,
  uuid,
  uuid,
  numeric
)
from PUBLIC, anon, authenticated;

grant execute
on function public.update_student_registration(
  uuid,
  uuid,
  uuid,
  text,
  text,
  date,
  text,
  text,
  text,
  text,
  text,
  uuid,
  uuid,
  numeric
)
to service_role;


-- Prevent newly created postgres-owned functions from becoming
-- directly executable by browser-facing API roles by default.
alter default privileges
for role postgres
in schema public
revoke execute on functions from PUBLIC;

alter default privileges
for role postgres
in schema public
revoke execute on functions from anon;

alter default privileges
for role postgres
in schema public
revoke execute on functions from authenticated;

commit;
