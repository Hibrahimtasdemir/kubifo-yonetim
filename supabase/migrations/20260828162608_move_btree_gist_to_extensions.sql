-- KUBIFO extension schema hardening
--
-- Supabase Security Advisor warns when extensions are installed in public.
-- btree_gist is required by facility_bookings_no_overlap, so it must not be
-- dropped. The extension is relocatable and the target extensions schema
-- already exists in Supabase.
--
-- Keep migration history immutable: the baseline remains unchanged and this
-- follow-up migration relocates the existing extension safely.

begin;

do $$
declare
  current_extension_schema text;
begin
  select n.nspname
  into current_extension_schema
  from pg_extension e
  join pg_namespace n on n.oid = e.extnamespace
  where e.extname = 'btree_gist';

  if current_extension_schema is null then
    raise exception 'btree_gist extension is not installed';
  end if;

  if current_extension_schema = 'public' then
    alter extension btree_gist set schema extensions;
  elsif current_extension_schema <> 'extensions' then
    raise exception
      'btree_gist is installed in unexpected schema: %',
      current_extension_schema;
  end if;
end
$$;

commit;
