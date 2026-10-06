-- Returns published announcements whose scheduled publish time has arrived
-- and for which the announcement push event has not yet been claimed.
--
-- Service-role only. Used by the scheduled announcement push worker.

create or replace function public.get_due_announcement_push_ids(
  p_limit integer default 100
)
returns table (
  id uuid
)
language sql
security definer
set search_path = public
as $$
  select a.id
  from public.announcements a
  where
    a.status = 'published'
    and a.publish_at is not null
    and a.publish_at <= now()
    and (
      a.expires_at is null
      or a.expires_at > now()
    )
    and not exists (
      select 1
      from public.push_delivery_events e
      where
        e.event_type = 'announcement_published'
        and e.source_id = a.id
    )
  order by a.publish_at asc
  limit greatest(1, least(coalesce(p_limit, 100), 500));
$$;

revoke all on function public.get_due_announcement_push_ids(integer)
  from public, anon, authenticated;

grant execute on function public.get_due_announcement_push_ids(integer)
  to service_role;

comment on function public.get_due_announcement_push_ids(integer) is
  'Returns due, active announcements that have not yet claimed an announcement push delivery event.';