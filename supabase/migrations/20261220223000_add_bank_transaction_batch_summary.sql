-- BANK-01C.4.2
-- Batch-scoped bank transaction summaries.
-- Preserve the existing four-parameter RPC interface.
-- Read-only. No financial posting.

begin;

create or replace function public.get_bank_transaction_summary_scoped(
  p_date_from date default null,
  p_date_to date default null,
  p_direction text default null,
  p_status text default null,
  p_batch_id uuid default null
)
returns table (
  total_count bigint,
  incoming_cents text,
  outgoing_cents text,
  needs_review_count bigint
)
language plpgsql
stable
security invoker
set search_path = ''
as $$
begin

  if p_date_from is not null
    and p_date_to is not null
    and p_date_from > p_date_to
  then
    raise exception 'Invalid bank transaction date range.';
  end if;

  if p_direction is not null
    and p_direction not in (
      'incoming',
      'outgoing'
    )
  then
    raise exception 'Invalid bank transaction direction.';
  end if;

  if p_status is not null
    and p_status not in (
      'pending',
      'needs_review',
      'partially_allocated',
      'allocated',
      'ignored'
    )
  then
    raise exception 'Invalid bank transaction status.';
  end if;

  return query
  select
    count(*) as total_count,

    trunc(
      coalesce(
        sum(bt.amount) filter (
          where bt.amount > 0
        ),
        0
      ) * 100
    )::text as incoming_cents,

    trunc(
      coalesce(
        sum(-bt.amount) filter (
          where bt.amount < 0
        ),
        0
      ) * 100
    )::text as outgoing_cents,

    count(*) filter (
      where bt.status = 'needs_review'
    ) as needs_review_count

  from public.bank_transactions bt

  where
    (
      p_batch_id is null
      or bt.batch_id = p_batch_id
    )
    and
    (
      p_date_from is null
      or bt.booking_date >= p_date_from
    )
    and
    (
      p_date_to is null
      or bt.booking_date <= p_date_to
    )
    and
    (
      p_direction is null
      or (
        p_direction = 'incoming'
        and bt.amount > 0
      )
      or (
        p_direction = 'outgoing'
        and bt.amount < 0
      )
    )
    and
    (
      p_status is null
      or bt.status = p_status
    );

end;
$$;

revoke all on function
  public.get_bank_transaction_summary_scoped(
    date,
    date,
    text,
    text,
    uuid
  )
from public, anon, authenticated;

grant execute on function
  public.get_bank_transaction_summary_scoped(
    date,
    date,
    text,
    text,
    uuid
  )
to service_role;

-- Preserve backward compatibility.
-- Existing callers continue to use the original RPC.

create or replace function public.get_bank_transaction_summary(
  p_date_from date default null,
  p_date_to date default null,
  p_direction text default null,
  p_status text default null
)
returns table (
  total_count bigint,
  incoming_cents text,
  outgoing_cents text,
  needs_review_count bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  select *
  from public.get_bank_transaction_summary_scoped(
    p_date_from,
    p_date_to,
    p_direction,
    p_status,
    null::uuid
  );
$$;

revoke all on function
  public.get_bank_transaction_summary(
    date,
    date,
    text,
    text
  )
from public, anon, authenticated;

grant execute on function
  public.get_bank_transaction_summary(
    date,
    date,
    text,
    text
  )
to service_role;

comment on function
  public.get_bank_transaction_summary_scoped(
    date,
    date,
    text,
    text,
    uuid
  )
is
  'BANK-01C: Read-only bank transaction summaries with optional import batch filtering.';

commit;