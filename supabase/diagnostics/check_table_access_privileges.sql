-- KUBIFO direct table access privilege check
--
-- Expected result for every application table:
--   rls_enabled                         = true
--   anon_has_any_privilege              = false
--   authenticated_has_any_privilege     = false
--   service_role_has_dml_privileges     = true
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
  ) as service_role_has_dml_privileges

from pg_class c
join pg_namespace n
  on n.oid = c.relnamespace

where n.nspname = 'public'
  and c.relkind in ('r', 'p')
  and c.relname in (
    'association_members',
    'attendance_records',
    'audit_logs',
    'board_assignments',
    'board_members',
    'board_positions',
    'class_teacher_assignments',
    'classes',
    'courses',
    'donors',
    'education_fee_plans',
    'enrollments',
    'expense_categories',
    'expenses',
    'facility_areas',
    'facility_bookings',
    'finance_accounts',
    'finance_opening_balances',
    'guardians',
    'payments',
    'student_course_selections',
    'student_guardians',
    'student_registration_details',
    'student_sepa_mandates',
    'students',
    'teachers',
    'user_profiles'
  )

order by c.relname;