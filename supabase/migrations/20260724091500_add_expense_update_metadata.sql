begin;

alter table public.expenses
  add column if not exists updated_at timestamp with time zone,
  add column if not exists updated_by_user_id uuid;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.expenses'::regclass
      and conname = 'expenses_updated_by_user_id_fkey'
  ) then
    alter table public.expenses
      add constraint expenses_updated_by_user_id_fkey
      foreign key (updated_by_user_id)
      references auth.users(id)
      on delete set null;
  end if;
end;
$$;

comment on column public.expenses.updated_at is
  'Gider kaydının en son düzenlendiği zaman. Kayıt hiç düzenlenmediyse NULL kalır.';

comment on column public.expenses.updated_by_user_id is
  'Gider kaydını en son düzenleyen uygulama kullanıcısı.';

commit;