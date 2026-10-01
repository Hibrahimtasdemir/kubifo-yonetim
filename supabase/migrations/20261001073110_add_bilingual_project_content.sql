begin;

alter table public.projects
  add column if not exists title_de text,
  add column if not exists project_type_de text,
  add column if not exists short_description_de text,
  add column if not exists description_de text,
  add column if not exists objectives_de text,
  add column if not exists target_group_de text,
  add column if not exists location_de text,
  add column if not exists partner_organizations_de text;

commit;