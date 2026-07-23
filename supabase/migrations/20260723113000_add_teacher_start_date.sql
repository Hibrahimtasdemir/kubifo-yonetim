begin;

alter table public.teachers
  add column if not exists start_date date;

comment on column public.teachers.start_date is
  'Öğretmenin dernekteki görevine başladığı tarih. Teknik created_at alanından bağımsızdır.';

commit;