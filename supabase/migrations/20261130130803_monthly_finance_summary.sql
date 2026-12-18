
-- FIN-01B.6
-- Monthly finance summary: posted payments and expenses.
-- Read-only aggregation. No finance records are modified.

begin;

create or replace function public.get_monthly_finance_summary(
  p_month_start date,
  p_month_end date
)
returns table (
  total_income numeric,
  total_expense numeric,
  net_amount numeric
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
    raise exception 'Invalid finance period';
  end if;

  return query
  select
    i.amount,
    e.amount,
    i.amount - e.amount
  from (
    select coalesce(sum(p.amount), 0)::numeric as amount
    from public.payments p
    where p.status = 'posted'
      and p.payment_date >= p_month_start
      and p.payment_date <= p_month_end
  ) i
  cross join (
    select coalesce(sum(x.amount), 0)::numeric as amount
    from public.expenses x
    where x.status = 'posted'
      and x.expense_date >= p_month_start
      and x.expense_date <= p_month_end
  ) e;
end;
$$;

revoke all on function public.get_monthly_finance_summary(date, date)
from public, anon, authenticated;

grant execute on function public.get_monthly_finance_summary(date, date)
to service_role;

commit;
