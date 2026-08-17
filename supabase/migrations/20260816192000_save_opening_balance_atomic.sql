-- Save or update a finance opening balance atomically.
--
-- The previous server action performed SELECT -> INSERT/UPDATE and could race.
-- This RPC uses one INSERT .. ON CONFLICT operation and preserves the
-- original created_by_user_id on updates.

begin;

create or replace function public.save_finance_opening_balance(
  p_account_id uuid,
  p_balance_date date,
  p_amount numeric,
  p_note text,
  p_actor_user_id uuid
)
returns uuid
language plpgsql
set search_path to 'public'
as $$
declare
  v_account_code text;
  v_saved_balance_id uuid;
  v_normalized_note text;
begin
  if p_account_id is null then
    raise exception 'Finans hesabı belirtilmedi.';
  end if;

  if p_balance_date is null then
    raise exception 'Başlangıç bakiyesi tarihi belirtilmedi.';
  end if;

  if p_amount is null then
    raise exception 'Başlangıç bakiyesi tutarı belirtilmedi.';
  end if;

  if p_actor_user_id is null then
    raise exception 'İşlemi yapan kullanıcı belirtilmedi.';
  end if;

  select code
  into v_account_code
  from public.finance_accounts
  where id = p_account_id
    and is_active = true;

  if not found then
    raise exception 'Seçilen kasa veya banka hesabı bulunamadı.';
  end if;

  if v_account_code = 'cash' and p_amount < 0 then
    raise exception 'Kasa başlangıç bakiyesi negatif olamaz.';
  end if;

  v_normalized_note := nullif(trim(p_note), '');

  if v_normalized_note is not null and length(v_normalized_note) > 500 then
    raise exception 'Başlangıç bakiyesi notu en fazla 500 karakter olabilir.';
  end if;

  insert into public.finance_opening_balances (
    account_id,
    balance_date,
    amount,
    note,
    created_by_user_id,
    updated_by_user_id
  )
  values (
    p_account_id,
    p_balance_date,
    round(p_amount, 2),
    v_normalized_note,
    p_actor_user_id,
    p_actor_user_id
  )
  on conflict (account_id)
  do update
  set
    balance_date = excluded.balance_date,
    amount = excluded.amount,
    note = excluded.note,
    updated_at = now(),
    updated_by_user_id = excluded.updated_by_user_id
  returning id into v_saved_balance_id;

  return v_saved_balance_id;
end;
$$;

alter function public.save_finance_opening_balance(
  uuid,
  date,
  numeric,
  text,
  uuid
)
owner to postgres;

revoke execute
on function public.save_finance_opening_balance(
  uuid,
  date,
  numeric,
  text,
  uuid
)
from PUBLIC, anon, authenticated;

grant execute
on function public.save_finance_opening_balance(
  uuid,
  date,
  numeric,
  text,
  uuid
)
to service_role;

commit;