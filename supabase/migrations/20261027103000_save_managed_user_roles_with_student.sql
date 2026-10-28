-- KUBIFO Paket 4A-2B-1: atomic role and student-account linkage.
-- Apply to STAGING only after 20261026223000_add_student_account_foundation.sql.
-- No existing users, students or account mappings are modified by this migration.
-- A failed role/link validation rolls back the entire operation.

create or replace function public.save_managed_user_roles_with_student(
  p_user_id uuid,
  p_full_name text,
  p_primary_role public.app_user_role,
  p_roles public.app_user_role[],
  p_teacher_id uuid,
  p_guardian_id uuid,
  p_student_id uuid,
  p_is_active boolean
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_has_student boolean;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'Forbidden' using errcode = '42501';
  end if;

  if p_roles is null then
    raise exception 'Roles required';
  end if;

  v_has_student := 'student'::public.app_user_role = any(p_roles);

  if v_has_student then
    if p_student_id is null then
      raise exception 'Student account link required';
    end if;
    if not exists (
      select 1 from public.students
      where id = p_student_id and is_active = true
    ) then
      raise exception 'Active student required';
    end if;
  elsif p_student_id is not null then
    raise exception 'Student link requires student role';
  end if;

  -- Existing server-only RPC validates primary/secondary roles,
  -- teacher/guardian links and updates user_profiles + user_roles.
  perform public.save_managed_user_roles(
    p_user_id, p_full_name, p_primary_role,
    p_roles, p_teacher_id, p_guardian_id, p_is_active
  );

  if v_has_student then
    -- One account per student / one student per account are enforced by
    -- student_accounts unique constraints. Constraint failure rolls back
    -- changes performed by save_managed_user_roles as well.
    insert into public.student_accounts (user_id, student_id)
    values (p_user_id, p_student_id)
    on conflict (user_id) do update
      set student_id = excluded.student_id;
  else
    -- Removing the student role also removes the mapping atomically.
    delete from public.student_accounts where user_id = p_user_id;
  end if;
end;
$$;

revoke all on function public.save_managed_user_roles_with_student(
  uuid,text,public.app_user_role,public.app_user_role[],uuid,uuid,uuid,boolean
) from public, anon, authenticated;

grant execute on function public.save_managed_user_roles_with_student(
  uuid,text,public.app_user_role,public.app_user_role[],uuid,uuid,uuid,boolean
) to service_role;

comment on function public.save_managed_user_roles_with_student(
  uuid,text,public.app_user_role,public.app_user_role[],uuid,uuid,uuid,boolean
) is 'Server-only atomic user roles + student account link update; failure rolls back both.';
