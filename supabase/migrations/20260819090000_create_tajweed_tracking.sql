-- Tecvid tracking foundation
-- Source catalog is based on the user-provided 46-page scanned Tecvid PDF.
-- A missing progress row means the topic has not been started yet.

create table if not exists public.tajweed_sections (
  id uuid primary key default gen_random_uuid(),
  section_code text not null unique,
  title_tr text not null,
  title_de text not null,
  sort_order smallint not null unique,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint tajweed_sections_code_check
    check (section_code ~ '^[a-z0-9_]+$'),
  constraint tajweed_sections_title_tr_check
    check (char_length(trim(title_tr)) between 1 and 200),
  constraint tajweed_sections_title_de_check
    check (char_length(trim(title_de)) between 1 and 200),
  constraint tajweed_sections_sort_order_check
    check (sort_order between 1 and 100)
);

comment on table public.tajweed_sections is
  'Tecvid konu kataloğunun öğretim amaçlı ana bölümleri.';

create table if not exists public.tajweed_topics (
  id uuid primary key default gen_random_uuid(),
  section_id uuid not null
    references public.tajweed_sections(id) on delete restrict,
  topic_code text not null unique,
  title_tr text not null,
  title_de text not null,
  source_page_start smallint not null,
  source_page_end smallint not null,
  difficulty_level smallint not null default 1,
  sort_order smallint not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint tajweed_topics_code_check
    check (topic_code ~ '^[a-z0-9_]+$'),
  constraint tajweed_topics_title_tr_check
    check (char_length(trim(title_tr)) between 1 and 250),
  constraint tajweed_topics_title_de_check
    check (char_length(trim(title_de)) between 1 and 250),
  constraint tajweed_topics_source_page_check
    check (
      source_page_start between 1 and 200
      and source_page_end between source_page_start and 200
    ),
  constraint tajweed_topics_difficulty_check
    check (difficulty_level between 1 and 5),
  constraint tajweed_topics_sort_order_check
    check (sort_order between 1 and 500),
  constraint tajweed_topics_unique_section_order
    unique (section_id, sort_order)
);

comment on table public.tajweed_topics is
  'Öğrenciler için ortak Tecvid kazanım kataloğu. Kaynak sayfalar kullanıcının Tecvid PDF''sindeki basılı sayfa numaralarıdır.';

create table if not exists public.student_tajweed_progress (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null
    references public.students(id) on delete cascade,
  tajweed_topic_id uuid not null
    references public.tajweed_topics(id) on delete restrict,
  status text not null,
  started_at date,
  completed_at date,
  last_reviewed_at date,
  teacher_note text,
  assessed_by_user_id uuid
    references public.user_profiles(id) on delete set null,
  assessed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint student_tajweed_progress_status_check
    check (status in ('learning', 'completed')),
  constraint student_tajweed_progress_teacher_note_check
    check (teacher_note is null or char_length(teacher_note) <= 1000),
  constraint student_tajweed_progress_dates_check
    check (
      completed_at is null
      or started_at is null
      or completed_at >= started_at
    ),
  constraint student_tajweed_progress_unique_topic
    unique (student_id, tajweed_topic_id)
);

comment on table public.student_tajweed_progress is
  'Öğrencinin Tecvid kazanımlarındaki bireysel ilerlemesi. Kayıt yoksa başlanmadı kabul edilir.';

create index if not exists tajweed_sections_active_order_idx
  on public.tajweed_sections (sort_order)
  where is_active = true;

create index if not exists tajweed_topics_section_order_idx
  on public.tajweed_topics (section_id, sort_order)
  where is_active = true;

create index if not exists student_tajweed_progress_student_idx
  on public.student_tajweed_progress (student_id, assessed_at desc);

create index if not exists student_tajweed_progress_status_idx
  on public.student_tajweed_progress (status, last_reviewed_at desc);

-- Keep updated_at behavior consistent with the existing Qur'an tracking tables.
drop trigger if exists set_tajweed_sections_updated_at
  on public.tajweed_sections;
create trigger set_tajweed_sections_updated_at
  before update on public.tajweed_sections
  for each row execute function public.set_updated_at();

drop trigger if exists set_tajweed_topics_updated_at
  on public.tajweed_topics;
create trigger set_tajweed_topics_updated_at
  before update on public.tajweed_topics
  for each row execute function public.set_updated_at();

drop trigger if exists set_student_tajweed_progress_updated_at
  on public.student_tajweed_progress;
create trigger set_student_tajweed_progress_updated_at
  before update on public.student_tajweed_progress
  for each row execute function public.set_updated_at();

-- Server-only access, matching the existing memorization/Qur'an tracking model.
alter table public.tajweed_sections enable row level security;
alter table public.tajweed_topics enable row level security;
alter table public.student_tajweed_progress enable row level security;

revoke all on table public.tajweed_sections from anon, authenticated;
revoke all on table public.tajweed_topics from anon, authenticated;
revoke all on table public.student_tajweed_progress from anon, authenticated;

grant all on table public.tajweed_sections to service_role;
grant all on table public.tajweed_topics to service_role;
grant all on table public.student_tajweed_progress to service_role;

drop policy if exists tajweed_sections_service_role_all
  on public.tajweed_sections;
create policy tajweed_sections_service_role_all
  on public.tajweed_sections
  for all to service_role using (true) with check (true);

drop policy if exists tajweed_topics_service_role_all
  on public.tajweed_topics;
create policy tajweed_topics_service_role_all
  on public.tajweed_topics
  for all to service_role using (true) with check (true);

drop policy if exists student_tajweed_progress_service_role_all
  on public.student_tajweed_progress;
create policy student_tajweed_progress_service_role_all
  on public.student_tajweed_progress
  for all to service_role using (true) with check (true);

-- Main sections.
insert into public.tajweed_sections (
  section_code,
  title_tr,
  title_de,
  sort_order,
  is_active
)
values
  ('pronunciation_foundations', 'Harfler ve Doğru Telaffuz', 'Buchstaben und korrekte Aussprache', 1, true),
  ('nun_tanwin_rules', 'Cezimli Nûn ve Tenvin', 'Regeln für Nūn sākin und Tanwīn', 2, true),
  ('mim_sakin_rules', 'Cezimli Mîm', 'Regeln für Mīm sākin', 3, true),
  ('madd_rules', 'Med (Uzatma) Kuralları', 'Madd-Regeln (Dehnung)', 4, true),
  ('advanced_reading_rules', 'Diğer Tecvid Kuralları', 'Weitere Tadschwīd-Regeln', 5, true),
  ('waqf_recitation_rules', 'Vakıf, Sekte ve Okuma İşaretleri', 'Waqf, Sakt und Lesezeichen', 6, true)
on conflict (section_code) do update
set
  title_tr = excluded.title_tr,
  title_de = excluded.title_de,
  sort_order = excluded.sort_order,
  is_active = true,
  updated_at = now();

-- Topic catalog derived from the supplied Tecvid PDF.
-- source_page_* values refer to the printed page numbers visible in the PDF.
with topic_rows (
  section_code,
  topic_code,
  title_tr,
  title_de,
  source_page_start,
  source_page_end,
  difficulty_level,
  sort_order
) as (
  values
    ('pronunciation_foundations', 'letter_articulation_points', 'Harflerin Çıkış Yerleri (Mahreç)', 'Artikulationsstellen der Buchstaben (Machāriǧ)', 4, 5, 1, 1),
    ('pronunciation_foundations', 'thick_thin_letters', 'Kalın ve İnce Harf Uygulamaları', 'Dicke und dünne Aussprache der Buchstaben', 6, 7, 1, 2),

    ('nun_tanwin_rules', 'izhar', 'İzhar', 'Iẓhār', 8, 9, 2, 1),
    ('nun_tanwin_rules', 'idgham_with_ghunnah', 'İdgam Me‘algünne', 'Idghām mit Ghunnah', 10, 11, 2, 2),
    ('nun_tanwin_rules', 'idgham_without_ghunnah', 'İdgam Bilâgunne', 'Idghām ohne Ghunnah', 12, 12, 2, 3),
    ('nun_tanwin_rules', 'iqlab', 'İklâb', 'Iqlāb', 13, 13, 2, 4),
    ('nun_tanwin_rules', 'ikhfa', 'İhfâ', 'Ikhfāʾ', 14, 16, 2, 5),

    ('mim_sakin_rules', 'lip_ikhfa', 'Dudak İhfâsı', 'Lippen-Ikhfāʾ', 17, 17, 2, 1),
    ('mim_sakin_rules', 'idgham_mithlayn_with_ghunnah', 'İdgam Misleyn Me‘algünne', 'Idghām Mithlain mit Ghunnah', 18, 18, 2, 2),
    ('mim_sakin_rules', 'lip_izhar', 'Dudak İzharı', 'Lippen-Iẓhār', 18, 18, 2, 3),

    ('madd_rules', 'madd_tabii', 'Medd-i Tabii (Aslî Med)', 'Madd Ṭabīʿī (natürliche Dehnung)', 19, 19, 2, 1),
    ('madd_rules', 'madd_muttasil', 'Medd-i Muttasıl', 'Madd Muttaṣil', 20, 20, 3, 2),
    ('madd_rules', 'madd_munfasil', 'Medd-i Munfasıl', 'Madd Munfaṣil', 20, 20, 3, 3),
    ('madd_rules', 'madd_lazim', 'Medd-i Lâzım', 'Madd Lāzim', 21, 23, 3, 4),
    ('madd_rules', 'muqattaat_reading', 'Mukattaa Harflerinin Okunuşu', 'Aussprache der Muqaṭṭaʿāt-Buchstaben', 22, 23, 3, 5),
    ('madd_rules', 'madd_arid', 'Medd-i Ârız', 'Madd ʿĀriḍ', 24, 24, 3, 6),
    ('madd_rules', 'madd_lin', 'Medd-i Lîn', 'Madd Līn', 25, 25, 3, 7),

    ('advanced_reading_rules', 'qalqalah', 'Kalkale', 'Qalqala', 26, 27, 2, 1),
    ('advanced_reading_rules', 'pronoun_ha_extension', 'Zamir He’nin Uzatılması', 'Dehnung des Pronominal-Hāʾ', 28, 29, 3, 2),
    ('advanced_reading_rules', 'lafzatullah_thick_thin', 'Lafzatullah’ın Kalın ve İnce Okunması', 'Dicke und dünne Aussprache von Lafẓatullāh', 30, 30, 2, 3),
    ('advanced_reading_rules', 'idgham_mithlayn', 'İdgam Misleyn', 'Idghām Mithlain', 31, 33, 3, 4),
    ('advanced_reading_rules', 'idgham_mutajanisayn', 'İdgam Mütecâniseyn', 'Idghām Mutajānisain', 34, 38, 4, 5),
    ('advanced_reading_rules', 'idgham_mutaqaribayn', 'İdgam Mütekaribeyn', 'Idghām Mutaqāribain', 38, 39, 4, 6),
    ('advanced_reading_rules', 'ra_thick_thin', 'Ra Harfinin Kalın ve İnce Okunduğu Durumlar', 'Dicke und dünne Aussprache des Rāʾ', 40, 41, 3, 7),

    ('waqf_recitation_rules', 'sakt', 'Sekte', 'Sakt (kurze Atempause)', 41, 41, 3, 1),
    ('waqf_recitation_rules', 'tilawat_sajdah', 'Tilâvet Secdesi', 'Tilāwa-Sadschda', 42, 43, 2, 2),
    ('waqf_recitation_rules', 'waqf_signs', 'Vakıf ve İşaretleri', 'Waqf und Waqf-Zeichen', 44, 45, 3, 3),
    ('waqf_recitation_rules', 'reading_aid_signs', 'Okumaya Yardımcı Olan İşaretler', 'Hilfszeichen beim Lesen', 46, 47, 4, 4)
)
insert into public.tajweed_topics (
  section_id,
  topic_code,
  title_tr,
  title_de,
  source_page_start,
  source_page_end,
  difficulty_level,
  sort_order,
  is_active
)
select
  section.id,
  topic_rows.topic_code,
  topic_rows.title_tr,
  topic_rows.title_de,
  topic_rows.source_page_start,
  topic_rows.source_page_end,
  topic_rows.difficulty_level,
  topic_rows.sort_order,
  true
from topic_rows
join public.tajweed_sections section
  on section.section_code = topic_rows.section_code
on conflict (topic_code) do update
set
  section_id = excluded.section_id,
  title_tr = excluded.title_tr,
  title_de = excluded.title_de,
  source_page_start = excluded.source_page_start,
  source_page_end = excluded.source_page_end,
  difficulty_level = excluded.difficulty_level,
  sort_order = excluded.sort_order,
  is_active = true,
  updated_at = now();