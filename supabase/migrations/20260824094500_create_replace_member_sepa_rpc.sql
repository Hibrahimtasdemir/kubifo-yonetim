-- KUBIFO APP
-- Atomic replacement of an association member SEPA mandate.

create or replace function public.replace_association_member_sepa_mandate(
  p_association_member_id uuid,
  p_mandate_reference varchar,
  p_account_holder varchar,
  p_iban_encrypted text,
  p_iban_last4 char(4),
  p_iban_country_code char(2),
  p_iban_hash char(64),
  p_bic varchar,
  p_bank_name varchar,
  p_mandate_place varchar,
  p_mandate_signed_date date,
  p_collection_day smallint,
  p_authorization_version varchar,
  p_created_by_user_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_new_mandate_id uuid;
begin
  if not exists (
    select 1
    from public.association_members
    where id = p_association_member_id
      and deleted_at is null
  ) then
    raise exception 'association_member_not_found';
  end if;

  update public.association_member_sepa_mandates
  set
    is_active = false,
    revoked_at = current_date,
    revoked_reason = 'Yeni SEPA mandatı ile değiştirildi.',
    updated_at = now()
  where association_member_id = p_association_member_id
    and is_active = true;

  insert into public.association_member_sepa_mandates (
    association_member_id,
    mandate_reference,
    account_holder,
    iban_encrypted,
    iban_last4,
    iban_country_code,
    iban_hash,
    bic,
    bank_name,
    mandate_place,
    mandate_signed_date,
    collection_day,
    authorization_version,
    is_active,
    created_by_user_id
  )
  values (
    p_association_member_id,
    p_mandate_reference,
    p_account_holder,
    p_iban_encrypted,
    p_iban_last4,
    p_iban_country_code,
    p_iban_hash,
    p_bic,
    p_bank_name,
    p_mandate_place,
    p_mandate_signed_date,
    p_collection_day,
    p_authorization_version,
    true,
    p_created_by_user_id
  )
  returning id into v_new_mandate_id;

  return v_new_mandate_id;
end;
$$;

revoke all on function public.replace_association_member_sepa_mandate(
  uuid,
  varchar,
  varchar,
  text,
  char,
  char,
  char,
  varchar,
  varchar,
  varchar,
  date,
  smallint,
  varchar,
  uuid
) from public, anon, authenticated;

grant execute on function public.replace_association_member_sepa_mandate(
  uuid,
  varchar,
  varchar,
  text,
  char,
  char,
  char,
  varchar,
  varchar,
  varchar,
  date,
  smallint,
  varchar,
  uuid
) to service_role;