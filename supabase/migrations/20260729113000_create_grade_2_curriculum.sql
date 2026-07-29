-- Create the 2nd grade / 7-year-old KUBIFO curriculum.
--
-- Source: 7_yaş_Yıllık_MÜFREDAT_Planı.pdf
-- The source is preserved for all available fields. Missing mandatory core
-- areas are completed pedagogically and recorded in editorial metadata.
-- The source document has no Atlasia distribution; this absence is recorded
-- explicitly instead of inventing a resource recommendation.

begin;

do $$
begin
  if not exists (
    select 1 from public.education_levels where code = 'grade_2'
  ) then
    raise exception 'Education level grade_2 was not found.';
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
  '2. Sınıf — 7 Yaş Grubu 40 Haftalık Müfredat',
  '7 yaş grubu',
  1,
  40,
  null,
  false,
  '7_yaş_Yıllık_MÜFREDAT_Planı.pdf',
  'draft',
  '40 haftanın tamamı kaynak dokümandan aktarılmıştır. İtikat, Siyer, Ahlak ve İbadet her hafta zorunludur. Kaynak dokümanda eksik bulunan alanlar editorial_completion_fields ve editorial_notes ile işaretlenmiştir. Kaynak dokümanda Atlasia dağılımı bulunmadığından Atlasia alanında bu durum açıkça belirtilmiştir. Öğretmen incelemesi tamamlanıncaya kadar program taslak durumunda tutulur. Kaynak notunda 33. ve 35. haftaların gerektiğinde yer değiştirebileceği belirtilmiştir.'
from public.education_levels
cross join public.academic_years
where education_levels.code = 'grade_2'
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
  where education_levels.code = 'grade_2'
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
      'SEVGİ',
      'Allah (cc), bizi seviyor.',
      'Peygamberimiz, çocukları çok sever.',
      'Sevgi, en değerli hediyedir.',
      'İslam dini, sevgi dinidir.',
      'Sevdiğinize sevdiğinizi söyleyiniz.',
      array[]::text[],
      null,
      '7 Yaş Grubu Yıllık Müfredat Planı, sayfa 1'
    ),
    (
      2::smallint,
      'SELAMLAŞMA',
      'Rahman olan Allah (c.c.), tüm canlılara merhamet eder.',
      'Peygamberimiz, herkese karşı çok merhametliydi.',
      'Selamlaşma, insanlar arasındaki sevgiyi artırır.',
      'İslam’ın şartlarını söylüyorum.',
      'Küçük olan büyüğe, binekte olan yürüyene, yürüyen oturana, sayıca az olan çok olana selam vermelidir.',
      array[]::text[],
      null,
      '7 Yaş Grubu Yıllık Müfredat Planı, sayfa 1'
    ),
    (
      3::smallint,
      'TEMİZLİK',
      'Allah (c.c) her şeyi bir düzende, bizim için yaratmıştır.',
      'Sevgili Peygamberimizin dünyaya gelişini öğreniyorum.',
      'Kendimi de seviyorum, temizliğime dikkat ediyorum.',
      'Kelime-i şehadetin ne demek olduğunu öğreniyorum.',
      null,
      array[]::text[],
      null,
      '7 Yaş Grubu Yıllık Müfredat Planı, sayfa 1'
    ),
    (
      4::smallint,
      'DİŞ TEMİZLİĞİ',
      'Vedûd olan Allah (c.c), bizi sevgiyle yaratandır.',
      'Peygamberimi tanıyorum.',
      'Kendimi de seviyorum, Sevgili Peygamberim gibi diş temizliğime önem veriyorum.',
      'Kelime-i Tevhidin anlamını öğreniyorum.',
      'Peygamberimiz her uykudan uyandığında misvakla dişlerini temizlerdi. (Buhârî, Vudû, 73)',
      array[]::text[],
      null,
      '7 Yaş Grubu Yıllık Müfredat Planı, sayfa 1-2'
    ),
    (
      5::smallint,
      'SAYGI',
      'Allah bizi seviyor; inekleri süt vermesi için, tavukları bize yumurtlamaları için, arıları bal yapmaları için vazifelendirmiş.',
      'Efendimize salavat getirmenin saygılı davranmak olduğunu öğreniyorum.',
      'Saygılı ve nazik davranmanın önemini öğreniyorum (Gerektiğinde özür dilerim, teşekkür ederim, lütfen derim.).',
      'Allah’a saygılıyım, her işime “Bismillah” ile başlarım.',
      null,
      array[]::text[],
      null,
      '7 Yaş Grubu Yıllık Müfredat Planı, sayfa 2'
    ),
    (
      6::smallint,
      'ÖZ SAYGI',
      'Hâlık olan Allah (c.c.), her şeyi yaratmıştır. Ben de O’nun tüm yarattıklarına saygılıyım.',
      'Peygamberimizin beden ve çevre temizliğine önem veren örnekliğini öğreniyorum.',
      'Temizliğime dikkat ediyorum, Allah’ın verdiği vücudu koruyorum, kendime saygı duyuyorum. / Tuvalette nelere dikkat etmem gerektiğini öğreniyorum.',
      'Her işime başlarken “Besmele” çekerim.',
      'Her Müslümanın haftada bir defa başını ve vücudunu yıkaması onun üzerine bir haktır. (Buhârî, Cuma, 12)',
      array['siyer']::text[],
      'Kaynak dokümanın 6. haftasında Siyer alanı bulunmadığı için haftanın ana temasına ve 7 yaş seviyesine uygun pedagojik içerikle tamamlandı.',
      '7 Yaş Grubu Yıllık Müfredat Planı, sayfa 2'
    ),
    (
      7::smallint,
      'ÇEVREYE SAYGI',
      'Rezzak olan, bize birçok nimet veren Allah’a, saygıyla şükrederim.',
      'Peygamberimiz temizliği çok severdi.',
      'Saygılı davranış örneklerini söylüyorum. Çevreme saygılıyım, çevremi temiz tutarım.',
      'Namazdan önce abdest alarak temizleniriz.',
      'Allah temizdir, temiz olanı sever.',
      array[]::text[],
      null,
      '7 Yaş Grubu Yıllık Müfredat Planı, sayfa 2-3'
    ),
    (
      8::smallint,
      'KOMŞULARA SAYGI',
      'Sütü bizim için yaratan Allah’ım, sana şükürler olsun.',
      'Peygamberimizin komşularına iyi davranmasını ve komşu hakkını gözetmesini öğreniyorum.',
      'Konuşan kişiye saygı gösteririm. Komşu hakkına da saygılıyım, gürültü yapmam.',
      'Allah’a saygılı olduğumuz için bedenimizin ve bulunduğumuzun yerin temizliğine dikkat ederek namaza hazırlık yaparız.',
      'Güzel komşuluk et ki hakiki mümin olasın. (Tirmizî)',
      array['siyer']::text[],
      'Kaynak dokümanın 8. haftasında Siyer alanı bulunmadığı için haftanın ana temasına ve 7 yaş seviyesine uygun pedagojik içerikle tamamlandı.',
      '7 Yaş Grubu Yıllık Müfredat Planı, sayfa 3'
    ),
    (
      9::smallint,
      'GÖREV VE SORUMLULUK',
      'Allah (cc), yiyecekleri bizim için kendine özgü kokusuyla yaratmıştır. İyi ki koku alma duyumuz var.',
      'Peygamberimiz, biz Müslümanlara namaz kılmayı öğretmiştir.',
      'Sorumluluklarım nelerdir? Düzenli olmak, sorumluluklarımdandır.',
      'Namaz kılma uygulaması yapıyorum.',
      null,
      array[]::text[],
      null,
      '7 Yaş Grubu Yıllık Müfredat Planı, sayfa 3'
    ),
    (
      10::smallint,
      'ÇEVREMİZE KARŞI GÖREV VE SORUMLULUKLAR',
      'Allah (cc), temizlenenleri sever. Allah’ın yarattığı her şeyin bir görevi vardır, yağmur, rüzgâr ve kar da yeryüzünü temizler.',
      'Sevgili Peygamberimiz, sorumluluklarını en güzel şekilde yerine getirdi.',
      'Çevremize karşı sorumluluklarımın farkındayım, çevremi temiz tutuyorum.',
      'Namaz, en önemli ve güzel sorumluluklarımızdandır.',
      'Namazı güzel kılınız. Muhakkak ki namaz belli vakitlerde müminlere farz kılınmıştır.',
      array[]::text[],
      null,
      '7 Yaş Grubu Yıllık Müfredat Planı, sayfa 3-4'
    ),
    (
      11::smallint,
      'SORUMLULUKLARI YERİNE GETİRME',
      'İmanın şartlarını öğreniyorum.',
      'Peygamberimizin görev ve sorumluluklarını zamanında ve özenle yerine getirdiğini öğreniyorum.',
      'Sorumluluklarımızı yerine getirmenin bize ve çevremize faydalarını söylüyorum.',
      'Abdest almayı öğreniyorum.',
      'Gerçek mümin, kendisi için istediği güzel şeyleri kardeşi için de isteyendir.',
      array['siyer']::text[],
      'Kaynak dokümanın 11. haftasında Siyer alanı bulunmadığı için haftanın ana temasına ve 7 yaş seviyesine uygun pedagojik içerikle tamamlandı.',
      '7 Yaş Grubu Yıllık Müfredat Planı, sayfa 4'
    ),
    (
      12::smallint,
      'İSRAF ETMEME',
      'Kâinatta israf olmadığını öğreniyorum.',
      'Peygamberimiz de israf etmezdi.',
      'İsrafın ne olduğunu öğreniyorum. Allah (cc), hiçbir şeyin israf edilmesini istemez (elektrik- su- yemek- kâğıt).',
      'Namazdan başka hangi ibadetler için abdest almam gerektiğini öğreniyorum. Abdest alırken de suyu israf etmeden kullanıyorum.',
      null,
      array[]::text[],
      null,
      '7 Yaş Grubu Yıllık Müfredat Planı, sayfa 4'
    ),
    (
      13::smallint,
      'PAYLAŞMA',
      'Kâinatta yardımlaşma vardır.',
      'Peygamberimiz, tüm canlılara yardım edilmesini tavsiye ederdi.',
      'Paylaşmak güzeldir.',
      'Zekâtın paylaşmak olduğunu öğreniyorum.',
      'Veren el, alan elden üstündür.',
      array[]::text[],
      null,
      '7 Yaş Grubu Yıllık Müfredat Planı, sayfa 4-5'
    ),
    (
      14::smallint,
      'YARDIMLAŞMA',
      'Allah her topluluğa peygamber göndermiştir.',
      'Peygamberimizin arkadaşları olan sahabeler, başkalarını kendilerine tercih ederdi.',
      'Biriktirdiğim parayı ihtiyaç sahipleriyle paylaşıyorum.',
      'Namaz vakitlerini öğreniyorum.',
      'Bir Müslüman bir ağaç diker veya ekin eker de ondan bir kuş, insan ya da hayvan yerse bu onun için sadaka sayılır.',
      array[]::text[],
      null,
      '7 Yaş Grubu Yıllık Müfredat Planı, sayfa 5'
    ),
    (
      15::smallint,
      'EVE GİRME ADABI',
      'Tefekkür: Allah (cc), aynı topraktan yan yana birçok farklı sebze meyve çıkartır.',
      'Peygamberimizin namaza çok önem verdiğini öğreniyorum.',
      'Eve girme adabını öğreniyorum.',
      'Namaz vakitlerini tekrar ediyorum.',
      null,
      array[]::text[],
      null,
      '7 Yaş Grubu Yıllık Müfredat Planı, sayfa 5'
    ),
    (
      16::smallint,
      'SEVİNCİ PAYLAŞMAK',
      'Yüce Allah, insanların daha mutlu yaşaması için neler yapmaları gerektiğini peygamberler aracılığıyla bildirir. Nuh Peygamberi tanıyorum.',
      'Ensar ve muhacirin ne demek olduğunu öğreniyorum.',
      'Sevincimizi paylaşmak da güzeldir.',
      'Namaz kılarken Kâbe’ye yöneliriz.',
      'Hayra vesile olan, hayrı yapan gibidir.',
      array[]::text[],
      null,
      '7 Yaş Grubu Yıllık Müfredat Planı, sayfa 5'
    ),
    (
      17::smallint,
      'DAYANIŞMA',
      'Yüce Allah, bazı peygamberlere kitap göndermiştir.',
      'Ebû Eyyûb el-Ensârî, sevgili Peygamberimiz’le evini paylaşmıştı.',
      'Yardımlaşarak iş yapmanın güzelliğini fark ediyorum.',
      'Namaz vakti girdiğinde ezan okunur. Ezanın sözlerini tekrar ediyorum.',
      'Ezanı işittiğiniz zaman siz de müezzinin söylediklerini söyleyiniz. (Buhârî, Ezan, 7)',
      array[]::text[],
      null,
      '7 Yaş Grubu Yıllık Müfredat Planı, sayfa 5-6'
    ),
    (
      18::smallint,
      'SABIR',
      'Hafiz olan Allah (c.c.), hepimizi korur.',
      'Peygamberim, yaşadığı zorluklara sabretmişti.',
      'Sabrın ne demek olduğunu ve sabırlı olmanın bize ne kazandırdığını öğreniyorum.',
      'Namaz kılmadan önce ve namaz kılarken neler yapmam gerektiğini öğreniyorum.',
      'Yâ Hayyu yâ Kayyûm, bi-rahmetike estağîsü.',
      array[]::text[],
      null,
      '7 Yaş Grubu Yıllık Müfredat Planı, sayfa 6'
    ),
    (
      19::smallint,
      'YEMEK YEME ADABI',
      'Allah (cc), sabredenleri sever ve onlara yardım eder.',
      'Peygamberimizin yemek yerken nelere dikkat ettiğini öğreniyorum.',
      'Yemek adabını (yemeden önce ellerini yıkamak- yiyeceği kadar yemek almak-besmeleyle başlamak vb.) öğreniyorum.',
      'Yemek duasını söylüyorum.',
      'Yemek öncesinde ve sonrasında elleri yıkamak yemeği bereketlendirir.',
      array[]::text[],
      null,
      '7 Yaş Grubu Yıllık Müfredat Planı, sayfa 6'
    ),
    (
      20::smallint,
      'KARARLILIK',
      'Tefekkür: Varlıkların, Allah’ın (cc) verdiği görevleri sabırla yerine getirdiğini öğreniyorum.',
      'Hz. Eyyûb Peygamberin hastalığına sabredip iyileşmesini konuşuyoruz.',
      'Sabretmemiz gereken durumlar olduğunda ne yapmalıyız? Beni kızdıran bir olay olduğunda hemen tepki göstermiyorum.',
      'Vaktin girmesinin, abdest almanın, kıbleye yönelmenin ve secde etmenin namazın farzlarından olduğunu öğreniyorum.',
      'Öfkenizi yenmek için abdest alıp namaz kılın. Ayaktaysanız oturun; oturuyorsanız uzanın.',
      array[]::text[],
      null,
      '7 Yaş Grubu Yıllık Müfredat Planı, sayfa 6-7'
    ),
    (
      21::smallint,
      'SEVGİ',
      'Tefekkür: Allah (cc), penguenlere sabırla yumurtalarını korutur.',
      'Sevgili Peygamberim, zorluklara karşı sabrettikten sonra hicret etti.',
      'Sabırlı davranış örneklerini konuşuyoruz. Su içme adabını öğreniyorum.',
      'Namazı bitirdikten sonra tesbih çekeriz.',
      'Müminin her hâli hayırlıdır. Musibet geldiğinde sabreder, nimet geldiğinde şükreder.',
      array[]::text[],
      null,
      '7 Yaş Grubu Yıllık Müfredat Planı, sayfa 7'
    ),
    (
      22::smallint,
      'HASTA ZİYARETİ ADABI',
      'Allah (cc), bizi her zaman duyar.',
      'Peygamberimizin sağlıklı olmak için neler tavsiye ettiğini öğreniyorum.',
      'Hasta ziyaretinde nelere dikkat etmem gerektiğini öğreniyorum.',
      'Hastalar için dua etmeyi ve Allah’tan şifa dilemeyi öğreniyorum.',
      'Hasta ziyaret eden, cennet bahçesine girmiş gibi olur.',
      array['ibadet']::text[],
      'Kaynak dokümanın 22. haftasında İbadet alanı bulunmadığı için haftanın ana temasına ve 7 yaş seviyesine uygun pedagojik içerikle tamamlandı.',
      '7 Yaş Grubu Yıllık Müfredat Planı, sayfa 7'
    ),
    (
      23::smallint,
      'UYKU ADABI',
      'Allah, geceyi dinlenmemiz için karanlık, gündüzü çalışmamız için aydınlık yaratmıştır.',
      'Peygamberimizin uyumadan önce neler yaptığını öğreniyorum.',
      'Uyku adabını öğreniyorum.',
      'Dua etmeyi seviyorum. Uyku duasını öğreniyorum.',
      'Biriniz yatarken sağ tarafı üzerine yatsın. (Buhârî, Vudû, 75)',
      array[]::text[],
      null,
      '7 Yaş Grubu Yıllık Müfredat Planı, sayfa 7'
    ),
    (
      24::smallint,
      'TEŞEKKÜR ETME',
      'En güzel şükür kelimesi “Elhamdülillah”tır. / Her yağmur tanesini bir melek indirir – Yağmur yağdırdığın için çok şükür Allah’ım.',
      'Peygamberimize bir bulut, her zaman gölge ederdi.',
      'İyilik yapanlara teşekkür etmem gerektiğini biliyorum. “Allah razı olsun” demek, en güzel teşekkürdür.',
      'Şükür etmenin ne demek olduğunu öğreniyorum.',
      'İnsanlara teşekkür etmeyen Allah’a şükretmemiş gibi olur.',
      array[]::text[],
      null,
      '7 Yaş Grubu Yıllık Müfredat Planı, sayfa 8'
    ),
    (
      25::smallint,
      'ŞÜKÜR',
      'Allah (cc), her şeyi görür ve bilir.',
      'Peygamberimiz, Allah’a çok şükreder ve dua ederdi.',
      'Sahip olduklarımın kıymetini biliyorum, şükrediyorum.',
      'Her zaman her yerde dua edebilirim.',
      'Bir kimse din kardeşine hayır dua ederse görevli melek ona: “Duan kabul olsun, aynı şeyler sana da verilsin.” diye dua eder.',
      array[]::text[],
      null,
      '7 Yaş Grubu Yıllık Müfredat Planı, sayfa 8'
    ),
    (
      26::smallint,
      'ÖZÜR DİLEME',
      'Allah (cc) her şeyi görür, duyar, bilir.',
      'Peygamberimizin en sadık arkadaşı, Hz. Ebû Bekir’i tanıyorum.',
      'Hata yaptığımda özür diler, hatamı düzeltmeye çalışırım.',
      'Hata yaptığımda Allah’tan af dilemenin ve dua etmenin bir ibadet olduğunu öğreniyorum.',
      'Dua ibadettir.',
      array['ibadet', 'ahlak']::text[],
      'Kaynak dokümanın 26. haftasında İbadet ve Ahlak alanları bulunmadığı için haftanın ana temasına ve 7 yaş seviyesine uygun pedagojik içeriklerle tamamlandı.',
      '7 Yaş Grubu Yıllık Müfredat Planı, sayfa 8'
    ),
    (
      27::smallint,
      'İYİ DAVRANIŞLAR',
      'Allah’ım seni çok seviyoruz.',
      'Efendimiz iyiliği yaymak için de gönderilmiştir.',
      'Hangi davranışların iyilik olduğunu öğreniyorum.',
      'Oruç tutmanın ne demek olduğunu öğreniyorum.',
      'İyilik, insanın kalbini rahatlatan ve gönlüne huzur veren şeydir. (Ahmed b. Hanbel, IV, 227)',
      array[]::text[],
      null,
      '7 Yaş Grubu Yıllık Müfredat Planı, sayfa 8-9'
    ),
    (
      28::smallint,
      'İYİLİK',
      'Allah (cc), bizim için paketleme harikası yumurtayı yaratmış.',
      'Hz. Ali’nin ilk Müslüman çocuk olduğunu öğreniyorum.',
      'İyilik yapmanın insanı mutlu ettiğini öğreniyorum.',
      'İyilik yapmanın ve güzel davranışların sadaka olabileceğini öğreniyorum.',
      null,
      array['ibadet']::text[],
      'Kaynak dokümanın 28. haftasında İbadet alanı bulunmadığı için haftanın ana temasına ve 7 yaş seviyesine uygun pedagojik içerikle tamamlandı.',
      '7 Yaş Grubu Yıllık Müfredat Planı, sayfa 9'
    ),
    (
      29::smallint,
      'KARŞILIKSIZ İYİLİK',
      'Allah’ın yarattığı meleklerin bazı özelliklerini öğreniyorum.',
      'Peygamberimiz, ailesini çok severdi.',
      'Karşılıksız iyilik yapmanın güzelliğini fark ediyorum.',
      'Sadakanın ne demek olduğunu öğreniyorum.',
      'Her iyilik bir sadakadır. (Buhârî, Edeb, 33)',
      array[]::text[],
      null,
      '7 Yaş Grubu Yıllık Müfredat Planı, sayfa 9'
    ),
    (
      30::smallint,
      'İYİLİĞİ YAYMA',
      'Birçok güzellikler, Allah’ı (cc) zikreder.',
      'Hz. Ali, kötülük yapana da iyilik yapardı.',
      'İyiliği yayma ve iyilik yapmaya teşvik etmenin güzelliğini fark ediyorum.',
      'Zekâtın ne demek olduğunu öğreniyorum.',
      'Bir iyiliğe öncülük eden, onu yapan kişi kadar sevap kazanır. (Müslim)',
      array[]::text[],
      null,
      '7 Yaş Grubu Yıllık Müfredat Planı, sayfa 9'
    ),
    (
      31::smallint,
      'DOĞRULUK',
      'Yarattığın güzellikler için şükürler olsun Allah’ım.',
      'Efendimiz, çocuklar yanlış yaptıklarında bile şefkatle doğruyu gösterirdi.',
      'Doğru olmanın ne demek olduğunu öğreniyorum.',
      'Doğru sözlü olmanın Allah’ın sevdiği bir davranış olduğunu; ibadetlerimde doğru niyetli ve samimi olmam gerektiğini öğreniyorum.',
      'Doğruluk kişiyi iyiliğe, iyilik de cennete götürür. (Buhârî, Edeb, 69)',
      array['ibadet']::text[],
      'Kaynak dokümanın 31. haftasında İbadet alanı bulunmadığı için haftanın ana temasına ve 7 yaş seviyesine uygun pedagojik içerikle tamamlandı.',
      '7 Yaş Grubu Yıllık Müfredat Planı, sayfa 9-10'
    ),
    (
      32::smallint,
      'DOĞRU İNSAN',
      'Her canlı gibi insan da doğar, büyür ve ölür. Ölen insanlar, Allah’ın izniyle ahirette canlanacak.',
      'Biricik Efendimiz’e peygamberliğin nasıl verildiğini öğreniyorum.',
      'Doğru insanın özelliklerini söylüyorum.',
      'Dua ederken doğru ve samimi olmanın önemini öğreniyorum.',
      null,
      array['ibadet']::text[],
      'Kaynak dokümanın 32. haftasında İbadet alanı bulunmadığı için haftanın ana temasına ve 7 yaş seviyesine uygun pedagojik içerikle tamamlandı.',
      '7 Yaş Grubu Yıllık Müfredat Planı, sayfa 10'
    ),
    (
      33::smallint,
      'MİSAFİRPERVERLİK',
      'El Barî olan Allah (c.c.) canlı ve cansız bütün varlıkları yaratandır.',
      'Peygamberimiz, verdiği sözü tutar ve her zaman dürüst davranırdı.',
      'Evimize gelen misafirlere nasıl davranacağımı öğreniyorum.',
      'Zekât vermenin zenginlerle fakirler arasında sevginin artmasına sebep olduğunu öğreniyorum.',
      null,
      array[]::text[],
      null,
      '7 Yaş Grubu Yıllık Müfredat Planı, sayfa 10'
    ),
    (
      34::smallint,
      'EMANET',
      'Tefekkür: Allah (cc), bitkileri iyi ki yaratmış. Onları görmek bizi sevindirir.',
      'Peygamberimizin emanetleri korumasını ve güvenilir oluşunu öğreniyorum.',
      'Emanetin ne demek olduğunu öğreniyorum.',
      'Emanete sahip çıkmanın kul hakkı ve kulluk sorumluluğu olduğunu öğreniyorum.',
      null,
      array['siyer', 'ibadet']::text[],
      'Kaynak dokümanın 34. haftasında Siyer ve İbadet alanları bulunmadığı için haftanın ana temasına ve 7 yaş seviyesine uygun pedagojik içeriklerle tamamlandı.',
      '7 Yaş Grubu Yıllık Müfredat Planı, sayfa 10'
    ),
    (
      35::smallint,
      'DOĞRU SÖZLÜ OLMA',
      'Dünyada yaptığımız iyiliklerin karşılığı olarak Allah (cc), cennetteki güzelliklerle bizi sevindirecek.',
      'Efendimiz, bayram sabahı yetim kıza sahip çıkmıştı.',
      'Doğru sözlü olmanın önemini biliyorum. Hata yaptığımda özür dilerim.',
      'Doğru sözlü olmanın ve ibadetlerde samimi davranmanın önemini öğreniyorum.',
      'Müslüman, diğer Müslümanların elinden ve dilinden güven içinde olduğu kimsedir. (Buhârî, Îmân, 3)',
      array['ibadet']::text[],
      'Kaynak dokümanın 35. haftasında İbadet alanı bulunmadığı için haftanın ana temasına ve 7 yaş seviyesine uygun pedagojik içerikle tamamlandı.',
      '7 Yaş Grubu Yıllık Müfredat Planı, sayfa 10-11'
    ),
    (
      36::smallint,
      'AFFETME',
      'Allah’ın (cc) adil olmasının “Kâinat Kitabı”ndan örneklerini konuşuyoruz.',
      'Peygamberimiz, insanları affederdi.',
      'Gerektiğinde affetmeyi biliyorum. / Hapşırırken ne yapmam gerektiğini öğreniyorum.',
      'Günde 5 vakit namaz kılarız.',
      'Bir Müslümanın başka bir Müslümana üç günden fazla küs durması doğru değildir.',
      array[]::text[],
      null,
      '7 Yaş Grubu Yıllık Müfredat Planı, sayfa 11'
    ),
    (
      37::smallint,
      'ADALET',
      'Biz görmesek de duymasak da Allah hep yanımızdadır. Tefekkür: Gökkuşağı Allah’ın bize sunduğu güzelliklerden sadece biridir.',
      'Peygamberimiz, herkese adaletli davranırdı.',
      'Adil olmanın ne demek olduğunu öğreniyorum.',
      'Akşam namazını kılmayı öğreniyorum.',
      null,
      array[]::text[],
      null,
      '7 Yaş Grubu Yıllık Müfredat Planı, sayfa 11'
    ),
    (
      38::smallint,
      'YOLCULUK ADABI',
      'Tefekkür: Allah (cc), yiyecekleri renk ve görüntüleriyle ne kadar lezzetli yaratmış.',
      'Peygamber Efendimiz, torunları arasında da adaletli davranırdı.',
      'Anneler Günü’nü kutluyoruz. / Yolculuk adabını öğreniyorum.',
      'Haccın ne demek olduğunu öğreniyorum.',
      'Anne babasına iyilik yapana ne mutlu! Allah onun ömrünü artırsın.',
      array[]::text[],
      null,
      '7 Yaş Grubu Yıllık Müfredat Planı, sayfa 11-12'
    ),
    (
      39::smallint,
      'ADİL VE EŞİT DAVRANIŞ',
      'El Basîr olan Allah (cc), her şeyi görür.',
      'Efendimiz (sav), çok iyi bir babaydı.',
      'Adil davranmanın nasıl olacağını öğreniyorum. / Babalar Günü’nü kutluyoruz.',
      'Kıblemiz Kâbe’nin yapılışını öğreniyorum.',
      null,
      array[]::text[],
      null,
      '7 Yaş Grubu Yıllık Müfredat Planı, sayfa 12'
    ),
    (
      40::smallint,
      'ADİL DAVRANMA',
      'Tefekkür: Allah’ın izniyle her canlı, kendine uygun yerde yaşar.',
      'Efendimiz’in adaletli davranışlarından birini daha öğreniyorum.',
      'Adil davranış örneklerini konuşuyoruz. / Toplum kurallarına uymanın önemini öğreniyorum.',
      'Hac’da neler yapıldığının dramasını yapıyorum. / Kurban Bayramı’nı ne zaman kutladığımızı konuşuyoruz.',
      null,
      array[]::text[],
      null,
      '7 Yaş Grubu Yıllık Müfredat Planı, sayfa 12'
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
  where education_levels.code = 'grade_2'
    and academic_years.label = '2026-2027'
    and curriculum_programs.version_number = 1;

  select count(*)
  into week_count
  from public.curriculum_weeks
  where curriculum_program_id = target_program_id;

  if week_count <> 40 then
    raise exception 'Expected 40 curriculum weeks for grade_2, found %.', week_count;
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
    raise exception 'Found % grade_2 curriculum weeks with a missing required field.', incomplete_count;
  end if;

  select count(*), coalesce(sum(cardinality(editorial_completion_fields)), 0)
  into editorial_week_count, editorial_field_count
  from public.curriculum_weeks
  where curriculum_program_id = target_program_id
    and cardinality(editorial_completion_fields) > 0;

  if editorial_week_count <> 10 then
    raise exception 'Expected 10 editorially completed grade_2 weeks, found %.', editorial_week_count;
  end if;

  if editorial_field_count <> 12 then
    raise exception 'Expected 12 editorially completed grade_2 fields, found %.', editorial_field_count;
  end if;
end;
$$;

commit;