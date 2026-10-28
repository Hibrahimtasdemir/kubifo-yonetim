-- Paket 4B-3A: student submission and guardian review; server-only RPC.
-- This migration DOES NOT expose any client-side table access.
-- The authenticated Next.js server must supply user id from its verified session,
-- never from the browser input. Explicit authorization is also checked here.

create or replace function public.submit_student_learning_diary(
  p_user_id uuid, p_diary_week_id uuid
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status text;
  v_student_id uuid;
begin
  if p_user_id is null or p_diary_week_id is null then
    raise exception 'invalid_diary_request';
  end if;

  select w.student_id, w.status into v_student_id, v_status
  from public.learning_diary_weeks w
  where w.id = p_diary_week_id
  for update;

  if v_student_id is null or not exists (
    select 1 from public.student_accounts sa
    join public.students s on s.id = sa.student_id and s.is_active = true
    join public.user_profiles up on up.id = sa.user_id and up.is_active = true
    join public.user_roles ur on ur.user_id = sa.user_id
      and ur.role = 'student'::public.app_user_role
    where sa.student_id = v_student_id and sa.user_id = p_user_id
  ) then
    raise exception 'student_account_not_authorized';
  end if;

  if v_status not in ('draft','changes_requested') then
    raise exception 'diary_not_submittable';
  end if;

  if not exists (
    select 1 from public.student_guardians sg
    join public.user_profiles up on up.guardian_id = sg.guardian_id and up.is_active = true
    join public.user_roles ur on ur.user_id = up.id
      and ur.role = 'guardian'::public.app_user_role
    where sg.student_id = v_student_id
  ) then
    raise exception 'no_active_guardian_account';
  end if;

  update public.learning_diary_weeks
     set status = 'submitted', submitted_at = now(),
         parent_note = null, parent_approved_at = null,
         parent_approved_by = null, updated_at = now()
   where id = p_diary_week_id;

  insert into public.learning_diary_events
    (diary_week_id, actor_user_id, action, from_status, to_status)
  values (p_diary_week_id, p_user_id, 'submitted', v_status, 'submitted');

  return 'submitted';
end;
$$;

create or replace function public.review_student_learning_diary_as_guardian(
  p_user_id uuid, p_diary_week_id uuid,
  p_decision text, p_parent_note text default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student_id uuid;
  v_status text;
  v_new_status text;
begin
  if p_user_id is null or p_diary_week_id is null
     or p_decision is null or p_decision not in ('approve','request_changes') then
    raise exception 'invalid_guardian_review';
  end if;

  if p_parent_note is not null and char_length(p_parent_note) > 4000 then
    raise exception 'parent_note_too_long';
  end if;
  if p_decision = 'request_changes' and nullif(btrim(coalesce(p_parent_note,'')), '') is null then
    raise exception 'reason_required_for_changes';
  end if;

  select w.student_id, w.status into v_student_id, v_status
  from public.learning_diary_weeks w
  where w.id = p_diary_week_id
  for update;

  if v_student_id is null or not exists (
    select 1 from public.user_profiles up
    join public.user_roles ur on ur.user_id = up.id
      and ur.role = 'guardian'::public.app_user_role
    join public.student_guardians sg on sg.guardian_id = up.guardian_id
    join public.students s on s.id = sg.student_id and s.is_active = true
    where up.id = p_user_id and up.is_active = true
      and sg.student_id = v_student_id
  ) then
    raise exception 'guardian_not_authorized';
  end if;

  if v_status <> 'submitted' then
    raise exception 'diary_not_awaiting_guardian';
  end if;

  v_new_status := case when p_decision = 'approve'
    then 'parent_approved' else 'changes_requested' end;

  update public.learning_diary_weeks
     set status = v_new_status,
         parent_note = nullif(btrim(p_parent_note), ''),
         parent_approved_at = case when p_decision = 'approve' then now() else null end,
         parent_approved_by = case when p_decision = 'approve' then p_user_id else null end,
         updated_at = now()
   where id = p_diary_week_id;

  insert into public.learning_diary_events
    (diary_week_id, actor_user_id, action, from_status, to_status, note)
  values (p_diary_week_id, p_user_id, v_new_status,
          'submitted', v_new_status, nullif(btrim(p_parent_note), ''));

  return v_new_status;
end;
$$;

-- Postgres defaults EXECUTE to PUBLIC; revoke explicitly and expose only to server.
revoke all on function public.submit_student_learning_diary(uuid,uuid)
  from public, anon, authenticated;
grant execute on function public.submit_student_learning_diary(uuid,uuid)
  to service_role;

revoke all on function public.review_student_learning_diary_as_guardian(uuid,uuid,text,text)
  from public, anon, authenticated;
grant execute on function public.review_student_learning_diary_as_guardian(uuid,uuid,text,text)
  to service_role;
