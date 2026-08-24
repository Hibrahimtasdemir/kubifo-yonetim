-- KUBIFO APP
-- Student & Family Campaigns V2: draft editing + controlled lifecycle

alter table public.student_family_campaigns
  add column if not exists completed_at timestamptz,
  add column if not exists archived_at timestamptz;

create or replace function public.update_student_family_campaign_draft(
  p_campaign_id uuid,
  p_category text,
  p_starts_on date,
  p_ends_on date,
  p_updated_by_user_id uuid,
  p_contents jsonb,
  p_targets jsonb,
  p_tasks jsonb
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_task jsonb;
  v_task_id uuid;
begin
  perform 1
  from public.student_family_campaigns
  where id = p_campaign_id
    and status = 'draft'
  for update;

  if not found then
    return false;
  end if;

  update public.student_family_campaigns
  set
    category = p_category,
    starts_on = p_starts_on,
    ends_on = p_ends_on,
    updated_by_user_id = p_updated_by_user_id,
    updated_at = now()
  where id = p_campaign_id;

  delete from public.student_family_campaign_contents
  where campaign_id = p_campaign_id;

  delete from public.student_family_campaign_targets
  where campaign_id = p_campaign_id;

  -- Draft campaigns must not contain progress. Deleting tasks also removes
  -- any accidental draft progress through the existing FK cascade.
  delete from public.student_family_campaign_tasks
  where campaign_id = p_campaign_id;

  insert into public.student_family_campaign_contents (
    campaign_id,
    locale,
    title,
    description
  )
  select
    p_campaign_id,
    x.locale,
    x.title,
    nullif(x.description, '')
  from jsonb_to_recordset(p_contents) as x(
    locale text,
    title text,
    description text
  )
  where nullif(trim(x.title), '') is not null;

  insert into public.student_family_campaign_targets (
    campaign_id,
    target_type,
    class_id
  )
  select
    p_campaign_id,
    x.target_type,
    x.class_id
  from jsonb_to_recordset(p_targets) as x(
    target_type text,
    class_id uuid
  );

  for v_task in
    select value
    from jsonb_array_elements(p_tasks)
  loop
    insert into public.student_family_campaign_tasks (
      campaign_id,
      position,
      task_type,
      target_value,
      unit_tr,
      unit_de
    )
    values (
      p_campaign_id,
      (v_task->>'position')::integer,
      v_task->>'taskType',
      case
        when v_task->>'taskType' = 'counter'
          then (v_task->>'targetValue')::integer
        else null
      end,
      nullif(v_task->>'unitTr', ''),
      nullif(v_task->>'unitDe', '')
    )
    returning id into v_task_id;

    if nullif(trim(v_task->>'titleTr'), '') is not null then
      insert into public.student_family_campaign_task_contents (
        task_id,
        locale,
        title,
        description
      )
      values (
        v_task_id,
        'tr',
        v_task->>'titleTr',
        nullif(v_task->>'descriptionTr', '')
      );
    end if;

    if nullif(trim(v_task->>'titleDe'), '') is not null then
      insert into public.student_family_campaign_task_contents (
        task_id,
        locale,
        title,
        description
      )
      values (
        v_task_id,
        'de',
        v_task->>'titleDe',
        nullif(v_task->>'descriptionDe', '')
      );
    end if;
  end loop;

  return true;
end;
$$;

revoke all on function public.update_student_family_campaign_draft(
  uuid,
  text,
  date,
  date,
  uuid,
  jsonb,
  jsonb,
  jsonb
) from public, anon, authenticated;

grant execute on function public.update_student_family_campaign_draft(
  uuid,
  text,
  date,
  date,
  uuid,
  jsonb,
  jsonb,
  jsonb
) to service_role;

create or replace function public.transition_student_family_campaign_status(
  p_campaign_id uuid,
  p_expected_status text,
  p_new_status text,
  p_updated_by_user_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if not (
    (p_expected_status = 'draft' and p_new_status = 'published')
    or
    (p_expected_status = 'published' and p_new_status = 'completed')
    or
    (p_expected_status = 'completed' and p_new_status = 'archived')
  ) then
    return false;
  end if;

  update public.student_family_campaigns
  set
    status = p_new_status,
    published_at = case
      when p_new_status = 'published' then coalesce(published_at, now())
      else published_at
    end,
    completed_at = case
      when p_new_status = 'completed' then now()
      else completed_at
    end,
    archived_at = case
      when p_new_status = 'archived' then now()
      else archived_at
    end,
    updated_by_user_id = p_updated_by_user_id,
    updated_at = now()
  where id = p_campaign_id
    and status = p_expected_status;

  return found;
end;
$$;

revoke all on function public.transition_student_family_campaign_status(
  uuid,
  text,
  text,
  uuid
) from public, anon, authenticated;

grant execute on function public.transition_student_family_campaign_status(
  uuid,
  text,
  text,
  uuid
) to service_role;