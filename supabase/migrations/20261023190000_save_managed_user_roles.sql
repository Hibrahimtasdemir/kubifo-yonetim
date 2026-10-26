-- Server-only atomic multi-role save; only service_role can execute.
create or replace function public.save_managed_user_roles(
  p_user_id uuid, p_full_name text, p_primary_role public.app_user_role,
  p_roles public.app_user_role[], p_teacher_id uuid, p_guardian_id uuid,
  p_is_active boolean
) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_roles public.app_user_role[];
  v_role public.app_user_role;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  select array_agg(distinct r) into v_roles from unnest(p_roles) as r;
  if v_roles is null or 'pending'::public.app_user_role = any(v_roles)
    or not p_primary_role = any(v_roles) then
    raise exception 'Invalid role selection';
  end if;
  if p_full_name is null or btrim(p_full_name) = '' then
    raise exception 'Full name required';
  end if;
  if 'teacher'::public.app_user_role = any(v_roles) then
    if p_teacher_id is null or not exists (select 1 from public.teachers where id = p_teacher_id and is_active) then
      raise exception 'Active teacher link required';
    end if;
    if exists (select 1 from public.user_profiles where teacher_id=p_teacher_id and id<>p_user_id) then
      raise exception 'Teacher link already assigned';
    end if;
  end if;
  if 'guardian'::public.app_user_role = any(v_roles) then
    if p_guardian_id is null or not exists (select 1 from public.guardians where id = p_guardian_id) then
      raise exception 'Guardian link required';
    end if;
    if exists (select 1 from public.user_profiles where guardian_id=p_guardian_id and id<>p_user_id) then
      raise exception 'Guardian link already assigned';
    end if;
  end if;
  update public.user_profiles set full_name=p_full_name, role=p_primary_role,
    teacher_id = case when 'teacher'::public.app_user_role = any(v_roles) then p_teacher_id else null end,
    guardian_id = case when 'guardian'::public.app_user_role = any(v_roles) then p_guardian_id else null end,
    is_active=p_is_active where id=p_user_id;
  if not found then raise exception 'Profile not found'; end if;
  delete from public.user_roles where user_id=p_user_id;
  insert into public.user_roles(user_id,role) select p_user_id, unnest(v_roles);
end; $$;
revoke all on function public.save_managed_user_roles(uuid,text,public.app_user_role,public.app_user_role[],uuid,uuid,boolean) from public, anon, authenticated;
grant execute on function public.save_managed_user_roles(uuid,text,public.app_user_role,public.app_user_role[],uuid,uuid,boolean) to service_role;
