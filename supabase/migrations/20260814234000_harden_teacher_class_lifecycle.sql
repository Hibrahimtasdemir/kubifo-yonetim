-- Harden teacher/class lifecycle operations that previously spanned
-- multiple independent server-side database statements.
--
-- Each function below executes as one PostgreSQL transaction:
-- - permanent teacher deletion deactivates linked app profiles before delete
-- - class archiving moves/unassigns students, closes teacher assignments,
--   and archives the class atomically
-- - archived class deletion removes related assignment/enrollment links
--   and deletes the class atomically
--
-- Browser-facing roles must not invoke these business RPCs directly.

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

  update public.user_profiles
  set is_active = false
  where teacher_id = p_teacher_id
    and is_active = true;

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


create or replace function public.archive_class_room_atomic(
  p_class_id uuid,
  p_transfer_mode text,
  p_target_class_id uuid
)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_updated_class_id uuid;
begin
  if p_class_id is null then
    raise exception 'Sınıf kaydı belirtilmedi.';
  end if;

  if p_transfer_mode not in ('unassign', 'transfer') then
    raise exception 'Geçerli bir öğrenci aktarım yöntemi seçilmedi.';
  end if;

  if not exists (
    select 1
    from public.classes
    where id = p_class_id
      and is_active = true
  ) then
    raise exception 'Sınıf bulunamadı veya zaten arşivlenmiş.';
  end if;

  if p_transfer_mode = 'transfer' then
    if p_target_class_id is null then
      raise exception 'Hedef sınıf belirtilmedi.';
    end if;

    if p_target_class_id = p_class_id then
      raise exception 'Kaynak sınıf ile hedef sınıf aynı olamaz.';
    end if;

    if not exists (
      select 1
      from public.classes
      where id = p_target_class_id
        and is_active = true
    ) then
      raise exception 'Hedef sınıf bulunamadı veya aktif değil.';
    end if;
  end if;

  update public.enrollments
  set class_id = case
    when p_transfer_mode = 'transfer' then p_target_class_id
    else null
  end
  where class_id = p_class_id
    and is_active = true;

  update public.class_teacher_assignments
  set is_active = false
  where class_id = p_class_id
    and is_active = true;

  update public.classes
  set is_active = false
  where id = p_class_id
    and is_active = true
  returning id into v_updated_class_id;

  if v_updated_class_id is null then
    raise exception 'Sınıf arşive alınamadı.';
  end if;
end;
$$;

alter function public.archive_class_room_atomic(uuid, text, uuid)
owner to postgres;

revoke execute
on function public.archive_class_room_atomic(uuid, text, uuid)
from PUBLIC, anon, authenticated;

grant execute
on function public.archive_class_room_atomic(uuid, text, uuid)
to service_role;


create or replace function public.delete_archived_class_atomic(
  p_class_id uuid
)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_deleted_class_id uuid;
begin
  if p_class_id is null then
    raise exception 'Sınıf kaydı belirtilmedi.';
  end if;

  if not exists (
    select 1
    from public.classes
    where id = p_class_id
      and is_active = false
  ) then
    raise exception 'Sınıf bulunamadı veya arşivlenmiş durumda değil.';
  end if;

  delete from public.class_teacher_assignments
  where class_id = p_class_id;

  update public.enrollments
  set class_id = null
  where class_id = p_class_id;

  delete from public.classes
  where id = p_class_id
    and is_active = false
  returning id into v_deleted_class_id;

  if v_deleted_class_id is null then
    raise exception 'Arşivlenmiş sınıf silinemedi.';
  end if;
end;
$$;

alter function public.delete_archived_class_atomic(uuid)
owner to postgres;

revoke execute
on function public.delete_archived_class_atomic(uuid)
from PUBLIC, anon, authenticated;

grant execute
on function public.delete_archived_class_atomic(uuid)
to service_role;

commit;