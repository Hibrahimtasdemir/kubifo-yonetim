-- KUBIFO trigger function security check
--
-- Expected result for every listed function:
--   function_settings      = search_path=""
--   public_execute         = false
--   anon_execute           = false
--   authenticated_execute  = false
--   service_role_execute   = true
--
-- This is a read-only diagnostic query.

select
  p.oid::regprocedure::text as function_signature,
  p.prosecdef as security_definer,

  coalesce(
    array_to_string(p.proconfig, ', '),
    '(not configured)'
  ) as function_settings,

  exists (
    select 1
    from aclexplode(
      coalesce(
        p.proacl,
        acldefault('f', p.proowner)
      )
    ) acl
    where acl.grantee = 0
      and acl.privilege_type = 'EXECUTE'
  ) as public_execute,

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
    'handle_new_app_user',
    'prevent_audit_log_changes',
    'set_education_fee_plans_updated_at',
    'set_student_sepa_mandates_updated_at',
    'set_updated_at'
  )

order by p.proname;