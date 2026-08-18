-- KUBIFO RPC execution privilege check
--
-- Scope:
--   Application-owned, non-trigger functions in the public schema.
--   Functions that belong to PostgreSQL extensions (for example btree_gist)
--   are intentionally excluded because their EXECUTE privileges are managed
--   by the extension and they are not KUBIFO business RPCs.
--
-- Expected result for every returned application RPC:
--   public_execute           = false
--   anon_execute             = false
--   authenticated_execute    = false
--   service_role_execute     = true
--   security_status          = PASS
--
-- This is a read-only diagnostic query.

select
  p.oid::regprocedure::text as function_signature,
  p.prosecdef as security_definer,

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
  ) as service_role_execute,

  case
    when
      not exists (
        select 1
        from aclexplode(
          coalesce(
            p.proacl,
            acldefault('f', p.proowner)
          )
        ) acl
        where acl.grantee = 0
          and acl.privilege_type = 'EXECUTE'
      )
      and not has_function_privilege('anon', p.oid, 'EXECUTE')
      and not has_function_privilege('authenticated', p.oid, 'EXECUTE')
      and has_function_privilege('service_role', p.oid, 'EXECUTE')
    then 'PASS'
    else 'FAIL'
  end as security_status

from pg_proc p
join pg_namespace n
  on n.oid = p.pronamespace

where n.nspname = 'public'
  and p.prokind = 'f'
  and p.prorettype <> 'pg_catalog.trigger'::regtype

  -- Exclude functions owned by installed PostgreSQL extensions.
  and not exists (
    select 1
    from pg_depend d
    join pg_extension e
      on e.oid = d.refobjid
    where d.classid = 'pg_proc'::regclass
      and d.objid = p.oid
      and d.refclassid = 'pg_extension'::regclass
      and d.deptype = 'e'
  )

order by
  security_status,
  p.proname,
  p.oid::regprocedure::text;