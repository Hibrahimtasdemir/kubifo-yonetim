begin;

create or replace function public.ensure_student_special_category_review_required(
  p_student_id uuid,
  p_actor_user_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_student_erased boolean := false;
  v_authorization public.student_special_category_authorizations%rowtype;
  v_created boolean := false;
begin
  if p_student_id is null then
    raise exception 'Student id is required.';
  end if;

  if p_actor_user_id is null then
    raise exception 'Actor user id is required.';
  end if;

  if not exists (
    select 1
    from auth.users
    where id = p_actor_user_id
  ) then
    raise exception 'Actor user does not exist.';
  end if;

  select s.profile_data_erased
  into v_student_erased
  from public.students as s
  where s.id = p_student_id
  for update;

  if not found then
    raise exception 'Student not found for special-category review.';
  end if;

  if v_student_erased then
    raise exception 'Profile-erased student cannot enter special-category review.';
  end if;

  select *
  into v_authorization
  from public.student_special_category_authorizations
  where student_id = p_student_id
    and category_code = 'religious_education_progress'
    and purpose_code = 'learning_progress_tracking'
    and status = 'active'
  limit 1;

  if found then
    return jsonb_build_object(
      'authorization_id', v_authorization.id,
      'student_id', v_authorization.student_id,
      'status', v_authorization.status,
      'created', false
    );
  end if;

  select *
  into v_authorization
  from public.student_special_category_authorizations
  where student_id = p_student_id
    and category_code = 'religious_education_progress'
    and purpose_code = 'learning_progress_tracking'
    and status = 'review_required'
  limit 1;

  if found then
    return jsonb_build_object(
      'authorization_id', v_authorization.id,
      'student_id', v_authorization.student_id,
      'status', v_authorization.status,
      'created', false
    );
  end if;

  insert into public.student_special_category_authorizations (
    student_id,
    category_code,
    purpose_code,
    status
  )
  values (
    p_student_id,
    'religious_education_progress',
    'learning_progress_tracking',
    'review_required'
  )
  on conflict (
    student_id,
    category_code,
    purpose_code
  )
  where status = 'review_required'
  do nothing
  returning *
  into v_authorization;

  if found then
    v_created := true;
  else
    select *
    into v_authorization
    from public.student_special_category_authorizations
    where student_id = p_student_id
      and category_code = 'religious_education_progress'
      and purpose_code = 'learning_progress_tracking'
      and status in ('active', 'review_required')
    order by
      case status
        when 'active' then 0
        else 1
      end
    limit 1;
  end if;

  if v_authorization.id is null then
    raise exception 'Special-category review state could not be established.';
  end if;

  if v_created then
    insert into public.audit_logs (
      actor_user_id,
      action,
      entity_type,
      entity_id,
      summary,
      metadata
    )
    values (
      p_actor_user_id,
      'student_special_category_write_review_queued',
      'student_special_category_authorization',
      v_authorization.id,
      'Özel kategori ilerleme yazma girişimi için öğrenci governance inceleme kuyruğuna alındı.',
      jsonb_build_object(
        'student_id', p_student_id,
        'category_code', 'religious_education_progress',
        'purpose_code', 'learning_progress_tracking',
        'status', 'review_required',
        'source', 'write_attempt'
      )
    );
  end if;

  return jsonb_build_object(
    'authorization_id', v_authorization.id,
    'student_id', v_authorization.student_id,
    'status', v_authorization.status,
    'created', v_created
  );
end;
$function$;

alter function public.ensure_student_special_category_review_required(uuid, uuid)
  owner to postgres;

revoke all on function public.ensure_student_special_category_review_required(uuid, uuid)
  from public, anon, authenticated;

grant execute on function public.ensure_student_special_category_review_required(uuid, uuid)
  to service_role;

comment on function public.ensure_student_special_category_review_required(uuid, uuid)
is
  'Ensures a review_required governance queue row exists for religious_education_progress / learning_progress_tracking after a protected write attempt. It never activates authorization, chooses a legal basis, or creates a governance policy.';

commit;
