-- KUBIFO APP
-- E-posta İletişim Merkezi temel veri modeli
--
-- Bu migration:
--   * e-posta kampanya ve taslaklarını
--   * alıcıların kampanya anındaki snapshot bilgilerini
--   * gönderim durumlarını
--   * test e-postası ve servis mesaj kimliklerini
--     saklamak için gerekli tabloları oluşturur.
--
-- Browser rollerinin tablolara doğrudan erişimi yoktur.
-- Tüm erişim server-side service-role client üzerinden yapılır.

begin;

create table if not exists public.email_campaigns (
  id uuid primary key default gen_random_uuid(),

  audience_type text not null,
  target_class_id uuid
    references public.classes(id)
    on update cascade
    on delete set null,

  audience_config jsonb not null default '{}'::jsonb,

  language text not null default 'tr',
  subject text not null,
  body_text text not null,
  body_html text,

  status text not null default 'draft',

  recipient_count integer not null default 0,
  sent_count integer not null default 0,
  failed_count integer not null default 0,
  skipped_count integer not null default 0,

  test_email_address text,
  test_email_sent_at timestamptz,
  test_provider_message_id text,

  provider_name text,
  sent_at timestamptz,

  created_by_user_id uuid
    references auth.users(id)
    on delete set null,

  last_updated_by_user_id uuid
    references auth.users(id)
    on delete set null,

  sent_by_user_id uuid
    references auth.users(id)
    on delete set null,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint email_campaigns_audience_type_check
    check (
      audience_type in (
        'all_guardians',
        'class_guardians',
        'selected_guardians',
        'all_members',
        'selected_members'
      )
    ),

  constraint email_campaigns_language_check
    check (
      language in ('tr', 'de')
    ),

  constraint email_campaigns_status_check
    check (
      status in (
        'draft',
        'prepared',
        'sending',
        'sent',
        'partially_failed',
        'failed',
        'cancelled'
      )
    ),

  constraint email_campaigns_subject_length_check
    check (
      char_length(trim(subject))
      between 1 and 200
    ),

  constraint email_campaigns_body_text_length_check
    check (
      char_length(trim(body_text))
      between 1 and 20000
    ),

  constraint email_campaigns_body_html_length_check
    check (
      body_html is null
      or char_length(body_html) <= 50000
    ),

  constraint email_campaigns_class_audience_check
    check (
      (
        audience_type = 'class_guardians'
        and target_class_id is not null
      )
      or
      (
        audience_type <> 'class_guardians'
        and target_class_id is null
      )
    ),

  constraint email_campaigns_delivery_counts_check
    check (
      recipient_count >= 0
      and sent_count >= 0
      and failed_count >= 0
      and skipped_count >= 0
      and (
        sent_count +
        failed_count +
        skipped_count
      ) <= recipient_count
    ),

  constraint email_campaigns_test_email_check
    check (
      test_email_address is null
      or (
        char_length(trim(test_email_address))
          between 3 and 320
        and position('@' in test_email_address) > 1
      )
    )
);

create table if not exists public.email_campaign_recipients (
  id uuid primary key default gen_random_uuid(),

  campaign_id uuid not null
    references public.email_campaigns(id)
    on update cascade
    on delete cascade,

  recipient_type text not null,

  guardian_id uuid
    references public.guardians(id)
    on update cascade
    on delete set null,

  association_member_id uuid
    references public.association_members(id)
    on update cascade
    on delete set null,

  recipient_name text not null,
  email_address text not null,
  language text not null default 'tr',

  source_label text,
  delivery_status text not null default 'pending',

  provider_message_id text,
  failure_code text,
  failure_message text,
  sent_at timestamptz,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint email_campaign_recipients_type_check
    check (
      recipient_type in (
        'guardian',
        'association_member'
      )
    ),

  constraint email_campaign_recipients_source_check
    check (
      (
        recipient_type = 'guardian'
        and guardian_id is not null
        and association_member_id is null
      )
      or
      (
        recipient_type = 'association_member'
        and guardian_id is null
        and association_member_id is not null
      )
    ),

  constraint email_campaign_recipients_name_length_check
    check (
      char_length(trim(recipient_name))
      between 1 and 200
    ),

  constraint email_campaign_recipients_email_check
    check (
      char_length(trim(email_address))
        between 3 and 320
      and position('@' in email_address) > 1
    ),

  constraint email_campaign_recipients_language_check
    check (
      language in ('tr', 'de')
    ),

  constraint email_campaign_recipients_delivery_status_check
    check (
      delivery_status in (
        'pending',
        'sent',
        'failed',
        'skipped'
      )
    ),

  constraint email_campaign_recipients_failure_message_length_check
    check (
      failure_message is null
      or char_length(failure_message) <= 2000
    )
);

create index if not exists
  email_campaigns_status_created_idx
on public.email_campaigns (
  status,
  created_at desc
);

create index if not exists
  email_campaigns_audience_created_idx
on public.email_campaigns (
  audience_type,
  created_at desc
);

create index if not exists
  email_campaigns_target_class_idx
on public.email_campaigns (
  target_class_id,
  created_at desc
)
where target_class_id is not null;

create index if not exists
  email_campaign_recipients_campaign_status_idx
on public.email_campaign_recipients (
  campaign_id,
  delivery_status,
  created_at
);

create index if not exists
  email_campaign_recipients_guardian_idx
on public.email_campaign_recipients (
  guardian_id,
  created_at desc
)
where guardian_id is not null;

create index if not exists
  email_campaign_recipients_member_idx
on public.email_campaign_recipients (
  association_member_id,
  created_at desc
)
where association_member_id is not null;

create unique index if not exists
  email_campaign_recipients_campaign_email_unique_idx
on public.email_campaign_recipients (
  campaign_id,
  lower(email_address)
);

drop trigger if exists
  email_campaigns_set_updated_at
on public.email_campaigns;

create trigger
  email_campaigns_set_updated_at
before update
on public.email_campaigns
for each row
execute function public.set_updated_at();

drop trigger if exists
  email_campaign_recipients_set_updated_at
on public.email_campaign_recipients;

create trigger
  email_campaign_recipients_set_updated_at
before update
on public.email_campaign_recipients
for each row
execute function public.set_updated_at();

alter table
  public.email_campaigns
enable row level security;

alter table
  public.email_campaign_recipients
enable row level security;

revoke all privileges
on table
  public.email_campaigns,
  public.email_campaign_recipients
from PUBLIC, anon, authenticated;

grant all privileges
on table
  public.email_campaigns,
  public.email_campaign_recipients
to service_role;

comment on table public.email_campaigns is
  'KUBIFO velileri ve dernek üyeleri için hazırlanan e-posta taslakları ve gönderim kampanyaları.';

comment on table public.email_campaign_recipients is
  'Bir e-posta kampanyasının alıcı snapshot kayıtları ve alıcı bazlı gönderim sonuçları.';

comment on column public.email_campaigns.audience_config is
  'Seçili veli veya üye kimlikleri gibi kampanya hedefleme ayarlarının JSON snapshot değeri.';

comment on column public.email_campaigns.status is
  'Taslak hazırlığından tamamlanan gönderime kadar kampanyanın güncel durumu.';

comment on column public.email_campaign_recipients.email_address is
  'Gönderim anında kullanılan e-posta adresinin snapshot değeri.';

comment on column public.email_campaign_recipients.source_label is
  'Alıcının hangi öğrenci, sınıf veya üye kaydı üzerinden kampanyaya dahil edildiğini açıklayan snapshot metni.';

comment on column public.email_campaign_recipients.provider_message_id is
  'E-posta sağlayıcısının alıcı bazında döndürdüğü mesaj kimliği.';

commit;