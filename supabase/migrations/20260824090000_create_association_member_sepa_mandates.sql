-- KUBIFO APP
-- Association member SEPA mandates
-- Full IBAN is never stored in plaintext.

create table if not exists public.association_member_sepa_mandates (
  id uuid primary key default gen_random_uuid(),
  association_member_id uuid not null
    references public.association_members(id) on delete cascade,
  mandate_reference varchar(35) not null unique,
  account_holder varchar(150) not null,
  iban_encrypted text not null,
  iban_last4 char(4) not null,
  iban_country_code char(2) not null,
  iban_hash char(64) not null,
  bic varchar(11),
  bank_name varchar(150),
  mandate_place varchar(120) not null,
  mandate_signed_date date not null,
  collection_day smallint not null default 5,
  authorization_version varchar(50) not null default 'KUBIFO_MEMBER_SEPA_V1',
  is_active boolean not null default true,
  revoked_at date,
  revoked_reason text,
  created_at timestamptz not null default now(),
  created_by_user_id uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),

  constraint association_member_sepa_account_holder_check
    check (char_length(trim(account_holder)) between 2 and 150),
  constraint association_member_sepa_iban_last4_check
    check (iban_last4 ~ '^[0-9A-Z]{4}$'),
  constraint association_member_sepa_iban_country_check
    check (iban_country_code ~ '^[A-Z]{2}$'),
  constraint association_member_sepa_iban_hash_check
    check (iban_hash ~ '^[a-f0-9]{64}$'),
  constraint association_member_sepa_bic_check
    check (bic is null or bic ~ '^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$'),
  constraint association_member_sepa_collection_day_check
    check (collection_day between 1 and 28),
  constraint association_member_sepa_reference_length_check
    check (char_length(trim(mandate_reference)) between 1 and 35),
  constraint association_member_sepa_revocation_check
    check ((is_active = true and revoked_at is null) or is_active = false)
);

create unique index if not exists
  association_member_sepa_one_active_per_member_idx
on public.association_member_sepa_mandates (association_member_id)
where is_active = true;

create index if not exists
  association_member_sepa_member_history_idx
on public.association_member_sepa_mandates (
  association_member_id,
  created_at desc
);

alter table public.association_member_sepa_mandates
  enable row level security;

revoke all on table public.association_member_sepa_mandates
  from anon, authenticated;

grant all on table public.association_member_sepa_mandates
  to service_role;

comment on table public.association_member_sepa_mandates is
  'Üyelerin SEPA otomatik tahsilat yetkileri. Tam IBAN yalnızca şifreli biçimde tutulur.';

comment on column public.association_member_sepa_mandates.iban_encrypted is
  'AES-256-GCM ile uygulama tarafında şifrelenmiş IBAN. Açık IBAN tutulmaz.';