-- Atomic announcement creation helper.
-- Only service_role may call this function. All inserts happen in one transaction.

create or replace function public.create_announcement(
  p_status text,
  p_priority text,
  p_publish_at timestamptz,
  p_expires_at timestamptz,
  p_created_by_user_id uuid,
  p_contents jsonb,
  p_targets jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_announcement_id uuid;
  v_content_count integer;
  v_target_count integer;
begin
  if p_status not in ('draft', 'published') then
    raise exception 'invalid announcement status';
  end if;

  if p_priority not in ('normal', 'important', 'urgent') then
    raise exception 'invalid announcement priority';
  end if;

  if p_expires_at is not null
     and p_publish_at is not null
     and p_expires_at <= p_publish_at then
    raise exception 'invalid announcement publish window';
  end if;

  if jsonb_typeof(p_contents) <> 'array' then
    raise exception 'announcement contents must be an array';
  end if;

  if jsonb_typeof(p_targets) <> 'array' then
    raise exception 'announcement targets must be an array';
  end if;

  v_content_count := jsonb_array_length(p_contents);
  v_target_count := jsonb_array_length(p_targets);

  if v_content_count < 1 or v_content_count > 2 then
    raise exception 'announcement must have one or two localized contents';
  end if;

  if v_target_count < 1 or v_target_count > 100 then
    raise exception 'announcement must have at least one target';
  end if;

  insert into public.announcements (
    status,
    priority,
    publish_at,
    expires_at,
    created_by_user_id,
    published_by_user_id,
    published_at
  )
  values (
    p_status,
    p_priority,
    p_publish_at,
    p_expires_at,
    p_created_by_user_id,
    case when p_status = 'published' then p_created_by_user_id else null end,
    case when p_status = 'published' then now() else null end
  )
  returning id into v_announcement_id;

  insert into public.announcement_contents (
    announcement_id,
    locale,
    title,
    body
  )
  select
    v_announcement_id,
    content.locale,
    content.title,
    content.body
  from jsonb_to_recordset(p_contents) as content(
    locale text,
    title text,
    body text
  );

  insert into public.announcement_targets (
    announcement_id,
    audience,
    class_id
  )
  select
    v_announcement_id,
    target.audience,
    target.class_id
  from jsonb_to_recordset(p_targets) as target(
    audience text,
    class_id uuid
  );

  return v_announcement_id;
end;
$$;

revoke all on function public.create_announcement(
  text, text, timestamptz, timestamptz, uuid, jsonb, jsonb
) from public, anon, authenticated;

grant execute on function public.create_announcement(
  text, text, timestamptz, timestamptz, uuid, jsonb, jsonb
) to service_role;