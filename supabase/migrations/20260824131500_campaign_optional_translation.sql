-- KUBIFO APP
-- Campaign creation: optional second language content

create or replace function public.create_student_family_campaign(
  p_category text,
  p_status text,
  p_starts_on date,
  p_ends_on date,
  p_created_by_user_id uuid,
  p_contents jsonb,
  p_targets jsonb,
  p_tasks jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_campaign_id uuid;
  v_task jsonb;
  v_task_id uuid;
begin
  insert into public.student_family_campaigns (
    category,
    status,
    starts_on,
    ends_on,
    published_at,
    created_by_user_id,
    updated_by_user_id
  )
  values (
    p_category,
    p_status,
    p_starts_on,
    p_ends_on,
    case when p_status = 'published' then now() else null end,
    p_created_by_user_id,
    p_created_by_user_id
  )
  returning id into v_campaign_id;

  insert into public.student_family_campaign_contents (
    campaign_id,
    locale,
    title,
    description
  )
  select
    v_campaign_id,
    x.locale,
    x.title,
    nullif(x.description, '')
  from jsonb_to_recordset(p_contents) as x(
    locale text,
    title text,
    description text
  )
  where nullif(trim(x.title), '') is not null;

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
      v_campaign_id,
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

  insert into public.student_family_campaign_targets (
    campaign_id,
    target_type,
    class_id
  )
  select
    v_campaign_id,
    x.target_type,
    x.class_id
  from jsonb_to_recordset(p_targets) as x(
    target_type text,
    class_id uuid
  );

  return v_campaign_id;
end;
$$;

revoke all on function public.create_student_family_campaign(
  text,
  text,
  date,
  date,
  uuid,
  jsonb,
  jsonb,
  jsonb
) from public, anon, authenticated;

grant execute on function public.create_student_family_campaign(
  text,
  text,
  date,
  date,
  uuid,
  jsonb,
  jsonb,
  jsonb
) to service_role;