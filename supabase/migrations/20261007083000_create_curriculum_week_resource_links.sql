-- KUBIFO APP
-- Curriculum week ↔ central education resource mapping
--
-- Purpose:
--   * allow admins to attach approved central Resource Library items
--     to specific curriculum weeks
--   * keep curriculum resources separate from teacher-specific
--     lesson preparation resources
--   * allow one resource to be reused across multiple weeks
--
-- Important:
--   This table does NOT replace
--   class_curriculum_week_preparation_resources.
--
-- education_resources
--   = reusable central / personal resource library
--
-- curriculum_week_resource_links
--   = official curriculum-week recommendations
--
-- class_curriculum_week_preparation_resources
--   = class/week-specific teacher preparation

begin;

create table if not exists public.curriculum_week_resource_links (
  id uuid primary key default gen_random_uuid(),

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

  constraint curriculum_week_resource_links_subject_area_check
    check (
      subject_area in (
        'general',
        'itikat',
        'siyer',
        'ahlak',
        'ibadet'
      )
    ),

  constraint curriculum_week_resource_links_usage_note_check
    check (
      usage_note is null
      or char_length(usage_note) <= 1500
    ),

  constraint curriculum_week_resource_links_sort_order_check
    check (
      sort_order between 0 and 999
    ),

  constraint curriculum_week_resource_links_unique_mapping
    unique (
      curriculum_week_id,
      education_resource_id,
      subject_area
    )
);

comment on table public.curriculum_week_resource_links is
  'Admin tarafından müfredat haftalarına önerilen merkezi Kaynak Kütüphanesi materyallerini bağlar.';

comment on column public.curriculum_week_resource_links.curriculum_week_id is
  'Kaynağın önerildiği müfredat haftası.';

comment on column public.curriculum_week_resource_links.education_resource_id is
  'education_resources tablosundaki tekrar kullanılabilir kaynak.';

comment on column public.curriculum_week_resource_links.subject_area is
  'Kaynağın bu hafta içindeki kullanım alanı: general, itikat, siyer, ahlak veya ibadet.';

comment on column public.curriculum_week_resource_links.usage_note is
  'Bu kaynağın ilgili haftada nasıl kullanılabileceğine ilişkin isteğe bağlı kısa açıklama.';

comment on column public.curriculum_week_resource_links.sort_order is
  'Aynı hafta ve ders alanındaki önerilen kaynakların görüntülenme sırası.';

create index if not exists curriculum_week_resource_links_week_idx
  on public.curriculum_week_resource_links (
    curriculum_week_id,
    subject_area,
    sort_order,
    created_at
  );

create index if not exists curriculum_week_resource_links_resource_idx
  on public.curriculum_week_resource_links (
    education_resource_id,
    curriculum_week_id
  );

drop trigger if exists set_curriculum_week_resource_links_updated_at
  on public.curriculum_week_resource_links;

create trigger set_curriculum_week_resource_links_updated_at
  before update
  on public.curriculum_week_resource_links
  for each row
  execute function public.set_updated_at();

alter table public.curriculum_week_resource_links
  enable row level security;

revoke all
  on table public.curriculum_week_resource_links
  from public, anon, authenticated;

grant all
  on table public.curriculum_week_resource_links
  to service_role;

drop policy if exists curriculum_week_resource_links_service_role_all
  on public.curriculum_week_resource_links;

create policy curriculum_week_resource_links_service_role_all
  on public.curriculum_week_resource_links
  for all
  to service_role
  using (true)
  with check (true);

commit;