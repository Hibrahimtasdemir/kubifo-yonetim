-- Create the 4th grade / 9-year-old KUBIFO curriculum.
--
-- Source: 9_yaş_Yıllık_MÜFREDAT_Planı.pdf
-- The source is preserved for all available fields. Missing mandatory core
-- areas are completed pedagogically and recorded in editorial metadata.

begin;

do $$
begin
  if not exists (
    select 1 from public.education_levels where code = 'grade_4'
  ) then
    raise exception 'Education level grade_4 was not found.';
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
  '4. Sınıf — 9 Yaş Grubu 40 Haftalık Müfredat',
  '9 yaş grubu',
  1,
  40,
  '2025-2026',
  true,
  '9_yaş_Yıllık_MÜFREDAT_Planı.pdf',
  'draft',
  '40 haftanın tamamı kaynak dokümandan aktarılmıştır. İtikat, Siyer, Ahlak ve İbadet her hafta zorunludur. Kaynak dokümanda eksik bulunan alanlar editorial_completion_fields ve editorial_notes ile işaretlenmiştir. Öğretmen incelemesi tamamlanıncaya kadar program taslak durumunda tutulur.'
from public.education_levels
cross join public.academic_years
where education_levels.code = 'grade_4'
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
  where education_levels.code = 'grade_4'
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
  case mod(seed.week_number - 1, 4)
    when 0 then 'Esma-ül Hüsna / Neunundneunzig / Ninety-Nine — Sayfa 8-9 veya Kur’an’daki Kelimelerim / Mein Kleines Wörterbuch / Name-Place-Animal-Thing — Sayfa 10-11.'
    when 1 then 'Siyer / Muhammed (Fsmi) / PBUH — Sayfa 12-13 veya Sayfa 22-25.'
    when 2 then 'Leyla’nın Günlüğü / Leylas Tagebuch / Diary of Layla — Sayfa 26-27 veya Çek Liste / CheckList — Sayfa 36-37.'
    else 'Eğer Olsaydı-Olmasaydı / Was Wäre Wenn… / What If? — Sayfa 38-39 veya Zoom — Sayfa 30-35.'
  end,
  seed.editorial_completion_fields,
  seed.editorial_notes,
  seed.source_reference
from target_program
cross join (
  values
    (
      1::smallint,
      'SEVGİ',
      'Allah bizi seviyor; her şeyi bizim için yaratmıştır.',
      'Peygamberimi seviyorum.',
      'Sevgi ve tanışma adabı.',
      'Allah’a sevgimizi şükür, dua ve güzel davranışlarla göstermenin ibadet bilincinin başlangıcı olduğunu fark etme.',
      null,
      array['ibadet']::text[],
      'Kaynak dokümanın 1. haftasında İbadet alanı bulunmadığı için sevgi temasına uygun şükür, dua ve güzel davranış bilinci eklendi.',
      '9 Yaş Grubu Yıllık Müfredat Planı, sayfa 1'
    ),
    (
      2::smallint,
      'SELAMLAŞMA',
      'Allah’ın isimleri O’nu bize tanıtır; Allah’ın Semî ismi.',
      'Peygamberimiz çocukları severdi.',
      'Selamlaşma.',
      'Besmele.',
      'Besmele ile başlanmayan her iş bereketsizdir.',
      array[]::text[],
      null,
      '9 Yaş Grubu Yıllık Müfredat Planı, sayfa 1'
    ),
    (
      3::smallint,
      'ABDEST',
      'Allah’ın verdiği organları O’nun rızasına uygun kullanmak; sahip olduğumuz her şeyi bize Allah vermiştir.',
      'Peygamberimizin temizliğe ve abdeste verdiği önem.',
      'Tuvalet adabı.',
      'İslam’ın şartları ve abdest almak.',
      'İslam beş esas üzerine kurulmuştur: Allah’tan başka ilah olmadığına ve Muhammed’in Allah’ın kulu ve elçisi olduğuna şehadet etmek, namaz kılmak, zekât vermek, hacca gitmek ve Ramazan orucunu tutmak.',
      array['siyer']::text[],
      'Kaynak dokümanın 3. haftasında Siyer alanı bulunmadığı için abdest temasına uygun olarak Peygamberimizin temizliğe verdiği önem eklendi.',
      '9 Yaş Grubu Yıllık Müfredat Planı, sayfa 1'
    ),
    (
      4::smallint,
      'AİLE SEVGİSİ',
      'Allah’ın Bâri ismi.',
      'Sevgili Peygamberimizin hicreti; Allah’ın kendisine yönelenleri koruması.',
      'Aile sevgisi ve dikkatli karar verme.',
      'Kelime-i Şehadet’in anlamı.',
      'Kişi sevdiği ile beraberdir. (Buhârî, Edeb, 96; Müslim, Birr, 165)',
      array[]::text[],
      null,
      '9 Yaş Grubu Yıllık Müfredat Planı, sayfa 1-2'
    ),
    (
      5::smallint,
      'YEMEK YEME ADABI',
      'Allah suyu bizim için farklı hikmetlerle yaratmıştır; suyun özellikleri.',
      'Peygamberimizin yemek yeme ve su içmeyle ilgili sünnetleri.',
      'Yemek yeme ve su içme adabı; yemek seçmeme.',
      'Namaza giriş ve İslam’ın şartlarını tekrar. ',
      null,
      array[]::text[],
      null,
      '9 Yaş Grubu Yıllık Müfredat Planı, sayfa 2'
    ),
    (
      6::smallint,
      'ŞEFKAT KAHRAMANI ANNE',
      'Allah’ın Basîr ismi; Rabbimiz bize gözümüzü vermiştir.',
      'Hadis ne demektir? Peygamberimiz anne hakkını önemserdi.',
      'Anne sevgisi.',
      'Namaz.',
      'Din güzel ahlaktır.',
      array[]::text[],
      null,
      '9 Yaş Grubu Yıllık Müfredat Planı, sayfa 2'
    ),
    (
      7::smallint,
      'AKRABA ZİYARETİ',
      'Her güzellik Allah’tandır.',
      'Sünnet nedir? Sağ el ve ayağı kullanma.',
      'Akraba sevgisi ve ziyareti.',
      'İslam’ın şartlarını tekrar ve şükür.',
      'İman edip salih amel işleyenlere, kendileri için içinden ırmaklar akan cennetler olduğunu müjdele.',
      array[]::text[],
      null,
      '9 Yaş Grubu Yıllık Müfredat Planı, sayfa 2'
    ),
    (
      8::smallint,
      'TEMİZLİK ADABI',
      'Allah’ın Azîm ismi.',
      'Efendimizin sahabeye namazın en hayırlı kazanç olduğunu anlatması.',
      'Temizlik adabı ve görgü kuralları.',
      'Dua — 1; İslam’ın şartlarını tekrar ve imanın şartlarına giriş.',
      null,
      array[]::text[],
      null,
      '9 Yaş Grubu Yıllık Müfredat Planı, sayfa 2-3'
    ),
    (
      9::smallint,
      'DİŞ TEMİZLİĞİ',
      'Allah’ın bize verdiği nimetler; imanın şartlarına giriş.',
      'Peygamberimiz çocuklara karşı çok merhametliydi.',
      'Diş temizliği; hayvanların da dişlerini temizlemesi.',
      'Dua — 2.',
      'Dua, ibadetin özü ve esasıdır.',
      array[]::text[],
      null,
      '9 Yaş Grubu Yıllık Müfredat Planı, sayfa 3'
    ),
    (
      10::smallint,
      'ÇEVRE TEMİZLİĞİ',
      'Allah’ın Kuddûs ismi; tabiattaki temizlik düzeni üzerine tefekkür.',
      'Peygamberimizin çocuk sevgisi ve Hz. Hasan.',
      'Çevre temizliği.',
      'Namazın beş vakit olması.',
      'Allah çok temizlenenleri sever.',
      array[]::text[],
      null,
      '9 Yaş Grubu Yıllık Müfredat Planı, sayfa 3'
    ),
    (
      11::smallint,
      'KONUŞMA ADABI',
      'İyi ki derimiz var; imanın şartlarını tekrar.',
      'Peygamberimizin konuşma adabı.',
      'Konuşma adabı.',
      'Namaz.',
      'Namazın anahtarı temizliktir.',
      array[]::text[],
      null,
      '9 Yaş Grubu Yıllık Müfredat Planı, sayfa 3'
    ),
    (
      12::smallint,
      'ARKADAŞLIK',
      'Allah’ın Sabûr ismi.',
      'Peygamberimizin güzel arkadaşlık, sadakat ve doğru arkadaş seçimine dair örnekliği.',
      'Arkadaş sevgisi, arkadaş seçimi ve arkadaşlık adabı.',
      'Besmele, fikir ve şükür; İslam’ın şartlarını tekrar.',
      null,
      array['siyer']::text[],
      'Kaynak dokümanın 12. haftasında Siyer alanı bulunmadığı için arkadaşlık temasına uygun Peygamberimizin arkadaşlık örnekliği eklendi.',
      '9 Yaş Grubu Yıllık Müfredat Planı, sayfa 4'
    ),
    (
      13::smallint,
      'SÜKÛNET',
      'Solucanların özellikleri; Allah’ın her şeyi hikmetli yaratması üzerine tefekkür.',
      'Efendimiz nefsi için öfkelenmezdi.',
      'Yeteneklerinin farkında olma ve öfkelenmeme.',
      'İbadetlerle ilgili sorular: hükmü, zamanı ve yapılış türü.',
      'Gerçek Müslüman, elinden ve dilinden Müslümanların emniyet ve esenlikte olduğu kimsedir.',
      array[]::text[],
      null,
      '9 Yaş Grubu Yıllık Müfredat Planı, sayfa 4'
    ),
    (
      14::smallint,
      'ŞÜKÜR',
      'Allah’ın bizim için arılara bal yaptırması üzerine tefekkür.',
      'Peygamberimiz hapşırınca ne yapardı, nasıl esnerdi?',
      'Elindeki nimetlere şükür ve kanaatkâr olma.',
      'Abdest tekrarı.',
      null,
      array[]::text[],
      null,
      '9 Yaş Grubu Yıllık Müfredat Planı, sayfa 4'
    ),
    (
      15::smallint,
      'PAYLAŞMA',
      'Tabiatta da yardımlaşma vardır.',
      'Peygamberimizin yardımseverliği.',
      'Başkasını kendisine tercih etme, yardım etme ve empati.',
      'Abdestin farzları.',
      'Bir mümin aç bir mümini doyurursa Allah da onu cennet meyveleriyle doyuracaktır. (Tirmizî, Kıyâme, 18)',
      array[]::text[],
      null,
      '9 Yaş Grubu Yıllık Müfredat Planı, sayfa 4'
    ),
    (
      16::smallint,
      'ANNE BABAYA SAYGI',
      'Allah’ın Kâdir ismi.',
      'Peygamberimizin anne-babaya iyilik, saygı ve güzel davranmaya dair örnekliği.',
      'Empati yapma ve anne-babaya güzel davranma.',
      'Teyemmüm nedir?',
      null,
      array['siyer']::text[],
      'Kaynak dokümanın 16. haftasında Siyer alanı bulunmadığı için anne-babaya saygı temasına uygun Peygamberimizin örnekliği eklendi.',
      '9 Yaş Grubu Yıllık Müfredat Planı, sayfa 5'
    ),
    (
      17::smallint,
      'PROBLEM ÇÖZME',
      'Her şey Allah’ın izniyle olur.',
      'Peygamberimizin uyuma adabı.',
      'Problemlere çözüm bulma.',
      'Namaz.',
      'Allah’ın en çok sevdiği iş, vaktinde kılınan namazdır.',
      array[]::text[],
      null,
      '9 Yaş Grubu Yıllık Müfredat Planı, sayfa 5'
    ),
    (
      18::smallint,
      'GÖREV VE SORUMLULUKLAR',
      'Allah’a iman ve Allah’ın Samed ismi.',
      'Hz. Ömer’in vazifesini hakkıyla yerine getirmesi.',
      'Sorumluluklar; planlı ve düzenli olma.',
      'Namaz kılmak da sorumluluklarımızdandır.',
      'Kim ismim anıldığında bana salâtüselam ederse onun selamına mutlaka karşılık veririm.',
      array[]::text[],
      null,
      '9 Yaş Grubu Yıllık Müfredat Planı, sayfa 5'
    ),
    (
      19::smallint,
      'İSRAF ETMEME',
      'Allah bize sayısız nimet vermiştir.',
      'Peygamberimizin abdest alırken bile suyun israf edilmemesini tavsiye etmesi; giysi adabı.',
      'İsraf etmeme.',
      'Namaz ve kıbleyi bulmak.',
      null,
      array[]::text[],
      null,
      '9 Yaş Grubu Yıllık Müfredat Planı, sayfa 5'
    ),
    (
      20::smallint,
      'ZAMANI DEĞERLENDİRME',
      'Meleklerin özellikleri.',
      'Peygamberimizin zamanı planlı, verimli ve hayırlı işlerle değerlendirmeye dair örnekliği.',
      'Tutumlu olmanın cimrilik olmadığı; zamanı da israf etmeme.',
      'Namaz rekâtları.',
      'Allah cömerttir, cömertleri sever. (Suyûtî, Câmiu’s-Sagîr, 1723)',
      array['siyer']::text[],
      'Kaynak dokümanın 20. haftasında Siyer alanı bulunmadığı için zamanı değerlendirme temasına uygun Peygamberimizin örnekliği eklendi.',
      '9 Yaş Grubu Yıllık Müfredat Planı, sayfa 5-6'
    ),
    (
      21::smallint,
      'DAYANIŞMA',
      'Meleklere iman.',
      'Peygamberimiz güzel kokuları severdi.',
      'İş birliği.',
      'Namazın farzları.',
      null,
      array[]::text[],
      null,
      '9 Yaş Grubu Yıllık Müfredat Planı, sayfa 6'
    ),
    (
      22::smallint,
      'YARDIMLAŞMA',
      'Meleklere iman; harika hayvanlar — denizatı üzerine tefekkür.',
      'Peygamberimizin yardımlaşması ve ihtiyaç sahiplerine destek olması.',
      'Empati ve yardım etme.',
      'Namazı bozan ve bozmayan hususlar.',
      'Her kim Müslüman kardeşinin bir ihtiyacını giderirse Allah da onun bir ihtiyacını giderir. (Müslim, Birr, 58)',
      array['siyer']::text[],
      'Kaynak dokümanın 22. haftasında Siyer alanı bulunmadığı için yardımlaşma temasına uygun Peygamberimizin örnekliği eklendi.',
      '9 Yaş Grubu Yıllık Müfredat Planı, sayfa 6'
    ),
    (
      23::smallint,
      'AFFETME',
      'Rabbimizin nimetlerini saymakla bitiremeyiz.',
      'Peygamberimizin affediciliği.',
      'Affetme.',
      'Sabah namazı ve ezan.',
      'Allah kulun tövbesini vefat edeceği ana kadar kabul eder. (Tirmizî, Daavât, 98; İbn Mâce, Zühd, 30)',
      array[]::text[],
      null,
      '9 Yaş Grubu Yıllık Müfredat Planı, sayfa 6'
    ),
    (
      24::smallint,
      'CÖMERTLİK',
      'Allah’ın Kaviyy ismi.',
      'Peygamberimiz cömertti.',
      'Paylaşmanın önemi ve cömert olma.',
      'Sadaka nedir?',
      'Güneşin doğduğu her gün insanın bütün eklemleri için sadaka vermesi gerekir. İki kişinin arasını düzeltmek, bir kimseye yardımcı olmak, güzel söz söylemek, namaza giderken atılan her adım ve yoldaki rahatsızlık veren şeyi kaldırmak sadakadır.',
      array[]::text[],
      null,
      '9 Yaş Grubu Yıllık Müfredat Planı, sayfa 6-7'
    ),
    (
      25::smallint,
      'EMPATİ',
      'Kitaplara iman ve develerin özellikleri.',
      'Peygamberimizin devesi.',
      'Empati.',
      'Namaz rekâtları.',
      'Allah özür dileyenin özrünü kabul eder. (Ebû Ya‘lâ)',
      array[]::text[],
      null,
      '9 Yaş Grubu Yıllık Müfredat Planı, sayfa 7'
    ),
    (
      26::smallint,
      'DOĞRULUK',
      'Peygamberlere iman — 1.',
      'Peygamberimizin bazı sünnetleri ve Hz. İbrahim Peygamber.',
      'Doğru sözlü olmak.',
      'İbadetlerde niyetin, samimiyetin ve doğruluğun önemi.',
      'Ameller ancak niyetlere göredir; herkesin niyeti ne ise eline geçecek odur. (Buhârî, Bedü’l-Vahy, 1; Müslim, İmâre, 155; Ebû Dâvûd, Talâk, 11)',
      array['ibadet']::text[],
      'Kaynak dokümanın 26. haftasında İbadet alanı bulunmadığı için haftanın niyet hadisiyle bağlantılı olarak ibadetlerde niyet ve samimiyet konusu eklendi.',
      '9 Yaş Grubu Yıllık Müfredat Planı, sayfa 7'
    ),
    (
      27::smallint,
      'SÖZÜNDE DURMA',
      'Allah’ın Mâlikü’l-Mülk ismi ve peygamberlere iman — 2.',
      'Peygamberimizin sözünde durması ve şaka yaparken bile doğru konuşması.',
      'Dürüstlük ve sözünde durma.',
      'Oruç.',
      'Oruçluya iftar ettiren kimse, oruçlunun sevabından eksilme olmaksızın onun alacağı kadar sevap alır.',
      array[]::text[],
      null,
      '9 Yaş Grubu Yıllık Müfredat Planı, sayfa 7'
    ),
    (
      28::smallint,
      'ÇALIŞKANLIK',
      'Kur’an-ı Kerim’de adı geçen peygamberler.',
      'Peygamberimizin çalışanlarla ilgili tavsiyesi.',
      'Çalışkan olma.',
      'Orucu bozan ve bozmayan hâller.',
      null,
      array[]::text[],
      null,
      '9 Yaş Grubu Yıllık Müfredat Planı, sayfa 7-8'
    ),
    (
      29::smallint,
      'MİSAFİRPERVERLİK',
      'Allah’ın Muhsî ismi ve peygamberlere gelen kitaplar.',
      'Peygamberimiz misafirlerine nasıl davranırdı?',
      'Misafirlik adabı ve misafire hürmet.',
      'Zekât nedir, kimlere verilir?',
      null,
      array[]::text[],
      null,
      '9 Yaş Grubu Yıllık Müfredat Planı, sayfa 8'
    ),
    (
      30::smallint,
      'ZEKÂT VERME',
      'Ahirete iman.',
      'Peygamberimizin bazı sünnetleri.',
      'Doğruluk.',
      'Zekât vermenin faydaları nelerdir?',
      'Aldatan bizden değildir.',
      array[]::text[],
      null,
      '9 Yaş Grubu Yıllık Müfredat Planı, sayfa 8'
    ),
    (
      31::smallint,
      'HEDİYELEŞME',
      'Allah’ın Muhyî ismi.',
      'Efendimizin hediyeleşmeyle ilgili sünneti.',
      'Hediyeleşmek.',
      'Hediye verene teşekkür etmek, hayır dua etmek ve hediyeleşmede israftan kaçınmak.',
      null,
      array['ibadet']::text[],
      'Kaynak dokümanın 31. haftasında İbadet alanı bulunmadığı için hediyeleşmenin adabı, teşekkür ve dua içeriği eklendi.',
      '9 Yaş Grubu Yıllık Müfredat Planı, sayfa 8'
    ),
    (
      32::smallint,
      'VEFA',
      'Allah’ın Kebîr ismi.',
      'Peygamber Efendimiz vefada en güzel örnekti.',
      'Vefalı olma.',
      'İbadetlerde devamlılık, verilen sözü yerine getirme ve Allah’a karşı kulluk sorumluluğunda vefa.',
      'Yüksek el, aşağı elden daha hayırlıdır. (Buhârî, Vesâyâ, 9; Zekât, 18; Müslim, Zekât, 94)',
      array['ibadet']::text[],
      'Kaynak dokümanın 32. haftasında İbadet alanı bulunmadığı için vefa temasına uygun ibadetlerde devamlılık ve kulluk sorumluluğu eklendi.',
      '9 Yaş Grubu Yıllık Müfredat Planı, sayfa 8'
    ),
    (
      33::smallint,
      'TABİAT SEVGİSİ',
      'Allah tabiatı çok güzel yaratmıştır.',
      'Hz. Osman’ın cömertliği.',
      'Tabiat sevgisi.',
      'Tabiatı Allah’ın emaneti bilmek, çevreyi korumak ve nimetlere şükretmek.',
      null,
      array['ibadet']::text[],
      'Kaynak dokümanın 33. haftasında İbadet alanı bulunmadığı için tabiatı emanet bilme ve nimetlere şükretme içeriği eklendi.',
      '9 Yaş Grubu Yıllık Müfredat Planı, sayfa 9'
    ),
    (
      34::smallint,
      'MERHAMET',
      'Allah’ın Muktedir ismi.',
      'Efendimizin hayvanlara merhameti.',
      'Merhamet.',
      'Canlılara merhamet etmenin sevap ve sadaka oluşu.',
      null,
      array['ibadet']::text[],
      'Kaynak dokümanın 34. haftasında İbadet alanı bulunmadığı için merhamet temasına uygun sadaka ve sevap bilinci eklendi.',
      '9 Yaş Grubu Yıllık Müfredat Planı, sayfa 9'
    ),
    (
      35::smallint,
      'İYİ İNSAN OLMA',
      'Allah sevgisi ve şükür.',
      'Peygamberimizin yetim çocuğu sahiplenmesi.',
      'İyi insanların davranışları.',
      'Şükür, dua ve sabırla Allah’a yönelmek; yetimi gözetmenin sevap oluşu.',
      'Müminin her hâli hayırlıdır. Musibet geldiğinde sabreder, nimet geldiğinde şükreder; her ikisi de onun için hayırlıdır.',
      array['ibadet']::text[],
      'Kaynak dokümanın 35. haftasında İbadet alanı bulunmadığı için şükür, dua, sabır ve yetimi gözetme bilinci eklendi.',
      '9 Yaş Grubu Yıllık Müfredat Planı, sayfa 9'
    ),
    (
      36::smallint,
      'HASTA ZİYARETİ',
      'Allah’ın Adl ismi.',
      'Peygamberimiz hep mütebessimdi.',
      'Güler yüzlü olma ve hasta ziyareti adabı.',
      'Hasta için dua etmek, şifa dilemek ve ziyaret sırasında edebe dikkat etmek.',
      null,
      array['ibadet']::text[],
      'Kaynak dokümanın 36. haftasında İbadet alanı bulunmadığı için hasta ziyareti temasına uygun dua ve şifa dileme içeriği eklendi.',
      '9 Yaş Grubu Yıllık Müfredat Planı, sayfa 9'
    ),
    (
      37::smallint,
      'YEMEK ADABI',
      'Allah’ın Latîf ismi; Allah her canlının ihtiyacına en güzel şekilde cevap verir.',
      'Medine dönemi.',
      'Yemek adabını tekrar.',
      'Yemeğe besmeleyle başlamak, sonunda Allah’a hamd etmek ve israftan kaçınmak.',
      null,
      array['ibadet']::text[],
      'Kaynak dokümanın 37. haftasında İbadet alanı bulunmadığı için yemek adabına uygun besmele, hamd ve israftan kaçınma içeriği eklendi.',
      '9 Yaş Grubu Yıllık Müfredat Planı, sayfa 9-10'
    ),
    (
      38::smallint,
      'KOMŞULUK',
      'Allah’ın Mütekebbir ismi.',
      'Efendimizin hayatıyla ilgili sorular.',
      'Kul hakkı ve komşu hakkı.',
      'Hac.',
      null,
      array[]::text[],
      null,
      '9 Yaş Grubu Yıllık Müfredat Planı, sayfa 10'
    ),
    (
      39::smallint,
      'ÖZÜR DİLEME',
      'Allah’ın Alîm ismi.',
      'Peygamberimizin hayatıyla ilgili bazı sorular; Peygamberimizin ilim öğrenene destek vermesi.',
      'Tövbe ve özür dileme.',
      'Tövbe etmek, istiğfar etmek ve kırılan kişiyle helalleşmek.',
      'Ben salih kullarıma öyle şeyler hazırladım ki ne göz görmüş, ne kulak işitmiş, ne de kimsenin hayaline gelmiştir. (Buhârî, Tevhid, 35; Müslim, Cennet, 4-5)',
      array['ibadet']::text[],
      'Kaynak dokümanın 39. haftasında İbadet alanı bulunmadığı için tövbe, istiğfar ve helalleşme içeriği eklendi.',
      '9 Yaş Grubu Yıllık Müfredat Planı, sayfa 10'
    ),
    (
      40::smallint,
      'BAYRAMLAŞMA',
      'Bayramların Allah’ın lütfu olduğu; Kurban Bayramı’nın teslimiyet, paylaşma ve şükür anlamı.',
      'Peygamber Efendimiz bayramlarda ne yapardı?',
      'Bayram ziyaretleri ve genel değerlendirme.',
      'Kurban Bayramı.',
      null,
      array['itikat']::text[],
      'Kaynak dokümanın 40. haftasında İtikat alanı bulunmadığı için bayram ve kurban temasına uygun teslimiyet, paylaşma ve şükür içeriği eklendi.',
      '9 Yaş Grubu Yıllık Müfredat Planı, sayfa 10'
    )
) as seed(
  week_number,
  main_theme,
  itikat_content,
  siyer_content,
  ahlak_content,
  ibadet_content,
  weekly_hadith,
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
  editorial_week_count integer;
begin
  select curriculum_programs.id
  into target_program_id
  from public.curriculum_programs
  join public.education_levels
    on education_levels.id = curriculum_programs.education_level_id
  join public.academic_years
    on academic_years.id = curriculum_programs.academic_year_id
  where education_levels.code = 'grade_4'
    and academic_years.label = '2026-2027'
    and curriculum_programs.version_number = 1;

  select count(*)
  into week_count
  from public.curriculum_weeks
  where curriculum_program_id = target_program_id;

  if week_count <> 40 then
    raise exception 'Expected 40 curriculum weeks for grade_4, found %.', week_count;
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
    raise exception 'Found % grade_4 curriculum weeks with a missing core area.', incomplete_count;
  end if;

  select count(*)
  into editorial_week_count
  from public.curriculum_weeks
  where curriculum_program_id = target_program_id
    and cardinality(editorial_completion_fields) > 0;

  if editorial_week_count <> 16 then
    raise exception 'Expected 16 editorially completed grade_4 weeks, found %.', editorial_week_count;
  end if;
end;
$$;

commit;