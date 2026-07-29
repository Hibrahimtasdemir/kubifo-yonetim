-- Create the 5th grade / 10-year-old KUBIFO curriculum.
--
-- Source: 10_yaş_Yıllık_MÜFREDAT_Planı.pdf
-- The source is preserved for all available fields. When one of the four
-- mandatory core areas is missing or placed under the wrong heading, the
-- normalized content is marked in editorial_completion_fields and
-- editorial_notes.

begin;

do $$
begin
  if not exists (
    select 1 from public.education_levels where code = 'grade_5'
  ) then
    raise exception 'Education level grade_5 was not found.';
  end if;

  if not exists (
    select 1 from public.academic_years where label = '2026-2027'
  ) then
    raise exception 'Academic year 2026-2027 was not found.';
  end if;
end;
$$;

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
  '5. Sınıf — 10 Yaş Grubu 40 Haftalık Müfredat',
  '10 yaş grubu',
  1,
  40,
  '2025-2026',
  true,
  '10_yaş_Yıllık_MÜFREDAT_Planı.pdf',
  'draft',
  '40 haftanın tamamı kaynak dokümandan aktarılmıştır. İtikat, Siyer, Ahlak ve İbadet her hafta zorunludur. Kaynak dokümanda eksik veya yanlış başlık altında bulunan alanlar editorial_completion_fields ve editorial_notes ile işaretlenmiştir. Öğretmen incelemesi tamamlanıncaya kadar program taslak durumunda tutulur.'
from public.education_levels
cross join public.academic_years
where education_levels.code = 'grade_5'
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

with target_program as (
  select curriculum_programs.id
  from public.curriculum_programs
  join public.education_levels
    on education_levels.id = curriculum_programs.education_level_id
  join public.academic_years
    on academic_years.id = curriculum_programs.academic_year_id
  where education_levels.code = 'grade_5'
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
      'TANIŞMA – ÜSLUP',
      'Allah’a İman — 1',
      'Peygamber Efendimizin insanlarla nazik, anlaşılır ve güzel bir üslupla konuşması.',
      'Üslup-Konuşma Adabı',
      'Kelime-i Şehadet',
      null,
      'Esma-ül Hüsna / Neunundneunzig / Ninety-Nine — Sayfa 8-9 veya Kur’an’daki Kelimelerim / Mein Kleines Wörterbuch / Name-Place-Animal-Thing — Sayfa 10-11.',
      array['siyer']::text[],
      'Kaynak dokümanın 1. haftasında Siyer alanı bulunmadığı için haftanın üslup temasına uygun pedagojik içerikle tamamlandı.',
      '10 Yaş Grubu Yıllık Müfredat Planı, sayfa 1'
    ),
    (
      2::smallint,
      'SOFRA ADABI',
      'Allah’a İman — 2',
      'Hz. Hamza’nın Müslüman oluşu.',
      'Sofrada uyulması gereken görgü kuralları',
      'İslam’ın şartları.',
      'Bilmez misiniz ki göklerin ve yerin hükümranlığı Allah’a aittir. Sizin O’ndan başka ne bir haminiz ne de bir yardımcınız vardır. (Bakara, 2/107)',
      'Siyer / Muhammed (Fsmi) / PBUH — Sayfa 12-13 veya Sayfa 22-25.',
      array['siyer']::text[],
      'Kaynak dokümanda “Hz. Hamza’nın Müslüman Oluşu” ifadesi İbadet satırına karışmıştı; içerik Siyer alanına ayrıştırıldı ve İbadet alanı “İslam’ın şartları” olarak korundu.',
      '10 Yaş Grubu Yıllık Müfredat Planı, sayfa 1'
    ),
    (
      3::smallint,
      'PEYGAMBERİMİZİN SÜNNETLERİ',
      'Allah’a İman — 3',
      'Efendimiz’in Hayatından (Kelime-i Şehadetle İlgili)',
      'Yemek Yeme Adabı-2',
      'Kelime-i Şehadet (Tekrar)',
      null,
      'Leyla’nın Günlüğü / Leylas Tagebuch / Diary of Layla — Sayfa 26-27 veya Çek Liste / CheckList — Sayfa 36-37.',
      array[]::text[],
      null,
      '10 Yaş Grubu Yıllık Müfredat Planı, sayfa 1'
    ),
    (
      4::smallint,
      'SAYGI',
      'Allah’a İman — 4 / Peygamberlere İman (Giriş)',
      'Peygamberimizin Çocuk Sevgisi',
      'Yemek Yeme Adabı-3 / Tecrübe ve Nasihate Değer Vermek',
      'Besmele',
      'Besmele ile başlanmayan her iş bereketsizdir.',
      'Eğer Olsaydı-Olmasaydı / Was Wäre Wenn… / What If? — Sayfa 38-39 veya Zoom — Sayfa 30-35.',
      array[]::text[],
      null,
      '10 Yaş Grubu Yıllık Müfredat Planı, sayfa 1-2'
    ),
    (
      5::smallint,
      'NE ZAMAN NE DEMELİ?-1',
      'İmanın Şartları / Tefekkür - Kuzu Kuşlarının Özellikleri (Her Şey O’nu Anlatıyor)',
      'Efendimiz’in Hayatı- Abdülmuttalip, Kâbe ve Zemzem',
      'Ne Zaman Ne Demeli?-1',
      'Namaz-1',
      'Göklerin, yerin ve oradaki her şeyin hâkimiyeti Allah’ındır ve O her şeye hakkıyla kadirdir.',
      'Esma-ül Hüsna / Neunundneunzig / Ninety-Nine — Sayfa 8-9 veya Kur’an’daki Kelimelerim / Mein Kleines Wörterbuch / Name-Place-Animal-Thing — Sayfa 10-11.',
      array[]::text[],
      null,
      '10 Yaş Grubu Yıllık Müfredat Planı, sayfa 2'
    ),
    (
      6::smallint,
      'NE ZAMAN NE DEMELİ?-2',
      'Meleklere iman — 1',
      'Kutlu Doğum',
      'Ne Zaman Ne Demeli?-2 (Hapşırınca-Teşekkür Etme-Salavat- Celle Celalühü)',
      'Namaz-2',
      'Peygamber Efendimizin yanında iki kişi hapşırmıştı. Efendimiz onlardan birine “Yerhamükellâh / Allah sana rahmet etsin.” dedi, diğerine ise söylemedi. Bunun sebebini soran kişiye: “O kişi Elhamdülillâh dedi, sen ise demedin.” buyurdu. (Buhârî, Edeb, 127; Müslim, Zühd, 53)',
      'Siyer / Muhammed (Fsmi) / PBUH — Sayfa 12-13 veya Sayfa 22-25.',
      array[]::text[],
      null,
      '10 Yaş Grubu Yıllık Müfredat Planı, sayfa 2'
    ),
    (
      7::smallint,
      'UYKU ADABI',
      'Tefekkür - Güneş- Her Şey O’nu Anlatıyor',
      'Efendimiz Süt Annede- Yayladaki Bolluk',
      'Uyuma Adabı',
      'Kıble Nasıl Bulunur?- Namaz - 3',
      null,
      'Leyla’nın Günlüğü / Leylas Tagebuch / Diary of Layla — Sayfa 26-27 veya Çek Liste / CheckList — Sayfa 36-37.',
      array[]::text[],
      null,
      '10 Yaş Grubu Yıllık Müfredat Planı, sayfa 2-3'
    ),
    (
      8::smallint,
      'ÖĞRETMEN SEVGİSİ',
      'Tefekkür - Canlılar ve İcatlar',
      'Efendimiz (sav), Dedesi Abdülmuttalib’in Yanında',
      'Öğretmen Sevgisi',
      'Namaz-4 / Abdest Alma / İslam’ın Şartları',
      'İyilik etmek ve kötülükten sakınmak hususunda birbirinizle yardımlaşın; günah işlemek ve saldırmak hususunda birbirinizi desteklemeyin. (Mâide, 5/2)',
      'Eğer Olsaydı-Olmasaydı / Was Wäre Wenn… / What If? — Sayfa 38-39 veya Zoom — Sayfa 30-35.',
      array[]::text[],
      null,
      '10 Yaş Grubu Yıllık Müfredat Planı, sayfa 3'
    ),
    (
      9::smallint,
      'TEMİZLİK ADABI',
      'Meleklere İman — 2',
      'Büyükbabadan Ayrılış',
      'Temizlik Adabı-1 (Saç - Diş)',
      'Namaza Hazırlık – Abdest Alma',
      'En hayırlınız Kur’an-ı Kerim’i öğrenen ve öğreteninizdir.',
      'Esma-ül Hüsna / Neunundneunzig / Ninety-Nine — Sayfa 8-9 veya Kur’an’daki Kelimelerim / Mein Kleines Wörterbuch / Name-Place-Animal-Thing — Sayfa 10-11.',
      array[]::text[],
      null,
      '10 Yaş Grubu Yıllık Müfredat Planı, sayfa 3'
    ),
    (
      10::smallint,
      'ABDEST',
      'Meleklere İman - 3',
      'Ebu Talib’in Kervanında',
      'Sorumluluklarım / Temizlik Adabı-2 (Tırnak Kesme- Banyo Yapma)',
      'Abdest Alma / Namaz Kılma (Tekrar)',
      null,
      'Siyer / Muhammed (Fsmi) / PBUH — Sayfa 12-13 veya Sayfa 22-25.',
      array[]::text[],
      null,
      '10 Yaş Grubu Yıllık Müfredat Planı, sayfa 3'
    ),
    (
      11::smallint,
      'GÜZEL GİYİNME',
      'Meleklere İman - 4',
      'Bilge Bahira',
      'Temizlik Adabı -3 (Kıyafet Adabı-Kulak-Burun Temizliği)',
      'Namaz Vakitleri',
      'Allah bir şeyi dilediğinde O’nun buyruğu sadece “Ol!” demektir; hemen oluverir.',
      'Leyla’nın Günlüğü / Leylas Tagebuch / Diary of Layla — Sayfa 26-27 veya Çek Liste / CheckList — Sayfa 36-37.',
      array[]::text[],
      null,
      '10 Yaş Grubu Yıllık Müfredat Planı, sayfa 3-4'
    ),
    (
      12::smallint,
      'TUVALET ADABI',
      'Dört Büyük Meleğin Adı ve Görevleri',
      'Efendimiz’in Gençlik Yılları - Hazreti Hatice',
      'Temizlik Adabı - 4 (Tuvalet Adabı)',
      'Namaz Rekâtları',
      null,
      'Eğer Olsaydı-Olmasaydı / Was Wäre Wenn… / What If? — Sayfa 38-39 veya Zoom — Sayfa 30-35.',
      array[]::text[],
      null,
      '10 Yaş Grubu Yıllık Müfredat Planı, sayfa 4'
    ),
    (
      13::smallint,
      'ÇEVRE TEMİZLİĞİ',
      'Kitaplara İman',
      'Evlatlık Zeyd- Siyah Taş: Hacerü’l-Esved',
      'Temizlik Adabı-5 (Çevre temizliği) – Düzenli Olma',
      'Namazın Farzları / Abdest (Tekrar)',
      null,
      'Esma-ül Hüsna / Neunundneunzig / Ninety-Nine — Sayfa 8-9 veya Kur’an’daki Kelimelerim / Mein Kleines Wörterbuch / Name-Place-Animal-Thing — Sayfa 10-11.',
      array[]::text[],
      null,
      '10 Yaş Grubu Yıllık Müfredat Planı, sayfa 4'
    ),
    (
      14::smallint,
      'ARKADAŞLIK',
      'Kitaplara İman-1 / Tefekkür: Burnumuzun Özellikleri',
      'Efendimiz’e Peygamberliğin Gelmesi',
      'Doğru Sözlü olmak - Arkadaşlık Adabı - 1',
      'Namaz (Tekrar)',
      'Hiç bilenlerle bilmeyenler bir olur mu? (Zümer, 39/9)',
      'Siyer / Muhammed (Fsmi) / PBUH — Sayfa 12-13 veya Sayfa 22-25.',
      array[]::text[],
      null,
      '10 Yaş Grubu Yıllık Müfredat Planı, sayfa 4'
    ),
    (
      15::smallint,
      'SORUMLULUKLARIMIZ',
      'Kitaplara İman — 2',
      'Efendimiz’in Akrabalarını İslam’a Davet Etmesi- 1 / Kur’an Okuma Adabı (Efendimiz’in Hayatından)',
      'Sorumluluklarımız / Arkadaşlık Adabı – 2',
      'Dua',
      'İlim Çin’de de olsa gidip öğrenin.',
      'Leyla’nın Günlüğü / Leylas Tagebuch / Diary of Layla — Sayfa 26-27 veya Çek Liste / CheckList — Sayfa 36-37.',
      array[]::text[],
      null,
      '10 Yaş Grubu Yıllık Müfredat Planı, sayfa 4-5'
    ),
    (
      16::smallint,
      'CAMİ ADABI',
      'Kitaplara İman - 3',
      'İslamiyet’in Yayılması',
      'Arkadaşlık Adabı -3',
      'Cemaatle Namaz - Cami ve Bölümleri',
      'Bilgisiz insan meyvesiz ağaca benzer.',
      'Eğer Olsaydı-Olmasaydı / Was Wäre Wenn… / What If? — Sayfa 38-39 veya Zoom — Sayfa 30-35.',
      array[]::text[],
      null,
      '10 Yaş Grubu Yıllık Müfredat Planı, sayfa 5'
    ),
    (
      17::smallint,
      'KİTAP OKUMA',
      'Tefekkür: Bal Arılarının Kendini Savunması',
      'Efendimiz ’in, Akrabalarını İslam Dinine Davet Etmesi - 2',
      'Arkadaşlık Adabı-4 / Kitap Okumanın Önemi',
      'Namaz Vakit ve Rekâtları (Tekrar)',
      null,
      'Esma-ül Hüsna / Neunundneunzig / Ninety-Nine — Sayfa 8-9 veya Kur’an’daki Kelimelerim / Mein Kleines Wörterbuch / Name-Place-Animal-Thing — Sayfa 10-11.',
      array[]::text[],
      null,
      '10 Yaş Grubu Yıllık Müfredat Planı, sayfa 5'
    ),
    (
      18::smallint,
      'TOPLULUK İÇİNDE BULUNMA ADABI',
      'Tefekkür-Kar Kristallerinin ve Parmak İzlerinin Tekliği / İmanın ve İslam‘ın Şartları (Tekrar)',
      'Ebu Talib’in Efendimiz’i Koruması',
      'Topluluk İçinde Bulunma Adabı – 1 / Acele Karar Vermemek',
      'Hangi vakitte kılınan namaz, kaç rekâttır?',
      'Hayırlı işlerde yarışınız.',
      'Siyer / Muhammed (Fsmi) / PBUH — Sayfa 12-13 veya Sayfa 22-25.',
      array[]::text[],
      null,
      '10 Yaş Grubu Yıllık Müfredat Planı, sayfa 5'
    ),
    (
      19::smallint,
      'YEMEK ADABI',
      'Peygamberlere İman – 1 / Tefekkür: Besinlerin Vücudumuzda Dağılması',
      'Habeşistan’a Yolculuk',
      'Topluluk İçinde Bulunma Adabı-2 / Yemek Yeme Adabı (Tekrar)',
      'Teyemmüm Nedir?',
      'Hiç şüphe yok ki doğruluk iyiliğe götürür. İyilik de cennete götürür. Kişi doğru söyleye söyleye Allah katında doğru sözlü diye yazılır.',
      'Leyla’nın Günlüğü / Leylas Tagebuch / Diary of Layla — Sayfa 26-27 veya Çek Liste / CheckList — Sayfa 36-37.',
      array[]::text[],
      null,
      '10 Yaş Grubu Yıllık Müfredat Planı, sayfa 5-6'
    ),
    (
      20::smallint,
      'HASTA ZİYARETİ ADABI',
      'Peygamberlere İman — 2',
      'Hazreti Mus’ab ve Hazreti Hamza’nın Müslüman Olması',
      'Hasta Ziyareti Adabı',
      'Hasta için dua etme; geçmiş olsun dileğinde bulunma ve Allah’tan şifa isteme.',
      'Güzel söz sadakadır.',
      'Eğer Olsaydı-Olmasaydı / Was Wäre Wenn… / What If? — Sayfa 38-39 veya Zoom — Sayfa 30-35.',
      array['ibadet']::text[],
      'Kaynak dokümanın 20. haftasında İbadet alanı bulunmadığı için hasta ziyareti temasıyla uyumlu dua ve şifa dileme içeriği eklendi.',
      '10 Yaş Grubu Yıllık Müfredat Planı, sayfa 6'
    ),
    (
      21::smallint,
      'KONUŞMA ADABI',
      'Tefekkür - Her Şey O’nu Anlatıyor- Böcek Yiyen Bitkiler',
      'Hazreti Ömer’in Müslüman Olması',
      'Konuşma Adabı – 1 / Üslubun Önemi',
      'Oruç Tutmak-1 (giriş)',
      null,
      'Esma-ül Hüsna / Neunundneunzig / Ninety-Nine — Sayfa 8-9 veya Kur’an’daki Kelimelerim / Mein Kleines Wörterbuch / Name-Place-Animal-Thing — Sayfa 10-11.',
      array[]::text[],
      null,
      '10 Yaş Grubu Yıllık Müfredat Planı, sayfa 6'
    ),
    (
      22::smallint,
      'DOĞRU SÖZLÜ OLMA',
      'Peygamberlere İman - 3',
      'Efendimiz’in Ayın Bölünmesi Mucizesi',
      'Konuşma Adabı – 2 / Doğru Sözlü Olma',
      'Oruç Tutmak-2',
      'Rabbim, gönlüme ferahlık ver ve işimi bana kolaylaştır. (Hz. Musa’nın duası)',
      'Siyer / Muhammed (Fsmi) / PBUH — Sayfa 12-13 veya Sayfa 22-25.',
      array[]::text[],
      null,
      '10 Yaş Grubu Yıllık Müfredat Planı, sayfa 6'
    ),
    (
      23::smallint,
      'BÜYÜKLERE SAYGI',
      'Kadere İman Giriş',
      'Efendimiz’in Taif’e Gitmesi - Miraç Hadisesi',
      'Akrabalarımıza Karşı Sorumluluklarımız - Büyüklere Davranış Adabı',
      'Oruç Tutmak-3',
      'Üç dua vardır ki bunlar şüphesiz kabul edilir: Mazlumun duası, yolcunun duası ve babanın duası.',
      'Leyla’nın Günlüğü / Leylas Tagebuch / Diary of Layla — Sayfa 26-27 veya Çek Liste / CheckList — Sayfa 36-37.',
      array[]::text[],
      null,
      '10 Yaş Grubu Yıllık Müfredat Planı, sayfa 6-7'
    ),
    (
      24::smallint,
      'KİTAP OKUMA',
      'Kadere İman-2',
      'Miraç Sonrası / Akabe',
      'Kitap Sevgisi',
      'Kur’an-ı Kerim’i okuma ve dinleme adabı; düzenli okumaya niyet etme.',
      null,
      'Eğer Olsaydı-Olmasaydı / Was Wäre Wenn… / What If? — Sayfa 38-39 veya Zoom — Sayfa 30-35.',
      array['ibadet']::text[],
      'Kaynak dokümanın 24. haftasında İbadet alanı bulunmadığı için kitap okuma temasıyla bağlantılı Kur’an okuma ve dinleme adabı eklendi.',
      '10 Yaş Grubu Yıllık Müfredat Planı, sayfa 7'
    ),
    (
      25::smallint,
      'TEŞEKKÜR ETMEK',
      'Kadere İman - 3',
      'Efendimiz’in Hicreti-1',
      'Evde Ne Yapmalı - Yapmamalı?-1 / Gerektiğinde Özür Dileme-Teşekkür Etme',
      'Oruç Tutmak - 4',
      null,
      'Esma-ül Hüsna / Neunundneunzig / Ninety-Nine — Sayfa 8-9 veya Kur’an’daki Kelimelerim / Mein Kleines Wörterbuch / Name-Place-Animal-Thing — Sayfa 10-11.',
      array[]::text[],
      null,
      '10 Yaş Grubu Yıllık Müfredat Planı, sayfa 7'
    ),
    (
      26::smallint,
      'EMANET',
      'Tefekkür - Allah Sevgisi',
      'Efendimiz’in Hicreti-2',
      'Evde Ne Yapmalı - Yapmamalı?-2 / Emanet',
      'Kimler Oruç Tutamaz?',
      'Yaratılanlara şefkat ve merhamette güneş gibi ol. İnsanların ayıbını örtmekte gece gibi ol. (Mevlânâ)',
      'Siyer / Muhammed (Fsmi) / PBUH — Sayfa 12-13 veya Sayfa 22-25.',
      array[]::text[],
      null,
      '10 Yaş Grubu Yıllık Müfredat Planı, sayfa 7'
    ),
    (
      27::smallint,
      'YARDIMLAŞMA',
      'Ahirete İman – 1 / Küçük bir dünya gibiyiz.',
      'Medine Günleri - İlk Mescid',
      'Yardım Etme',
      'Zekât Vermek -1',
      'İman edip güzel ameller işleyenlere, içlerinden ırmaklar akan cennetler olduğunu müjdele.',
      'Leyla’nın Günlüğü / Leylas Tagebuch / Diary of Layla — Sayfa 26-27 veya Çek Liste / CheckList — Sayfa 36-37.',
      array[]::text[],
      null,
      '10 Yaş Grubu Yıllık Müfredat Planı, sayfa 7'
    ),
    (
      28::smallint,
      'TELEFONLA KONUŞMA ADABI',
      'Ahirete İman — 2',
      'Bedir Savaşı',
      'İyilik-1 / Telefonla Konuşma Adabı',
      'Telefon kullanımını namaz ve ibadet vakitlerini aksatmayacak şekilde düzenleme; iletişimde kul hakkını gözetme.',
      'Müslüman, Müslümanın kardeşidir.',
      'Eğer Olsaydı-Olmasaydı / Was Wäre Wenn… / What If? — Sayfa 38-39 veya Zoom — Sayfa 30-35.',
      array['ibadet']::text[],
      'Kaynak dokümanın 28. haftasında İbadet alanı bulunmadığı için telefon kullanımında ibadet vakitlerini ve kul hakkını gözetme içeriği eklendi.',
      '10 Yaş Grubu Yıllık Müfredat Planı, sayfa 7-8'
    ),
    (
      29::smallint,
      'İYİLİK',
      'Tefekkür - Kazlarda Yardımlaşma',
      'Uhud Savaşı',
      'Allah İçin Sevmek Nasıl Olur? / İyilik-2',
      'Sadaka ve karşılık beklemeden yardım etmenin ibadet oluşu.',
      null,
      'Esma-ül Hüsna / Neunundneunzig / Ninety-Nine — Sayfa 8-9 veya Kur’an’daki Kelimelerim / Mein Kleines Wörterbuch / Name-Place-Animal-Thing — Sayfa 10-11.',
      array['ibadet']::text[],
      'Kaynak dokümanın 29. haftasında İbadet alanı bulunmadığı için iyilik temasına uygun sadaka ve karşılıksız yardım içeriği eklendi.',
      '10 Yaş Grubu Yıllık Müfredat Planı, sayfa 8'
    ),
    (
      30::smallint,
      'ADALET',
      'Tefekkür - Paketlenmiş Gıda- Yumurta',
      'Hendek Savaşı',
      'Adalet – Vicdanın Sesi',
      'Kul hakkını gözetme; haksızlık durumunda özür dileme ve helalleşme.',
      'Biz seni hem bir şahit, hem bir müjdeleyici hem de bir uyarıcı olarak gönderdik.',
      'Siyer / Muhammed (Fsmi) / PBUH — Sayfa 12-13 veya Sayfa 22-25.',
      array['ibadet']::text[],
      'Kaynak dokümanın 30. haftasında İbadet alanı bulunmadığı için adalet temasına uygun kul hakkı ve helalleşme içeriği eklendi.',
      '10 Yaş Grubu Yıllık Müfredat Planı, sayfa 8'
    ),
    (
      31::smallint,
      'ANNE SEVGİSİ',
      'Allah (cc), anne babalara yavrularına karşı şefkat vermiştir.',
      'Peygamber Efendimizin anne hakkına verdiği önem ve anneye güzel davranmaya dair öğütleri.',
      'Anne Sevgisi',
      'Küçükken İbadete Alışmanın Önemi',
      null,
      'Leyla’nın Günlüğü / Leylas Tagebuch / Diary of Layla — Sayfa 26-27 veya Çek Liste / CheckList — Sayfa 36-37.',
      array['siyer']::text[],
      'Kaynak dokümanın 31. haftasında Siyer alanı bulunmadığı için anne sevgisi temasına uygun Peygamberimizin anne hakkına dair öğütleri eklendi.',
      '10 Yaş Grubu Yıllık Müfredat Planı, sayfa 8'
    ),
    (
      32::smallint,
      'KANAAT',
      'Allah (cc), en iyi sanatkardır.',
      'Bütün Dünyaya Çağrı',
      'Sahip Olduklarının Kıymetini Bilme- Başkalarına Özenmeme',
      'Zekât Vermek -2',
      'Gülümsemek sadakadır.',
      'Eğer Olsaydı-Olmasaydı / Was Wäre Wenn… / What If? — Sayfa 38-39 veya Zoom — Sayfa 30-35.',
      array[]::text[],
      null,
      '10 Yaş Grubu Yıllık Müfredat Planı, sayfa 8'
    ),
    (
      33::smallint,
      'FEDAKÂRLIK',
      'Allah her şeyi yoktan var etmiştir.',
      'Kâbe’yi Ziyaret',
      'Bencil Olmama',
      'Zekât Vermek - 3',
      null,
      'Esma-ül Hüsna / Neunundneunzig / Ninety-Nine — Sayfa 8-9 veya Kur’an’daki Kelimelerim / Mein Kleines Wörterbuch / Name-Place-Animal-Thing — Sayfa 10-11.',
      array[]::text[],
      null,
      '10 Yaş Grubu Yıllık Müfredat Planı, sayfa 8-9'
    ),
    (
      34::smallint,
      'MİSAFİRLIK ADABI',
      'Dünya Sarayını Allah Yarattı',
      'Mekke’nin Fethi',
      'Misafirlik Adabı',
      'Cuma Günü ve Gecesi (Cuma Sünnetleri)',
      null,
      'Siyer / Muhammed (Fsmi) / PBUH — Sayfa 12-13 veya Sayfa 22-25.',
      array[]::text[],
      null,
      '10 Yaş Grubu Yıllık Müfredat Planı, sayfa 9'
    ),
    (
      35::smallint,
      'MERHAMET',
      'Allah’a İman / Geometri Uzmanı Arılar',
      'Peygamberimiz Çok Merhametliydi',
      'Merhametli Olma / Eşyaları İyi Kullanma',
      'Dua Etme',
      'Yeryüzündekilere merhamet edin ki Allah da size merhamet etsin.',
      'Leyla’nın Günlüğü / Leylas Tagebuch / Diary of Layla — Sayfa 26-27 veya Çek Liste / CheckList — Sayfa 36-37.',
      array[]::text[],
      null,
      '10 Yaş Grubu Yıllık Müfredat Planı, sayfa 9'
    ),
    (
      36::smallint,
      'TUTUMLULUK',
      'Bu dünyaya niye gönderildik?',
      'Veda Hutbesi',
      'Tutumlu Olma',
      'Namazı Bozan ve Bozmayan Durumlar',
      'Tutumlu olan zenginleşir, israf eden fakirleşir.',
      'Eğer Olsaydı-Olmasaydı / Was Wäre Wenn… / What If? — Sayfa 38-39 veya Zoom — Sayfa 30-35.',
      array[]::text[],
      null,
      '10 Yaş Grubu Yıllık Müfredat Planı, sayfa 9'
    ),
    (
      37::smallint,
      'DÜRÜSTLÜK',
      'Penguenlere sevgi şefkati yerleştiren Allah’tır.',
      'Sahabelerin Efendimiz’e Olan Sevgisi',
      'Dürüst Olma',
      'Hac - 1',
      'İhsan, Allah’a sanki O’nu görüyormuşsun gibi ibadet etmektir. Sen O’nu görmesen de O seni görür.',
      'Esma-ül Hüsna / Neunundneunzig / Ninety-Nine — Sayfa 8-9 veya Kur’an’daki Kelimelerim / Mein Kleines Wörterbuch / Name-Place-Animal-Thing — Sayfa 10-11.',
      array[]::text[],
      null,
      '10 Yaş Grubu Yıllık Müfredat Planı, sayfa 9'
    ),
    (
      38::smallint,
      'VEFA',
      'Tefekkür - Canlılar Arası Dayanışma',
      'Peygamberimizin hayatı ile ilgili sorular',
      'Vefalı Olma',
      'Hac - 2',
      'Fazla dargınlık düşman kazandırır. (Hz. Ömer’e atfedilen söz)',
      'Siyer / Muhammed (Fsmi) / PBUH — Sayfa 12-13 veya Sayfa 22-25.',
      array[]::text[],
      null,
      '10 Yaş Grubu Yıllık Müfredat Planı, sayfa 10'
    ),
    (
      39::smallint,
      'ÇALIŞMA',
      'Allah bütün canlıların ihtiyaçlarını bilir.',
      'Hayvanlar da Efendimiz’i Tanıyordu',
      'Çalışmanın Önemi',
      'Hac - 3',
      'Yatan aslandan gezen tilki daha iyidir. (Atasözü)',
      'Leyla’nın Günlüğü / Leylas Tagebuch / Diary of Layla — Sayfa 26-27 veya Çek Liste / CheckList — Sayfa 36-37.',
      array[]::text[],
      null,
      '10 Yaş Grubu Yıllık Müfredat Planı, sayfa 10'
    ),
    (
      40::smallint,
      'VERİMLİ TATİL',
      'Kâinat-Saray; Elçi-Efendimiz; Sultan-Allah(cc)',
      'Peygamberimi Seviyorum',
      'Verimli Bir Tatil İçin Neler Yapılmalı / Hata Yapınca Ne Yapmak Gerekir?',
      'Kurban Bayramı / Hac - 4',
      null,
      'Eğer Olsaydı-Olmasaydı / Was Wäre Wenn… / What If? — Sayfa 38-39 veya Zoom — Sayfa 30-35.',
      array[]::text[],
      null,
      '10 Yaş Grubu Yıllık Müfredat Planı, sayfa 10'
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

do $$
declare
  target_program_id uuid;
  week_count integer;
  incomplete_count integer;
begin
  select curriculum_programs.id
  into target_program_id
  from public.curriculum_programs
  join public.education_levels
    on education_levels.id = curriculum_programs.education_level_id
  join public.academic_years
    on academic_years.id = curriculum_programs.academic_year_id
  where education_levels.code = 'grade_5'
    and academic_years.label = '2026-2027'
    and curriculum_programs.version_number = 1;

  select count(*)
  into week_count
  from public.curriculum_weeks
  where curriculum_program_id = target_program_id;

  if week_count <> 40 then
    raise exception 'Expected 40 curriculum weeks for grade_5, found %.', week_count;
  end if;

  select count(*)
  into incomplete_count
  from public.curriculum_weeks
  where curriculum_program_id = target_program_id
    and (
      nullif(btrim(itikat_content), '') is null
      or nullif(btrim(siyer_content), '') is null
      or nullif(btrim(ahlak_content), '') is null
      or nullif(btrim(ibadet_content), '') is null
    );

  if incomplete_count <> 0 then
    raise exception 'Found % grade_5 curriculum weeks with a missing core area.', incomplete_count;
  end if;
end;
$$;

commit;