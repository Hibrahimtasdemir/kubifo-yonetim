-- KUBIFO APP
-- Class curriculum week ↔ education resource mapping
--
-- Purpose:
--   * allow admins and assigned teachers to attach Resource Library items
--     to a specific class curriculum week
--   * keep class-specific resource choices separate from official/global
--     curriculum recommendations
--   * reuse Resource Library items without copying files
--
-- Resource layers:
--
-- curriculum_week_resource_links
--   = official/global KUBIFO curriculum recommendations
--
-- class_curriculum_week_resource_links
--   = resources selected specifically for one class and one curriculum week
--
-- class_curriculum_week_preparation_resources
--   = direct files/links added as part of one class's lesson preparation

begin;

create table if not exists public.class_curriculum_week_resource_links (
  id uuid primary key default gen_random_uuid(),

  class_curriculum_assignment_id uuid not null
    references public.class_curriculum_assignments(id)
    on delete cascade,

  curriculum_week_id uuid not null
    references public.curriculum_weeks(id)
    on delete cascade,

  education_resource_id uuid not null
    references public.education_resources(id)
    on delete cascade,

  subject_area text not null default 'general',

  usage_note text,

  sort_order smallint not null default 0,

  created_by_user_id uuid
    references public.user_profiles(id)
    on delete set null,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint class_curriculum_week_resource_links_subject_area_check
    check (
      subject_area in (
        'general',
        'itikat',
        'siyer',
        'ahlak',
        'ibadet'
      )
    ),

  constraint class_curriculum_week_resource_links_usage_note_check
    check (
      usage_note is null
      or char_length(usage_note) <= 1500
    ),

  constraint class_curriculum_week_resource_links_sort_order_check
    check (
      sort_order between 0 and 999
    ),

  constraint class_curriculum_week_resource_links_unique_mapping
    unique (
      class_curriculum_assignment_id,
      curriculum_week_id,
      education_resource_id,
      subject_area
    )
);

comment on table public.class_curriculum_week_resource_links is
  'Belirli bir sınıfın belirli bir müfredat haftasında kullanacağı Kaynak Kütüphanesi materyallerini bağlar.';

comment on column public.class_curriculum_week_resource_links.class_curriculum_assignment_id is
  'Kaynak seçiminin ait olduğu aktif veya tarihsel sınıf-müfredat ataması.';

comment on column public.class_curriculum_week_resource_links.curriculum_week_id is
  'Kaynağın kullanılacağı müfredat haftası.';

comment on column public.class_curriculum_week_resource_links.education_resource_id is
  'Kaynak Kütüphanesindeki tekrar kullanılabilir materyal.';

comment on column public.class_curriculum_week_resource_links.subject_area is
  'Kaynağın bu sınıf haftasındaki kullanım alanı: general, itikat, siyer, ahlak veya ibadet.';

comment on column public.class_curriculum_week_resource_links.usage_note is
  'Öğretmenin veya yöneticinin bu sınıfta kaynağın nasıl kullanılacağına ilişkin isteğe bağlı notu.';

comment on column public.class_curriculum_week_resource_links.sort_order is
  'Aynı sınıf ve haftadaki kaynakların görüntülenme sırası.';

create index if not exists class_curriculum_week_resource_links_assignment_week_idx
  on public.class_curriculum_week_resource_links (
    class_curriculum_assignment_id,
    curriculum_week_id,
    subject_area,
    sort_order,
    created_at
  );

create index if not exists class_curriculum_week_resource_links_resource_idx
  on public.class_curriculum_week_resource_links (
    education_resource_id,
    class_curriculum_assignment_id
  );

create index if not exists class_curriculum_week_resource_links_week_idx
  on public.class_curriculum_week_resource_links (
    curriculum_week_id,
    class_curriculum_assignment_id
  );

drop trigger if exists set_class_curriculum_week_resource_links_updated_at
  on public.class_curriculum_week_resource_links;

create trigger set_class_curriculum_week_resource_links_updated_at
  before update
  on public.class_curriculum_week_resource_links
  for each row
  execute function public.set_updated_at();

alter table public.class_curriculum_week_resource_links
  enable row level security;

revoke all
  on table public.class_curriculum_week_resource_links
  from public, anon, authenticated;

grant all
  on table public.class_curriculum_week_resource_links
  to service_role;

drop policy if exists class_curriculum_week_resource_links_service_role_all
  on public.class_curriculum_week_resource_links;

create policy class_curriculum_week_resource_links_service_role_all
  on public.class_curriculum_week_resource_links
  for all
  to service_role
  using (true)
  with check (true);

commit;