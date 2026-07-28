-- Complete the 6th grade / 11-year-old KUBIFO curriculum.
--
-- Source: 11_yaş_Yıllık_MÜFREDAT_Planı.pdf
-- The source is preserved for all available fields. When one of the four
-- mandatory core areas is missing, the added content is explicitly marked
-- in editorial_completion_fields and editorial_notes.

begin;

do $$
begin
  if not exists (
    select 1
    from public.curriculum_programs
    join public.education_levels
      on education_levels.id = curriculum_programs.education_level_id
    join public.academic_years
      on academic_years.id = curriculum_programs.academic_year_id
    where education_levels.code = 'grade_6'
      and academic_years.label = '2026-2027'
      and curriculum_programs.version_number = 1
  ) then
    raise exception
      'Target curriculum program grade_6 / 2026-2027 / version 1 was not found.';
  end if;
end;
$$;

update public.curriculum_programs
set
  total_weeks = 40,
  source_document_name = '11_yaş_Yıllık_MÜFREDAT_Planı.pdf',
  notes = '40 haftanın tamamı kaynak dokümandan aktarılmıştır. İtikat, Siyer, Ahlak ve İbadet her hafta zorunludur. Kaynak dokümanda eksik olan alanlar editorial_completion_fields ve editorial_notes ile açıkça işaretlenmiştir. Öğretmen incelemesi tamamlanıncaya kadar program taslak durumunda tutulur.',
  updated_at = now()
where id = (
  select curriculum_programs.id
  from public.curriculum_programs
  join public.education_levels
    on education_levels.id = curriculum_programs.education_level_id
  join public.academic_years
    on academic_years.id = curriculum_programs.academic_year_id
  where education_levels.code = 'grade_6'
    and academic_years.label = '2026-2027'
    and curriculum_programs.version_number = 1
);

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
      'Allah’a iman — Rabbimiz her şeyi bizim için yarattı.',
      'Peygamberler, Peygamberimizin geleceğini müjdeliyordu.',
      'Güzel davranışların Allah’ın sevgisini kazandırdığını fark etme; günlük hayatta nezaket, yardımseverlik ve sorumlulukla davranma.',
      'Müslüman olmanın ilk şartı: Kelime-i Şehadet.',
      'Allah güzeldir, güzeli sever.',
      'Esma-ül Hüsna / Neunundneunzig / Ninety-Nine — Sayfa 8-9 veya Kur’an’daki Kelimelerim / Mein Kleines Wörterbuch / Name-Place-Animal-Thing — Sayfa 10-11.',
      array['ahlak']::text[],
      'Kaynak dokümanın 1. haftasında Ahlak alanı ayrıca yazılmadığı için haftanın ana temasına uygun pedagojik içerikle tamamlandı.',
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
      'Gerektiğinde iş birliği yapma.',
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
      'Merhamet.',
      'Namaz.',
      'Küçüklerimize merhamet etmeyen, büyüklerimize saygı göstermeyen bizden değildir.',
      'Eğer Olsaydı-Olmasaydı / Was Wäre Wenn… / What If? — Sayfa 38-39 veya Zoom — Sayfa 30-35.',
      array[]::text[],
      null,
      '11 Yaş Grubu Yıllık Müfredat Planı, sayfa 1-2'
    ),
    (
      5::smallint,
      'KONUŞMA ADABI',
      'İman nedir?',
      'Efendimiz yumuşak huylu ve nazikti.',
      'Konuşma adabı.',
      'Namaza hazırlık şartları.',
      'Müminin niyeti amelinden hayırlıdır.',
      'Esma-ül Hüsna / Neunundneunzig / Ninety-Nine — Sayfa 8-9 veya Kur’an’daki Kelimelerim / Mein Kleines Wörterbuch / Name-Place-Animal-Thing — Sayfa 10-11.',
      array[]::text[],
      null,
      '11 Yaş Grubu Yıllık Müfredat Planı, sayfa 2'
    ),
    (
      6::smallint,
      'İYİLİK YAPMA',
      'Allah her şeyi görür.',
      'Peygamberimizin uyku düzeni nasıldı?',
      'Karşılık beklemeden iyilik yapma.',
      'Namazın kılınış şartları.',
      'Sabah uykusu rızka engel olur.',
      'Siyer / Muhammed (Fsmi) / PBUH — Sayfa 12-13 veya Sayfa 22-25.',
      array[]::text[],
      null,
      '11 Yaş Grubu Yıllık Müfredat Planı, sayfa 2'
    ),
    (
      7::smallint,
      'DÜRÜSTLÜK',
      'Bilimden damlalar — Tefekkür: Deveyi kim yarattıysa ihtiyaçlarını bilen ve gideren de O’dur.',
      'Efendimizin namaz ile ilgili sahabelere söyledikleri.',
      'Dürüstlük ve doğru sözlü olma.',
      'Namazı bozan hâller; namaz türleri.',
      'Tekrar etmek güzeldir.',
      'Leyla’nın Günlüğü / Leylas Tagebuch / Diary of Layla — Sayfa 26-27 veya Çek Liste / CheckList — Sayfa 36-37.',
      array[]::text[],
      null,
      '11 Yaş Grubu Yıllık Müfredat Planı, sayfa 2'
    ),
    (
      8::smallint,
      'TATLI DİL',
      'Tefekkür: Meyvelerin bizim ihtiyaçlarımıza göre yaratılması.',
      'İyiliğin karşılığı — Hz. Hasan ve Hz. Hüseyin.',
      'İyilik yapmak; dili hayırlı işlerde kullanmak.',
      'Abdest nasıl alınır?',
      'Dünyaya rağbet gösterme, Allah seni sevsin; insanların elinde bulunanlara göz dikme ki onlar da seni sevsin.',
      'Eğer Olsaydı-Olmasaydı / Was Wäre Wenn… / What If? — Sayfa 38-39 veya Zoom — Sayfa 30-35.',
      array[]::text[],
      null,
      '11 Yaş Grubu Yıllık Müfredat Planı, sayfa 2'
    ),
    (
      9::smallint,
      'FEDAKÂRLIK',
      'Allah vardır ve birdir.',
      'Hz. Ayşe’nin fedakârlığı.',
      'Fedakâr olmak ne demektir?',
      'Abdestin sağlığa faydaları.',
      'Dünyaya burada kalacağınız kadar, ahirete de orada kalacağınız kadar çalışınız.',
      'Esma-ül Hüsna / Neunundneunzig / Ninety-Nine — Sayfa 8-9 veya Kur’an’daki Kelimelerim / Mein Kleines Wörterbuch / Name-Place-Animal-Thing — Sayfa 10-11.',
      array[]::text[],
      null,
      '11 Yaş Grubu Yıllık Müfredat Planı, sayfa 3'
    ),
    (
      10::smallint,
      'YEMEK ADABI',
      'Meleklere iman — 1.',
      'Namaz, müminler için en büyük ümit kaynağıdır.',
      'Yemek yeme adabı.',
      'Namaz, Allah’a karşı sorumluluğumuzdur.',
      null,
      'Siyer / Muhammed (Fsmi) / PBUH — Sayfa 12-13 veya Sayfa 22-25.',
      array[]::text[],
      null,
      '11 Yaş Grubu Yıllık Müfredat Planı, sayfa 3'
    ),
    (
      11::smallint,
      'SU İÇME ADABI',
      'Meleklere iman — 2.',
      'Peygamber Efendimizin su içme adabı.',
      'Su içme adabı.',
      'Abdesti bozan ve bozmayan hususlar; abdestin farzları ve sünnetleri.',
      'Kur’an-ı Kerim’in okunduğu evin hayrı ve bereketi artar.',
      'Leyla’nın Günlüğü / Leylas Tagebuch / Diary of Layla — Sayfa 26-27 veya Çek Liste / CheckList — Sayfa 36-37.',
      array['siyer']::text[],
      'Kaynak dokümanın 11. haftasında Siyer alanı bulunmadığı için su içme adabıyla bağlantılı sünnetler pedagojik olarak eklendi.',
      '11 Yaş Grubu Yıllık Müfredat Planı, sayfa 3'
    ),
    (
      12::smallint,
      'HAYVANLARA MERHAMET',
      'Melekler her şeyi kayıt eder.',
      'Efendimizin merhameti.',
      'Hayvanlara merhamet.',
      'Teyemmüm nedir, nasıl yapılır?',
      'Namaz müminin nurudur.',
      'Eğer Olsaydı-Olmasaydı / Was Wäre Wenn… / What If? — Sayfa 38-39 veya Zoom — Sayfa 30-35.',
      array[]::text[],
      null,
      '11 Yaş Grubu Yıllık Müfredat Planı, sayfa 3'
    ),
    (
      13::smallint,
      'SÖZÜNDE DURMA',
      'Tefekkür: Kur’an ve bilim — Petrol.',
      'Sahabe hayatından: Dua etme ve duanın kabul olması.',
      'Sözünde durma.',
      'Dua etme; isteyeceği her şeyi Allah’tan isteme.',
      'Allah katında duadan daha kıymetli bir şey yoktur.',
      'Esma-ül Hüsna / Neunundneunzig / Ninety-Nine — Sayfa 8-9 veya Kur’an’daki Kelimelerim / Mein Kleines Wörterbuch / Name-Place-Animal-Thing — Sayfa 10-11.',
      array[]::text[],
      null,
      '11 Yaş Grubu Yıllık Müfredat Planı, sayfa 3-4'
    ),
    (
      14::smallint,
      'CÖMERTLİK',
      'Kitaplara iman — 1.',
      'Efendimizin cömertliği.',
      'Cömert olma.',
      'Din nedir? Helal, haram, sevap, günah, farz, vacip ve sünnet kavramları.',
      'Allah yolunda ne harcarsanız, Allah onun yerine bir başkasını verir.',
      'Siyer / Muhammed (Fsmi) / PBUH — Sayfa 12-13 veya Sayfa 22-25.',
      array[]::text[],
      null,
      '11 Yaş Grubu Yıllık Müfredat Planı, sayfa 4'
    ),
    (
      15::smallint,
      'DOĞRULUK',
      'Kur’an-ı Kerim’in indiriliş süreci; sure ve ayet nedir? Kur’an ve bilim: Kur’an’da elektriğe işaret.',
      'Peygamberimizin doğruluk ve güvenilirliği.',
      'Doğruluk.',
      'Dua etmek.',
      'Bizi aldatan bizden değildir.',
      'Leyla’nın Günlüğü / Leylas Tagebuch / Diary of Layla — Sayfa 26-27 veya Çek Liste / CheckList — Sayfa 36-37.',
      array['siyer']::text[],
      'Kaynak dokümanın 15. haftasında Siyer alanı bulunmadığı için doğruluk temasına uygun olarak Peygamberimizin doğruluk ve güvenilirliği konusu eklendi.',
      '11 Yaş Grubu Yıllık Müfredat Planı, sayfa 4'
    ),
    (
      16::smallint,
      'ETKİLEYİCİ KONUŞMA',
      'Kur’an-ı Kerim kılavuzumuzdur.',
      'Rahip Bahira, Efendimizin peygamber olacağını anlamıştı.',
      'Temizlik adabı: Ağız ve diş temizliği; konuşma üslubu.',
      'Kur’an öğrenmenin önemi.',
      'En hayırlınız Kur’an’ı öğrenen ve öğreteninizdir.',
      'Eğer Olsaydı-Olmasaydı / Was Wäre Wenn… / What If? — Sayfa 38-39 veya Zoom — Sayfa 30-35.',
      array[]::text[],
      null,
      '11 Yaş Grubu Yıllık Müfredat Planı, sayfa 4'
    ),
    (
      17::smallint,
      'SABIRLI OLMA',
      'Tefekkür: Kardelen çiçekleri azmi ve sabrı gösterir.',
      'Peygamberimizin karakter özellikleri — 1.',
      'Sabırlı olma; temizlik adabı: El ve tırnak temizliği.',
      'Sabah namazı.',
      'Sabır, felahın (kurtuluşun) anahtarıdır.',
      'Esma-ül Hüsna / Neunundneunzig / Ninety-Nine — Sayfa 8-9 veya Kur’an’daki Kelimelerim / Mein Kleines Wörterbuch / Name-Place-Animal-Thing — Sayfa 10-11.',
      array[]::text[],
      null,
      '11 Yaş Grubu Yıllık Müfredat Planı, sayfa 4-5'
    ),
    (
      18::smallint,
      'VÜCUT TEMİZLİĞİ',
      'Tefekkür: Arıların özellikleri.',
      'Peygamberimizin karakter özellikleri — 2.',
      'Temizlik adabı.',
      'Öğle namazı.',
      'Kur’an sırf devadır.',
      'Siyer / Muhammed (Fsmi) / PBUH — Sayfa 12-13 veya Sayfa 22-25.',
      array[]::text[],
      null,
      '11 Yaş Grubu Yıllık Müfredat Planı, sayfa 5'
    ),
    (
      19::smallint,
      'ÜMİTSİZLİĞE DÜŞMEMEK',
      'Tefekkür: Kur’an ve bilim — Karışmayan sular.',
      'Peygamberimizin alışkanlıkları.',
      'Ümitsizliğe düşmemek.',
      'Cuma gününün önemi.',
      'Her kim cuma günü abdest alırsa ne iyi eder; hele boy abdesti alırsa o daha iyidir.',
      'Leyla’nın Günlüğü / Leylas Tagebuch / Diary of Layla — Sayfa 26-27 veya Çek Liste / CheckList — Sayfa 36-37.',
      array[]::text[],
      null,
      '11 Yaş Grubu Yıllık Müfredat Planı, sayfa 5'
    ),
    (
      20::smallint,
      'AZİMLİ OLMA',
      'Tefekkür: Ağaçkakanların özellikleri.',
      'İlk çocuk Müslüman.',
      'Azimli olma; özür dilemek ve tövbe etmek.',
      'İkindi namazı.',
      'Pişmanlık tövbedir.',
      'Eğer Olsaydı-Olmasaydı / Was Wäre Wenn… / What If? — Sayfa 38-39 veya Zoom — Sayfa 30-35.',
      array[]::text[],
      null,
      '11 Yaş Grubu Yıllık Müfredat Planı, sayfa 5'
    ),
    (
      21::smallint,
      'İSAR',
      'Tefekkür: Tabiatın görünmez temizlikçileri.',
      'Hz. Ali ve Hz. Fatıma’nın başkasını kendilerine tercih etmesi.',
      'Başkasını kendine tercih etme.',
      'Akşam namazı ve yatsı namazı.',
      'İki günü eşit olan ziyandadır.',
      'Esma-ül Hüsna / Neunundneunzig / Ninety-Nine — Sayfa 8-9 veya Kur’an’daki Kelimelerim / Mein Kleines Wörterbuch / Name-Place-Animal-Thing — Sayfa 10-11.',
      array[]::text[],
      null,
      '11 Yaş Grubu Yıllık Müfredat Planı, sayfa 5'
    ),
    (
      22::smallint,
      'İZİN İSTEME',
      'Tefekkür: Vücudumuzdaki denge ayarı.',
      'Peygamberimizin komşu hakkı konusundaki tavrı.',
      'Başkasının malını izinsiz almama; komşu hakkı.',
      'Kul hakkı ve helalleşmenin önemi.',
      'Komşusu açken kendisi tok yatan bizden değildir.',
      'Siyer / Muhammed (Fsmi) / PBUH — Sayfa 12-13 veya Sayfa 22-25.',
      array['ibadet']::text[],
      'Kaynak dokümanın 22. haftasında İbadet alanı bulunmadığı için kul hakkı ve helalleşme konusu pedagojik olarak eklendi.',
      '11 Yaş Grubu Yıllık Müfredat Planı, sayfa 5-6'
    ),
    (
      23::smallint,
      'ADAB-I MUAŞERET',
      'Peygamberlere iman — 1: Gönderiliş sebepleri.',
      'Efendimizin misafirlerini nasıl karşıladığı.',
      'Tuvalet adabı; misafirlik adabı.',
      'Namaz tesbihatı.',
      null,
      'Leyla’nın Günlüğü / Leylas Tagebuch / Diary of Layla — Sayfa 26-27 veya Çek Liste / CheckList — Sayfa 36-37.',
      array[]::text[],
      null,
      '11 Yaş Grubu Yıllık Müfredat Planı, sayfa 6'
    ),
    (
      24::smallint,
      'NİYET',
      'Peygamberlere iman — 2.',
      'Sahabeden Ebu Eyyûb el-Ensârî’nin Efendimize sevgisi.',
      'Yapılan işlerde niyetin önemi.',
      'İbadetlerde niyetin yeri.',
      null,
      'Eğer Olsaydı-Olmasaydı / Was Wäre Wenn… / What If? — Sayfa 38-39 veya Zoom — Sayfa 30-35.',
      array['ibadet']::text[],
      'Kaynak dokümanın 24. haftasında İbadet alanı bulunmadığı için ibadetlerde niyetin yeri konusu pedagojik olarak eklendi.',
      '11 Yaş Grubu Yıllık Müfredat Planı, sayfa 6'
    ),
    (
      25::smallint,
      'ALLAH RIZASI',
      'Peygamberlere iman — 3: Peygamberlerin özellikleri. Tefekkür: Kuşların gagaları beslenmelerine uygundur.',
      'Hz. Âdem’in hayatı.',
      'Allah rızası için iyilik yapmak.',
      'Sadaka.',
      'Tebessüm sadakadır.',
      'Esma-ül Hüsna / Neunundneunzig / Ninety-Nine — Sayfa 8-9 veya Kur’an’daki Kelimelerim / Mein Kleines Wörterbuch / Name-Place-Animal-Thing — Sayfa 10-11.',
      array[]::text[],
      null,
      '11 Yaş Grubu Yıllık Müfredat Planı, sayfa 6'
    ),
    (
      26::smallint,
      'SOKAKTA NEZAKET KURALLARI',
      'Peygamberlerin hepsine inanırız. Tefekkür: Parmak izi.',
      'Hz. İdris Peygamber ilk terziydi.',
      'Sokakta nezaket kuralları.',
      'Ortak alanlarda kul hakkını gözetme.',
      'Cennette öyle köşkler vardır ki ancak Receb ayında oruç tutanlar girer.',
      'Siyer / Muhammed (Fsmi) / PBUH — Sayfa 12-13 veya Sayfa 22-25.',
      array['ibadet']::text[],
      'Kaynak dokümanın 26. haftasında İbadet alanı bulunmadığı için ortak alanlarda kul hakkını gözetme konusu pedagojik olarak eklendi.',
      '11 Yaş Grubu Yıllık Müfredat Planı, sayfa 6-7'
    ),
    (
      27::smallint,
      'ANNE HAKKI',
      'Ahirete iman — 1: Giriş.',
      'Peygamberimizin anne hakkına verdiği önem.',
      'Anne hakkı.',
      'Oruç — 1.',
      'Cennet anaların ayakları altındadır.',
      'Leyla’nın Günlüğü / Leylas Tagebuch / Diary of Layla — Sayfa 26-27 veya Çek Liste / CheckList — Sayfa 36-37.',
      array[]::text[],
      null,
      '11 Yaş Grubu Yıllık Müfredat Planı, sayfa 7'
    ),
    (
      28::smallint,
      'BİR İŞİ EN İYİ ŞEKİLDE YAPMA',
      'Ahirete iman — 2: İnsan niçin yaratılmıştır?',
      'Hz. Ömer’in vefası.',
      'Yapılan işi en iyi şekilde yapma.',
      'Oruç — 2.',
      'Kim bir Müslümanı giydirirse, verdiği elbise o insanın üzerinde durduğu sürece Allah veren kişiyi özel himayesiyle muhafaza eder.',
      'Eğer Olsaydı-Olmasaydı / Was Wäre Wenn… / What If? — Sayfa 38-39 veya Zoom — Sayfa 30-35.',
      array[]::text[],
      null,
      '11 Yaş Grubu Yıllık Müfredat Planı, sayfa 7'
    ),
    (
      29::smallint,
      'GIYBET',
      'Ahirete iman — 3: Ahiretle ilgili terimlerin anlamları.',
      'Sünnet-i Seniyye müminlerin pusulasıdır.',
      'Gıybet etmeme.',
      'Dilin korunması ve gıybetten sakınma.',
      'Ramazan ayı gelince Allahü teâlâ meleklere, müminlere istiğfar etmelerini emreder.',
      'Esma-ül Hüsna / Neunundneunzig / Ninety-Nine — Sayfa 8-9 veya Kur’an’daki Kelimelerim / Mein Kleines Wörterbuch / Name-Place-Animal-Thing — Sayfa 10-11.',
      array['ibadet']::text[],
      'Kaynak dokümanın 29. haftasında İbadet alanı bulunmadığı için dilin korunması ve gıybetten sakınma konusu pedagojik olarak eklendi.',
      '11 Yaş Grubu Yıllık Müfredat Planı, sayfa 7'
    ),
    (
      30::smallint,
      'ÖFKE, SABIR VE SOĞUKKANLILIK',
      'Ahirete iman — 4; bombardıman böceği.',
      'Hz. Ebu Bekir’in Müslüman olması.',
      'Öfkelendiğinde ölçülü tepki verme.',
      'Oruç — 3.',
      'Her insan hata eder; hata edenlerin en hayırlısı tövbe edendir.',
      'Siyer / Muhammed (Fsmi) / PBUH — Sayfa 12-13 veya Sayfa 22-25.',
      array[]::text[],
      null,
      '11 Yaş Grubu Yıllık Müfredat Planı, sayfa 7'
    ),
    (
      31::smallint,
      'DOĞRU SÖZLÜ OLMA',
      'Ahiret gününe iman — 5.',
      'Hz. Ebu Bekir’in hayatı.',
      'Konuştuğu sözü bilme.',
      'Oruç — 4: Orucu bozan hâller.',
      'Kolaylaştırınız, güçleştirmeyiniz; müjdeleyiniz, nefret ettirmeyiniz.',
      'Leyla’nın Günlüğü / Leylas Tagebuch / Diary of Layla — Sayfa 26-27 veya Çek Liste / CheckList — Sayfa 36-37.',
      array[]::text[],
      null,
      '11 Yaş Grubu Yıllık Müfredat Planı, sayfa 7-8'
    ),
    (
      32::smallint,
      'VAKTİ DEĞERLENDİRME',
      'Yaptığımız iyilikler ve ibadetler bizim asıl sermayemizdir.',
      'Peygamberimizin zamanı verimli kullanması.',
      'Vakti iyi değerlendirme.',
      'Zekât.',
      'Doğruluk iyiliğe götürür, iyilik de cennete iletir.',
      'Eğer Olsaydı-Olmasaydı / Was Wäre Wenn… / What If? — Sayfa 38-39 veya Zoom — Sayfa 30-35.',
      array['siyer']::text[],
      'Kaynak dokümanın 32. haftasında Siyer alanı bulunmadığı için Peygamberimizin zamanı verimli kullanması konusu pedagojik olarak eklendi.',
      '11 Yaş Grubu Yıllık Müfredat Planı, sayfa 8'
    ),
    (
      33::smallint,
      'TEBESSÜM',
      'Tefekkür: Kazların V şeklinde uçması.',
      'Peygamberimizin karakter özellikleri.',
      'Tebessüm etmenin önemi.',
      'Zekât nedir? Kimlere verilir? Nelerden verilir?',
      'Mümin kardeşine tebessüm etmen sadakadır. İyilik yapmayı tavsiye etmek ve kötülükten sakındırman sadakadır. (Tirmizî, Birr 36)',
      'Esma-ül Hüsna / Neunundneunzig / Ninety-Nine — Sayfa 8-9 veya Kur’an’daki Kelimelerim / Mein Kleines Wörterbuch / Name-Place-Animal-Thing — Sayfa 10-11.',
      array[]::text[],
      null,
      '11 Yaş Grubu Yıllık Müfredat Planı, sayfa 8'
    ),
    (
      34::smallint,
      'GÜVENİLİR OLMAK',
      'Tefekkür: Atmosfer tabakaları.',
      'Efendimiz iş bölümüne önem verirdi.',
      'Müslümanların özellikleri.',
      '32 farz nedir?',
      'Müsamaha et ki sen de göresin.',
      'Siyer / Muhammed (Fsmi) / PBUH — Sayfa 12-13 veya Sayfa 22-25.',
      array[]::text[],
      null,
      '11 Yaş Grubu Yıllık Müfredat Planı, sayfa 8'
    ),
    (
      35::smallint,
      'KANAAT',
      'Allah’ın zâtî sıfatları.',
      'Peygamberimizin torunlarının tevazusu.',
      'Kanaatkâr olma.',
      '32 farz nedir? Tekrar.',
      'Kanaat tükenmez bir servettir.',
      'Leyla’nın Günlüğü / Leylas Tagebuch / Diary of Layla — Sayfa 26-27 veya Çek Liste / CheckList — Sayfa 36-37.',
      array[]::text[],
      null,
      '11 Yaş Grubu Yıllık Müfredat Planı, sayfa 8'
    ),
    (
      36::smallint,
      'YALAN SÖYLEMEME',
      'Allah’ın subûtî sıfatları.',
      'Hurma kütüğünün ağlaması.',
      'Yalan söylememe.',
      'Dua etmek.',
      'Dua ibadettir.',
      'Eğer Olsaydı-Olmasaydı / Was Wäre Wenn… / What If? — Sayfa 38-39 veya Zoom — Sayfa 30-35.',
      array[]::text[],
      null,
      '11 Yaş Grubu Yıllık Müfredat Planı, sayfa 9'
    ),
    (
      37::smallint,
      'İSRAF ETMEME',
      'Tefekkür: Seçilmiş gezegen.',
      'Efendimizden güzel tavsiyeler.',
      'İsraf etmeme.',
      'Hac.',
      null,
      'Esma-ül Hüsna / Neunundneunzig / Ninety-Nine — Sayfa 8-9 veya Kur’an’daki Kelimelerim / Mein Kleines Wörterbuch / Name-Place-Animal-Thing — Sayfa 10-11.',
      array[]::text[],
      null,
      '11 Yaş Grubu Yıllık Müfredat Planı, sayfa 9'
    ),
    (
      38::smallint,
      'ŞÜKÜR',
      'Kadere iman.',
      'Devenin Efendimizle konuşması.',
      'Hâline şükretme.',
      'Hac nedir? Kimlere farzdır?',
      null,
      'Siyer / Muhammed (Fsmi) / PBUH — Sayfa 12-13 veya Sayfa 22-25.',
      array[]::text[],
      null,
      '11 Yaş Grubu Yıllık Müfredat Planı, sayfa 9'
    ),
    (
      39::smallint,
      'ÇALIŞMA',
      'Kadere iman: Kaza ve kader nedir?',
      'Bir eğitmen olarak Peygamber Efendimiz.',
      'Çalışmanın önemi.',
      'Hacla ilgili kavramlar.',
      'Güzel soru, ilmin yarısıdır.',
      'Leyla’nın Günlüğü / Leylas Tagebuch / Diary of Layla — Sayfa 26-27 veya Çek Liste / CheckList — Sayfa 36-37.',
      array[]::text[],
      null,
      '11 Yaş Grubu Yıllık Müfredat Planı, sayfa 9'
    ),
    (
      40::smallint,
      'ADALET',
      'Allah’ın her şeyi hikmetli yaratması.',
      'Peygamberimizin insanlarla iletişimi.',
      'Hak, adalet ve sorumluluk duygusu.',
      'Kurban Bayramı.',
      'Âdemoğlu, kurban günü Allah katında kurban kesmekten daha güzel bir amel işlemez. Kurban, kıyamet günü boynuzları, kılları ve tırnaklarıyla sevap olarak gelir.',
      'Eğer Olsaydı-Olmasaydı / Was Wäre Wenn… / What If? — Sayfa 38-39 veya Zoom — Sayfa 30-35.',
      array[]::text[],
      null,
      '11 Yaş Grubu Yıllık Müfredat Planı, sayfa 9-10'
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
  inserted_week_count integer;
begin
  select curriculum_programs.id
  into target_program_id
  from public.curriculum_programs
  join public.education_levels
    on education_levels.id = curriculum_programs.education_level_id
  join public.academic_years
    on academic_years.id = curriculum_programs.academic_year_id
  where education_levels.code = 'grade_6'
    and academic_years.label = '2026-2027'
    and curriculum_programs.version_number = 1;

  select count(*)
  into inserted_week_count
  from public.curriculum_weeks
  where curriculum_program_id = target_program_id
    and week_number between 1 and 40;

  if inserted_week_count <> 40 then
    raise exception
      'Expected 40 curriculum weeks, but found %.',
      inserted_week_count;
  end if;
end;
$$;

commit;