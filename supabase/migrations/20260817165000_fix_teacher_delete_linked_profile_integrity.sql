-- Fix permanent teacher deletion when the teacher has a linked user_profile.
--
-- user_profiles has:
--   teacher_role_requires_teacher:
--     role <> 'teacher' OR teacher_id IS NOT NULL
--
-- and teacher_id references teachers(id) ON DELETE SET NULL.
--
-- Therefore deleting a teacher while a linked profile still has role='teacher'
-- can violate the CHECK constraint when the FK attempts to set teacher_id=NULL.
--
-- Before deleting the teacher, every linked profile (active or inactive) is
-- moved to the safe pending/unlinked/inactive state atomically.

begin;

create or replace function public.delete_teacher_permanently_atomic(
  p_teacher_id uuid
)
returns integer
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_assignment_count integer;
  v_linked_profile_count integer := 0;
  v_deleted_teacher_id uuid;
begin
  if p_teacher_id is null then
    raise exception 'Öğretmen kaydı belirtilmedi.';
  end if;

  if not exists (
    select 1
    from public.teachers
    where id = p_teacher_id
  ) then
    raise exception 'Öğretmen bulunamadı.';
  end if;

  select count(*)::integer
  into v_assignment_count
  from public.class_teacher_assignments
  where teacher_id = p_teacher_id;

  if v_assignment_count > 0 then
    raise exception
      'Bu öğretmenin sınıf görevi geçmişi olduğu için tamamen silinemez.';
  end if;

  -- Update every linked profile, not only active ones.
  -- An already-inactive teacher profile would otherwise still violate
  -- teacher_role_requires_teacher after teacher_id becomes NULL.
  update public.user_profiles
  set
    role = 'pending',
    teacher_id = null,
    is_active = false
  where teacher_id = p_teacher_id;

  get diagnostics v_linked_profile_count = row_count;

  delete from public.teachers
  where id = p_teacher_id
  returning id into v_deleted_teacher_id;

  if v_deleted_teacher_id is null then
    raise exception 'Öğretmen silinemedi.';
  end if;

  return v_linked_profile_count;
end;
$$;

alter function public.delete_teacher_permanently_atomic(uuid)
owner to postgres;

revoke execute
on function public.delete_teacher_permanently_atomic(uuid)
from PUBLIC, anon, authenticated;

grant execute
on function public.delete_teacher_permanently_atomic(uuid)
to service_role;

commit;