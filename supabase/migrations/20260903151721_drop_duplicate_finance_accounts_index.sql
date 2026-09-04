-- Keep the UNIQUE constraint-backed index:
-- public.finance_accounts_code_key
--
-- Remove only the redundant standalone duplicate index:
-- public.finance_accounts_code_unique_idx

do $$
begin
  if not exists (
    select 1
    from pg_constraint as constraint_record
    join pg_class as table_record
      on table_record.oid = constraint_record.conrelid
    join pg_namespace as schema_record
      on schema_record.oid = table_record.relnamespace
    where schema_record.nspname = 'public'
      and table_record.relname = 'finance_accounts'
      and constraint_record.conname = 'finance_accounts_code_key'
      and constraint_record.contype = 'u'
      and constraint_record.convalidated
  ) then
    raise exception
      'Required UNIQUE constraint finance_accounts_code_key is missing.';
  end if;
end;
$$;

drop index if exists public.finance_accounts_code_unique_idx;
