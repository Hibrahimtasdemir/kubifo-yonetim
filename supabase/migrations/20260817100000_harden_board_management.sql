-- Harden management-board master data at database level.

begin;

do $$
begin
  if exists (
    select 1
    from public.board_positions
    where length(btrim(title)) < 2
       or length(btrim(title)) > 100
       or length(btrim(responsibilities)) < 5
       or length(responsibilities) > 1000
       or (description is not null and length(description) > 500)
       or sort_order < 0
       or sort_order > 9999
  ) then
    raise exception
      'Existing board position data violates the new validation rules.';
  end if;

  if exists (
    select 1
    from public.board_positions
    group by lower(btrim(title))
    having count(*) > 1
  ) then
    raise exception
      'Case-insensitive duplicate board position titles exist.';
  end if;

  if exists (
    select 1
    from public.board_members
    where length(btrim(full_name)) < 2
       or length(btrim(full_name)) > 150
       or (phone is not null and length(phone) > 50)
       or (email is not null and length(email) > 254)
       or (note is not null and length(note) > 500)
  ) then
    raise exception
      'Existing board member data violates the new validation rules.';
  end if;
end;
$$;

alter table public.board_positions
  add constraint board_positions_title_length_check
    check (length(btrim(title)) between 2 and 100),
  add constraint board_positions_responsibilities_length_check
    check (
      length(btrim(responsibilities)) >= 5
      and length(responsibilities) <= 1000
    ),
  add constraint board_positions_description_length_check
    check (description is null or length(description) <= 500),
  add constraint board_positions_sort_order_check
    check (sort_order between 0 and 9999);

alter table public.board_members
  add constraint board_members_full_name_length_check
    check (length(btrim(full_name)) between 2 and 150),
  add constraint board_members_phone_length_check
    check (phone is null or length(phone) <= 50),
  add constraint board_members_email_length_check
    check (email is null or length(email) <= 254),
  add constraint board_members_note_length_check
    check (note is null or length(note) <= 500);

create unique index board_positions_title_normalized_unique_idx
  on public.board_positions (lower(btrim(title)));

commit;