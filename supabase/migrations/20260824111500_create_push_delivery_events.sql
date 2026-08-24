-- KUBIFO APP
-- Push event delivery deduplication
-- Prevents the same publish event from creating duplicate system pushes.

create table if not exists public.push_delivery_events (
  id uuid primary key default gen_random_uuid(),
  event_key text not null unique,
  event_type text not null,
  source_id uuid not null,
  created_at timestamptz not null default now()
);

create index if not exists push_delivery_events_source_idx
  on public.push_delivery_events (event_type, source_id, created_at desc);

alter table public.push_delivery_events enable row level security;

revoke all on table public.push_delivery_events from anon, authenticated;
grant all on table public.push_delivery_events to service_role;

comment on table public.push_delivery_events is
  'Aynı publish olayının birden fazla Web Push üretmesini engelleyen teslimat anahtarları.';