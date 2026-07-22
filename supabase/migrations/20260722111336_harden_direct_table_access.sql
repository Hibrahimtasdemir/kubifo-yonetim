-- KUBIFO direct table access hardening
--
-- Application business data is accessed through trusted Next.js
-- server-side code using the Supabase service-role client.
--
-- Browser-facing anon and authenticated roles must not access
-- application tables or sequences directly.
--
-- Row Level Security remains enabled as an additional deny-by-default layer.

begin;

revoke all privileges
on table
  public.association_members,
  public.attendance_records,
  public.audit_logs,
  public.board_assignments,
  public.board_members,
  public.board_positions,
  public.class_teacher_assignments,
  public.classes,
  public.courses,
  public.donors,
  public.education_fee_plans,
  public.enrollments,
  public.expense_categories,
  public.expenses,
  public.facility_areas,
  public.facility_bookings,
  public.finance_accounts,
  public.finance_opening_balances,
  public.guardians,
  public.payments,
  public.student_course_selections,
  public.student_guardians,
  public.student_registration_details,
  public.student_sepa_mandates,
  public.students,
  public.teachers,
  public.user_profiles
from PUBLIC, anon, authenticated;


-- Protect present sequences, including any future serial/identity-backed tables.
revoke all privileges
on all sequences in schema public
from PUBLIC, anon, authenticated;


-- Prevent future postgres-owned application tables from automatically
-- becoming accessible to browser-facing roles.
alter default privileges
for role postgres
in schema public
revoke all privileges on tables
from PUBLIC, anon, authenticated;


-- Prevent future postgres-owned sequences from automatically
-- becoming accessible to browser-facing roles.
alter default privileges
for role postgres
in schema public
revoke all privileges on sequences
from PUBLIC, anon, authenticated;

commit;