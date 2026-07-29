-- Create the 3rd grade / 8-year-old KUBIFO curriculum.
--
-- Source: 8_yaş_Yıllık_MÜFREDAT_Planı.pdf
-- The source is preserved for all available fields. Missing mandatory core
-- areas are completed pedagogically and recorded in editorial metadata.

begin;

do $$
begin
  if not exists (
    select 1 from public.education_levels where code = 'grade_3'
  ) then
    raise exception 'Education level grade_3 was not found.';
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
  '3. Sınıf — 8 Yaş Grubu 40 Haftalık Müfredat',
  '8 yaş grubu',
  1,
  40,
  '2025-2026',
  true,
  '8_yaş_Yıllık_MÜFREDAT_Planı.pdf',
  'draft',
  '40 haftanın tamamı kaynak dokümandan aktarılmıştır. İtikat, Siyer, Ahlak ve İbadet her hafta zorunludur. Kaynak dokümanda eksik bulunan alanlar editorial_completion_fields ve editorial_notes ile işaretlenmiştir. Öğretmen incelemesi tamamlanıncaya kadar program taslak durumunda tutulur.'
from public.education_levels
cross join public.academic_years
where education_levels.code = 'grade_3'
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
  where education_levels.code = 'grade_3'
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
      'SELAMLAŞMA',
      'Her şey bize Allah’ın armağanıdır; Allah’ın isimleri vardır.',
      'Peygamberimi seviyorum.',
      'Selamlaşmak sevgiyi artırır.',
      'Eûzü-Besmele ve Sübhaneke duasını tanıma ve tekrar etme.',
      'Eûzü-Besmele; Sübhaneke.',
      array['ibadet']::text[],
      'Kaynak dokümanın 1. haftasında İbadet alanı bulunmadığı için haftanın duası esas alınarak Eûzü-Besmele ve Sübhaneke içeriği eklendi.',
      '8 Yaş Grubu Yıllık Müfredat Planı, sayfa 1'
    ),
    (
      2::smallint,
      'SEVGİ',
      'Allah’ın bize verdiği nimetler; Allah’ın Rahmân ismini tanıyorum.',
      'Peygamberimizin çocuk sevgisi — 1.',
      'Sevgi.',
      'Besmele.',
      null,
      array[]::text[],
      null,
      '8 Yaş Grubu Yıllık Müfredat Planı, sayfa 1'
    ),
    (
      3::smallint,
      'ANNE-BABAYA SAYGI',
      'Allah insanı en güzel şekilde yaratmıştır; Allah’a saygının nasıl gösterileceği üzerine tefekkür.',
      'Efendimize saygı nasıl olur? Salavat getirme.',
      'Anne ve baba sevgisi ve saygısı.',
      'Ben Müslüman bir çocuğum.',
      'Rabbirhamhümâ kemâ rabbeyânî sağîrâ. Ey Rabbim! Annem ve babam bana küçükken nasıl şefkat ve merhametle baktılarsa Sen de onlara öyle merhamet et. (İsrâ, 17/24)',
      array[]::text[],
      null,
      '8 Yaş Grubu Yıllık Müfredat Planı, sayfa 1'
    ),
    (
      4::smallint,
      'BÜYÜKLERE SAYGI',
      'Bir nimet olarak kulaklarımız üzerine tefekkür; Allah’ın Rahîm ismini tanıyorum.',
      'Peygamberimizin çocuk sevgisi — 2.',
      'Büyüklere, yaşlılara ve öğretmene saygı.',
      'İslam’ın şartları.',
      'Büyüklerimizi saymayan, küçüklerimize merhamet etmeyen bizden değildir.',
      array[]::text[],
      null,
      '8 Yaş Grubu Yıllık Müfredat Planı, sayfa 2'
    ),
    (
      5::smallint,
      'BAŞKALARININ HAKKINA SAYGI',
      'İyi ki gözlerim var; zürafanın özellikleri üzerine tefekkür.',
      'Peygamberimizin anne ve babası.',
      'Başkalarının hakkına saygı ve bencil olmama.',
      'Kelime-i Şehadet nedir? — 1.',
      'Rabbi yessir ve lâ tüassir. Rabbi temmim bi’l-hayr. Ey Rabbim! İşimi kolaylaştır, güçleştirme; işimi hayırla sonuçlandır.',
      array[]::text[],
      null,
      '8 Yaş Grubu Yıllık Müfredat Planı, sayfa 2'
    ),
    (
      6::smallint,
      'YEMEK YEME ADABI',
      'Allah’ın Rezzâk ismini tanıyorum; Allah’ın bizim için çeşitli yiyecekler yaratması.',
      'Efendimizin doğumu.',
      'Yemek yeme adabı.',
      'Kelime-i Şehadet nedir? — 2.',
      'Kelime-i Şehadet.',
      array[]::text[],
      null,
      '8 Yaş Grubu Yıllık Müfredat Planı, sayfa 2'
    ),
    (
      7::smallint,
      'VÜCUT TEMİZLİĞİ',
      'Allah’ın güneşi ve atmosferi hayatımızı sürdürebilmemiz için yaratması üzerine tefekkür.',
      'Efendimizin doğumu sırasında yaşanan olaylar.',
      'El, yüz ve vücut temizliği.',
      'Namaz; Müslümanların günde beş vakit namaz kılması.',
      null,
      array[]::text[],
      null,
      '8 Yaş Grubu Yıllık Müfredat Planı, sayfa 3'
    ),
    (
      8::smallint,
      'DİŞ TEMİZLİĞİ',
      'Allah’ın Kuddûs ismini tanıyorum; Rabbimizin suyu yaratması üzerine tefekkür.',
      'Peygamberimizin ağız ve diş temizliğine önem vermesi; misvak kullanması.',
      'Diş temizliği.',
      'Abdest alma.',
      'Temizlik imanın yarısıdır.',
      array['siyer']::text[],
      'Kaynak dokümanın 8. haftasında Siyer alanı bulunmadığı için diş temizliği temasına uygun olarak Peygamberimizin ağız ve diş temizliğine verdiği önem eklendi.',
      '8 Yaş Grubu Yıllık Müfredat Planı, sayfa 3'
    ),
    (
      9::smallint,
      'TUVALET ADABI',
      'İyi ki duyu organlarım var.',
      'Peygamberimizin süt anneye verilişi.',
      'Kıyafet temizliği, tuvalet temizliği ve tuvalet adabı.',
      'Abdestin şartları.',
      null,
      array[]::text[],
      null,
      '8 Yaş Grubu Yıllık Müfredat Planı, sayfa 3'
    ),
    (
      10::smallint,
      'ÇEVRE TEMİZLİĞİ',
      'Allah’ın Kerîm ismini tanıyorum; iyi ki burnum var.',
      'Peygamberimizin çevreyi temiz tutmaya ve yoldan rahatsız edici şeyleri kaldırmaya verdiği önem.',
      'Çevre temizliği.',
      'Namaz, Allah’ı anmanın en güzel şeklidir.',
      null,
      array['siyer']::text[],
      'Kaynak dokümanın 10. haftasında Siyer alanı bulunmadığı için çevre temizliği temasına uygun Peygamberimizin çevreyi temiz tutmaya dair örnekliği eklendi.',
      '8 Yaş Grubu Yıllık Müfredat Planı, sayfa 3-4'
    ),
    (
      11::smallint,
      'ŞÜKRETME',
      'İyi ki derim var.',
      'Peygamberimi seviyorum.',
      'Şükretme ve teşekkür etme.',
      'Namaz kılmayı seviyorum.',
      null,
      array[]::text[],
      null,
      '8 Yaş Grubu Yıllık Müfredat Planı, sayfa 4'
    ),
    (
      12::smallint,
      'KONUŞMA ADABI',
      'Fillerin özellikleri üzerine tefekkür.',
      'Fil Olayı.',
      'Konuşma adabı.',
      'Namaz sevgisi — 2.',
      'Allah için duadan daha değerli bir şey yoktur.',
      array[]::text[],
      null,
      '8 Yaş Grubu Yıllık Müfredat Planı, sayfa 4'
    ),
    (
      13::smallint,
      'ÖZÜR DİLEME',
      'Kaplanın özellikleri üzerine tefekkür.',
      'Efendimizin amcasıyla kalmaya başlaması.',
      'Gerektiğinde özür dileme ve hediyeleşme.',
      'Namaz.',
      null,
      array[]::text[],
      null,
      '8 Yaş Grubu Yıllık Müfredat Planı, sayfa 4'
    ),
    (
      14::smallint,
      'GÖREV VE SORUMLULUKLAR',
      'Aslanın özellikleri üzerine tefekkür.',
      'Peygamberimizin görev ve sorumluluklarını güvenilir ve özenli biçimde yerine getirmesi.',
      'Sorumluluklarım.',
      'İslam’ın şartlarını ve abdest almayı tekrar.',
      'Allah bir kimseyi ancak gücünün yettiği şeyle yükümlü tutar. (Bakara, 2/286)',
      array['siyer']::text[],
      'Kaynak dokümanın 14. haftasında Siyer alanı bulunmadığı için görev ve sorumluluk temasına uygun Peygamberimizin örnekliği eklendi.',
      '8 Yaş Grubu Yıllık Müfredat Planı, sayfa 5'
    ),
    (
      15::smallint,
      'DÜZENLİ OLMA',
      'Allah’ın Halîm ismini tanıyorum; zebraların özellikleri üzerine tefekkür.',
      'Peygamberimize ilk vahyin gelmesi.',
      'Düzenli olma ve eşyalarını güzel kullanma.',
      'Abdest almayı tekrar.',
      null,
      array[]::text[],
      null,
      '8 Yaş Grubu Yıllık Müfredat Planı, sayfa 5'
    ),
    (
      16::smallint,
      'NEZAKET',
      'İnsan bu dünyaya niçin gönderilmiştir?',
      'Efendimizin Tâif’e gitmesi.',
      'Nazik olma ve ne zaman ne demeliyim?',
      'Teyemmüm nedir? Cuma gününün önemi.',
      null,
      array[]::text[],
      null,
      '8 Yaş Grubu Yıllık Müfredat Planı, sayfa 5'
    ),
    (
      17::smallint,
      'FEDAKÂRLIK',
      'Allah’ın her hayvanı yaşadığı yere özel yaratması; kangurunun özellikleri üzerine tefekkür.',
      'Hz. Hamza’nın hayatı.',
      'Bencil olmama, arkadaş sevgisi ve sahabe kimdir?',
      'Namazı tekrar.',
      'Kendiniz için istediklerinizi kardeşiniz için istemedikçe hakiki Müslüman olamazsınız.',
      array[]::text[],
      null,
      '8 Yaş Grubu Yıllık Müfredat Planı, sayfa 5-6'
    ),
    (
      18::smallint,
      'AFFETMEK',
      'Allah’ın yarattığı her şeyde bir hikmet vardır; koalanın özellikleri.',
      'Efendimizin affediciliği.',
      'Affetmek.',
      'Abdesti tekrar.',
      'Allah’ım, Sen affedicisin; affı seversin, beni de affet.',
      array[]::text[],
      null,
      '8 Yaş Grubu Yıllık Müfredat Planı, sayfa 6'
    ),
    (
      19::smallint,
      'TUTUMLULUK',
      'Allah’ın yarattığı her şeyde iktisat vardır.',
      'Hz. Ali’nin Müslüman olması.',
      'İsraf etmeme ve tutumlu olma.',
      'Sadaka nedir?',
      'O iyi kullar ki harcadıkları zaman ne israf ederler ne de cimrilik; ikisi arasında orta bir yol tutarlar. (Furkân, 25/67)',
      array[]::text[],
      null,
      '8 Yaş Grubu Yıllık Müfredat Planı, sayfa 6'
    ),
    (
      20::smallint,
      'ZAMANI İYİ DEĞERLENDİRME',
      'Sincapların özellikleri üzerine tefekkür.',
      'Peygamber Efendimiz ve Hz. Ebû Bekir hicret ederken Sürâka’nın onları takip etmesi.',
      'Zamanı israf etmeme ve tutumlu olma.',
      'Şükür etme.',
      'İnsanlara teşekkür etmeyen Allah’a da şükretmez. (Tirmizî, Birr, 35)',
      array[]::text[],
      null,
      '8 Yaş Grubu Yıllık Müfredat Planı, sayfa 6'
    ),
    (
      21::smallint,
      'PAYLAŞMA',
      'Rabbimizin kudreti ve develerin özellikleri üzerine tefekkür.',
      'Peygamberimizin paylaşma, ikram ve mescit adabındaki örnekliği.',
      'Paylaşma ve mescit adabı.',
      'Namaz kılmanın önemi.',
      'Bir Müslümanın diktiği ağaçtan veya ektiği ekinden insan, hayvan ve kuşların yedikleri onun için sadakadır.',
      array['siyer']::text[],
      'Kaynak dokümanın 21. haftasında Siyer alanı bulunmadığı için paylaşma ve mescit adabı temasına uygun Peygamberimizin örnekliği eklendi.',
      '8 Yaş Grubu Yıllık Müfredat Planı, sayfa 7'
    ),
    (
      22::smallint,
      'MERHAMET',
      'Allah’ın Latîf ismini tanıyorum; koyunun özellikleri üzerine tefekkür.',
      'Peygamberimizin hayvanlara merhameti.',
      'Merhamet.',
      'Canlılara merhamet etmenin Allah’ın rızasını kazandıran bir iyilik ve sadaka olduğunu fark etme.',
      'Merhamet edene Rahmân olan Allah da merhamet eder.',
      array['ibadet']::text[],
      'Kaynak dokümanın 22. haftasında İbadet alanı bulunmadığı için merhametin iyilik ve sadaka oluşuna dair içerik eklendi.',
      '8 Yaş Grubu Yıllık Müfredat Planı, sayfa 7'
    ),
    (
      23::smallint,
      'İYİLİK',
      'Atın özellikleri üzerine tefekkür.',
      'Peygamberimizin iyilikte, yardımda ve güzel davranışlarda örnek oluşu.',
      'İyilik etmek; iyilik nedir?',
      'Namaz kılarak kendimize de iyilik yaparız.',
      'Yol gösterici ve yardımcı olarak Rabbin yeter.',
      array['siyer']::text[],
      'Kaynak dokümanın 23. haftasında Siyer alanı bulunmadığı için iyilik temasına uygun Peygamberimizin örnekliği eklendi.',
      '8 Yaş Grubu Yıllık Müfredat Planı, sayfa 7'
    ),
    (
      24::smallint,
      'YARDIMLAŞMA',
      'Kedinin özellikleri üzerine tefekkür.',
      'Efendimizin hizmetçi kıza yardımı.',
      'Yardım etmek ve güzel davranışlar.',
      'Namazı tekrar.',
      'Kim kardeşinin ihtiyacını giderirse Allah da onun ihtiyacını giderir.',
      array[]::text[],
      null,
      '8 Yaş Grubu Yıllık Müfredat Planı, sayfa 7'
    ),
    (
      25::smallint,
      'TABİATTAKİ YARDIMLAŞMA',
      'Tavşanın özellikleri üzerine tefekkür.',
      'Peygamberimizin canlılara yardım etmeyi teşvik etmesi ve tabiatı korumaya dair örnekliği.',
      'Tabiatta yardımlaşmanın varlığı.',
      'İslam’ın ve imanın şartlarını tekrar; oruç.',
      'Cennette olanlara şöyle denecek: Hep sağlıklı olacak, hiç hastalanmayacaksınız; hep yaşayacak, hiç ölmeyeceksiniz; nimetler içinde yüzecek, hiç yokluk çekmeyeceksiniz.',
      array['siyer']::text[],
      'Kaynak dokümanın 25. haftasında Siyer alanı bulunmadığı için tabiatta yardımlaşma temasına uygun Peygamberimizin canlılara yardım etmeyi teşvik eden örnekliği eklendi.',
      '8 Yaş Grubu Yıllık Müfredat Planı, sayfa 8'
    ),
    (
      26::smallint,
      'DAYANIŞMA',
      'Allah’a imanı tekrar; köpeklerin özellikleri üzerine tefekkür.',
      'Kitap gelen peygamberler.',
      'İş birliği.',
      'Yardımlaşma ve iş birliğinin hayır ve sadaka olduğunu fark etme.',
      'Baş başa vermeyince taş yerinden kalkmaz.',
      array['ibadet']::text[],
      'Kaynak dokümanın 26. haftasında İbadet alanı bulunmadığı için dayanışma temasına uygun hayır ve sadaka bilinci eklendi.',
      '8 Yaş Grubu Yıllık Müfredat Planı, sayfa 8'
    ),
    (
      27::smallint,
      'DOĞRULUK',
      'Meleklere iman; deve kuşunun özellikleri üzerine tefekkür.',
      'Peygamberimizin doğruluğu.',
      'Doğruluk, sözünde durma ve vaktinde gelme.',
      'Oruç nedir?',
      'Doğrunun yardımcısı Allah’tır.',
      array[]::text[],
      null,
      '8 Yaş Grubu Yıllık Müfredat Planı, sayfa 8'
    ),
    (
      28::smallint,
      'CÖMERTLİK',
      'Kitaplara iman; geyik ve gazelin özellikleri.',
      'Zübeyr bin Avvâm’ın Peygamberimiz gibi cömert olması.',
      'Cömert olma.',
      'Oruç ne zaman tutulur?',
      'Oruç tutunuz ki maddeten ve manen sıhhat bulasınız.',
      array[]::text[],
      null,
      '8 Yaş Grubu Yıllık Müfredat Planı, sayfa 8'
    ),
    (
      29::smallint,
      'ÇALIŞKANLIK',
      'Peygamberlere iman; karıncaların özellikleri üzerine tefekkür.',
      'Efendimize mektup yazma.',
      'Çalışkan olma.',
      'Sadakayı tekrar.',
      'Dinlenip sükûnet bulmanız için geceyi karanlık, çalışıp iş yapmanız için gündüzü aydınlık kılan O’dur.',
      array[]::text[],
      null,
      '8 Yaş Grubu Yıllık Müfredat Planı, sayfa 9'
    ),
    (
      30::smallint,
      'EMANET',
      'Ahirete iman; tavukların özellikleri üzerine tefekkür.',
      'Peygamberimizin müşriklerin emanetlerini sahiplerine verdirmesi.',
      'Emanet; bedenin ve dünyanın bize emanet oluşu.',
      'Zekât nedir, zekât kime verilir?',
      'Müminler emanetlerine ve verdikleri söze riayet ederler.',
      array[]::text[],
      null,
      '8 Yaş Grubu Yıllık Müfredat Planı, sayfa 9'
    ),
    (
      31::smallint,
      'DOĞRULUK',
      'Yılan ve kertenkelelerin özellikleri üzerine tefekkür.',
      'Peygamberimizin emanetleri sahiplerine ulaştırması ve doğrulukta örnek olması.',
      'Bulduğu eşyayı sahibine verme.',
      'Emaneti sahibine ulaştırmanın Allah’ın rızasını kazandıran bir davranış olduğunu ve kul hakkını koruduğunu öğrenme.',
      'Veren el alan elden üstündür.',
      array['siyer', 'ibadet']::text[],
      'Kaynak dokümanın 31. haftasında Siyer ve İbadet alanları bulunmadığı için emanet ve doğruluk temasına uygun Peygamberimizin örnekliği ile kul hakkını koruma bilinci eklendi.',
      '8 Yaş Grubu Yıllık Müfredat Planı, sayfa 9'
    ),
    (
      32::smallint,
      'VEFA',
      'Ayıların özellikleri üzerine tefekkür.',
      'Hz. Ebû Bekir’in hayatı.',
      'Vefalı olma.',
      'Zekât vermenin faydaları nelerdir?',
      'Kim kötü bir iş görürse onu eliyle düzeltsin; gücü yetmezse diliyle, buna da gücü yetmezse kalbiyle karşı koysun.',
      array[]::text[],
      null,
      '8 Yaş Grubu Yıllık Müfredat Planı, sayfa 9'
    ),
    (
      33::smallint,
      'GÖRGÜ KURALLARI',
      'Rabbimizin kudreti.',
      'Peygamberimizin görgü, nezaket ve insanlarla güzel geçinme konusundaki örnekliği.',
      'Görgü kuralları.',
      'Dua — 1.',
      null,
      array['siyer']::text[],
      'Kaynak dokümanın 33. haftasında Siyer alanı bulunmadığı için görgü kuralları temasına uygun Peygamberimizin nezaket örnekliği eklendi.',
      '8 Yaş Grubu Yıllık Müfredat Planı, sayfa 9'
    ),
    (
      34::smallint,
      'ALÇAK GÖNÜLLÜLÜK',
      'Rabbimizin çok güzel bir düzen kurması üzerine tefekkür.',
      'Peygamberimizin tevazu ve alçak gönüllülükte örnek olması.',
      'Kibirli ve küstah olmama.',
      'İbadetleri Allah rızası için, gösterişten uzak ve samimiyetle yapmanın önemini öğrenme.',
      null,
      array['siyer', 'ibadet']::text[],
      'Kaynak dokümanın 34. haftasında Siyer ve İbadet alanları bulunmadığı için Peygamberimizin tevazusu ile ibadetlerde samimiyet içeriği eklendi.',
      '8 Yaş Grubu Yıllık Müfredat Planı, sayfa 9'
    ),
    (
      35::smallint,
      'EMPATİ',
      'Kaplumbağanın özellikleri üzerine tefekkür.',
      'Mescid-i Nebevî.',
      'Empati yapmak.',
      'Başkalarının hâlini gözetmenin, onlar için dua etmenin ve yardım etmenin güzel bir ibadet olduğunu fark etme.',
      null,
      array['ibadet']::text[],
      'Kaynak dokümanın 35. haftasında İbadet alanı bulunmadığı için empati temasına uygun dua ve yardım bilinci eklendi.',
      '8 Yaş Grubu Yıllık Müfredat Planı, sayfa 9'
    ),
    (
      36::smallint,
      'GÜLER YÜZLÜLÜK',
      'Allah’ın kâinattaki her şeyi hayatımıza en uygun şekilde yaratması; Dünya’nın konumu üzerine tefekkür.',
      'Peygamberimizin güler yüzlü ve insanlara karşı sıcak davranması.',
      'Güler yüzlü olma.',
      'Dua — 2.',
      null,
      array['siyer']::text[],
      'Kaynak dokümanın 36. haftasında Siyer alanı bulunmadığı için güler yüzlülük temasına uygun Peygamberimizin örnekliği eklendi.',
      '8 Yaş Grubu Yıllık Müfredat Planı, sayfa 9-10'
    ),
    (
      37::smallint,
      'ÖZÜR DİLEME',
      'Allah’ın her şeyi hikmetli yaratması.',
      'Peygamberimizin hata karşısında özür dileme, tövbe etme ve bağışlanma istemeye dair öğütleri.',
      'Özür dileme, hatasını kabul etme ve tövbe.',
      'Namaz vakitleri ve ezan; ezanı öğrenme.',
      'Ezanı öğrenme.',
      array['siyer']::text[],
      'Kaynak dokümanın 37. haftasında Siyer alanı bulunmadığı için özür ve tövbe temasına uygun Peygamberimizin öğütleri eklendi.',
      '8 Yaş Grubu Yıllık Müfredat Planı, sayfa 10'
    ),
    (
      38::smallint,
      'HOŞGÖRÜ',
      'Harika hayvanlar konularını sorularla tekrar.',
      'Peygamberimizin hayatını sorularla tekrar.',
      'Hoşgörülü olma.',
      'Hac.',
      null,
      array[]::text[],
      null,
      '8 Yaş Grubu Yıllık Müfredat Planı, sayfa 10'
    ),
    (
      39::smallint,
      'İLİM ÖĞRENME',
      'Kelebeklerin özellikleri üzerine tefekkür.',
      'Hz. Ömer’in oğlunun ilim öğrenmeyi sevmesi ve Peygamberimizden ders alması.',
      'İlim öğrenmenin önemi.',
      'Hac ve sorularla kısa tekrar.',
      'Hiç bilenlerle bilmeyenler bir olur mu?',
      array[]::text[],
      null,
      '8 Yaş Grubu Yıllık Müfredat Planı, sayfa 10'
    ),
    (
      40::smallint,
      'İSTİŞARE',
      'Köstebeğin özellikleri üzerine tefekkür.',
      'Peygamberimizin Heraklius’a gönderdiği mektup.',
      'İstişare etmek ne demektir?',
      'Kurban Bayramı.',
      null,
      array[]::text[],
      null,
      '8 Yaş Grubu Yıllık Müfredat Planı, sayfa 10-11'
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
  where education_levels.code = 'grade_3'
    and academic_years.label = '2026-2027'
    and curriculum_programs.version_number = 1;

  select count(*)
  into week_count
  from public.curriculum_weeks
  where curriculum_program_id = target_program_id;

  if week_count <> 40 then
    raise exception 'Expected 40 curriculum weeks for grade_3, found %.', week_count;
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
    raise exception 'Found % grade_3 curriculum weeks with a missing core area.', incomplete_count;
  end if;

  select count(*)
  into editorial_week_count
  from public.curriculum_weeks
  where curriculum_program_id = target_program_id
    and cardinality(editorial_completion_fields) > 0;

  if editorial_week_count <> 15 then
    raise exception 'Expected 15 editorially completed grade_3 weeks, found %.', editorial_week_count;
  end if;
end;
$$;

commit;