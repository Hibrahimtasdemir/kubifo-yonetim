
-- FIN-01B.7.3
-- Aggregate posted expenses by category name.
-- No payment or expense records are modified.

begin;

create or replace function public.get_finance_expense_category_summary(
  p_month_start date,
  p_month_end date
)
returns table (
  category_name text,
  total_amount numeric,
  expense_count bigint
)
language plpgsql
stable
security invoker
set search_path = ''
as $$
begin
  if p_month_start is null
     or p_month_end is null
     or p_month_start > p_month_end
  then
    raise exception 'Invalid expense category period';
  end if;

  return query
  select
    c.name::text as category_name,
    sum(e.amount)::numeric as total_amount,
    count(*)::bigint as expense_count
  from public.expenses e
  left join public.expense_categories c
    on c.id = e.category_id
  where e.status = 'posted'
    and e.expense_date >= p_month_start
    and e.expense_date <= p_month_end
  group by c.name;
end;
$$;

revoke all on function
  public.get_finance_expense_category_summary(date, date)
from public, anon, authenticated;

grant execute on function
  public.get_finance_expense_category_summary(date, date)
to service_role;

commit;
