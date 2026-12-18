-- FIN-01B.2: avoid showing an opening balance before its effective date.
-- Replaces only the FIN-01B.1 function; no finance table data is modified.
-- Service-role only. Test in staging before integrating UI.

begin;

create or replace function public.get_finance_account_balances(
  p_as_of_date date,
  p_month_start date,
  p_month_end date
)
returns table (
  account_id uuid,
  account_code text,
  account_name text,
  account_sort_order integer,
  opening_balance_id uuid,
  opening_date date,
  opening_amount numeric,
  total_income numeric,
  total_expense numeric,
  monthly_income numeric,
  monthly_expense numeric,
  current_balance numeric
)
language plpgsql
stable
security invoker
set search_path = ''
as $$
begin
  if p_as_of_date is null or p_month_start is null or p_month_end is null then
    raise exception 'FIN-01: date parameters cannot be null';
  end if;

  if p_month_start > p_month_end then
    raise exception 'FIN-01: invalid month bounds';
  end if;

  return query
  select
    fa.id,
    fa.code,
    fa.name,
    fa.sort_order,
    ob.id,
    ob.balance_date,
    ob.amount,
    coalesce(p.income, 0::numeric),
    coalesce(e.expense, 0::numeric),
    coalesce(p.month_income, 0::numeric),
    coalesce(e.month_expense, 0::numeric),
    case
      when ob.id is null or ob.balance_date > p_as_of_date then null::numeric
      else ob.amount + coalesce(p.income, 0::numeric) - coalesce(e.expense, 0::numeric)
    end
  from public.finance_accounts fa
  left join public.finance_opening_balances ob
    on ob.account_id = fa.id
  left join lateral (
    select
      coalesce(sum(pay.amount), 0::numeric) as income,
      coalesce(sum(pay.amount) filter (
        where pay.payment_date between p_month_start and p_month_end
      ), 0::numeric) as month_income
    from public.payments pay
    where pay.status = 'posted'
      and pay.payment_method = fa.code
      and pay.payment_date <= p_as_of_date
      and ob.balance_date is not null
      and pay.payment_date > ob.balance_date
  ) p on true
  left join lateral (
    select
      coalesce(sum(exp.amount), 0::numeric) as expense,
      coalesce(sum(exp.amount) filter (
        where exp.expense_date between p_month_start and p_month_end
      ), 0::numeric) as month_expense
    from public.expenses exp
    where exp.status = 'posted'
      and exp.payment_method = fa.code
      and exp.expense_date <= p_as_of_date
      and ob.balance_date is not null
      and exp.expense_date > ob.balance_date
  ) e on true
  where fa.is_active = true
  order by fa.sort_order, fa.name;
end;
$$;

revoke all on function public.get_finance_account_balances(date, date, date)
  from public, anon, authenticated;
grant execute on function public.get_finance_account_balances(date, date, date)
  to service_role;

commit;
