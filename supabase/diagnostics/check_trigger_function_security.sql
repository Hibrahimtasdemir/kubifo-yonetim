-- KUBIFO trigger function security check
--
-- Scope:
--   public-schema trigger functions that are currently attached to tables in
--   the public or auth schemas. This includes application triggers such as the
--   auth.users -> public.handle_new_app_user hook and all public table
--   updated_at / audit protection triggers.
--
-- Expected result:
--   search_path_is_hardened  = true
--   public_execute           = false
--   anon_execute             = false
--   authenticated_execute    = false
--   service_role_execute     = true
--
-- This is a read-only diagnostic query.

with attached_trigger_functions as (
  select distinct
    p.oid,
    p.proname,
    p.prosecdef,
    p.proconfig,
    p.proacl,
    p.proowner
  from pg_trigger t
  join pg_class c
    on c.oid = t.tgrelid
  join pg_namespace table_namespace
    on table_namespace.oid = c.relnamespace
  join pg_proc p
    on p.oid = t.tgfoid
  join pg_namespace function_namespace
    on function_namespace.oid = p.pronamespace
  where not t.tgisinternal
    and table_namespace.nspname in ('public', 'auth')
    and function_namespace.nspname = 'public'
)

select
  f.oid::regprocedure::text as function_signature,
  f.prosecdef as security_definer,

  coalesce(
    array_to_string(f.proconfig, ', '),
    '(not configured)'
  ) as function_settings,

  (
    coalesce(f.proconfig, '{}'::text[])
    @> array['search_path=""']::text[]
    or coalesce(f.proconfig, '{}'::text[])
    @> array['search_path=']::text[]
  ) as search_path_is_hardened,

  exists (
    select 1
    from aclexplode(
      coalesce(
        f.proacl,
        acldefault('f', f.proowner)
      )
    ) acl
    where acl.grantee = 0
      and acl.privilege_type = 'EXECUTE'
  ) as public_execute,

  has_function_privilege(
    'anon',
    f.oid,
    'EXECUTE'
  ) as anon_execute,

  has_function_privilege(
    'authenticated',
    f.oid,
    'EXECUTE'
  ) as authenticated_execute,

  has_function_privilege(
    'service_role',
    f.oid,
    'EXECUTE'
  ) as service_role_execute,

  case
    when
      (
        coalesce(f.proconfig, '{}'::text[])
        @> array['search_path=""']::text[]
        or coalesce(f.proconfig, '{}'::text[])
        @> array['search_path=']::text[]
      )
      and not exists (
        select 1
        from aclexplode(
          coalesce(
            f.proacl,
            acldefault('f', f.proowner)
          )
        ) acl
        where acl.grantee = 0
          and acl.privilege_type = 'EXECUTE'
      )
      and not has_function_privilege('anon', f.oid, 'EXECUTE')
      and not has_function_privilege('authenticated', f.oid, 'EXECUTE')
      and has_function_privilege('service_role', f.oid, 'EXECUTE')
    then 'PASS'
    else 'FAIL'
  end as security_status

from attached_trigger_functions f

order by
  security_status,
  f.proname,
  f.oid::regprocedure::text;