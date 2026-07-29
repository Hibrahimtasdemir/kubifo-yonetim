-- Create the preschool + 1st grade / 6-year-old KUBIFO curriculum.
--
-- Source: 6_yaş_Yıllık_MÜFREDAT_Planı.pdf
-- The source is preserved for all available fields. Missing mandatory core
-- areas are completed pedagogically and recorded in editorial metadata.
-- The source document has no Atlasia distribution; this absence is recorded
-- explicitly instead of inventing a resource recommendation.

begin;

do $$
begin
  if not exists (
    select 1
    from public.education_levels
    where code = 'preschool_grade_1'
  ) then
    raise exception 'Education level preschool_grade_1 was not found.';
  end if;

  if not exists (
    select 1
    from public.academic_years
    where label = '2026-2027'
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
  'Okul Öncesi + 1. Sınıf — 6 Yaş Grubu 40 Haftalık Müfredat',
  '6 yaş grubu',
  1,
  40,
  null,
  false,
  '6_yaş_Yıllık_MÜFREDAT_Planı.pdf',
  'draft',
  '40 haftanın tamamı kaynak dokümandan aktarılmıştır. İtikat, Siyer, Ahlak ve İbadet her hafta zorunludur. Kaynak dokümanda eksik bulunan alanlar editorial_completion_fields ve editorial_notes ile işaretlenmiştir. Kaynak dokümanda Atlasia dağılımı bulunmadığından Atlasia alanında bu durum açıkça belirtilmiştir. Öğretmen incelemesi tamamlanıncaya kadar program taslak durumunda tutulur.'
from public.education_levels
cross join public.academic_years
where education_levels.code = 'preschool_grade_1'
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
  where education_levels.code = 'preschool_grade_1'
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
  'Kaynak dokümanda Atlasia içerik dağılımı bulunmamaktadır.',
  seed.editorial_completion_fields,
  seed.editorial_notes,
  seed.source_reference
from target_program
cross join (
  values
    (
      1::smallint,
      'SELAMLAŞMA',
      'Bütün güzellikleri Allah (cc), bizim için yarattı.',
      'Sevgili Peygamberimin hayatını kısaca tanıyorum.',
      'Selamlaşmak insanlar arasındaki sevgiyi artırır.',
      'Selam vermenin güzel bir Müslüman davranışı olduğunu; “Selamün aleyküm” diyerek selamlaşmayı öğreniyorum.',
      'Selamlaşmak aranızdaki sevgiyi artırır.',
      array['ibadet']::text[],
      'Kaynak dokümanın 1. haftasında İbadet alanı bulunmadığı için haftanın ana temasına ve 6 yaş seviyesine uygun pedagojik içerikle tamamlandı.',
      '6 Yaş Grubu Yıllık Müfredat Planı, sayfa 1'
    ),
    (
      2::smallint,
      'ARKADAŞ SEVGİSİ',
      'Allah (cc), iyi ki gözlerimi yaratmış.',
      'Peygamberim bizi seviyor.',
      'Arkadaşlarımı seviyorum.',
      'Ben, Müslüman bir çocuğum.',
      null,
      array[]::text[],
      null,
      '6 Yaş Grubu Yıllık Müfredat Planı, sayfa 1'
    ),
    (
      3::smallint,
      'AİLE SEVGİSİ',
      'Allah (cc); annelere, yavrularına karşı şefkat vermiştir. Tefekkür: Allah’ın verdiği özellikler sayesinde ördekler batmadan yüzer.',
      'Peygamberimi seviyorum.',
      'Annemi, babamı ve kardeşimi seviyorum.',
      'Her işime “Besmele” ile başlarım.',
      'Sevdiğinize sevdiğinizi söyleyiniz.',
      array[]::text[],
      null,
      '6 Yaş Grubu Yıllık Müfredat Planı, sayfa 1'
    ),
    (
      4::smallint,
      'HAYVANLARA KARŞI MERHAMET',
      'Allah (cc), yarattıklarına karşı çok merhametlidir. O (cc), Rahman’dır.',
      'Peygamberimiz, çocuklara karşı çok merhametliydi ve çocukları çok severdi.',
      'Hayvanlara karşı merhametliyim.',
      'İslam’ın şartlarını söylüyorum.',
      null,
      array[]::text[],
      null,
      '6 Yaş Grubu Yıllık Müfredat Planı, sayfa 1-2'
    ),
    (
      5::smallint,
      'DİNLEME ADABI',
      'Allah (cc), her şeyi bir düzende yaratmıştır.',
      'Peygamberimiz, insanlara saygılı davranırdı.',
      'Saygı ne demek öğreniyorum. Karşımdakini dinlemenin saygılı bir davranış olduğunu biliyorum.',
      'Kelime-i Şehadet’i öğreniyorum.',
      null,
      array[]::text[],
      null,
      '6 Yaş Grubu Yıllık Müfredat Planı, sayfa 2'
    ),
    (
      6::smallint,
      'ÖZ SAYGI',
      'Allah (cc), bizim için çeşit çeşit meyveler yaratmıştır.',
      'Peygamberimiz temizliğe önem verirdi; dişlerini misvaklar, ellerini yıkardı.',
      'Kendime saygılı olduğum için temiz olmaya özen gösteriyorum.',
      'Kelime-i Tevhid’i öğreniyorum.',
      'Temizlik, imanın yarısıdır.',
      array[]::text[],
      null,
      '6 Yaş Grubu Yıllık Müfredat Planı, sayfa 2'
    ),
    (
      7::smallint,
      'KIYAFET TEMİZLİĞİ',
      'Hayvanlar da kendilerini temizler.',
      'Peygamberimiz temizliğe önem verirdi; kıyafetleri temiz ve düzenliydi.',
      'Kendime saygılı olduğum için kıyafetlerimin temiz olmasına özen gösteriyorum.',
      'Abdest almayı öğreniyorum.',
      null,
      array[]::text[],
      null,
      '6 Yaş Grubu Yıllık Müfredat Planı, sayfa 2'
    ),
    (
      8::smallint,
      'ÇEVREYE SAYGI',
      'Bitkiler ve sazlar çevre temizliğine katkıda bulunur.',
      'Peygamberimiz gül gibi kokarmış.',
      'Çevreme saygılı olduğum için çevre temizliğine özen gösteriyorum.',
      'Abdest alıyorum.',
      'Temizlik, imandandır.',
      array[]::text[],
      null,
      '6 Yaş Grubu Yıllık Müfredat Planı, sayfa 3'
    ),
    (
      9::smallint,
      'BÜYÜKLERE SAYGI',
      'Allah (cc), renk renk çiçekleri bizim için yarattı.',
      'Peygamberimizi seviyorum.',
      'Büyüklerime saygı gösteririm.',
      'Kelime-i Şehadet’i tekrar ediyorum.',
      null,
      array[]::text[],
      null,
      '6 Yaş Grubu Yıllık Müfredat Planı, sayfa 3'
    ),
    (
      10::smallint,
      'FARKLILIKLARA SAYGI',
      'Allah (cc), bizim için arılara bal yaptırır.',
      'Sahabenin kim olduğunu öğreniyorum. Sahabeler Peygamberimize saygı duyarlardı.',
      'Farklılıklara saygı duyarım.',
      'Verdiği nimetler için Allah’a şükretmeliyim.',
      null,
      array[]::text[],
      null,
      '6 Yaş Grubu Yıllık Müfredat Planı, sayfa 3'
    ),
    (
      11::smallint,
      'KOMŞU HAKKI',
      'Allah (cc), her canlıyı farklı özellikte ve güzellikte yaratmıştır.',
      'Her hâliyle örnektir Peygamberim.',
      'Başkalarının hakkına saygı duyarım. Komşularımı da rahatsız etmem.',
      'Dua etmenin önemini öğreniyorum.',
      'İslam, güzel ahlaktır.',
      array[]::text[],
      null,
      '6 Yaş Grubu Yıllık Müfredat Planı, sayfa 3'
    ),
    (
      12::smallint,
      'GÖREV VE SORUMLULUK',
      'Vücudumuzdaki her organın görevi vardır.',
      'Peygamberim gibi olmak istiyorum.',
      'Sorumluluğun ne demek olduğunu öğreniyorum.',
      'Allah’a karşı vazifelerimizin neler olduğunu öğreniyorum.',
      null,
      array[]::text[],
      null,
      '6 Yaş Grubu Yıllık Müfredat Planı, sayfa 3-4'
    ),
    (
      13::smallint,
      'DÜZENLİ OLMA',
      'Varlıkları görebildiğim, ayırt edebildiğim ve bize verdiğin renk renk gözler için Sana şükürler olsun Allah’ım.',
      'Peygamberimiz namaz kılmayı çok severmiş.',
      'Sorumluluklarımın farkındayım ve düzenliyim.',
      'Namaz kılmayı seviyorum.',
      null,
      array[]::text[],
      null,
      '6 Yaş Grubu Yıllık Müfredat Planı, sayfa 4'
    ),
    (
      14::smallint,
      'SORUMLULUK',
      'Tefekkür: Allah canlıları çeşitli özelliklerde yaratmıştır. Kedilerin özelliklerini tanıyorum.',
      'Peygamberimiz torunlarını ve bütün çocukları severmiş.',
      'Sorumluluklarımı yerine getirmezsem neler olacağını düşünüyorum.',
      'Namaz kılmaya çalışıyorum.',
      'Namaz müminin nurudur.',
      array[]::text[],
      null,
      '6 Yaş Grubu Yıllık Müfredat Planı, sayfa 4'
    ),
    (
      15::smallint,
      'YEMEK YEME ADABI',
      'Allah (cc), yiyeceklerin tadını alabilmem ve konuşabilmem için dilimi vermiş.',
      'Efendimiz çocuklara karşı çok şefkatliydi.',
      'Yemek yeme adabını öğreniyorum.',
      'Namaz kılmayı seviyorum.',
      null,
      array[]::text[],
      null,
      '6 Yaş Grubu Yıllık Müfredat Planı, sayfa 4-5'
    ),
    (
      16::smallint,
      'SU İÇME ADABI',
      'Allah (cc), duyabilmem için kulaklarımı vermiş.',
      'Peygamberimizin suyu besmeleyle, oturarak ve ölçülü içme adabını öğreniyorum.',
      'Su içme adabını öğreniyorum.',
      'Namaz kılmak için nelere ihtiyacım olduğunu öğreniyorum.',
      'Besmele, her kapının anahtarıdır.',
      array['siyer']::text[],
      'Kaynak dokümanın 16. haftasında Siyer alanı bulunmadığı için haftanın ana temasına ve 6 yaş seviyesine uygun pedagojik içerikle tamamlandı.',
      '6 Yaş Grubu Yıllık Müfredat Planı, sayfa 5'
    ),
    (
      17::smallint,
      'ÇEVREYE KARŞI SORUMLULUKLAR',
      'Tefekkür: Sinekler görevli temizlik memurlarıdır.',
      'Peygamberimiz sorumluluklarını yerine getirdi.',
      'Çevremize ve komşularımıza karşı sorumluluklarımızı söylüyorum.',
      'Namaz kılma vaktinin geldiğini nasıl anlayacağımı öğreniyorum.',
      null,
      array[]::text[],
      null,
      '6 Yaş Grubu Yıllık Müfredat Planı, sayfa 5'
    ),
    (
      18::smallint,
      'ZAMANI DEĞERLENDİRME',
      'Atlar, insanların yükünü taşımaları için görevlendirilmiştir.',
      'Peygamberimiz hayvanlara karşı da çok merhametliydi.',
      'Zamanımı değerlendirmenin önemini öğreniyorum.',
      'Günlük işlerimi namaz vakitlerini gözeterek planlamayı öğreniyorum.',
      null,
      array['ibadet']::text[],
      'Kaynak dokümanın 18. haftasında İbadet alanı bulunmadığı için haftanın ana temasına ve 6 yaş seviyesine uygun pedagojik içerikle tamamlandı.',
      '6 Yaş Grubu Yıllık Müfredat Planı, sayfa 5'
    ),
    (
      19::smallint,
      'YARDIMLAŞMA',
      'Tefekkür: Allah (cc), her hayvanı ayrı özellik ve güzellikte yaratmıştır.',
      'Peygamberimiz yardımlaşmaya önem verirdi.',
      'Yardımlaşmayı seviyorum.',
      'Sadakanın ne demek olduğunu öğreniyorum.',
      'Her iyilik, bir sadakadır.',
      array[]::text[],
      null,
      '6 Yaş Grubu Yıllık Müfredat Planı, sayfa 5-6'
    ),
    (
      20::smallint,
      'PAYLAŞMA',
      'Allah’ım, bana koku alma duyusunu verdiğin için Sana şükürler olsun!',
      'Peygamberimiz çok cömertti.',
      'Paylaşmayı seviyorum.',
      'Paylaşmanın ve ihtiyaç sahibine yardım etmenin güzel bir ibadet ve sadaka olduğunu öğreniyorum.',
      'Cennet, cömertlerin yeridir.',
      array['ibadet']::text[],
      'Kaynak dokümanın 20. haftasında İbadet alanı bulunmadığı için haftanın ana temasına ve 6 yaş seviyesine uygun pedagojik içerikle tamamlandı.',
      '6 Yaş Grubu Yıllık Müfredat Planı, sayfa 6'
    ),
    (
      21::smallint,
      'FEDAKÂRLIK',
      'Tefekkür: Allah kâinatı kusursuz yaratmıştır.',
      'Peygamberimizin ve sahabelerin başkaları için fedakârlık yaptığını öğreniyorum.',
      'Yardım etmeyi seviyorum.',
      'Zekâtın ne demek olduğunu öğreniyorum.',
      null,
      array['siyer']::text[],
      'Kaynak dokümanın 21. haftasında Siyer alanı bulunmadığı için haftanın ana temasına ve 6 yaş seviyesine uygun pedagojik içerikle tamamlandı.',
      '6 Yaş Grubu Yıllık Müfredat Planı, sayfa 6'
    ),
    (
      22::smallint,
      'İŞ BİRLİĞİ',
      'Allah (cc), herkese yardım edendir (En-Nâfi).',
      'Peygamberimizin kızı Hz. Fâtıma da çok cömertti.',
      'Yardımlaşarak birlikte iş yapmanın, yani iş birliğinin güzel olduğunu öğreniyorum.',
      'Yardımlaşmanın ve hayra destek olmanın sadaka olduğunu öğreniyorum.',
      null,
      array['ibadet']::text[],
      'Kaynak dokümanın 22. haftasında İbadet alanı bulunmadığı için haftanın ana temasına ve 6 yaş seviyesine uygun pedagojik içerikle tamamlandı.',
      '6 Yaş Grubu Yıllık Müfredat Planı, sayfa 6'
    ),
    (
      23::smallint,
      'NE ZAMAN NE DENİR',
      'Allah (cc), bizim için yağmur yağdırır ve rengârenk gökkuşağı oluşturur.',
      'Peygamberimizin selam, teşekkür ve şükür gibi güzel sözleri yerinde kullanmasını öğreniyorum.',
      'Ne zaman ne denir? Selamün aleyküm, Bismillah, teşekkür ederim ve Elhamdülillah ifadelerini öğreniyorum.',
      'Verdiğin nimetler için şükürler olsun Allah’ım.',
      null,
      array['siyer']::text[],
      'Kaynak dokümanın 23. haftasında Siyer alanı bulunmadığı için haftanın ana temasına ve 6 yaş seviyesine uygun pedagojik içerikle tamamlandı.',
      '6 Yaş Grubu Yıllık Müfredat Planı, sayfa 6'
    ),
    (
      24::smallint,
      'ÖZÜR DİLEMEK',
      'Tefekkür: Allah (cc), bizim için üzümü yaratmıştır.',
      'Peygamberimizin hata edenleri incitmeden düzelttiğini ve özür dileyeni affettiğini öğreniyorum.',
      'Hata yaptığımda özür dilerim.',
      'Oruç tutmanın İslam’ın şartlarından biri olduğunu öğreniyorum.',
      null,
      array['siyer']::text[],
      'Kaynak dokümanın 24. haftasında Siyer alanı bulunmadığı için haftanın ana temasına ve 6 yaş seviyesine uygun pedagojik içerikle tamamlandı.',
      '6 Yaş Grubu Yıllık Müfredat Planı, sayfa 7'
    ),
    (
      25::smallint,
      'HOŞGÖRÜLÜ OLMA',
      'Allah bizi duyar (Es-Semî).',
      'Efendimiz çocuklara karşı çok hoşgörülüydü.',
      'Hatalara karşı hoşgörülü davranırım.',
      'Nasıl abdest alındığını tekrar hatırlıyorum.',
      null,
      array[]::text[],
      null,
      '6 Yaş Grubu Yıllık Müfredat Planı, sayfa 7'
    ),
    (
      26::smallint,
      'İYİ İNSAN OLMAK',
      'Tefekkür: Allah (cc), hayvanları bulundukları ortama uygun şekilde yaratmıştır.',
      'Peygamberimizin iyilik yapan ve güzel davranışları öğreten örnekliğini öğreniyorum.',
      'İyilik yapmayı seviyorum.',
      'İyilik yapmanın ve güzel söz söylemenin sadaka olduğunu öğreniyorum.',
      null,
      array['siyer', 'ibadet']::text[],
      'Kaynak dokümanın 26. haftasında Siyer ve İbadet alanları bulunmadığı için haftanın ana temasına ve 6 yaş seviyesine uygun pedagojik içerikle tamamlandı.',
      '6 Yaş Grubu Yıllık Müfredat Planı, sayfa 7'
    ),
    (
      27::smallint,
      'AİLEYE YARDIM',
      'Allah (cc), ellerimizi ne güzel yaratmış.',
      'Peygamber Efendimiz torunlarını ve tüm çocukları severdi.',
      'Anneme ve babama yardım etmeyi seviyorum.',
      'İslam’ın şartlarını tekrar ediyorum.',
      null,
      array[]::text[],
      null,
      '6 Yaş Grubu Yıllık Müfredat Planı, sayfa 7'
    ),
    (
      28::smallint,
      'ŞÜKRETMEK',
      'Allah (cc), bizim için çeşit çeşit yiyecek yarattı.',
      'Peygamberimizin Allah’ın nimetlerine sık sık şükrettiğini öğreniyorum.',
      '“Elhamdülillah” demenin en güzel teşekkür olduğunu öğreniyorum.',
      'Allah’ın verdiği nimetlere “Elhamdülillah” diyerek şükretmeyi öğreniyorum.',
      null,
      array['siyer', 'ibadet']::text[],
      'Kaynak dokümanın 28. haftasında Siyer ve İbadet alanları bulunmadığı için haftanın ana temasına ve 6 yaş seviyesine uygun pedagojik içerikle tamamlandı.',
      '6 Yaş Grubu Yıllık Müfredat Planı, sayfa 7-8'
    ),
    (
      29::smallint,
      'İYİLİK',
      'Allah (cc), kupkuru tohumları canlandırır.',
      'Fil vakasının gerçek güç ve kuvvet sahibinin Allah (cc) olduğunu gösterdiğini öğreniyorum.',
      'Yardım etmenin güzel olduğunu öğreniyorum.',
      'İyilik yapmanın ve ihtiyaç sahibine yardım etmenin sadaka olduğunu öğreniyorum.',
      null,
      array['ibadet']::text[],
      'Kaynak dokümanın 29. haftasında İbadet alanı bulunmadığı için haftanın ana temasına ve 6 yaş seviyesine uygun pedagojik içerikle tamamlandı.',
      '6 Yaş Grubu Yıllık Müfredat Planı, sayfa 8'
    ),
    (
      30::smallint,
      'KANAAT',
      'Tefekkür: Allah (cc), ineği bize süt vermesi için yarattı.',
      'Peygamberimizin nimetlere kanaat ettiğini ve yemek seçmediğini öğreniyorum.',
      'Yemek seçmem ve kanaat ederim. Gerektiğinde özür dilerim.',
      'İslam’ın şartlarını tekrar ediyorum.',
      null,
      array['siyer']::text[],
      'Kaynak dokümanın 30. haftasında Siyer alanı bulunmadığı için haftanın ana temasına ve 6 yaş seviyesine uygun pedagojik içerikle tamamlandı.',
      '6 Yaş Grubu Yıllık Müfredat Planı, sayfa 8'
    ),
    (
      31::smallint,
      'İSRAF ETMEME',
      'Tefekkür: Allah (cc), ağaçları bizim için faydalı özelliklerle yaratmıştır.',
      'Peygamberimizin suyu ve yiyeceği israf etmediğini öğreniyorum.',
      'İsraf etmenin ne demek olduğunu öğreniyorum.',
      'Abdest alırken suyu israf etmemeyi öğreniyorum.',
      null,
      array['siyer', 'ibadet']::text[],
      'Kaynak dokümanın 31. haftasında Siyer ve İbadet alanları bulunmadığı için haftanın ana temasına ve 6 yaş seviyesine uygun pedagojik içerikle tamamlandı.',
      '6 Yaş Grubu Yıllık Müfredat Planı, sayfa 8'
    ),
    (
      32::smallint,
      'TUTUMLU OLMAK',
      'Tefekkür: Allah (cc), bizim için birçok faydası olan inciri yarattı.',
      'Peygamberimizin eşyaları ve nimetleri ölçülü kullandığını öğreniyorum.',
      'Tutumlu olmaya özen gösteriyorum.',
      'Oruçlunun yanında bir şey yiyip içmemenin ona saygı göstermek olduğunu öğreniyorum.',
      null,
      array['siyer']::text[],
      'Kaynak dokümanın 32. haftasında Siyer alanı bulunmadığı için haftanın ana temasına ve 6 yaş seviyesine uygun pedagojik içerikle tamamlandı.',
      '6 Yaş Grubu Yıllık Müfredat Planı, sayfa 8'
    ),
    (
      33::smallint,
      'DOĞRULUK',
      'Allah (cc), iyi ki ayaklarımı yaratmış.',
      'Peygamber Efendimiz güvenilirdi.',
      'Doğru sözlü olmanın öneminin farkındayım.',
      'Dualarımda ve ibadetlerimde doğru ve samimi olmayı öğreniyorum.',
      'Doğruluk iyiliğe, iyilik cennete götürür.',
      array['ibadet']::text[],
      'Kaynak dokümanın 33. haftasında İbadet alanı bulunmadığı için haftanın ana temasına ve 6 yaş seviyesine uygun pedagojik içerikle tamamlandı.',
      '6 Yaş Grubu Yıllık Müfredat Planı, sayfa 8-9'
    ),
    (
      34::smallint,
      'SÖZÜNDE DURMA',
      'Kitabım Kur’an-ı Kerim’dir.',
      'Efendimiz (sav), sözünde durmaya çok önem verirdi.',
      'Doğru sözlü olmanın ve sözünde durmanın öneminin farkındayım.',
      'Kur’an-ı Kerim’e saygı göstermeyi ve onu dikkatle dinlemeyi öğreniyorum.',
      'Sizin en hayırlınız Kur’an’ı öğrenen ve öğreteninizdir.',
      array['ibadet']::text[],
      'Kaynak dokümanın 34. haftasında İbadet alanı bulunmadığı için haftanın ana temasına ve 6 yaş seviyesine uygun pedagojik içerikle tamamlandı.',
      '6 Yaş Grubu Yıllık Müfredat Planı, sayfa 9'
    ),
    (
      35::smallint,
      'GÜVENİLİR OLMAK',
      'Allah her şeyi bilir ve görür; güvenilir olmayı sever.',
      'Peygamberimiz bayram sabahı yetim bir kızı sahiplenmişti.',
      'Güvenilir insanın ne demek olduğunu öğreniyorum.',
      'Emanete sahip çıkmanın ve kul hakkını gözetmenin dini bir sorumluluk olduğunu öğreniyorum.',
      null,
      array['itikat', 'ibadet']::text[],
      'Kaynak dokümanın 35. haftasında İtikat ve İbadet alanları bulunmadığı için haftanın ana temasına ve 6 yaş seviyesine uygun pedagojik içerikle tamamlandı.',
      '6 Yaş Grubu Yıllık Müfredat Planı, sayfa 9'
    ),
    (
      36::smallint,
      'EMANET',
      'Allah (cc), bizim için mevsimleri yaratır.',
      'Peygamberimiz hep Allah’a (cc) güvenirdi.',
      'Emanetin ne demek olduğunu öğreniyorum.',
      'Mevsimleri yarattığın için Sana şükürler olsun Allah’ım.',
      null,
      array[]::text[],
      null,
      '6 Yaş Grubu Yıllık Müfredat Planı, sayfa 9-10'
    ),
    (
      37::smallint,
      'EŞYALARI GÜZEL KULLANMA',
      'Tefekkür: Kar taneleri, melekler tarafından indirilir.',
      'Peygamberimizin eşyaları özenli ve israf etmeden kullandığını öğreniyorum.',
      'Eşyalarımı güzel ve dikkatli kullanıyorum.',
      'Camilerde ibadet edildiğini öğreniyorum.',
      null,
      array['siyer']::text[],
      'Kaynak dokümanın 37. haftasında Siyer alanı bulunmadığı için haftanın ana temasına ve 6 yaş seviyesine uygun pedagojik içerikle tamamlandı.',
      '6 Yaş Grubu Yıllık Müfredat Planı, sayfa 10'
    ),
    (
      38::smallint,
      'UYKU ADABI',
      'Allah (cc), bizim için geceyi ve gündüzü yarattı.',
      'Peygamberimizin uyumadan önce dua ettiğini ve sağ tarafına yattığını öğreniyorum.',
      'Uyku adabını öğreniyorum.',
      'Uyku duasını öğreniyorum.',
      null,
      array['siyer']::text[],
      'Kaynak dokümanın 38. haftasında Siyer alanı bulunmadığı için haftanın ana temasına ve 6 yaş seviyesine uygun pedagojik içerikle tamamlandı.',
      '6 Yaş Grubu Yıllık Müfredat Planı, sayfa 10'
    ),
    (
      39::smallint,
      'SABIRLI OLMA',
      'Tefekkür: Allah (cc), uçsuz bucaksız uzayı yaratmıştır.',
      'Peygamberimizin zorluklar karşısında sabırlı olduğunu öğreniyorum.',
      'Sabırlı olmanın ne demek olduğunu öğreniyorum.',
      'Hacca gitmenin İslam’ın şartlarından biri olduğunu öğreniyorum.',
      null,
      array['siyer']::text[],
      'Kaynak dokümanın 39. haftasında Siyer alanı bulunmadığı için haftanın ana temasına ve 6 yaş seviyesine uygun pedagojik içerikle tamamlandı.',
      '6 Yaş Grubu Yıllık Müfredat Planı, sayfa 10'
    ),
    (
      40::smallint,
      'HASTA ZİYARETİ',
      'Allah (cc), şifa verendir.',
      'Peygamberimizin hastaları ziyaret ettiğini ve onlar için şifa duası ettiğini öğreniyorum.',
      'Hastalıkta sabır gösteririm ve hasta ziyareti adabını öğreniyorum.',
      '“Elhamdülillah” derim.',
      'Hasta ziyaret eden, cennet bahçesine oturmuş gibidir.',
      array['siyer']::text[],
      'Kaynak dokümanın 40. haftasında Siyer alanı bulunmadığı için haftanın ana temasına ve 6 yaş seviyesine uygun pedagojik içerikle tamamlandı.',
      '6 Yaş Grubu Yıllık Müfredat Planı, sayfa 10'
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
  editorial_field_count integer;
begin
  select curriculum_programs.id
  into target_program_id
  from public.curriculum_programs
  join public.education_levels
    on education_levels.id = curriculum_programs.education_level_id
  join public.academic_years
    on academic_years.id = curriculum_programs.academic_year_id
  where education_levels.code = 'preschool_grade_1'
    and academic_years.label = '2026-2027'
    and curriculum_programs.version_number = 1;

  select count(*)
  into week_count
  from public.curriculum_weeks
  where curriculum_program_id = target_program_id;

  if week_count <> 40 then
    raise exception
      'Expected 40 curriculum weeks for preschool_grade_1, found %.',
      week_count;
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
      or nullif(btrim(atlasia_content), '') is null
    );

  if incomplete_count <> 0 then
    raise exception
      'Found % preschool_grade_1 curriculum weeks with a missing required field.',
      incomplete_count;
  end if;

  select
    count(*),
    coalesce(sum(cardinality(editorial_completion_fields)), 0)
  into
    editorial_week_count,
    editorial_field_count
  from public.curriculum_weeks
  where curriculum_program_id = target_program_id
    and cardinality(editorial_completion_fields) > 0;

  if editorial_week_count <> 21 then
    raise exception
      'Expected 21 editorially completed preschool_grade_1 weeks, found %.',
      editorial_week_count;
  end if;

  if editorial_field_count <> 25 then
    raise exception
      'Expected 25 editorially completed preschool_grade_1 fields, found %.',
      editorial_field_count;
  end if;
end;
$$;

commit;