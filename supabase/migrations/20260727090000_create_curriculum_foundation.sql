-- KUBIFO curriculum foundation
--
-- This migration introduces:
--   * education levels used by KUBIFO classes
--   * association academic-year calendar metadata
--   * NRW school-break records
--   * annual curriculum programs
--   * fixed weekly curriculum content for İtikat, Siyer, Ahlak and İbadet
--
-- Browser-facing roles continue to have no direct table access.
-- Application access remains server-side through the service-role client.

begin;

create table if not exists public.education_levels (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name_tr text not null,
  name_de text not null,
  age_label_tr text,
  age_label_de text,
  sort_order smallint not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint education_levels_code_not_blank
    check (length(trim(code)) > 0),
  constraint education_levels_name_tr_not_blank
    check (length(trim(name_tr)) > 0),
  constraint education_levels_name_de_not_blank
    check (length(trim(name_de)) > 0),
  constraint education_levels_sort_order_check
    check (sort_order >= 0)
);

create table if not exists public.academic_years (
  id uuid primary key default gen_random_uuid(),
  label text not null unique,
  association_start_date date not null,
  association_end_date date not null,
  default_meeting_weekday smallint not null default 6,
  status text not null default 'draft',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint academic_years_label_not_blank
    check (length(trim(label)) > 0),
  constraint academic_years_valid_date_range
    check (association_end_date >= association_start_date),
  constraint academic_years_weekday_check
    check (default_meeting_weekday between 1 and 7),
  constraint academic_years_status_check
    check (status in ('draft', 'active', 'archived'))
);

create table if not exists public.school_breaks (
  id uuid primary key default gen_random_uuid(),
  academic_year_id uuid not null references public.academic_years(id) on delete cascade,
  code text not null,
  name_tr text not null,
  name_de text not null,
  break_type text not null,
  starts_on date not null,
  ends_on date not null,
  blocks_lessons boolean not null default true,
  source_type text not null default 'official_nrw',
  source_name text,
  source_url text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint school_breaks_academic_year_code_key
    unique (academic_year_id, code),
  constraint school_breaks_code_not_blank
    check (length(trim(code)) > 0),
  constraint school_breaks_name_tr_not_blank
    check (length(trim(name_tr)) > 0),
  constraint school_breaks_name_de_not_blank
    check (length(trim(name_de)) > 0),
  constraint school_breaks_valid_date_range
    check (ends_on >= starts_on),
  constraint school_breaks_type_check
    check (
      break_type in (
        'summer',
        'autumn',
        'christmas',
        'winter',
        'easter',
        'pentecost',
        'movable',
        'association_closure'
      )
    ),
  constraint school_breaks_source_type_check
    check (source_type in ('official_nrw', 'manual'))
);

create table if not exists public.curriculum_programs (
  id uuid primary key default gen_random_uuid(),
  education_level_id uuid not null references public.education_levels(id) on delete restrict,
  academic_year_id uuid not null references public.academic_years(id) on delete restrict,
  title text not null,
  age_group_label text,
  version_number smallint not null default 1,
  total_weeks smallint not null default 40,
  atlasia_reference_academic_year text,
  atlasia_uses_previous_year boolean not null default true,
  source_document_name text,
  status text not null default 'draft',
  notes text,
  created_by_user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint curriculum_programs_level_year_version_key
    unique (education_level_id, academic_year_id, version_number),
  constraint curriculum_programs_title_not_blank
    check (length(trim(title)) > 0),
  constraint curriculum_programs_version_check
    check (version_number >= 1),
  constraint curriculum_programs_total_weeks_check
    check (total_weeks between 1 and 52),
  constraint curriculum_programs_status_check
    check (status in ('draft', 'published', 'archived'))
);

create table if not exists public.curriculum_weeks (
  id uuid primary key default gen_random_uuid(),
  curriculum_program_id uuid not null references public.curriculum_programs(id) on delete cascade,
  week_number smallint not null,
  main_theme text not null,
  itikat_content text not null,
  siyer_content text not null,
  ahlak_content text not null,
  ibadet_content text not null,
  weekly_hadith text,
  atlasia_content text not null,
  editorial_completion_fields text[] not null default '{}'::text[],
  editorial_notes text,
  source_reference text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint curriculum_weeks_program_week_key
    unique (curriculum_program_id, week_number),
  constraint curriculum_weeks_number_check
    check (week_number between 1 and 52),
  constraint curriculum_weeks_main_theme_not_blank
    check (length(trim(main_theme)) > 0),
  constraint curriculum_weeks_itikat_not_blank
    check (length(trim(itikat_content)) > 0),
  constraint curriculum_weeks_siyer_not_blank
    check (length(trim(siyer_content)) > 0),
  constraint curriculum_weeks_ahlak_not_blank
    check (length(trim(ahlak_content)) > 0),
  constraint curriculum_weeks_ibadet_not_blank
    check (length(trim(ibadet_content)) > 0),
  constraint curriculum_weeks_atlasia_not_blank
    check (length(trim(atlasia_content)) > 0),
  constraint curriculum_weeks_editorial_fields_check
    check (
      editorial_completion_fields
      <@ array['itikat', 'siyer', 'ahlak', 'ibadet']::text[]
    )
);

alter table public.classes
  add column if not exists education_level_id uuid;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'classes_education_level_id_fkey'
      and conrelid = 'public.classes'::regclass
  ) then
    alter table public.classes
      add constraint classes_education_level_id_fkey
      foreign key (education_level_id)
      references public.education_levels(id)
      on delete set null;
  end if;
end;
$$;

create index if not exists education_levels_active_sort_idx
  on public.education_levels (is_active, sort_order, name_tr);

create index if not exists school_breaks_academic_year_dates_idx
  on public.school_breaks (academic_year_id, starts_on, ends_on);

create index if not exists curriculum_programs_academic_year_idx
  on public.curriculum_programs (academic_year_id, status);

create index if not exists curriculum_programs_education_level_idx
  on public.curriculum_programs (education_level_id, status);

create index if not exists curriculum_weeks_program_number_idx
  on public.curriculum_weeks (curriculum_program_id, week_number);

create index if not exists classes_education_level_id_idx
  on public.classes (education_level_id);

drop trigger if exists education_levels_set_updated_at on public.education_levels;
create trigger education_levels_set_updated_at
before update on public.education_levels
for each row execute function public.set_updated_at();

drop trigger if exists academic_years_set_updated_at on public.academic_years;
create trigger academic_years_set_updated_at
before update on public.academic_years
for each row execute function public.set_updated_at();

drop trigger if exists school_breaks_set_updated_at on public.school_breaks;
create trigger school_breaks_set_updated_at
before update on public.school_breaks
for each row execute function public.set_updated_at();

drop trigger if exists curriculum_programs_set_updated_at on public.curriculum_programs;
create trigger curriculum_programs_set_updated_at
before update on public.curriculum_programs
for each row execute function public.set_updated_at();

drop trigger if exists curriculum_weeks_set_updated_at on public.curriculum_weeks;
create trigger curriculum_weeks_set_updated_at
before update on public.curriculum_weeks
for each row execute function public.set_updated_at();

alter table public.education_levels enable row level security;
alter table public.academic_years enable row level security;
alter table public.school_breaks enable row level security;
alter table public.curriculum_programs enable row level security;
alter table public.curriculum_weeks enable row level security;

revoke all privileges
on table
  public.education_levels,
  public.academic_years,
  public.school_breaks,
  public.curriculum_programs,
  public.curriculum_weeks
from PUBLIC, anon, authenticated;

grant all privileges
on table
  public.education_levels,
  public.academic_years,
  public.school_breaks,
  public.curriculum_programs,
  public.curriculum_weeks
to service_role;

-- KUBIFO education levels
insert into public.education_levels (
  code,
  name_tr,
  name_de,
  age_label_tr,
  age_label_de,
  sort_order,
  is_active
)
values
  ('preschool_grade_1', 'Okul Öncesi + 1. Sınıf', 'Vorschule + 1. Klasse', null, null, 10, true),
  ('grade_2', '2. Sınıf', '2. Klasse', null, null, 20, true),
  ('grade_3', '3. Sınıf', '3. Klasse', null, null, 30, true),
  ('grade_4', '4. Sınıf', '4. Klasse', null, null, 40, true),
  ('grade_5', '5. Sınıf', '5. Klasse', null, null, 50, true),
  ('grade_6', '6. Sınıf', '6. Klasse', '11 yaş grubu', 'Altersgruppe 11 Jahre', 60, true)
on conflict (code) do update
set
  name_tr = excluded.name_tr,
  name_de = excluded.name_de,
  age_label_tr = excluded.age_label_tr,
  age_label_de = excluded.age_label_de,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active,
  updated_at = now();

-- Association teaching window for the 2026-2027 school year.
-- The first lesson is the first Saturday after NRW schools reopen.
insert into public.academic_years (
  label,
  association_start_date,
  association_end_date,
  default_meeting_weekday,
  status,
  notes
)
values (
  '2026-2027',
  date '2026-09-05',
  date '2027-07-17',
  6,
  'active',
  'NRW okul takvimine göre Cumartesi ders dönemi. Resmî tatiller ders haftası sayacını ilerletmez. 40 haftalık tarihlendirme ve olası telafi günü sonraki takvim aşamasında üretilecektir.'
)
on conflict (label) do update
set
  association_start_date = excluded.association_start_date,
  association_end_date = excluded.association_end_date,
  default_meeting_weekday = excluded.default_meeting_weekday,
  status = excluded.status,
  notes = excluded.notes,
  updated_at = now();

-- NRW official school breaks relevant to the 2026-2027 association cycle.
with target_year as (
  select id
  from public.academic_years
  where label = '2026-2027'
)
insert into public.school_breaks (
  academic_year_id,
  code,
  name_tr,
  name_de,
  break_type,
  starts_on,
  ends_on,
  blocks_lessons,
  source_type,
  source_name,
  source_url,
  notes
)
select
  target_year.id,
  seed.code,
  seed.name_tr,
  seed.name_de,
  seed.break_type,
  seed.starts_on,
  seed.ends_on,
  true,
  'official_nrw',
  'Ministerium für Schule und Bildung des Landes Nordrhein-Westfalen',
  'https://www.schulministerium.nrw/service/ferienordnung-fuer-nordrhein-westfalen-fuer-die-schuljahre-bis-202930',
  seed.notes
from target_year
cross join (
  values
    ('summer_2026', 'Yaz Tatili 2026', 'Sommerferien 2026', 'summer', date '2026-07-20', date '2026-09-01', 'Dernek dönemi bu tatilden sonraki ilk Cumartesi başlar.'),
    ('autumn_2026', 'Sonbahar Tatili 2026', 'Herbstferien 2026', 'autumn', date '2026-10-17', date '2026-10-31', null),
    ('christmas_2026', 'Noel Tatili 2026/2027', 'Weihnachtsferien 2026/2027', 'christmas', date '2026-12-23', date '2027-01-06', null),
    ('easter_2027', 'Paskalya Tatili 2027', 'Osterferien 2027', 'easter', date '2027-03-22', date '2027-04-03', null),
    ('pentecost_2027', 'Pfingsten Tatili 2027', 'Pfingstferien 2027', 'pentecost', date '2027-05-18', date '2027-05-18', 'Tek günlük resmî NRW tatili; Cumartesi dersine doğrudan denk gelmez.'),
    ('summer_2027', 'Yaz Tatili 2027', 'Sommerferien 2027', 'summer', date '2027-07-19', date '2027-08-31', 'Dernek eğitimi bu tatilden önce tamamlanır.')
) as seed(code, name_tr, name_de, break_type, starts_on, ends_on, notes)
on conflict (academic_year_id, code) do update
set
  name_tr = excluded.name_tr,
  name_de = excluded.name_de,
  break_type = excluded.break_type,
  starts_on = excluded.starts_on,
  ends_on = excluded.ends_on,
  blocks_lessons = excluded.blocks_lessons,
  source_type = excluded.source_type,
  source_name = excluded.source_name,
  source_url = excluded.source_url,
  notes = excluded.notes,
  updated_at = now();

-- 6th grade / 11-year-old pilot curriculum program.
insert into public.curriculum_programs (
  education_level_id,
  academic_year_id,
  title,
  age_group_label,
  version_number,
  total_weeks,
  atlasia_reference_academic_year,
  atlasia_uses_previous_year,
  source_document_name,
  status,
  notes
)
select
  education_levels.id,
  academic_years.id,
  '6. Sınıf — 11 Yaş Grubu 40 Haftalık Müfredat',
  '11 yaş grubu',
  1,
  40,
  '2025-2026',
  true,
  '11_yaş_Yıllık_MÜFREDAT_Planı.pdf',
  'draft',
  'Pilot sürümde ilk dört hafta aktarılmıştır. İtikat, Siyer, Ahlak ve İbadet her hafta zorunludur. Kaynak dokümanda eksik olan alanlar editoryal tamamlama olarak işaretlenir.'
from public.education_levels
cross join public.academic_years
where education_levels.code = 'grade_6'
  and academic_years.label = '2026-2027'
on conflict (education_level_id, academic_year_id, version_number) do update
set
  title = excluded.title,
  age_group_label = excluded.age_group_label,
  total_weeks = excluded.total_weeks,
  atlasia_reference_academic_year = excluded.atlasia_reference_academic_year,
  atlasia_uses_previous_year = excluded.atlasia_uses_previous_year,
  source_document_name = excluded.source_document_name,
  status = excluded.status,
  notes = excluded.notes,
  updated_at = now();

-- Pilot: first four weeks from the uploaded 11-year-old annual plan.
with target_program as (
  select curriculum_programs.id
  from public.curriculum_programs
  join public.education_levels
    on education_levels.id = curriculum_programs.education_level_id
  join public.academic_years
    on academic_years.id = curriculum_programs.academic_year_id
  where education_levels.code = 'grade_6'
    and academic_years.label = '2026-2027'
    and curriculum_programs.version_number = 1
)
insert into public.curriculum_weeks (
  curriculum_program_id,
  week_number,
  main_theme,
  itikat_content,
  siyer_content,
  ahlak_content,
  ibadet_content,
  weekly_hadith,
  atlasia_content,
  editorial_completion_fields,
  editorial_notes,
  source_reference
)
select
  target_program.id,
  seed.week_number,
  seed.main_theme,
  seed.itikat_content,
  seed.siyer_content,
  seed.ahlak_content,
  seed.ibadet_content,
  seed.weekly_hadith,
  seed.atlasia_content,
  seed.editorial_completion_fields,
  seed.editorial_notes,
  seed.source_reference
from target_program
cross join (
  values
    (
      1::smallint,
      'GÜZEL DAVRANIŞ',
      'Allah’a İman — Rabbimiz her şeyi bizim için yarattı.',
      'Peygamberler, Peygamberimizin geleceğini müjdeliyordu.',
      'Güzel davranışların Allah’ın sevgisini kazandırdığını fark etme; günlük hayatta nezaket, yardımseverlik ve sorumlulukla davranma.',
      'Müslüman olmanın ilk şartı: Kelime-i Şehadet.',
      'Allah güzeldir, güzeli sever.',
      'Esma-ül Hüsna / Neunundneunzig / Ninety-Nine — Sayfa 8-9 veya Kur’an’daki Kelimelerim / Mein Kleines Wörterbuch / Name-Place-Animal-Thing — Sayfa 10-11.',
      array['ahlak']::text[],
      'Kaynak dokümanın ilk haftasında Ahlak satırı ayrıca yazılmadığı için haftanın ana temasına uygun pedagojik içerikle tamamlandı.',
      '11 Yaş Grubu Yıllık Müfredat Planı, sayfa 1'
    ),
    (
      2::smallint,
      'SELAMLAŞMA ADABI',
      'Allah’ın varlığına ve birliğine inanıyoruz.',
      'Efendimizin doğumu.',
      'Selamlaşma adabı.',
      'Besmele.',
      'Selamı aranızda yayınız.',
      'Siyer / Muhammed (Fsmi) / PBUH — Sayfa 12-13 veya Sayfa 22-25.',
      array[]::text[],
      null,
      '11 Yaş Grubu Yıllık Müfredat Planı, sayfa 1'
    ),
    (
      3::smallint,
      'DAYANIŞMA',
      'Allah bizi korur ve gözetir.',
      'Peygamber Efendimizin doğumu sırasında yaşanan olaylar.',
      'Gerektiğinde iş birliği yapma ve dayanışma içinde hareket etme.',
      'İslam’ın şartlarını hatırlama; namazın bedene olan faydaları.',
      'Dinde namazın yeri, vücutta başın yeri gibidir.',
      'Leyla’nın Günlüğü / Leylas Tagebuch / Diary of Layla — Sayfa 26-27 veya Çek Liste / CheckList — Sayfa 36-37.',
      array[]::text[],
      null,
      '11 Yaş Grubu Yıllık Müfredat Planı, sayfa 1'
    ),
    (
      4::smallint,
      'MERHAMET',
      'Her şey Allah’ı zikreder.',
      'Efendimizin merhametli davranış örnekleri.',
      'Merhametli olma; küçükleri, büyükleri, ihtiyaç sahiplerini ve canlıları gözetme.',
      'Namaz.',
      'Küçüklerimize merhamet etmeyen, büyüklerimize saygı göstermeyen bizden değildir.',
      'Eğer Olsaydı-Olmasaydı / Was Wäre Wenn… / What If? — Sayfa 38-39 veya Zoom — Sayfa 30-35.',
      array[]::text[],
      null,
      '11 Yaş Grubu Yıllık Müfredat Planı, sayfa 1-2'
    )
) as seed(
  week_number,
  main_theme,
  itikat_content,
  siyer_content,
  ahlak_content,
  ibadet_content,
  weekly_hadith,
  atlasia_content,
  editorial_completion_fields,
  editorial_notes,
  source_reference
)
on conflict (curriculum_program_id, week_number) do update
set
  main_theme = excluded.main_theme,
  itikat_content = excluded.itikat_content,
  siyer_content = excluded.siyer_content,
  ahlak_content = excluded.ahlak_content,
  ibadet_content = excluded.ibadet_content,
  weekly_hadith = excluded.weekly_hadith,
  atlasia_content = excluded.atlasia_content,
  editorial_completion_fields = excluded.editorial_completion_fields,
  editorial_notes = excluded.editorial_notes,
  source_reference = excluded.source_reference,
  updated_at = now();

commit;