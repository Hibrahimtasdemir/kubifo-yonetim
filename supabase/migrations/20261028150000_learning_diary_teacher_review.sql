-- 4B-3C: server-only teacher educational review. No client grants.
create or replace function public.review_student_learning_diary_as_teacher(
  p_user_id uuid, p_diary_week_id uuid, p_teacher_note text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student_id uuid;
  v_year_id uuid;
  v_status text;
begin
  if p_user_id is null or p_diary_week_id is null
     or nullif(btrim(coalesce(p_teacher_note, '')), '') is null
     or char_length(p_teacher_note) > 4000 then
    raise exception 'invalid_teacher_review';
  end if;

  select w.student_id, w.academic_year_id, w.status
    into v_student_id, v_year_id, v_status
  from public.learning_diary_weeks w where w.id = p_diary_week_id
  for update;

  if v_student_id is null or not exists (
    select 1
    from public.user_profiles up
    join public.user_roles ur on ur.user_id = up.id
      and ur.role = 'teacher'::public.app_user_role
    join public.teachers t on t.id = up.teacher_id and t.is_active = true
    join public.class_teacher_assignments cta on cta.teacher_id = t.id and cta.is_active = true
    join public.classes c on c.id = cta.class_id and c.is_active = true
    join public.enrollments e on e.class_id = c.id and e.is_active = true
    join public.students s on s.id = e.student_id and s.is_active = true
    join public.academic_years ay on ay.id = v_year_id and ay.status = 'active'
    where up.id = p_user_id and up.is_active = true and e.student_id = v_student_id
  ) then
    raise exception 'teacher_not_authorized';
  end if;

  if v_status <> 'parent_approved' then
    raise exception 'diary_not_parent_approved';
  end if;

  update public.learning_diary_weeks
  set status = 'teacher_reviewed',
      teacher_note = btrim(p_teacher_note),
      teacher_reviewed_at = now(),
      teacher_reviewed_by = p_user_id,
      updated_at = now()
  where id = p_diary_week_id;

  insert into public.learning_diary_events
    (diary_week_id, actor_user_id, action, from_status, to_status, note)
  values (p_diary_week_id, p_user_id, 'teacher_reviewed', 'parent_approved',
          'teacher_reviewed', btrim(p_teacher_note));

  return 'teacher_reviewed';
end;
$$;

revoke all on function public.review_student_learning_diary_as_teacher(uuid,uuid,text)
 from public, anon, authenticated;
grant execute on function public.review_student_learning_diary_as_teacher(uuid,uuid,text)
 to service_role;
