-- Add voluntary membership support levels while preserving the existing
-- membership_fee_amount + membership_fee_period fields as the financial source
-- of truth.
--
-- Presets are monthly-based:
-- standard 10, bronze 15, silver 20, gold 30, platinum 50 EUR.
-- Yearly selections use the 12-month equivalent.
--
-- The minimum-fee constraint is added NOT VALID so legacy rows do not block
-- the migration. PostgreSQL still enforces it for new/updated rows.

begin;

alter table public.association_members
  add column if not exists membership_support_level text;

update public.association_members
set membership_support_level =
  case
    when (
      membership_fee_period = 'monthly'
      and membership_fee_amount = 10
    ) or (
      membership_fee_period = 'yearly'
      and membership_fee_amount = 120
    ) then 'standard'

    when (
      membership_fee_period = 'monthly'
      and membership_fee_amount = 15
    ) or (
      membership_fee_period = 'yearly'
      and membership_fee_amount = 180
    ) then 'bronze'

    when (
      membership_fee_period = 'monthly'
      and membership_fee_amount = 20
    ) or (
      membership_fee_period = 'yearly'
      and membership_fee_amount = 240
    ) then 'silver'

    when (
      membership_fee_period = 'monthly'
      and membership_fee_amount = 30
    ) or (
      membership_fee_period = 'yearly'
      and membership_fee_amount = 360
    ) then 'gold'

    when (
      membership_fee_period = 'monthly'
      and membership_fee_amount = 50
    ) or (
      membership_fee_period = 'yearly'
      and membership_fee_amount = 600
    ) then 'platinum'

    else 'custom'
  end
where membership_support_level is null;

alter table public.association_members
  alter column membership_support_level set default 'custom',
  alter column membership_support_level set not null;

alter table public.association_members
  add constraint association_members_support_level_check
    check (
      membership_support_level in (
        'standard',
        'bronze',
        'silver',
        'gold',
        'platinum',
        'custom'
      )
    );

alter table public.association_members
  add constraint association_members_active_minimum_fee_check
    check (
      status <> 'active'
      or deleted_at is not null
      or (
        membership_fee_period = 'monthly'
        and membership_fee_amount >= 10
      )
      or (
        membership_fee_period = 'yearly'
        and membership_fee_amount >= 120
      )
    )
    not valid;

commit;