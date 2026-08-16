-- Keep teacher details and the linked application profile name in sync.
--
-- This replaces the two-step server action update with one PostgreSQL
-- transaction. The function is not browser-callable.

begin;

create or replace function public.update_teacher_profile_atomic(
  p_teacher_id uuid,
  p_display_name text,
  p_phone text,
  p_email text,
  p_start_date date,
  p_notes text
)
returns integer
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_linked_profile_count integer := 0;
begin
  if p_teacher_id is null then
    raise exception 'Öğretmen kaydı belirtilmedi.';
  end if;

  if coalesce(trim(p_display_name), '') = '' then
    raise exception 'Öğretmen adı boş bırakılamaz.';
  end if;

  update public.teachers
  set
    display_name = trim(p_display_name),
    phone = nullif(trim(p_phone), ''),
    email = nullif(lower(trim(p_email)), ''),
    start_date = p_start_date,
    notes = nullif(trim(p_notes), '')
  where id = p_teacher_id;

  if not found then
    raise exception 'Öğretmen bulunamadı.';
  end if;

  update public.user_profiles
  set full_name = trim(p_display_name)
  where teacher_id = p_teacher_id;

  get diagnostics v_linked_profile_count = row_count;

  return v_linked_profile_count;
end;
$$;

alter function public.update_teacher_profile_atomic(
  uuid,
  text,
  text,
  text,
  date,
  text
)
owner to postgres;

revoke execute
on function public.update_teacher_profile_atomic(
  uuid,
  text,
  text,
  text,
  date,
  text
)
from PUBLIC, anon, authenticated;

grant execute
on function public.update_teacher_profile_atomic(
  uuid,
  text,
  text,
  text,
  date,
  text
)
to service_role;

commit;