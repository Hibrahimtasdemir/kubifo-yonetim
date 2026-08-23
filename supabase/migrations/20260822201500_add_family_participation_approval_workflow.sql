-- KUBIFO Family Participation Center V1
-- Teacher submission + admin approval workflow

alter table public.family_participation_items
  add column if not exists approval_status text not null default 'approved',
  add column if not exists submitted_at timestamptz,
  add column if not exists reviewed_at timestamptz,
  add column if not exists reviewed_by_user_id uuid references public.user_profiles(id) on delete set null,
  add column if not exists review_note text;

update public.family_participation_items
set approval_status = case
  when status = 'draft' then 'draft'
  else 'approved'
end
where approval_status = 'approved';

alter table public.family_participation_items
  drop constraint if exists family_participation_items_approval_status_check;

alter table public.family_participation_items
  add constraint family_participation_items_approval_status_check
  check (approval_status in ('draft', 'pending', 'approved', 'rejected'));

alter table public.family_participation_items
  drop constraint if exists family_participation_items_review_note_length_check;

alter table public.family_participation_items
  add constraint family_participation_items_review_note_length_check
  check (review_note is null or char_length(review_note) <= 2000);

create index if not exists idx_family_participation_items_approval_status
  on public.family_participation_items (approval_status, created_at desc);