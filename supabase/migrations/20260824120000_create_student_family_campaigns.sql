-- KUBIFO APP
-- Student & Family Campaigns V1 foundation

create table if not exists public.student_family_campaigns (
  id uuid primary key default gen_random_uuid(),
  category text not null check (
    category in (
      'reading',
      'spiritual',
      'social_responsibility',
      'family',
      'values',
      'custom'
    )
  ),
  status text not null default 'draft' check (
    status in ('draft', 'published', 'completed', 'archived')
  ),
  starts_on date not null,
  ends_on date not null,
  published_at timestamptz,
  created_by_user_id uuid not null references auth.users(id),
  updated_by_user_id uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint student_family_campaigns_date_check
    check (ends_on >= starts_on)
);

create table if not exists public.student_family_campaign_contents (
  campaign_id uuid not null references public.student_family_campaigns(id) on delete cascade,
  locale text not null check (locale in ('tr', 'de')),
  title text not null check (char_length(title) between 2 and 250),
  description text,
  primary key (campaign_id, locale)
);

create table if not exists public.student_family_campaign_targets (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.student_family_campaigns(id) on delete cascade,
  target_type text not null check (target_type in ('all_students', 'class')),
  class_id uuid references public.classes(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint campaign_target_shape_check check (
    (target_type = 'all_students' and class_id is null)
    or
    (target_type = 'class' and class_id is not null)
  )
);

create unique index if not exists campaign_targets_all_students_unique
  on public.student_family_campaign_targets(campaign_id)
  where target_type = 'all_students';

create unique index if not exists campaign_targets_class_unique
  on public.student_family_campaign_targets(campaign_id, class_id)
  where target_type = 'class';

create table if not exists public.student_family_campaign_tasks (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.student_family_campaigns(id) on delete cascade,
  position integer not null check (position >= 1),
  task_type text not null default 'check' check (task_type in ('check', 'counter')),
  target_value integer,
  unit_tr text,
  unit_de text,
  created_at timestamptz not null default now(),
  constraint campaign_task_counter_check check (
    (task_type = 'check' and target_value is null)
    or
    (task_type = 'counter' and target_value is not null and target_value > 0)
  ),
  unique (campaign_id, position),
  unique (id, campaign_id)
);

create table if not exists public.student_family_campaign_task_contents (
  task_id uuid not null references public.student_family_campaign_tasks(id) on delete cascade,
  locale text not null check (locale in ('tr', 'de')),
  title text not null check (char_length(title) between 2 and 250),
  description text,
  primary key (task_id, locale)
);

create table if not exists public.student_family_campaign_task_progress (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.student_family_campaigns(id) on delete cascade,
  task_id uuid not null,
  student_id uuid not null references public.students(id) on delete cascade,
  current_value integer not null default 0 check (current_value >= 0),
  completed_at timestamptz,
  updated_by_user_id uuid not null references auth.users(id),
  updated_at timestamptz not null default now(),
  unique (task_id, student_id),
  constraint campaign_progress_task_campaign_fk
    foreign key (task_id, campaign_id)
    references public.student_family_campaign_tasks(id, campaign_id)
    on delete cascade
);

create index if not exists campaigns_status_dates_idx
  on public.student_family_campaigns(status, starts_on, ends_on);

create index if not exists campaign_targets_campaign_idx
  on public.student_family_campaign_targets(campaign_id);

create index if not exists campaign_tasks_campaign_idx
  on public.student_family_campaign_tasks(campaign_id, position);

create index if not exists campaign_progress_campaign_student_idx
  on public.student_family_campaign_task_progress(campaign_id, student_id);

alter table public.student_family_campaigns enable row level security;
alter table public.student_family_campaign_contents enable row level security;
alter table public.student_family_campaign_targets enable row level security;
alter table public.student_family_campaign_tasks enable row level security;
alter table public.student_family_campaign_task_contents enable row level security;
alter table public.student_family_campaign_task_progress enable row level security;

revoke all on table public.student_family_campaigns from anon, authenticated;
revoke all on table public.student_family_campaign_contents from anon, authenticated;
revoke all on table public.student_family_campaign_targets from anon, authenticated;
revoke all on table public.student_family_campaign_tasks from anon, authenticated;
revoke all on table public.student_family_campaign_task_contents from anon, authenticated;
revoke all on table public.student_family_campaign_task_progress from anon, authenticated;

grant all on table public.student_family_campaigns to service_role;
grant all on table public.student_family_campaign_contents to service_role;
grant all on table public.student_family_campaign_targets to service_role;
grant all on table public.student_family_campaign_tasks to service_role;
grant all on table public.student_family_campaign_task_contents to service_role;
grant all on table public.student_family_campaign_task_progress to service_role;

comment on table public.student_family_campaigns is
  'Öğrenci ve aile odaklı süreli KUBIFO kampanyaları.';
comment on table public.student_family_campaign_task_progress is
  'Öğrenci bazında kampanya görev ilerlemesi; veli/öğretmen/yönetici tarafından güncellenebilir.';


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
  );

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

    insert into public.student_family_campaign_task_contents (
      task_id,
      locale,
      title,
      description
    )
    values
      (
        v_task_id,
        'tr',
        v_task->>'titleTr',
        nullif(v_task->>'descriptionTr', '')
      ),
      (
        v_task_id,
        'de',
        v_task->>'titleDe',
        nullif(v_task->>'descriptionDe', '')
      );
  end loop;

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