-- Announcement lifecycle RPCs.
-- Atomic updates and state changes. Service role only.

create or replace function public.update_announcement(
  p_announcement_id uuid,
  p_priority text,
  p_publish_at timestamptz,
  p_expires_at timestamptz,
  p_contents jsonb,
  p_targets jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status text;
  v_content_count integer;
  v_target_count integer;
begin
  select status
    into v_status
  from public.announcements
  where id = p_announcement_id
  for update;

  if v_status is null then
    raise exception 'announcement not found';
  end if;

  if v_status = 'archived' then
    raise exception 'archived announcement is read only';
  end if;

  if p_priority not in ('normal', 'important', 'urgent') then
    raise exception 'invalid announcement priority';
  end if;

  if p_expires_at is not null
     and p_publish_at is not null
     and p_expires_at <= p_publish_at then
    raise exception 'invalid announcement publish window';
  end if;

  if jsonb_typeof(p_contents) <> 'array'
     or jsonb_typeof(p_targets) <> 'array' then
    raise exception 'invalid announcement payload';
  end if;

  v_content_count := jsonb_array_length(p_contents);
  v_target_count := jsonb_array_length(p_targets);

  if v_content_count < 1 or v_content_count > 2 then
    raise exception 'announcement must have one or two localized contents';
  end if;

  if v_target_count < 1 or v_target_count > 100 then
    raise exception 'announcement must have at least one target';
  end if;

  update public.announcements
  set
    priority = p_priority,
    publish_at = p_publish_at,
    expires_at = p_expires_at
  where id = p_announcement_id;

  delete from public.announcement_contents
  where announcement_id = p_announcement_id;

  insert into public.announcement_contents (
    announcement_id,
    locale,
    title,
    body
  )
  select
    p_announcement_id,
    content.locale,
    content.title,
    content.body
  from jsonb_to_recordset(p_contents) as content(
    locale text,
    title text,
    body text
  );

  delete from public.announcement_targets
  where announcement_id = p_announcement_id;

  insert into public.announcement_targets (
    announcement_id,
    audience,
    class_id
  )
  select
    p_announcement_id,
    target.audience,
    target.class_id
  from jsonb_to_recordset(p_targets) as target(
    audience text,
    class_id uuid
  );
end;
$$;

create or replace function public.publish_announcement(
  p_announcement_id uuid,
  p_actor_user_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status text;
  v_publish_at timestamptz;
  v_expires_at timestamptz;
begin
  select status, publish_at, expires_at
    into v_status, v_publish_at, v_expires_at
  from public.announcements
  where id = p_announcement_id
  for update;

  if v_status is null then
    raise exception 'announcement not found';
  end if;

  if v_status <> 'draft' then
    raise exception 'only draft announcement can be published';
  end if;

  if not exists (
    select 1
    from public.announcement_contents
    where announcement_id = p_announcement_id
  ) then
    raise exception 'announcement content required';
  end if;

  if not exists (
    select 1
    from public.announcement_targets
    where announcement_id = p_announcement_id
  ) then
    raise exception 'announcement target required';
  end if;

  v_publish_at := coalesce(v_publish_at, now());

  if v_expires_at is not null and v_expires_at <= v_publish_at then
    raise exception 'invalid announcement publish window';
  end if;

  update public.announcements
  set
    status = 'published',
    publish_at = v_publish_at,
    published_at = now(),
    published_by_user_id = p_actor_user_id,
    archived_at = null
  where id = p_announcement_id;
end;
$$;

create or replace function public.archive_announcement(
  p_announcement_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status text;
begin
  select status
    into v_status
  from public.announcements
  where id = p_announcement_id
  for update;

  if v_status is null then
    raise exception 'announcement not found';
  end if;

  if v_status = 'archived' then
    raise exception 'announcement already archived';
  end if;

  update public.announcements
  set
    status = 'archived',
    archived_at = now()
  where id = p_announcement_id;
end;
$$;

create or replace function public.restore_announcement_to_draft(
  p_announcement_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status text;
begin
  select status
    into v_status
  from public.announcements
  where id = p_announcement_id
  for update;

  if v_status is null then
    raise exception 'announcement not found';
  end if;

  if v_status <> 'archived' then
    raise exception 'only archived announcement can be restored';
  end if;

  update public.announcements
  set
    status = 'draft',
    publish_at = null,
    expires_at = null,
    published_at = null,
    published_by_user_id = null,
    archived_at = null
  where id = p_announcement_id;
end;
$$;

revoke all on function public.update_announcement(
  uuid, text, timestamptz, timestamptz, jsonb, jsonb
) from public, anon, authenticated;

revoke all on function public.publish_announcement(
  uuid, uuid
) from public, anon, authenticated;

revoke all on function public.archive_announcement(
  uuid
) from public, anon, authenticated;

revoke all on function public.restore_announcement_to_draft(
  uuid
) from public, anon, authenticated;

grant execute on function public.update_announcement(
  uuid, text, timestamptz, timestamptz, jsonb, jsonb
) to service_role;

grant execute on function public.publish_announcement(
  uuid, uuid
) to service_role;

grant execute on function public.archive_announcement(
  uuid
) to service_role;

grant execute on function public.restore_announcement_to_draft(
  uuid
) to service_role;