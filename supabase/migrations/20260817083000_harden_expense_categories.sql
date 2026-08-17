-- Harden expense category data quality at database level.

begin;

do $$
begin
  if exists (
    select 1
    from public.expense_categories
    where length(btrim(name)) < 2
       or length(btrim(name)) > 100
       or sort_order < 0
       or sort_order > 9999
       or (description is not null and length(description) > 500)
  ) then
    raise exception
      'Existing expense category data violates the new validation rules.';
  end if;

  if exists (
    select 1
    from public.expense_categories
    group by lower(btrim(name))
    having count(*) > 1
  ) then
    raise exception
      'Case-insensitive duplicate expense category names exist.';
  end if;
end;
$$;

alter table public.expense_categories
  add constraint expense_categories_name_length_check
    check (length(btrim(name)) between 2 and 100),
  add constraint expense_categories_sort_order_check
    check (sort_order between 0 and 9999),
  add constraint expense_categories_description_length_check
    check (description is null or length(description) <= 500);

create unique index expense_categories_name_normalized_unique_idx
  on public.expense_categories (lower(btrim(name)));

commit;