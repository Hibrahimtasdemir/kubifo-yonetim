-- KUBIFO 4B-2D: Optional details for age-friendly activity logging.
-- Apply only after 20261027170000 migration. Existing data preserved.
alter table public.learning_diary_days
  add column quran_activity text check (quran_activity is null or quran_activity in ('elifba','quran','surah')),
  add column memorization_name text check (memorization_name is null or char_length(memorization_name) <= 120);

-- Keep old RPC for rollback; new RPC has a distinct name to prevent overload ambiguity.
-- KUBIFO 4B-2A: atomic student diary draft saving.
-- Staging first. No direct client EXECUTE grants.
-- The server must authenticate the caller and pass the authenticated user's id.

create or replace function public.save_student_learning_diary_draft_v2(
  p_user_id uuid,
  p_academic_year_id uuid,
  p_week_number integer,
  p_student_note text,
  p_book_title text,
  p_days jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student_id uuid;
  v_diary_week_id uuid;
  v_status text;
  v_day jsonb;
  v_day_number integer;
  v_day_numbers integer[] := '{}'::integer[];
  v_field text;
  v_integer integer;
  v_bool boolean;
  v_allowed_fields text[] := array[
    'day_of_week','quran_pages','book_pages','memorization_review',
    'quran_activity','memorization_name',
    'prayer_fajr','prayer_dhuhr','prayer_asr','prayer_maghrib','prayer_isha'
  ];
begin
  if p_user_id is null or p_academic_year_id is null or p_week_number not between 1 and 40 then
    raise exception 'invalid_diary_request';
  end if;
  if p_book_title is not null and char_length(p_book_title) > 300 then
    raise exception 'book_title_too_long';
  end if;
  if p_student_note is not null and char_length(p_student_note) > 4000 then
    raise exception 'student_note_too_long';
  end if;
  if p_days is null or jsonb_typeof(p_days) <> 'array' or jsonb_array_length(p_days) <> 7 then
    raise exception 'exactly_seven_days_required';
  end if;

  select sa.student_id into v_student_id
  from public.student_accounts sa
  join public.students s on s.id = sa.student_id and s.is_active = true
  join public.user_profiles up on up.id = sa.user_id and up.is_active = true
  join public.user_roles ur on ur.user_id = sa.user_id and ur.role = 'student'::public.app_user_role
  where sa.user_id = p_user_id;

  if v_student_id is null then
    raise exception 'student_account_not_authorized';
  end if;

  if not exists (
    select 1 from public.academic_years ay
    where ay.id = p_academic_year_id and ay.status = 'active'
  ) then
    raise exception 'academic_year_not_active';
  end if;

  -- Validate every submitted day before any modifications.
  for v_day in select value from jsonb_array_elements(p_days) loop
    if jsonb_typeof(v_day) <> 'object' then
      raise exception 'invalid_diary_day';
    end if;
    if exists (
      select 1 from jsonb_object_keys(v_day) k
      where not (k = any(v_allowed_fields))
    ) then
      raise exception 'unexpected_diary_field';
    end if;
    if jsonb_typeof(v_day -> 'day_of_week') <> 'number'
       or (v_day ->> 'day_of_week') !~ '^[1-7]$' then
      raise exception 'invalid_day_of_week';
    end if;
    v_day_number := (v_day ->> 'day_of_week')::integer;
    if v_day_number = any(v_day_numbers) then
      raise exception 'duplicate_day_of_week';
    end if;
    v_day_numbers := array_append(v_day_numbers, v_day_number);

    foreach v_field in array array['quran_pages','book_pages'] loop
      if v_day ? v_field and jsonb_typeof(v_day -> v_field) <> 'null' then
        if jsonb_typeof(v_day -> v_field) <> 'number'
            or (v_day ->> v_field) !~ '^[0-9]{1,4}$' then
          raise exception 'invalid_page_count';
        end if;
        v_integer := (v_day ->> v_field)::integer;
        if v_integer > 1000 then
          raise exception 'page_count_out_of_range';
        end if;
      end if;
    end loop;
    if v_day ? 'quran_activity' and jsonb_typeof(v_day -> 'quran_activity') <> 'null' then
      if jsonb_typeof(v_day -> 'quran_activity') <> 'string'
        or (v_day ->> 'quran_activity') not in ('elifba','quran','surah') then
        raise exception 'invalid_quran_activity';
      end if;
    end if;
    if v_day ? 'memorization_name' and jsonb_typeof(v_day -> 'memorization_name') <> 'null' then
      if jsonb_typeof(v_day -> 'memorization_name') <> 'string'
        or char_length(v_day ->> 'memorization_name') > 120 then
        raise exception 'invalid_memorization_name';
      end if;
    end if;
    foreach v_field in array array[
      'memorization_review','prayer_fajr','prayer_dhuhr','prayer_asr','prayer_maghrib','prayer_isha'
    ] loop
      if v_day ? v_field and jsonb_typeof(v_day -> v_field) not in ('null','boolean') then
        raise exception 'invalid_boolean_field';
      end if;
    end loop;
  end loop;

  -- Serialize concurrent changes per student/year/week (transaction-scoped).
  perform pg_advisory_xact_lock(hashtextextended(
    v_student_id::text || ':' || p_academic_year_id::text || ':' || p_week_number::text, 0
  ));

  select id, status into v_diary_week_id, v_status
    from public.learning_diary_weeks
   where student_id = v_student_id and academic_year_id = p_academic_year_id
     and week_number = p_week_number
   for update;

  if v_diary_week_id is not null and v_status not in ('draft','changes_requested') then
    raise exception 'diary_not_editable';
  end if;

  if v_diary_week_id is null then
    insert into public.learning_diary_weeks
      (student_id, academic_year_id, week_number, student_note, book_title, status)
    values (v_student_id, p_academic_year_id, p_week_number, p_student_note, nullif(btrim(p_book_title), ''), 'draft')
    returning id into v_diary_week_id;
    insert into public.learning_diary_events
      (diary_week_id, actor_user_id, action, from_status, to_status)
    values (v_diary_week_id, p_user_id, 'created', null, 'draft');
  else
    update public.learning_diary_weeks
       set student_note = p_student_note, book_title = nullif(btrim(p_book_title), ''), updated_at = now()
     where id = v_diary_week_id;
  end if;

  for v_day in select value from jsonb_array_elements(p_days) loop
    insert into public.learning_diary_days (
      diary_week_id, day_of_week, quran_pages, book_pages, memorization_review,
      quran_activity, memorization_name,
      prayer_fajr, prayer_dhuhr, prayer_asr, prayer_maghrib, prayer_isha
    ) values (
      v_diary_week_id,
      (v_day ->> 'day_of_week')::integer,
      (v_day ->> 'quran_pages')::integer,
      (v_day ->> 'book_pages')::integer,
      (v_day ->> 'memorization_review')::boolean,
      (v_day ->> 'quran_activity')::text,
      nullif(btrim(v_day ->> 'memorization_name'), ''),
      (v_day ->> 'prayer_fajr')::boolean,
      (v_day ->> 'prayer_dhuhr')::boolean,
      (v_day ->> 'prayer_asr')::boolean,
      (v_day ->> 'prayer_maghrib')::boolean,
      (v_day ->> 'prayer_isha')::boolean
    )
    on conflict (diary_week_id, day_of_week)
    do update set
      quran_pages = excluded.quran_pages,
      book_pages = excluded.book_pages,
      memorization_review = excluded.memorization_review,
      quran_activity = excluded.quran_activity,
      memorization_name = excluded.memorization_name,
      prayer_fajr = excluded.prayer_fajr,
      prayer_dhuhr = excluded.prayer_dhuhr,
      prayer_asr = excluded.prayer_asr,
      prayer_maghrib = excluded.prayer_maghrib,
      prayer_isha = excluded.prayer_isha,
      updated_at = now();
  end loop;

  insert into public.learning_diary_events
    (diary_week_id, actor_user_id, action, from_status, to_status)
  values (v_diary_week_id, p_user_id, 'updated', v_status, coalesce(v_status,'draft'));

  return v_diary_week_id;
end;
$$;


revoke all on function public.save_student_learning_diary_draft_v2(uuid,uuid,integer,text,text,jsonb)
  from public, anon, authenticated;
grant execute on function public.save_student_learning_diary_draft_v2(uuid,uuid,integer,text,text,jsonb)
  to service_role;
