-- KUBIFO APP
-- Öğrenci SEPA otomatik tahsilat mandatları
--
-- Çalıştırma sırası:
-- 1. education_fee_plans migration
-- 2. Bu migration
--
-- Tam IBAN bu tabloda açık metin olarak tutulmaz.
-- Uygulama tarafında AES-256-GCM ile şifrelenerek iban_encrypted alanına yazılır.

create extension if not exists pgcrypto;

create table if not exists public.student_sepa_mandates (
  id uuid primary key default gen_random_uuid(),

  student_id uuid not null
    references public.students(id)
    on update cascade
    on delete restrict,

  guardian_id uuid
    references public.guardians(id)
    on update cascade
    on delete set null,

  fee_plan_id uuid
    references public.education_fee_plans(id)
    on update cascade
    on delete set null,

  mandate_reference varchar(35) not null,
  account_holder varchar(150) not null,

  iban_encrypted text not null,
  iban_last4 char(4) not null,
  iban_country_code char(2) not null,
  iban_hash char(64) not null,

  bic varchar(11),
  bank_name varchar(150),

  mandate_place varchar(150) not null,
  mandate_signed_date date not null,
  collection_day smallint not null default 1,

  mandate_type text not null default 'recurring',
  authorization_version varchar(50) not null default 'KUBIFO_SEPA_CORE_V1',

  is_active boolean not null default true,
  revoked_at timestamptz,
  revoked_reason varchar(500),

  created_by uuid,
  updated_by uuid,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint student_sepa_mandates_reference_unique
    unique (mandate_reference),

  constraint student_sepa_mandates_reference_length_check
    check (
      char_length(trim(mandate_reference))
      between 1 and 35
    ),

  constraint student_sepa_mandates_account_holder_check
    check (
      char_length(trim(account_holder))
      between 2 and 150
    ),

  constraint student_sepa_mandates_iban_last4_check
    check (
      iban_last4 ~ '^[0-9A-Z]{4}$'
    ),

  constraint student_sepa_mandates_iban_country_check
    check (
      iban_country_code ~ '^[A-Z]{2}$'
    ),

  constraint student_sepa_mandates_iban_hash_check
    check (
      iban_hash ~ '^[a-f0-9]{64}$'
    ),

  constraint student_sepa_mandates_bic_check
    check (
      bic is null
      or bic ~ '^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$'
    ),

  constraint student_sepa_mandates_collection_day_check
    check (
      collection_day between 1 and 28
    ),

  constraint student_sepa_mandates_type_check
    check (
      mandate_type in (
        'recurring',
        'one_off'
      )
    ),

  constraint student_sepa_mandates_revocation_check
    check (
      (
        is_active = true
        and revoked_at is null
      )
      or
      (
        is_active = false
      )
    )
);

create unique index if not exists
  student_sepa_mandates_one_active_per_student_idx
on public.student_sepa_mandates (student_id)
where is_active = true;

create index if not exists
  student_sepa_mandates_student_history_idx
on public.student_sepa_mandates (
  student_id,
  created_at desc
);

create index if not exists
  student_sepa_mandates_guardian_idx
on public.student_sepa_mandates (guardian_id);

create index if not exists
  student_sepa_mandates_iban_hash_idx
on public.student_sepa_mandates (iban_hash);

create index if not exists
  student_sepa_mandates_active_collection_idx
on public.student_sepa_mandates (
  collection_day,
  student_id
)
where is_active = true;

create or replace function
  public.set_student_sepa_mandates_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists
  set_student_sepa_mandates_updated_at
on public.student_sepa_mandates;

create trigger
  set_student_sepa_mandates_updated_at
before update
on public.student_sepa_mandates
for each row
execute function
  public.set_student_sepa_mandates_updated_at();

alter table
  public.student_sepa_mandates
enable row level security;

revoke all
on table public.student_sepa_mandates
from anon, authenticated;

grant select, insert, update
on table public.student_sepa_mandates
to service_role;

comment on table public.student_sepa_mandates is
  'Öğrencilerin SEPA Basislastschrift mandat geçmişi. Tam IBAN yalnızca şifreli saklanır.';

comment on column public.student_sepa_mandates.iban_encrypted is
  'AES-256-GCM ile şifrelenmiş ve sürümlendirilmiş IBAN yükü.';

comment on column public.student_sepa_mandates.iban_last4 is
  'Liste ve detay ekranlarında güvenli gösterim için IBAN son dört karakteri.';

comment on column public.student_sepa_mandates.iban_hash is
  'Tam IBAN gösterilmeden eşleşme ve mükerrerlik kontrolü için HMAC-SHA256 özeti.';

comment on column public.student_sepa_mandates.mandate_reference is
  'En fazla 35 karakter uzunluğunda benzersiz SEPA mandat referansı.';

comment on column public.student_sepa_mandates.collection_day is
  'Aylık tahsilat günü. Ay sonu sorunlarını önlemek için 1 ile 28 arasında tutulur.';

comment on column public.student_sepa_mandates.authorization_version is
  'Veli tarafından kabul edilen SEPA mandat metninin sürümü.';

comment on column public.student_sepa_mandates.created_by is
  'Kaydı oluşturan uygulama kullanıcısının UUID değeri. Hassas kullanıcı tablolarına FK kurulmaz.';