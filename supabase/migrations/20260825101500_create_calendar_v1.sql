create table if not exists public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  scope text not null check (scope in ('association', 'class')),
  category text not null check (category in ('general','meeting','trip','special_program','assessment','class_activity','deadline','custom')),
  status text not null default 'draft' check (status in ('draft','published','cancelled')),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  is_all_day boolean not null default false,
  location text null,
  created_by_user_id uuid not null references public.user_profiles(id),
  updated_by_user_id uuid null references public.user_profiles(id),
  published_at timestamptz null,
  cancelled_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint calendar_events_date_order check (ends_at >= starts_at)
);

create table if not exists public.calendar_event_contents (
  event_id uuid not null references public.calendar_events(id) on delete cascade,
  locale text not null check (locale in ('tr','de')),
  title text not null check (char_length(title) between 2 and 250),
  description text null check (description is null or char_length(description) <= 5000),
  primary key (event_id, locale)
);

create table if not exists public.calendar_event_targets (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.calendar_events(id) on delete cascade,
  target_type text not null check (target_type in ('all','teachers','guardians','class')),
  class_id uuid null references public.classes(id),
  created_at timestamptz not null default now(),
  constraint calendar_event_targets_shape check (
    (target_type = 'class' and class_id is not null)
    or (target_type <> 'class' and class_id is null)
  )
);

create unique index if not exists calendar_event_targets_unique
  on public.calendar_event_targets (
    event_id,
    target_type,
    coalesce(class_id, '00000000-0000-0000-0000-000000000000'::uuid)
  );

create index if not exists calendar_events_status_dates_idx on public.calendar_events(status, starts_at, ends_at);
create index if not exists calendar_events_scope_idx on public.calendar_events(scope);
create index if not exists calendar_event_targets_event_idx on public.calendar_event_targets(event_id);
create index if not exists calendar_event_targets_class_idx on public.calendar_event_targets(class_id) where class_id is not null;

alter table public.calendar_events enable row level security;
alter table public.calendar_event_contents enable row level security;
alter table public.calendar_event_targets enable row level security;

revoke all on public.calendar_events from anon, authenticated;
revoke all on public.calendar_event_contents from anon, authenticated;
revoke all on public.calendar_event_targets from anon, authenticated;

grant all on public.calendar_events to service_role;
grant all on public.calendar_event_contents to service_role;
grant all on public.calendar_event_targets to service_role;

create or replace function public.create_calendar_event(
  p_scope text,
  p_category text,
  p_status text,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_is_all_day boolean,
  p_location text,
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
  v_event_id uuid;
  v_content jsonb;
  v_target jsonb;
begin
  if p_scope not in ('association', 'class') then raise exception 'invalid_scope'; end if;
  if p_category not in ('general','meeting','trip','special_program','assessment','class_activity','deadline','custom') then raise exception 'invalid_category'; end if;
  if p_status not in ('draft','published') then raise exception 'invalid_status'; end if;
  if p_ends_at < p_starts_at then raise exception 'invalid_date_range'; end if;
  if jsonb_typeof(p_contents) <> 'array' or jsonb_array_length(p_contents) = 0 then raise exception 'content_required'; end if;
  if jsonb_typeof(p_targets) <> 'array' or jsonb_array_length(p_targets) = 0 then raise exception 'target_required'; end if;
  if p_scope = 'class' and exists (
    select 1 from jsonb_array_elements(p_targets) target where target->>'target_type' <> 'class'
  ) then raise exception 'class_scope_requires_class_targets'; end if;

  insert into public.calendar_events (
    scope, category, status, starts_at, ends_at, is_all_day, location,
    created_by_user_id, updated_by_user_id, published_at
  ) values (
    p_scope, p_category, p_status, p_starts_at, p_ends_at, coalesce(p_is_all_day,false),
    nullif(trim(p_location),''), p_created_by_user_id, p_created_by_user_id,
    case when p_status = 'published' then now() else null end
  ) returning id into v_event_id;

  for v_content in select value from jsonb_array_elements(p_contents) loop
    insert into public.calendar_event_contents (event_id, locale, title, description)
    values (
      v_event_id,
      v_content->>'locale',
      trim(v_content->>'title'),
      nullif(trim(coalesce(v_content->>'description','')), '')
    );
  end loop;

  for v_target in select value from jsonb_array_elements(p_targets) loop
    insert into public.calendar_event_targets (event_id, target_type, class_id)
    values (
      v_event_id,
      v_target->>'target_type',
      case when v_target->>'class_id' is null or v_target->>'class_id' = '' then null else (v_target->>'class_id')::uuid end
    );
  end loop;

  return v_event_id;
end;
$$;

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
begin
  perform 1 from public.calendar_events where id = p_event_id and status = 'draft' for update;
  if not found then return false; end if;
  if p_scope not in ('association','class') then raise exception 'invalid_scope'; end if;
  if p_ends_at < p_starts_at then raise exception 'invalid_date_range'; end if;
  if p_scope = 'class' and exists (
    select 1 from jsonb_array_elements(p_targets) target where target->>'target_type' <> 'class'
  ) then raise exception 'class_scope_requires_class_targets'; end if;

  update public.calendar_events set
    scope = p_scope,
    category = p_category,
    starts_at = p_starts_at,
    ends_at = p_ends_at,
    is_all_day = coalesce(p_is_all_day,false),
    location = nullif(trim(p_location),''),
    updated_by_user_id = p_updated_by_user_id,
    updated_at = now()
  where id = p_event_id;

  delete from public.calendar_event_contents where event_id = p_event_id;
  delete from public.calendar_event_targets where event_id = p_event_id;

  insert into public.calendar_event_contents (event_id, locale, title, description)
  select p_event_id, item->>'locale', trim(item->>'title'), nullif(trim(coalesce(item->>'description','')), '')
  from jsonb_array_elements(p_contents) item;

  insert into public.calendar_event_targets (event_id, target_type, class_id)
  select p_event_id, item->>'target_type',
    case when item->>'class_id' is null or item->>'class_id' = '' then null else (item->>'class_id')::uuid end
  from jsonb_array_elements(p_targets) item;

  return true;
end;
$$;

create or replace function public.transition_calendar_event_status(
  p_event_id uuid,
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
    or (p_expected_status = 'published' and p_new_status = 'cancelled')
  ) then raise exception 'invalid_transition'; end if;

  update public.calendar_events set
    status = p_new_status,
    published_at = case when p_new_status = 'published' then now() else published_at end,
    cancelled_at = case when p_new_status = 'cancelled' then now() else cancelled_at end,
    updated_by_user_id = p_updated_by_user_id,
    updated_at = now()
  where id = p_event_id and status = p_expected_status;

  return found;
end;
$$;

revoke all on function public.create_calendar_event(text,text,text,timestamptz,timestamptz,boolean,text,uuid,jsonb,jsonb) from public, anon, authenticated;
revoke all on function public.update_calendar_event_draft(uuid,text,text,timestamptz,timestamptz,boolean,text,uuid,jsonb,jsonb) from public, anon, authenticated;
revoke all on function public.transition_calendar_event_status(uuid,text,text,uuid) from public, anon, authenticated;

grant execute on function public.create_calendar_event(text,text,text,timestamptz,timestamptz,boolean,text,uuid,jsonb,jsonb) to service_role;
grant execute on function public.update_calendar_event_draft(uuid,text,text,timestamptz,timestamptz,boolean,text,uuid,jsonb,jsonb) to service_role;
grant execute on function public.transition_calendar_event_status(uuid,text,text,uuid) to service_role;