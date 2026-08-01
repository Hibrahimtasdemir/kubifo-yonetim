-- Simplifies the Elif-Bâ tracking catalog from granular competencies to
-- a compact lesson progression inspired by common Turkish Elif-Bâ flows.
-- Existing progress is preserved: replaced catalog rows are deactivated,
-- while reused stage codes keep their historical student progress links.

update public.quran_learning_stages
set
  is_active = false,
  sort_order = sort_order + 100,
  updated_at = now()
where is_active = true;

insert into public.quran_learning_stages (
  stage_code,
  stage_group,
  title_tr,
  title_de,
  sort_order,
  is_active
)
values
  (
    'recognizes_quran_letters',
    'letters',
    'Kur’an Harfleri',
    'Koranbuchstaben',
    1,
    true
  ),
  (
    'reads_fatha',
    'vowels',
    'Üstün (Fetha)',
    'Fatḥa',
    2,
    true
  ),
  (
    'reads_kasra',
    'vowels',
    'Esre (Kesra)',
    'Kasra',
    3,
    true
  ),
  (
    'reads_damma',
    'vowels',
    'Ötre (Damme)',
    'Ḍamma',
    4,
    true
  ),
  (
    'reads_sukun',
    'reading_signs',
    'Cezm (Sükûn)',
    'Sukūn',
    5,
    true
  ),
  (
    'applies_alif_madd',
    'reading_signs',
    'Elif ile Uzatma',
    'Dehnung mit Alif',
    6,
    true
  ),
  (
    'applies_ya_madd',
    'reading_signs',
    'Yâ ile Uzatma',
    'Dehnung mit Yā',
    7,
    true
  ),
  (
    'applies_waw_madd',
    'reading_signs',
    'Vav ile Uzatma',
    'Dehnung mit Wāw',
    8,
    true
  ),
  (
    'reads_tanwin',
    'reading_signs',
    'Tenvin',
    'Tanwīn',
    9,
    true
  ),
  (
    'reads_double_fatha',
    'reading_signs',
    'İki Üstün',
    'Doppel-Fatḥa',
    10,
    true
  ),
  (
    'reads_double_damma',
    'reading_signs',
    'İki Ötre',
    'Doppel-Ḍamma',
    11,
    true
  ),
  (
    'reads_double_kasra',
    'reading_signs',
    'İki Esre',
    'Doppel-Kasra',
    12,
    true
  ),
  (
    'reads_shadda',
    'reading_signs',
    'Şedde',
    'Schadda',
    13,
    true
  ),
  (
    'recognizes_madd_sign',
    'advanced_elifba',
    'Med İşareti ve Uzatma',
    'Madd-Zeichen und Dehnung',
    14,
    true
  ),
  (
    'reads_lafzatullah',
    'advanced_elifba',
    'Lafzatullah’ın Okunuşu',
    'Aussprache von Lafẓatullāh',
    15,
    true
  ),
  (
    'completed_elifba',
    'quran_transition',
    'Genel Alıştırmalar ve Elif-Bâ Tamamlama',
    'Gesamtübungen und Abschluss des Elif-Bā',
    16,
    true
  )
on conflict (stage_code) do update
set
  stage_group = excluded.stage_group,
  title_tr = excluded.title_tr,
  title_de = excluded.title_de,
  sort_order = excluded.sort_order,
  is_active = true,
  updated_at = now();