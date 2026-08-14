-- Keep teacher lifecycle and linked application access in sync.
--
-- deactivate_teacher already disables the linked teacher user_profile.
-- restore_teacher must therefore restore that linked profile as well.
--
-- The RPC remains callable only through service_role.

begin;

create or replace function public.restore_teacher(
  p_teacher_id uuid
)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  update public.teachers
  set
    is_active = true,
    inactive_at = null,
    inactive_reason = null,
    deactivated_by_user_id = null
  where id = p_teacher_id
    and is_active = false;

  if not found then
    raise exception 'Öğretmen bulunamadı veya zaten aktif durumda.';
  end if;

  update public.user_profiles
  set is_active = true
  where teacher_id = p_teacher_id
    and role = 'teacher';
end;
$$;

alter function public.restore_teacher(uuid)
owner to postgres;

revoke execute
on function public.restore_teacher(uuid)
from PUBLIC, anon, authenticated;

grant execute
on function public.restore_teacher(uuid)
to service_role;

commit;