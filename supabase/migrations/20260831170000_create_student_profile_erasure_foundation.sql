begin;

alter table public.students
  add column if not exists profile_data_erased boolean not null default false,
  add column if not exists profile_data_erased_at timestamptz,
  add column if not exists profile_data_erasure_reason_code text,
  add column if not exists profile_data_erased_by_user_id uuid;

alter table public.students
  drop constraint if exists students_profile_data_erasure_reason_code_check;

alter table public.students
  add constraint students_profile_data_erasure_reason_code_check
  check (
    profile_data_erasure_reason_code is null
    or profile_data_erasure_reason_code ~ '^[a-z0-9_:-]{3,64}$'
  );

alter table public.students
  drop constraint if exists students_profile_data_erasure_state_check;

alter table public.students
  add constraint students_profile_data_erasure_state_check
  check (
    (
      profile_data_erased = false
      and profile_data_erased_at is null
      and profile_data_erasure_reason_code is null
      and profile_data_erased_by_user_id is null
    )
    or
    (
      profile_data_erased = true
      and first_name = 'Silinmiş'
      and last_name = 'Öğrenci'
      and birth_date is null
      and notes is null
      and is_active = false
      and profile_data_erased_at is not null
      and profile_data_erasure_reason_code is not null
      and profile_data_erased_by_user_id is not null
    )
  );

create or replace function public.enforce_student_profile_erasure_invariants()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_active_enrollment_count integer := 0;
  v_active_sepa_count integer := 0;
  v_registration_profile_data_count integer := 0;
begin
  if tg_op = 'UPDATE' and old.profile_data_erased = true then
    if new.profile_data_erased is distinct from old.profile_data_erased
      or new.profile_data_erased_at is distinct from old.profile_data_erased_at
      or new.profile_data_erasure_reason_code is distinct from old.profile_data_erasure_reason_code
      or new.profile_data_erased_by_user_id is distinct from old.profile_data_erased_by_user_id
      or new.first_name is distinct from old.first_name
      or new.last_name is distinct from old.last_name
      or new.birth_date is distinct from old.birth_date
      or new.notes is distinct from old.notes
      or new.is_active is distinct from old.is_active
    then
      raise exception 'Erased student profile data and lifecycle state are immutable.';
    end if;

    return new;
  end if;

  if tg_op = 'UPDATE'
    and old.profile_data_erased = false
    and new.profile_data_erased = true
  then
    if new.is_active = true then
      raise exception 'Active student cannot be profile-erased.';
    end if;

    if new.first_name <> 'Silinmiş'
      or new.last_name <> 'Öğrenci'
      or new.birth_date is not null
      or new.notes is not null
      or new.profile_data_erased_at is null
      or new.profile_data_erasure_reason_code is null
      or new.profile_data_erased_by_user_id is null
    then
      raise exception 'Student profile erasure invariant is incomplete.';
    end if;

    select count(*)::integer
    into v_active_enrollment_count
    from public.enrollments
    where student_id = new.id
      and is_active = true;

    if v_active_enrollment_count > 0 then
      raise exception 'Student with active enrollment cannot be profile-erased.';
    end if;

    select count(*)::integer
    into v_active_sepa_count
    from public.student_sepa_mandates
    where student_id = new.id
      and is_active = true;

    if v_active_sepa_count > 0 then
      raise exception 'Student with active SEPA mandate cannot be profile-erased.';
    end if;

    select count(*)::integer
    into v_registration_profile_data_count
    from public.student_registration_details
    where student_id = new.id
      and (
        school_name is not null
        or school_grade is not null
      );

    if v_registration_profile_data_count > 0 then
      raise exception 'Student registration profile data must be scrubbed before profile erasure.';
    end if;
  end if;

  if new.profile_data_erased = true and new.is_active = true then
    raise exception 'Profile-erased student cannot be active.';
  end if;

  return new;
end;
$function$;

alter function public.enforce_student_profile_erasure_invariants()
  owner to postgres;

revoke all on function public.enforce_student_profile_erasure_invariants()
  from public, anon, authenticated;

drop trigger if exists students_profile_erasure_invariants
  on public.students;

create trigger students_profile_erasure_invariants
before update on public.students
for each row
execute function public.enforce_student_profile_erasure_invariants();

create or replace function public.prevent_erased_student_active_enrollment()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
begin
  if new.is_active = true
    and exists (
      select 1
      from public.students as s
      where s.id = new.student_id
        and s.profile_data_erased = true
    )
  then
    raise exception 'Active enrollment cannot be linked to a profile-erased student.';
  end if;

  return new;
end;
$function$;

alter function public.prevent_erased_student_active_enrollment()
  owner to postgres;

revoke all on function public.prevent_erased_student_active_enrollment()
  from public, anon, authenticated;

drop trigger if exists enrollments_block_erased_student_activation
  on public.enrollments;

create trigger enrollments_block_erased_student_activation
before insert or update of student_id, is_active
on public.enrollments
for each row
execute function public.prevent_erased_student_active_enrollment();

create or replace function public.prevent_erased_student_sepa_activation()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
begin
  if new.is_active = true
    and exists (
      select 1
      from public.students as s
      where s.id = new.student_id
        and s.profile_data_erased = true
    )
  then
    raise exception 'Active SEPA mandate cannot be linked to a profile-erased student.';
  end if;

  return new;
end;
$function$;

alter function public.prevent_erased_student_sepa_activation()
  owner to postgres;

revoke all on function public.prevent_erased_student_sepa_activation()
  from public, anon, authenticated;

drop trigger if exists student_sepa_mandates_block_erased_student_activation
  on public.student_sepa_mandates;

create trigger student_sepa_mandates_block_erased_student_activation
before insert or update of student_id, is_active
on public.student_sepa_mandates
for each row
execute function public.prevent_erased_student_sepa_activation();

create or replace function public.prevent_erased_student_guardian_link()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
begin
  if exists (
    select 1
    from public.students as s
    where s.id = new.student_id
      and s.profile_data_erased = true
  )
  then
    raise exception 'New guardian relationship cannot be linked to a profile-erased student.';
  end if;

  return new;
end;
$function$;

alter function public.prevent_erased_student_guardian_link()
  owner to postgres;

revoke all on function public.prevent_erased_student_guardian_link()
  from public, anon, authenticated;

drop trigger if exists student_guardians_block_erased_student_link
  on public.student_guardians;

create trigger student_guardians_block_erased_student_link
before insert or update of student_id, guardian_id
on public.student_guardians
for each row
execute function public.prevent_erased_student_guardian_link();

create or replace function public.prevent_erased_student_registration_profile_rehydration()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
begin
  if exists (
    select 1
    from public.students as s
    where s.id = new.student_id
      and s.profile_data_erased = true
  )
  and (
    new.school_name is not null
    or new.school_grade is not null
  )
  then
    raise exception 'School profile data cannot be restored for a profile-erased student.';
  end if;

  return new;
end;
$function$;

alter function public.prevent_erased_student_registration_profile_rehydration()
  owner to postgres;

revoke all on function public.prevent_erased_student_registration_profile_rehydration()
  from public, anon, authenticated;

drop trigger if exists student_registration_details_block_erased_profile_rehydration
  on public.student_registration_details;

create trigger student_registration_details_block_erased_profile_rehydration
before insert or update of student_id, school_name, school_grade
on public.student_registration_details
for each row
execute function public.prevent_erased_student_registration_profile_rehydration();

create or replace function public.anonymize_student_profile_atomic(
  p_student_id uuid,
  p_reason_code text,
  p_actor_user_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_student public.students%rowtype;

  v_active_enrollment_count integer := 0;
  v_enrollment_count integer := 0;
  v_guardian_link_count integer := 0;
  v_registration_detail_count integer := 0;

  v_payment_count integer := 0;
  v_attendance_count integer := 0;
  v_sepa_mandate_count integer := 0;
  v_sepa_revoked_count integer := 0;

  v_learning_assessment_count integer := 0;
  v_memorization_progress_count integer := 0;
  v_quran_stage_progress_count integer := 0;
  v_quran_reading_profile_count integer := 0;
  v_quran_reading_log_count integer := 0;
  v_tajweed_progress_count integer := 0;
  v_family_campaign_progress_count integer := 0;
begin
  if p_student_id is null then
    raise exception 'Student id is required.';
  end if;

  if p_actor_user_id is null then
    raise exception 'Actor user id is required.';
  end if;

  if coalesce(trim(p_reason_code), '') !~ '^[a-z0-9_:-]{3,64}$' then
    raise exception 'A valid student profile erasure reason code is required.';
  end if;

  if not exists (
    select 1
    from auth.users
    where id = p_actor_user_id
  ) then
    raise exception 'Actor user does not exist.';
  end if;

  select *
  into v_student
  from public.students
  where id = p_student_id
  for update;

  if not found then
    raise exception 'Student not found.';
  end if;

  if v_student.profile_data_erased = true then
    raise exception 'Student profile data is already erased.';
  end if;

  if v_student.is_active = true then
    raise exception 'Active student cannot be profile-erased.';
  end if;

  select count(*)::integer
  into v_active_enrollment_count
  from public.enrollments
  where student_id = p_student_id
    and is_active = true;

  if v_active_enrollment_count > 0 then
    raise exception 'Student with active enrollment cannot be profile-erased.';
  end if;

  select count(*)::integer
  into v_enrollment_count
  from public.enrollments
  where student_id = p_student_id;

  select count(*)::integer
  into v_guardian_link_count
  from public.student_guardians
  where student_id = p_student_id;

  select count(*)::integer
  into v_registration_detail_count
  from public.student_registration_details
  where student_id = p_student_id;

  select count(*)::integer
  into v_payment_count
  from public.payments
  where student_id = p_student_id;

  select count(*)::integer
  into v_attendance_count
  from public.attendance_records
  where student_id = p_student_id;

  select count(*)::integer
  into v_sepa_mandate_count
  from public.student_sepa_mandates
  where student_id = p_student_id;

  select count(*)::integer
  into v_learning_assessment_count
  from public.student_curriculum_assessments
  where student_id = p_student_id;

  select count(*)::integer
  into v_memorization_progress_count
  from public.student_memorization_progress
  where student_id = p_student_id;

  select count(*)::integer
  into v_quran_stage_progress_count
  from public.student_quran_stage_progress
  where student_id = p_student_id;

  select count(*)::integer
  into v_quran_reading_profile_count
  from public.student_quran_reading_profiles
  where student_id = p_student_id;

  select count(*)::integer
  into v_quran_reading_log_count
  from public.student_quran_reading_logs
  where student_id = p_student_id;

  select count(*)::integer
  into v_tajweed_progress_count
  from public.student_tajweed_progress
  where student_id = p_student_id;

  select count(*)::integer
  into v_family_campaign_progress_count
  from public.student_family_campaign_task_progress
  where student_id = p_student_id;

  update public.student_sepa_mandates
  set
    is_active = false,
    revoked_at = coalesce(revoked_at, now()),
    revoked_reason = coalesce(
      nullif(trim(revoked_reason), ''),
      'student_profile_erased'
    )
  where student_id = p_student_id
    and is_active = true;

  get diagnostics v_sepa_revoked_count = row_count;

  update public.student_registration_details
  set
    school_name = null,
    school_grade = null
  where student_id = p_student_id;

  update public.students
  set
    first_name = 'Silinmiş',
    last_name = 'Öğrenci',
    birth_date = null,
    notes = null,
    profile_data_erased = true,
    profile_data_erased_at = now(),
    profile_data_erasure_reason_code = trim(p_reason_code),
    profile_data_erased_by_user_id = p_actor_user_id
  where id = p_student_id;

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
    'student_profile_anonymized',
    'student',
    p_student_id,
    'Öğrenci doğrudan profil verileri anonimleştirildi.',
    jsonb_build_object(
      'profile_data_erased', true,
      'reason_code', trim(p_reason_code),
      'active_enrollment_count', 0,
      'enrollment_count', v_enrollment_count,
      'guardian_link_count', v_guardian_link_count,
      'registration_detail_count', v_registration_detail_count,
      'payment_count', v_payment_count,
      'attendance_count', v_attendance_count,
      'sepa_mandate_count', v_sepa_mandate_count,
      'sepa_revoked_count', v_sepa_revoked_count,
      'learning_assessment_count', v_learning_assessment_count,
      'memorization_progress_count', v_memorization_progress_count,
      'quran_stage_progress_count', v_quran_stage_progress_count,
      'quran_reading_profile_count', v_quran_reading_profile_count,
      'quran_reading_log_count', v_quran_reading_log_count,
      'tajweed_progress_count', v_tajweed_progress_count,
      'family_campaign_progress_count', v_family_campaign_progress_count,
      'financial_snapshot_retained', true,
      'educational_history_retained', true,
      'guardian_links_retained', true,
      'registration_consent_evidence_retained', true
    )
  );

  return jsonb_build_object(
    'student_id', p_student_id,
    'profile_data_erased', true,
    'reason_code', trim(p_reason_code),
    'active_enrollment_count', 0,
    'enrollment_count', v_enrollment_count,
    'guardian_link_count', v_guardian_link_count,
    'registration_detail_count', v_registration_detail_count,
    'payment_count', v_payment_count,
    'attendance_count', v_attendance_count,
    'sepa_mandate_count', v_sepa_mandate_count,
    'sepa_revoked_count', v_sepa_revoked_count,
    'learning_assessment_count', v_learning_assessment_count,
    'memorization_progress_count', v_memorization_progress_count,
    'quran_stage_progress_count', v_quran_stage_progress_count,
    'quran_reading_profile_count', v_quran_reading_profile_count,
    'quran_reading_log_count', v_quran_reading_log_count,
    'tajweed_progress_count', v_tajweed_progress_count,
    'family_campaign_progress_count', v_family_campaign_progress_count,
    'financial_snapshot_retained', true,
    'educational_history_retained', true,
    'guardian_links_retained', true,
    'registration_consent_evidence_retained', true
  );
end;
$function$;

alter function public.anonymize_student_profile_atomic(uuid, text, uuid)
  owner to postgres;

revoke all on function public.anonymize_student_profile_atomic(uuid, text, uuid)
  from public, anon, authenticated;

grant execute on function public.anonymize_student_profile_atomic(uuid, text, uuid)
  to service_role;

comment on function public.anonymize_student_profile_atomic(uuid, text, uuid)
is
  'Minimizes direct student profile data after deactivation while retaining linked financial, educational, guardian, and consent history without defining a retention period.';

comment on column public.students.profile_data_erased
is
  'True when direct student profile data has been minimized. This does not mean all linked personal data or retained history has been erased.';

comment on column public.students.profile_data_erased_at
is
  'Timestamp when direct student profile minimization was completed.';

comment on column public.students.profile_data_erasure_reason_code
is
  'Operational non-PII reason code for direct student profile minimization.';

comment on column public.students.profile_data_erased_by_user_id
is
  'Actor user id recorded at profile minimization time. Intentionally has no foreign key so later account lifecycle changes do not invalidate this record.';

commit;
