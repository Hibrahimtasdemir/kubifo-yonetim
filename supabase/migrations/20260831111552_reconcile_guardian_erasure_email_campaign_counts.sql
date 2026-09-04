-- KUBIFO APP
-- GDPR-1B2C1.1: Keep email campaign aggregate counts consistent
-- after guardian profile anonymization.
--
-- The guardian anonymization RPC may change pending guardian recipients
-- to skipped. email_campaigns stores denormalized aggregate counters, so
-- after profile_data_erased changes false -> true we recalculate counters
-- only for campaigns that contain recipients linked to that guardian.
--
-- No retention period, PII cleanup expansion, auth cleanup, or UI change
-- is introduced by this migration.

begin;

create or replace function public.reconcile_guardian_erasure_email_campaign_counts()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if
    old.profile_data_erased = false
    and new.profile_data_erased = true
  then
    update public.email_campaigns as ec
    set
      recipient_count = stats.recipient_count,
      sent_count = stats.sent_count,
      failed_count = stats.failed_count,
      skipped_count = stats.skipped_count
    from (
      select
        er.campaign_id,
        count(*)::integer as recipient_count,
        count(*) filter (
          where er.delivery_status = 'sent'
        )::integer as sent_count,
        count(*) filter (
          where er.delivery_status = 'failed'
        )::integer as failed_count,
        count(*) filter (
          where er.delivery_status = 'skipped'
        )::integer as skipped_count
      from public.email_campaign_recipients as er
      where er.campaign_id in (
        select distinct linked.campaign_id
        from public.email_campaign_recipients as linked
        where linked.guardian_id = new.id
      )
      group by er.campaign_id
    ) as stats
    where ec.id = stats.campaign_id;
  end if;

  return new;
end;
$$;

alter function public.reconcile_guardian_erasure_email_campaign_counts()
owner to postgres;

revoke execute
on function public.reconcile_guardian_erasure_email_campaign_counts()
from PUBLIC, anon, authenticated;

drop trigger if exists guardians_reconcile_email_campaign_counts_after_erasure
on public.guardians;

create trigger guardians_reconcile_email_campaign_counts_after_erasure
after update of profile_data_erased
on public.guardians
for each row
when (
  old.profile_data_erased = false
  and new.profile_data_erased = true
)
execute function public.reconcile_guardian_erasure_email_campaign_counts();

comment on function public.reconcile_guardian_erasure_email_campaign_counts() is
  'Recalculates denormalized email_campaigns recipient/sent/failed/skipped counters for campaigns containing a guardian immediately after that guardian profile is anonymized.';

commit;
