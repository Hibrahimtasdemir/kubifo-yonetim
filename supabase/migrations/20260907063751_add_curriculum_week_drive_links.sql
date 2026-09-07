begin;

alter table public.curriculum_weeks
  add column if not exists drive_folder_url text,
  add column if not exists drive_folder_id text,
  add column if not exists drive_folder_updated_by_user_id uuid
    references auth.users(id) on delete set null,
  add column if not exists drive_folder_updated_at timestamptz;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'curriculum_weeks_drive_folder_pair_check'
      and conrelid = 'public.curriculum_weeks'::regclass
  ) then
    alter table public.curriculum_weeks
      add constraint curriculum_weeks_drive_folder_pair_check
      check (
        (
          drive_folder_url is null
          and drive_folder_id is null
          and drive_folder_updated_at is null
        )
        or
        (
          drive_folder_url is not null
          and drive_folder_id is not null
          and drive_folder_updated_at is not null
        )
      );
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'curriculum_weeks_drive_folder_id_check'
      and conrelid = 'public.curriculum_weeks'::regclass
  ) then
    alter table public.curriculum_weeks
      add constraint curriculum_weeks_drive_folder_id_check
      check (
        drive_folder_id is null
        or (
          char_length(drive_folder_id) between 10 and 200
          and drive_folder_id ~ '^[A-Za-z0-9_-]+$'
        )
      );
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'curriculum_weeks_drive_folder_url_check'
      and conrelid = 'public.curriculum_weeks'::regclass
  ) then
    alter table public.curriculum_weeks
      add constraint curriculum_weeks_drive_folder_url_check
      check (
        drive_folder_url is null
        or drive_folder_url =
          'https://drive.google.com/drive/folders/' || drive_folder_id
      );
  end if;
end
$$;

comment on column public.curriculum_weeks.drive_folder_url is
  'Canonical URL of the official Google Drive folder for this curriculum week.';
comment on column public.curriculum_weeks.drive_folder_id is
  'Google Drive folder identifier extracted from drive_folder_url.';
comment on column public.curriculum_weeks.drive_folder_updated_by_user_id is
  'Admin user who most recently changed the official Drive folder link.';
comment on column public.curriculum_weeks.drive_folder_updated_at is
  'Time at which the official Drive folder link was most recently changed.';

commit;
