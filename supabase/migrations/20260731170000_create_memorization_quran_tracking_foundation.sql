-- Memorization and Qur'an reading tracking foundation
-- Every student uses the same catalog. The absence of a progress row means
-- "not started yet", regardless of the student's age or current class.

create table if not exists public.memorization_catalog_items (
  id uuid primary key default gen_random_uuid(),
  item_code text not null unique,
  category text not null,
  title_tr text not null,
  title_de text not null,
  source_type text not null,
  source_reference text,
  arabic_text text,
  transliteration_tr text,
  meaning_tr text,
  meaning_de text,
  difficulty_level smallint not null default 1,
  sort_order smallint not null,
  is_active boolean not null default true,
  created_by_user_id uuid
    references public.user_profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint memorization_catalog_items_category_check
    check (category in ('general_dua', 'prayer_dua', 'quran_memorization')),
  constraint memorization_catalog_items_source_type_check
    check (
      source_type in (
        'quran',
        'hadith',
        'prayer',
        'traditional',
        'practice',
        'creed'
      )
    ),
  constraint memorization_catalog_items_code_check
    check (item_code ~ '^[a-z0-9_]+$'),
  constraint memorization_catalog_items_title_tr_check
    check (char_length(trim(title_tr)) between 1 and 200),
  constraint memorization_catalog_items_title_de_check
    check (char_length(trim(title_de)) between 1 and 200),
  constraint memorization_catalog_items_source_reference_check
    check (
      source_reference is null
      or char_length(trim(source_reference)) between 1 and 300
    ),
  constraint memorization_catalog_items_difficulty_check
    check (difficulty_level between 1 and 5),
  constraint memorization_catalog_items_sort_order_check
    check (sort_order between 1 and 500),
  constraint memorization_catalog_items_unique_order
    unique (category, sort_order)
);

comment on table public.memorization_catalog_items is
  'Tüm öğrenciler için ortak dua, namaz duası, sure ve ayet ezberi kataloğu.';
comment on column public.memorization_catalog_items.category is
  'general_dua, prayer_dua veya quran_memorization.';
comment on column public.memorization_catalog_items.source_type is
  'İçeriğin kaynak sınıfı; kategori ile aynı şey değildir.';

create table if not exists public.student_memorization_progress (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null
    references public.students(id) on delete cascade,
  memorization_item_id uuid not null
    references public.memorization_catalog_items(id) on delete restrict,
  status text not null,
  started_at date,
  memorized_at date,
  last_reviewed_at date,
  teacher_note text,
  assessed_by_user_id uuid
    references public.user_profiles(id) on delete set null,
  assessed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint student_memorization_progress_status_check
    check (
      status in ('learning', 'with_help', 'memorized', 'review_needed')
    ),
  constraint student_memorization_progress_teacher_note_check
    check (teacher_note is null or char_length(teacher_note) <= 1000),
  constraint student_memorization_progress_dates_check
    check (
      memorized_at is null
      or started_at is null
      or memorized_at >= started_at
    ),
  constraint student_memorization_progress_unique_item
    unique (student_id, memorization_item_id)
);

comment on table public.student_memorization_progress is
  'Öğrencinin ortak ezber kataloğundaki bireysel ilerlemesi. Kayıt yoksa başlanmadı kabul edilir.';

create table if not exists public.quran_learning_stages (
  id uuid primary key default gen_random_uuid(),
  stage_code text not null unique,
  stage_group text not null,
  title_tr text not null,
  title_de text not null,
  sort_order smallint not null unique,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint quran_learning_stages_group_check
    check (
      stage_group in (
        'letters',
        'vowels',
        'reading_signs',
        'advanced_elifba',
        'quran_transition'
      )
    ),
  constraint quran_learning_stages_code_check
    check (stage_code ~ '^[a-z0-9_]+$'),
  constraint quran_learning_stages_title_tr_check
    check (char_length(trim(title_tr)) between 1 and 250),
  constraint quran_learning_stages_title_de_check
    check (char_length(trim(title_de)) between 1 and 250),
  constraint quran_learning_stages_sort_order_check
    check (sort_order between 1 and 200)
);

comment on table public.quran_learning_stages is
  'Elif-Bâ öğrenimi ve Kur’an’a geçiş için ortak, sıralı kazanım kataloğu.';

create table if not exists public.student_quran_stage_progress (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null
    references public.students(id) on delete cascade,
  quran_learning_stage_id uuid not null
    references public.quran_learning_stages(id) on delete restrict,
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

  constraint student_quran_stage_progress_status_check
    check (
      status in (
        'working',
        'with_help',
        'independent',
        'completed',
        'review_needed'
      )
    ),
  constraint student_quran_stage_progress_teacher_note_check
    check (teacher_note is null or char_length(teacher_note) <= 1000),
  constraint student_quran_stage_progress_dates_check
    check (
      completed_at is null
      or started_at is null
      or completed_at >= started_at
    ),
  constraint student_quran_stage_progress_unique_stage
    unique (student_id, quran_learning_stage_id)
);

comment on table public.student_quran_stage_progress is
  'Öğrencinin Elif-Bâ ve Kur’an’a geçiş kazanımlarındaki bireysel ilerlemesi.';

create table if not exists public.student_quran_reading_profiles (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null unique
    references public.students(id) on delete cascade,
  quran_started_at date,
  current_juz smallint,
  current_page smallint,
  current_surah text,
  last_reading_date date,
  reading_level text,
  teacher_note text,
  assessed_by_user_id uuid
    references public.user_profiles(id) on delete set null,
  assessed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint student_quran_reading_profiles_juz_check
    check (current_juz is null or current_juz between 1 and 30),
  constraint student_quran_reading_profiles_page_check
    check (current_page is null or current_page between 1 and 1000),
  constraint student_quran_reading_profiles_surah_check
    check (
      current_surah is null
      or char_length(trim(current_surah)) between 1 and 200
    ),
  constraint student_quran_reading_profiles_level_check
    check (
      reading_level is null
      or reading_level in (
        'letter_by_letter',
        'syllabic',
        'slow_accurate',
        'fluent',
        'basic_tajweed',
        'fluent_tajweed'
      )
    ),
  constraint student_quran_reading_profiles_teacher_note_check
    check (teacher_note is null or char_length(teacher_note) <= 1000)
);

comment on table public.student_quran_reading_profiles is
  'Öğrencinin güncel yüzüne okuma seviyesi ve son ulaştığı konum.';

create table if not exists public.student_quran_reading_logs (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null
    references public.students(id) on delete cascade,
  enrollment_id uuid
    references public.enrollments(id) on delete restrict,
  class_id uuid
    references public.classes(id) on delete restrict,
  class_name_snapshot text,
  lesson_date date not null,
  juz_number smallint,
  page_number smallint,
  surah_name text,
  reading_level text not null,
  teacher_note text,
  assessed_by_user_id uuid
    references public.user_profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint student_quran_reading_logs_juz_check
    check (juz_number is null or juz_number between 1 and 30),
  constraint student_quran_reading_logs_page_check
    check (page_number is null or page_number between 1 and 1000),
  constraint student_quran_reading_logs_surah_check
    check (
      surah_name is null
      or char_length(trim(surah_name)) between 1 and 200
    ),
  constraint student_quran_reading_logs_level_check
    check (
      reading_level in (
        'letter_by_letter',
        'syllabic',
        'slow_accurate',
        'fluent',
        'basic_tajweed',
        'fluent_tajweed'
      )
    ),
  constraint student_quran_reading_logs_class_snapshot_check
    check (
      class_name_snapshot is null
      or char_length(trim(class_name_snapshot)) between 1 and 200
    ),
  constraint student_quran_reading_logs_teacher_note_check
    check (teacher_note is null or char_length(teacher_note) <= 1000)
);

comment on table public.student_quran_reading_logs is
  'Öğrencinin yüzüne okuma derslerindeki tarihsel ilerleme kayıtları.';

create index if not exists memorization_catalog_items_category_idx
  on public.memorization_catalog_items (category, sort_order)
  where is_active = true;

create index if not exists student_memorization_progress_student_idx
  on public.student_memorization_progress (student_id, assessed_at desc);

create index if not exists student_memorization_progress_status_idx
  on public.student_memorization_progress (status, last_reviewed_at desc);

create index if not exists quran_learning_stages_group_idx
  on public.quran_learning_stages (stage_group, sort_order)
  where is_active = true;

create index if not exists student_quran_stage_progress_student_idx
  on public.student_quran_stage_progress (student_id, assessed_at desc);

create index if not exists student_quran_stage_progress_status_idx
  on public.student_quran_stage_progress (status, last_reviewed_at desc);

create index if not exists student_quran_reading_logs_student_date_idx
  on public.student_quran_reading_logs (student_id, lesson_date desc, created_at desc);

create index if not exists student_quran_reading_logs_class_date_idx
  on public.student_quran_reading_logs (class_id, lesson_date desc)
  where class_id is not null;

-- Initial memorization catalog: 13 general items, 8 prayer items and
-- 23 Qur'an surah/verse selections (including Âmene'r-Resûlü and
-- the final three verses of Surah al-Hashr).
insert into public.memorization_catalog_items (
  item_code,
  category,
  title_tr,
  title_de,
  source_type,
  source_reference,
  difficulty_level,
  sort_order
)
values
  ('euzu_besmele', 'general_dua', 'Eûzü ve Besmele', 'Istiʿādha und Basmala', 'quran', null, 1, 1),
  ('tekbir', 'general_dua', 'Tekbir', 'Takbīr', 'practice', null, 1, 2),
  ('salavat', 'general_dua', 'Salavat', 'Ṣalawāt', 'prayer', null, 1, 3),
  ('kelime_i_tevhid', 'general_dua', 'Kelime-i Tevhid', 'Kalima at-Tauḥīd', 'creed', null, 1, 4),
  ('kelime_i_sehadet', 'general_dua', 'Kelime-i Şehadet', 'Islamisches Glaubensbekenntnis', 'creed', null, 1, 5),
  ('rabbi_yessir', 'general_dua', 'Rabbi Yessir Duası', 'Rabbi-Yassir-Bittgebet', 'traditional', null, 1, 6),
  ('yemek_duasi', 'general_dua', 'Yemek Duası', 'Tischgebet', 'practice', null, 1, 7),
  ('rabbi_zidni_ilma', 'general_dua', 'İlim Duası — Rabbi Zidnî İlmâ', 'Bittgebet um Wissen — Rabbi Zidnī ʿIlmā', 'quran', 'Tâhâ 20:114', 1, 8),
  ('anne_baba_duasi', 'general_dua', 'Anne-Baba Duası — Rabbirhamhümâ', 'Bittgebet für die Eltern — Rabbirḥamhumā', 'quran', 'İsrâ 17:24', 2, 9),
  ('amentu', 'general_dua', 'Âmentü', 'Āmentū', 'creed', null, 2, 10),
  ('ezan', 'general_dua', 'Ezan', 'Adhān', 'practice', null, 2, 11),
  ('kamet', 'general_dua', 'Kamet', 'Iqāma', 'practice', null, 2, 12),
  ('ezan_duasi', 'general_dua', 'Ezan Duası', 'Bittgebet nach dem Adhān', 'hadith', null, 2, 13),

  ('subhaneke', 'prayer_dua', 'Sübhaneke', 'Subḥānaka', 'prayer', null, 1, 1),
  ('tahiyyat', 'prayer_dua', 'Tahiyyat', 'At-Taḥiyyāt', 'prayer', null, 2, 2),
  ('allahumme_salli', 'prayer_dua', 'Allahümme Salli', 'Allāhumma Ṣalli', 'prayer', null, 2, 3),
  ('allahumme_barik', 'prayer_dua', 'Allahümme Bârik', 'Allāhumma Bārik', 'prayer', null, 2, 4),
  ('rabbena_atina', 'prayer_dua', 'Rabbenâ Âtinâ', 'Rabbanā Ātinā', 'quran', 'Bakara 2:201', 2, 5),
  ('rabbenagfirli', 'prayer_dua', 'Rabbenağfirlî', 'Rabbanā-ghfir lī', 'quran', 'İbrâhîm 14:41', 2, 6),
  ('kunut_1', 'prayer_dua', 'Kunut Duası 1', 'Qunūt-Bittgebet 1', 'prayer', null, 3, 7),
  ('kunut_2', 'prayer_dua', 'Kunut Duası 2', 'Qunūt-Bittgebet 2', 'prayer', null, 3, 8),

  ('fatiha', 'quran_memorization', 'Fâtiha Suresi', 'Sure al-Fātiḥa', 'quran', 'Fâtiha 1:1-7', 1, 1),
  ('ihlas', 'quran_memorization', 'İhlâs Suresi', 'Sure al-Ichlās', 'quran', 'İhlâs 112:1-4', 1, 2),
  ('kevser', 'quran_memorization', 'Kevser Suresi', 'Sure al-Kauthar', 'quran', 'Kevser 108:1-3', 1, 3),
  ('asr', 'quran_memorization', 'Asr Suresi', 'Sure al-ʿAṣr', 'quran', 'Asr 103:1-3', 1, 4),
  ('nasr', 'quran_memorization', 'Nasr Suresi', 'Sure an-Naṣr', 'quran', 'Nasr 110:1-3', 1, 5),
  ('felak', 'quran_memorization', 'Felak Suresi', 'Sure al-Falaq', 'quran', 'Felak 113:1-5', 1, 6),
  ('nas', 'quran_memorization', 'Nâs Suresi', 'Sure an-Nās', 'quran', 'Nâs 114:1-6', 1, 7),
  ('kafirun', 'quran_memorization', 'Kâfirûn Suresi', 'Sure al-Kāfirūn', 'quran', 'Kâfirûn 109:1-6', 2, 8),
  ('maun', 'quran_memorization', 'Mâûn Suresi', 'Sure al-Māʿūn', 'quran', 'Mâûn 107:1-7', 2, 9),
  ('kureys', 'quran_memorization', 'Kureyş Suresi', 'Sure Quraisch', 'quran', 'Kureyş 106:1-4', 2, 10),
  ('fil', 'quran_memorization', 'Fîl Suresi', 'Sure al-Fīl', 'quran', 'Fîl 105:1-5', 2, 11),
  ('tebbet', 'quran_memorization', 'Tebbet Suresi', 'Sure al-Masad', 'quran', 'Tebbet 111:1-5', 2, 12),
  ('kadr', 'quran_memorization', 'Kadr Suresi', 'Sure al-Qadr', 'quran', 'Kadr 97:1-5', 2, 13),
  ('tekasur', 'quran_memorization', 'Tekâsür Suresi', 'Sure at-Takāthur', 'quran', 'Tekâsür 102:1-8', 3, 14),
  ('karia', 'quran_memorization', 'Kâria Suresi', 'Sure al-Qāriʿa', 'quran', 'Kâria 101:1-11', 3, 15),
  ('humeze', 'quran_memorization', 'Hümeze Suresi', 'Sure al-Humaza', 'quran', 'Hümeze 104:1-9', 3, 16),
  ('zilzal', 'quran_memorization', 'Zilzâl Suresi', 'Sure az-Zalzala', 'quran', 'Zilzâl 99:1-8', 3, 17),
  ('insirah', 'quran_memorization', 'İnşirah Suresi', 'Sure asch-Scharḥ', 'quran', 'İnşirah 94:1-8', 3, 18),
  ('tin', 'quran_memorization', 'Tîn Suresi', 'Sure at-Tīn', 'quran', 'Tîn 95:1-8', 3, 19),
  ('duha', 'quran_memorization', 'Duhâ Suresi', 'Sure aḍ-Ḍuḥā', 'quran', 'Duhâ 93:1-11', 4, 20),
  ('adiyat', 'quran_memorization', 'Âdiyât Suresi', 'Sure al-ʿĀdiyāt', 'quran', 'Âdiyât 100:1-11', 4, 21),
  ('amenerresulu', 'quran_memorization', 'Âmene’r-Resûlü', 'Āmana-r-Rasūlu', 'quran', 'Bakara 2:285-286', 5, 22),
  ('hasr_son_uc_ayet', 'quran_memorization', 'Haşr Suresi Son Üç Ayeti', 'Die letzten drei Verse der Sure al-Ḥaschr', 'quran', 'Haşr 59:22-24', 5, 23)
on conflict (item_code) do update
set
  category = excluded.category,
  title_tr = excluded.title_tr,
  title_de = excluded.title_de,
  source_type = excluded.source_type,
  source_reference = excluded.source_reference,
  difficulty_level = excluded.difficulty_level,
  sort_order = excluded.sort_order,
  is_active = true,
  updated_at = now();

-- Elif-Bâ and transition stages. These are shared by every student and are
-- not restricted by age or class.
insert into public.quran_learning_stages (
  stage_code,
  stage_group,
  title_tr,
  title_de,
  sort_order
)
values
  ('recognizes_quran_letters', 'letters', 'Kur’an harflerini tanıyor', 'Erkennt die arabischen Buchstaben des Korans', 1),
  ('names_letters_correctly', 'letters', 'Harflerin isimlerini doğru söylüyor', 'Benennt die Buchstaben korrekt', 2),
  ('pronounces_letters_correctly', 'letters', 'Harfleri doğru seslendiriyor', 'Spricht die Buchstaben korrekt aus', 3),
  ('distinguishes_similar_letters', 'letters', 'Benzer harfleri birbirinden ayırıyor', 'Unterscheidet ähnlich aussehende Buchstaben', 4),
  ('recognizes_letter_forms', 'letters', 'Harflerin başta, ortada ve sondaki şekillerini tanıyor', 'Erkennt Buchstabenformen am Anfang, in der Mitte und am Ende', 5),

  ('reads_fatha', 'vowels', 'Üstünü (fetha) tanıyor ve okuyor', 'Erkennt und liest Fatḥa', 6),
  ('reads_kasra', 'vowels', 'Esreyi (kesre) tanıyor ve okuyor', 'Erkennt und liest Kasra', 7),
  ('reads_damma', 'vowels', 'Ötreyi (damme) tanıyor ve okuyor', 'Erkennt und liest Ḍamma', 8),
  ('reads_vowelled_letters', 'vowels', 'Harfleri harekelerle okuyabiliyor', 'Liest Buchstaben mit Vokalzeichen', 9),
  ('joins_short_words', 'vowels', 'İki ve üç harfli kelimeleri birleştirerek okuyor', 'Verbindet und liest Wörter mit zwei oder drei Buchstaben', 10),
  ('reads_letters_in_words', 'vowels', 'Harfleri kelime içinde okuyabiliyor', 'Liest Buchstaben innerhalb von Wörtern', 11),

  ('reads_sukun', 'reading_signs', 'Cezmi tanıyor ve cezimli kelimeleri okuyor', 'Erkennt Sukūn und liest Wörter mit Sukūn', 12),
  ('reads_shadda', 'reading_signs', 'Şeddeyi tanıyor ve şeddeli kelimeleri okuyor', 'Erkennt Schadda und liest Wörter mit Schadda', 13),
  ('recognizes_madd_letters', 'reading_signs', 'Med harflerini tanıyor', 'Erkennt die Verlängerungsbuchstaben', 14),
  ('applies_alif_madd', 'reading_signs', 'Elif ile uzatmayı uyguluyor', 'Wendet die Verlängerung mit Alif an', 15),
  ('applies_waw_madd', 'reading_signs', 'Vav ile uzatmayı uyguluyor', 'Wendet die Verlängerung mit Wāw an', 16),
  ('applies_ya_madd', 'reading_signs', 'Ya ile uzatmayı uyguluyor', 'Wendet die Verlängerung mit Yā an', 17),
  ('reads_tanwin', 'reading_signs', 'Tenvini tanıyor ve okuyor', 'Erkennt und liest Tanwīn', 18),

  ('recognizes_asar', 'advanced_elifba', 'Asar işaretini tanıyor', 'Erkennt das Asar-Zeichen', 19),
  ('recognizes_madd_sign', 'advanced_elifba', 'Med işaretini tanıyor', 'Erkennt das Madd-Zeichen', 20),
  ('recognizes_qasr', 'advanced_elifba', 'Kasr işaretini tanıyor', 'Erkennt das Qaṣr-Zeichen', 21),
  ('reads_pronoun_rule', 'advanced_elifba', 'Zamirin okunuşunu uyguluyor', 'Wendet die Leseregel des Pronomens an', 22),
  ('reads_lafzatullah', 'advanced_elifba', 'Lafzatullah’ı ince ve kalın okuyabiliyor', 'Liest Lafẓatullāh dünn und voll', 23),
  ('reads_mixed_words', 'advanced_elifba', 'Karışık kelimeleri duraksamadan okuyabiliyor', 'Liest gemischte Wörter ohne längere Unterbrechung', 24),
  ('reads_short_verses', 'advanced_elifba', 'Kısa ayetleri okuyabiliyor', 'Liest kurze Koranverse', 25),

  ('reads_fatiha_from_text', 'quran_transition', 'Fâtiha’yı yüzünden okuyabiliyor', 'Liest die Sure al-Fātiḥa aus dem Text', 26),
  ('reads_first_page_with_help', 'quran_transition', 'Kur’an’ın ilk sayfasını öğretmen yardımıyla okuyabiliyor', 'Liest die erste Koranseite mit Hilfe der Lehrkraft', 27),
  ('reads_first_page_independently', 'quran_transition', 'Kur’an’ın ilk sayfasını bağımsız okuyabiliyor', 'Liest die erste Koranseite selbstständig', 28),
  ('completed_elifba', 'quran_transition', 'Elif-Bâ tamamlandı', 'Elif-Bā abgeschlossen', 29),
  ('started_quran_reading', 'quran_transition', 'Kur’an’a geçti', 'Mit dem Lesen im Koran begonnen', 30)
on conflict (stage_code) do update
set
  stage_group = excluded.stage_group,
  title_tr = excluded.title_tr,
  title_de = excluded.title_de,
  sort_order = excluded.sort_order,
  is_active = true,
  updated_at = now();

-- Updated-at triggers.
drop trigger if exists set_memorization_catalog_items_updated_at
  on public.memorization_catalog_items;
create trigger set_memorization_catalog_items_updated_at
  before update on public.memorization_catalog_items
  for each row execute function public.set_updated_at();

drop trigger if exists set_student_memorization_progress_updated_at
  on public.student_memorization_progress;
create trigger set_student_memorization_progress_updated_at
  before update on public.student_memorization_progress
  for each row execute function public.set_updated_at();

drop trigger if exists set_quran_learning_stages_updated_at
  on public.quran_learning_stages;
create trigger set_quran_learning_stages_updated_at
  before update on public.quran_learning_stages
  for each row execute function public.set_updated_at();

drop trigger if exists set_student_quran_stage_progress_updated_at
  on public.student_quran_stage_progress;
create trigger set_student_quran_stage_progress_updated_at
  before update on public.student_quran_stage_progress
  for each row execute function public.set_updated_at();

drop trigger if exists set_student_quran_reading_profiles_updated_at
  on public.student_quran_reading_profiles;
create trigger set_student_quran_reading_profiles_updated_at
  before update on public.student_quran_reading_profiles
  for each row execute function public.set_updated_at();

drop trigger if exists set_student_quran_reading_logs_updated_at
  on public.student_quran_reading_logs;
create trigger set_student_quran_reading_logs_updated_at
  before update on public.student_quran_reading_logs
  for each row execute function public.set_updated_at();

-- This application reads and writes these tables only through server-side
-- service-role code. Browser clients do not receive direct table access.
alter table public.memorization_catalog_items enable row level security;
alter table public.student_memorization_progress enable row level security;
alter table public.quran_learning_stages enable row level security;
alter table public.student_quran_stage_progress enable row level security;
alter table public.student_quran_reading_profiles enable row level security;
alter table public.student_quran_reading_logs enable row level security;

revoke all on table public.memorization_catalog_items from anon, authenticated;
revoke all on table public.student_memorization_progress from anon, authenticated;
revoke all on table public.quran_learning_stages from anon, authenticated;
revoke all on table public.student_quran_stage_progress from anon, authenticated;
revoke all on table public.student_quran_reading_profiles from anon, authenticated;
revoke all on table public.student_quran_reading_logs from anon, authenticated;

grant all on table public.memorization_catalog_items to service_role;
grant all on table public.student_memorization_progress to service_role;
grant all on table public.quran_learning_stages to service_role;
grant all on table public.student_quran_stage_progress to service_role;
grant all on table public.student_quran_reading_profiles to service_role;
grant all on table public.student_quran_reading_logs to service_role;

drop policy if exists memorization_catalog_items_service_role_all
  on public.memorization_catalog_items;
create policy memorization_catalog_items_service_role_all
  on public.memorization_catalog_items
  for all to service_role using (true) with check (true);

drop policy if exists student_memorization_progress_service_role_all
  on public.student_memorization_progress;
create policy student_memorization_progress_service_role_all
  on public.student_memorization_progress
  for all to service_role using (true) with check (true);

drop policy if exists quran_learning_stages_service_role_all
  on public.quran_learning_stages;
create policy quran_learning_stages_service_role_all
  on public.quran_learning_stages
  for all to service_role using (true) with check (true);

drop policy if exists student_quran_stage_progress_service_role_all
  on public.student_quran_stage_progress;
create policy student_quran_stage_progress_service_role_all
  on public.student_quran_stage_progress
  for all to service_role using (true) with check (true);

drop policy if exists student_quran_reading_profiles_service_role_all
  on public.student_quran_reading_profiles;
create policy student_quran_reading_profiles_service_role_all
  on public.student_quran_reading_profiles
  for all to service_role using (true) with check (true);

drop policy if exists student_quran_reading_logs_service_role_all
  on public.student_quran_reading_logs;
create policy student_quran_reading_logs_service_role_all
  on public.student_quran_reading_logs
  for all to service_role using (true) with check (true);