-- Enforce the core academic-year invariant at database level:
-- at most one academic year may be active at a time.

begin;

do $$
declare
  v_active_year_count integer;
begin
  select count(*)::integer
  into v_active_year_count
  from public.academic_years
  where status = 'active';

  if v_active_year_count > 1 then
    raise exception
      'Cannot enforce one active academic year: % active rows currently exist.',
      v_active_year_count;
  end if;
end;
$$;

create unique index if not exists one_active_academic_year
  on public.academic_years (status)
  where status = 'active';

commit;