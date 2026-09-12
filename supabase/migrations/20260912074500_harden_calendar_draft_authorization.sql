-- Harden calendar draft updates against horizontal authorization bypasses.
--
-- The application already limits teacher calendar management to assigned
-- classes, but update_calendar_event_draft previously trusted the caller's
-- replacement targets. A teacher who learned another draft event UUID could
-- therefore attempt to retarget that draft to one of their own classes.
--
-- Keep the service_role-only execution model and enforce the same object-level
-- authorization inside the atomic RPC as defense in depth.

begin;

create or replace function public.update_calendar_event_draft(
  p_event_id uuid,
  p_scope text,
  p_category text,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_is_all_day boolean,
  p_location text,
  p_updated_by_user_id uuid,
  p_contents jsonb,
  p_targets jsonb
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing_scope text;
  v_user_role text;
  v_teacher_id uuid;
begin
  select event.scope
  into v_existing_scope
  from public.calendar_events event
  where event.id = p_event_id
    and event.status = 'draft'
  for update;

  if not found then
    return false;
  end if;

  if p_scope not in ('association', 'class') then
    raise exception 'invalid_scope';
  end if;

  if p_category not in (
    'general',
    'meeting',
    'trip',
    'special_program',
    'assessment',
    'class_activity',
    'deadline',
    'custom'
  ) then
    raise exception 'invalid_category';
  end if;

  if p_ends_at < p_starts_at then
    raise exception 'invalid_date_range';
  end if;

  if jsonb_typeof(p_contents) <> 'array'
    or jsonb_array_length(p_contents) = 0 then
    raise exception 'content_required';
  end if;

  if jsonb_typeof(p_targets) <> 'array'
    or jsonb_array_length(p_targets) = 0 then
    raise exception 'target_required';
  end if;

  if p_scope = 'class' and exists (
    select 1
    from jsonb_array_elements(p_targets) target
    where target->>'target_type' <> 'class'
  ) then
    raise exception 'class_scope_requires_class_targets';
  end if;

  select
    profile.role::text,
    profile.teacher_id
  into
    v_user_role,
    v_teacher_id
  from public.user_profiles profile
  where profile.id = p_updated_by_user_id
    and profile.is_active = true;

  if not found then
    raise exception 'calendar_event_forbidden';
  end if;

  if v_user_role = 'admin' then
    null;
  elsif v_user_role = 'teacher' and v_teacher_id is not null then
    -- A teacher may only edit an existing class-scoped draft whose complete
    -- current audience is already within the teacher's active assignments.
    if v_existing_scope <> 'class' then
      raise exception 'calendar_event_forbidden';
    end if;

    if not exists (
      select 1
      from public.calendar_event_targets current_target
      where current_target.event_id = p_event_id
        and current_target.target_type = 'class'
        and current_target.class_id is not null
    ) then
      raise exception 'calendar_event_forbidden';
    end if;

    if exists (
      select 1
      from public.calendar_event_targets current_target
      where current_target.event_id = p_event_id
        and (
          current_target.target_type <> 'class'
          or current_target.class_id is null
          or not exists (
            select 1
            from public.class_teacher_assignments assignment
            where assignment.teacher_id = v_teacher_id
              and assignment.class_id = current_target.class_id
              and assignment.is_active = true
          )
        )
    ) then
      raise exception 'calendar_event_forbidden';
    end if;

    -- A teacher also cannot use the update to broaden/replace the audience
    -- with an association target or with an unassigned/inactive class.
    if p_scope <> 'class' then
      raise exception 'calendar_event_forbidden';
    end if;

    if exists (
      select 1
      from jsonb_array_elements(p_targets) target
      left join public.classes class_row
        on class_row.id = case
          when nullif(target->>'class_id', '') is null then null
          else (target->>'class_id')::uuid
        end
      where target->>'target_type' <> 'class'
        or nullif(target->>'class_id', '') is null
        or class_row.id is null
        or class_row.is_active <> true
        or not exists (
          select 1
          from public.class_teacher_assignments assignment
          where assignment.teacher_id = v_teacher_id
            and assignment.class_id = class_row.id
            and assignment.is_active = true
        )
    ) then
      raise exception 'calendar_event_forbidden';
    end if;
  else
    raise exception 'calendar_event_forbidden';
  end if;

  update public.calendar_events
  set
    scope = p_scope,
    category = p_category,
    starts_at = p_starts_at,
    ends_at = p_ends_at,
    is_all_day = coalesce(p_is_all_day, false),
    location = nullif(trim(p_location), ''),
    updated_by_user_id = p_updated_by_user_id,
    updated_at = now()
  where id = p_event_id;

  delete from public.calendar_event_contents
  where event_id = p_event_id;

  delete from public.calendar_event_targets
  where event_id = p_event_id;

  insert into public.calendar_event_contents (
    event_id,
    locale,
    title,
    description
  )
  select
    p_event_id,
    item->>'locale',
    trim(item->>'title'),
    nullif(trim(coalesce(item->>'description', '')), '')
  from jsonb_array_elements(p_contents) item;

  insert into public.calendar_event_targets (
    event_id,
    target_type,
    class_id
  )
  select
    p_event_id,
    item->>'target_type',
    case
      when item->>'class_id' is null or item->>'class_id' = '' then null
      else (item->>'class_id')::uuid
    end
  from jsonb_array_elements(p_targets) item;

  return true;
end;
$$;

alter function public.update_calendar_event_draft(
  uuid,
  text,
  text,
  timestamptz,
  timestamptz,
  boolean,
  text,
  uuid,
  jsonb,
  jsonb
)
owner to postgres;

revoke execute
on function public.update_calendar_event_draft(
  uuid,
  text,
  text,
  timestamptz,
  timestamptz,
  boolean,
  text,
  uuid,
  jsonb,
  jsonb
)
from public, anon, authenticated;

grant execute
on function public.update_calendar_event_draft(
  uuid,
  text,
  text,
  timestamptz,
  timestamptz,
  boolean,
  text,
  uuid,
  jsonb,
  jsonb
)
to service_role;

commit;
