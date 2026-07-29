-- KUBIFO lesson preparation simplification
--
-- Keeps the existing preparation and section records for compatibility, while
-- moving all resources to one preparation-level list. One optional PDF/Word
-- lesson plan and unlimited supporting resources can be stored per class week.

begin;

alter table public.class_curriculum_week_preparation_resources
  add column if not exists preparation_id uuid
    references public.class_curriculum_week_preparations(id) on delete cascade,
  add column if not exists resource_category text not null
    default 'supporting_resource',
  add column if not exists topic_tag text not null default 'general';

update public.class_curriculum_week_preparation_resources as resource
set preparation_id = section.preparation_id
from public.class_curriculum_week_preparation_sections as section
where resource.section_id = section.id
  and resource.preparation_id is null;

alter table public.class_curriculum_week_preparation_resources
  alter column preparation_id set not null,
  alter column section_id drop not null;

alter table public.class_curriculum_week_preparation_resources
  drop constraint if exists class_curriculum_week_preparation_resources_category_check,
  add constraint class_curriculum_week_preparation_resources_category_check
    check (resource_category in ('lesson_plan', 'supporting_resource')),
  drop constraint if exists class_curriculum_week_preparation_resources_topic_check,
  add constraint class_curriculum_week_preparation_resources_topic_check
    check (topic_tag in ('general', 'itikat', 'siyer', 'ahlak', 'ibadet')),
  drop constraint if exists class_curriculum_week_preparation_resources_lesson_plan_type_check,
  add constraint class_curriculum_week_preparation_resources_lesson_plan_type_check
    check (
      resource_category <> 'lesson_plan'
      or (
        resource_kind = 'file'
        and resource_type in ('pdf', 'word')
      )
    );

create index if not exists class_curriculum_week_preparation_resources_preparation_idx
  on public.class_curriculum_week_preparation_resources (
    preparation_id,
    resource_category,
    sort_order,
    created_at
  );

create unique index if not exists class_curriculum_week_preparation_one_plan_idx
  on public.class_curriculum_week_preparation_resources (preparation_id)
  where resource_category = 'lesson_plan';

-- The former form-based completion status is no longer authoritative. A week
-- becomes ready automatically after a lesson-plan file is uploaded.
update public.class_curriculum_week_preparations
set
  status = 'draft',
  completed_at = null,
  completed_by_user_id = null
where not exists (
  select 1
  from public.class_curriculum_week_preparation_resources as resource
  where resource.preparation_id = class_curriculum_week_preparations.id
    and resource.resource_category = 'lesson_plan'
);

commit;
