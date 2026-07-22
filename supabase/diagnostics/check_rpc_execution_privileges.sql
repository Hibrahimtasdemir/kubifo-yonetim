-- KUBIFO RPC execution privilege check
--
-- Expected result for application business RPCs:
--   anon_execute              = false
--   authenticated_execute     = false
--   service_role_execute      = true
--
-- This is a read-only diagnostic query.
select
  p.oid::regprocedure::text as function_signature,
  p.prosecdef as security_definer,

  has_function_privilege(
    'anon',
    p.oid,
    'EXECUTE'
  ) as anon_execute,

  has_function_privilege(
    'authenticated',
    p.oid,
    'EXECUTE'
  ) as authenticated_execute,

  has_function_privilege(
    'service_role',
    p.oid,
    'EXECUTE'
  ) as service_role_execute

from pg_proc p
join pg_namespace n
  on n.oid = p.pronamespace

where n.nspname = 'public'
  and p.proname in (
    'cancel_payment',
    'create_payment',
    'create_student_registration',
    'create_student_registration_v2',
    'create_student_registration_with_sepa_v1',
    'deactivate_student',
    'deactivate_teacher',
    'restore_student',
    'restore_teacher',
    'save_education_fee_plan',
    'set_education_fee_plan_status',
    'update_or_create_student_registration',
    'update_student_registration'
  )

order by
  p.proname,
  p.oid::regprocedure::text;