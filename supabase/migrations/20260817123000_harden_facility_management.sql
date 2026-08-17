-- Harden facility area and booking data quality.
--
-- Existing overlap protection remains authoritative:
-- facility_bookings_no_overlap prevents planned/confirmed bookings
-- from overlapping for the same area.
--
-- This migration adds length/normalization constraints and enforces a
-- consistent cancellation state at database level.

begin;

do $$
begin
  if exists (
    select 1
    from public.facility_areas
    where length(btrim(name)) < 2
       or length(btrim(name)) > 100
       or (description is not null and length(description) > 500)
       or sort_order < 0
       or sort_order > 9999
  ) then
    raise exception
      'Existing facility area data violates the new validation rules.';
  end if;

  if exists (
    select 1
    from public.facility_areas
    group by lower(btrim(name))
    having count(*) > 1
  ) then
    raise exception
      'Case-insensitive duplicate facility area names exist.';
  end if;

  if exists (
    select 1
    from public.facility_bookings
    where length(btrim(purpose)) < 2
       or length(btrim(purpose)) > 200
       or length(btrim(responsible_name)) < 2
       or length(btrim(responsible_name)) > 150
       or length(btrim(responsible_phone)) < 1
       or length(btrim(responsible_phone)) > 50
       or (responsible_email is not null and length(responsible_email) > 254)
       or (note is not null and length(note) > 1000)
       or (
         status = 'cancelled'
         and (
           cancelled_at is null
           or cancellation_reason is null
           or length(btrim(cancellation_reason)) < 3
           or length(cancellation_reason) > 500
         )
       )
       or (
         status <> 'cancelled'
         and (
           cancelled_at is not null
           or cancellation_reason is not null
         )
       )
  ) then
    raise exception
      'Existing facility booking data violates the new validation rules.';
  end if;
end;
$$;

alter table public.facility_areas
  add constraint facility_areas_name_length_check
    check (length(btrim(name)) between 2 and 100),
  add constraint facility_areas_description_length_check
    check (description is null or length(description) <= 500),
  add constraint facility_areas_sort_order_check
    check (sort_order between 0 and 9999);

create unique index facility_areas_name_normalized_unique_idx
  on public.facility_areas (lower(btrim(name)));

alter table public.facility_bookings
  add constraint facility_bookings_purpose_length_check
    check (length(btrim(purpose)) between 2 and 200),
  add constraint facility_bookings_responsible_name_length_check
    check (length(btrim(responsible_name)) between 2 and 150),
  add constraint facility_bookings_responsible_phone_length_check
    check (length(btrim(responsible_phone)) between 1 and 50),
  add constraint facility_bookings_responsible_email_length_check
    check (responsible_email is null or length(responsible_email) <= 254),
  add constraint facility_bookings_note_length_check
    check (note is null or length(note) <= 1000),
  add constraint facility_bookings_cancellation_state_check
    check (
      (
        status = 'cancelled'
        and cancelled_at is not null
        and cancellation_reason is not null
        and length(btrim(cancellation_reason)) between 3 and 500
      )
      or
      (
        status <> 'cancelled'
        and cancelled_at is null
        and cancellation_reason is null
      )
    );

commit;