-- KUBIFO direct table access privilege check
--
-- Scope:
--   Every ordinary or partitioned table in the public schema.
--
-- Expected result for every application table:
--   rls_enabled                         = true
--   anon_has_any_privilege              = false
--   authenticated_has_any_privilege     = false
--   service_role_has_dml_privileges     = true
--
-- PASS means browser-facing Supabase roles have no direct table privilege,
-- RLS is enabled, and the server-side service_role has the DML privileges
-- required by the application.
--
-- This is a read-only diagnostic query.

select
  c.relname as table_name,
  c.relrowsecurity as rls_enabled,

  (
    has_table_privilege('anon', c.oid, 'SELECT')
    or has_table_privilege('anon', c.oid, 'INSERT')
    or has_table_privilege('anon', c.oid, 'UPDATE')
    or has_table_privilege('anon', c.oid, 'DELETE')
    or has_table_privilege('anon', c.oid, 'TRUNCATE')
    or has_table_privilege('anon', c.oid, 'REFERENCES')
    or has_table_privilege('anon', c.oid, 'TRIGGER')
  ) as anon_has_any_privilege,

  (
    has_table_privilege('authenticated', c.oid, 'SELECT')
    or has_table_privilege('authenticated', c.oid, 'INSERT')
    or has_table_privilege('authenticated', c.oid, 'UPDATE')
    or has_table_privilege('authenticated', c.oid, 'DELETE')
    or has_table_privilege('authenticated', c.oid, 'TRUNCATE')
    or has_table_privilege('authenticated', c.oid, 'REFERENCES')
    or has_table_privilege('authenticated', c.oid, 'TRIGGER')
  ) as authenticated_has_any_privilege,

  (
    has_table_privilege('service_role', c.oid, 'SELECT')
    and has_table_privilege('service_role', c.oid, 'INSERT')
    and has_table_privilege('service_role', c.oid, 'UPDATE')
    and has_table_privilege('service_role', c.oid, 'DELETE')
  ) as service_role_has_dml_privileges,

  case
    when
      c.relrowsecurity
      and not (
        has_table_privilege('anon', c.oid, 'SELECT')
        or has_table_privilege('anon', c.oid, 'INSERT')
        or has_table_privilege('anon', c.oid, 'UPDATE')
        or has_table_privilege('anon', c.oid, 'DELETE')
        or has_table_privilege('anon', c.oid, 'TRUNCATE')
        or has_table_privilege('anon', c.oid, 'REFERENCES')
        or has_table_privilege('anon', c.oid, 'TRIGGER')
      )
      and not (
        has_table_privilege('authenticated', c.oid, 'SELECT')
        or has_table_privilege('authenticated', c.oid, 'INSERT')
        or has_table_privilege('authenticated', c.oid, 'UPDATE')
        or has_table_privilege('authenticated', c.oid, 'DELETE')
        or has_table_privilege('authenticated', c.oid, 'TRUNCATE')
        or has_table_privilege('authenticated', c.oid, 'REFERENCES')
        or has_table_privilege('authenticated', c.oid, 'TRIGGER')
      )
      and (
        has_table_privilege('service_role', c.oid, 'SELECT')
        and has_table_privilege('service_role', c.oid, 'INSERT')
        and has_table_privilege('service_role', c.oid, 'UPDATE')
        and has_table_privilege('service_role', c.oid, 'DELETE')
      )
    then 'PASS'
    else 'FAIL'
  end as security_status

from pg_class c
join pg_namespace n
  on n.oid = c.relnamespace

where n.nspname = 'public'
  and c.relkind in ('r', 'p')

order by
  security_status,
  c.relname;