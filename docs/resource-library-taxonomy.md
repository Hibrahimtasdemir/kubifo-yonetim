KUBIFO APP — Kaynak Kütüphanesi Kategorilendirme Standardı

Amaç

Kaynak Kütüphanesi büyüdükçe aynı tür materyallerin farklı adlarla, farklı kategorilerde veya düzensiz etiketlerle kaydedilmesini önlemek.

Bu standart V1 için bağlayıcıdır. Yeni bir kategori eklemek yerine önce mevcut kategorilerden en uygun olanı kullanılmalıdır.

1. Kaynak Kategorileri

lesson_plan — Ders Planı

Bir dersin nasıl işleneceğini doğrudan tarif eden planlar.

Örnekler:

90 dakikalık ders planı

Haftalık ders akışı

Öğretmen hazırlık planı

worksheet — Çalışma Kağıdı

Öğrencinin doğrudan doldurduğu, çözdüğü veya üzerinde çalıştığı materyaller.

Örnekler:

Soru kağıdı

Eşleştirme etkinliği

Boyama / tamamlama sayfası

Mini test

game — Oyun

Sınıf içinde oyunlaştırılmış şekilde kullanılan etkinlikler.

Örnekler:

Isınma oyunları

Grup oyunları

Kart oyunları

Yarışmalar

Drama temelli oyunlar

visual — Görsel

Ana kullanım amacı görsel destek olan içerikler.

Örnekler:

Poster

Kavram haritası

Şema

Flashcard

İnfografik

video — Video

Ders sırasında izletilen veya öğretmenin hazırlık için kullandığı video materyalleri.

Not:
YouTube bağlantısının resource_type değeri youtube, kategorisi ise kullanım amacına göre video olabilir.

teacher_guide — Öğretmen Rehberi

Doğrudan öğrenciye verilmekten ziyade öğretmenin bilgi, yöntem ve hazırlığını destekleyen içerikler.

Örnekler:

Çocuklarda Kur'an eğitimi rehberi

Pedagojik yöntem dokümanı

Seminer sunumu

Eğitim materyali hazırlama rehberi

classroom_material — Sınıf Materyali

Oyun, çalışma kağıdı veya ders planı olmayan fakat ders içinde doğrudan kullanılan yardımcı materyaller.

Örnekler:

Kukla örnekleri

Rol kartları

Hikâye kartları

Sınıf içi uygulama dokümanı

Ses efektleriyle ilişkili kullanım materyali

family_activity — Aile Etkinliği

Çocuğun ailesiyle birlikte evde veya dernek etkinliğinde uygulaması için hazırlanmış kaynaklar.

Örnekler:

Ev ödevi niteliğinde aile etkinliği

Aile katılım formu

Çocuk–veli ortak etkinliği

other — Diğer

Yukarıdaki hiçbir kategoriye anlamlı biçimde uymayan kaynaklar.

Kural:
other mümkün olduğunca az kullanılmalıdır.

2. Ders / Konu Alanları

general — Genel

Belirli bir dini ders alanına ait olmayan eğitimsel ve sosyal içerikler.

Örnekler:

Tanışma ve kaynaşma oyunları

Grup iletişimi

Pedagoji

Sınıf yönetimi

Yapay zekâ ile materyal hazırlama

itikat — İtikat

İnanç esasları, iman, Allah'a iman ve benzeri konular.

siyer — Siyer

Hz. Muhammed'in hayatı, sahabe dönemi ve siyer temelli konular.

ahlak — Ahlak

Değerler, davranış, karakter eğitimi ve güzel ahlak.

ibadet — İbadet

Namaz, abdest, oruç ve ibadet uygulamaları.

quran — Kur'an

Kur'an öğrenimi, Elif-Bâ, sure/ayet çalışmaları ve Kur'an öğretim yöntemleri.

tajweed — Tecvid

Tecvid kuralları, mahreç ve doğru okuyuş materyalleri.

turkish — Türkçe

Türkçe okuma, yazma, kelime, dil gelişimi ve Türkçe dersleri.

3. Kategori Seçim Kuralı

Kategori, dosyanın formatına göre değil kullanım amacına göre seçilir.

Örnek:

PDF formatında bir grup oyunu → game

PDF formatında öğretmen semineri → teacher_guide

Word formatında öğrenci çalışma sayfası → worksheet

PowerPoint formatında ders görseli → visual veya kullanımına göre teacher_guide

resource_type zaten dosya biçimini ayrıca tutar.

4. Yaş Aralığı Standardı

Yaş aralığı yalnız içerik gerçekten belli bir yaş grubuna yönelikse girilir.

Tüm yaşlara / öğretmenlere uygun kaynak

age_min = null
age_max = null

Belirli grup

Örnek:
age_min = 9
age_max = 11

Tek yaş

Örnek:
age_min = 11
age_max = 11

Kural:
Öğretmen rehberi ve genel pedagojik kaynaklarda yaş bilgisi zorunlu değildir.

5. Etiket Standardı

Etiketler kategori veya ders alanını tekrar etmek için kullanılmaz.

Yanlış:
oyun, genel, pdf

Doğru:
kaynaşma, grup çalışması, iletişim

Etiket kuralları

Türkçe kısa ifadeler kullanılır.

Küçük harf tercih edilir.

1–3 kelime idealdir.

En fazla 5–7 anlamlı etiket kullanılmalıdır.

Aynı kavramın varyasyonları üretilmemelidir.

Örnek standart etiketler:

Sosyal / pedagojik

kaynaşma

grup çalışması

iletişim

sınıf yönetimi

dikkat

motivasyon

drama

Kur'an

elifba

kuran eğitimi

harfler

mahreç

ezber

sure

İbadet

namaz

abdest

oruç

dua

Siyer

peygamberimiz

sahabe

hicret

mekke dönemi

medine dönemi

Ahlak

değerler eğitimi

saygı

sabır

sorumluluk

paylaşma

Öğretmen gelişimi

öğretmen eğitimi

pedagojik yöntem

materyal geliştirme

yapay zeka

6. Başlık Standardı

Dosya adı olduğu gibi kullanılmamalıdır.

Dosya:
ISINMA VE TANIŞMA OYUNLARI.pdf

Kütüphane başlığı:
Isınma ve Kaynaşma Oyunları

Dosya:
_Sunum-Degerler_Egitiminde_Yapay_Zeka.pdf

Kütüphane başlığı:
Değerler Eğitiminde Yapay Zekâ

Kural:
Başlık kullanıcıya gösterilecek temiz ve okunabilir ürün başlığıdır.
Orijinal dosya adı ayrıca sistemde saklanır.

7. Açıklama Standardı

Açıklama 1–3 cümlede şu sorulara cevap vermelidir:

Bu kaynak nedir?

Ne amaçla kullanılır?

Kim için uygundur?

Dosya içeriğinde olmayan bilgi eklenmemelidir.

8. Kullanım Notu Standardı

Kullanım notu, öğretmene pratik tavsiye verir.

Örnek:
Ders başlangıcında, yeni sınıf oluşumunda veya grup içi iletişimi güçlendirmek amacıyla kullanılabilir.

Açıklama ile kullanım notu aynı metin olmamalıdır.

9. Drive → KUBIFO İlk Eşleme Standardı

OYUN_MATERYALLERİ VE ÖRNEKLERİ

Varsayılan kategori:

game

gerektiğinde classroom_material

Varsayılan alan:

general

içerik dini bir konuya özel ise ilgili ders alanı

SEMİNER VİDEOLARI

Varsayılan kategori:

teacher_guide

video içerik doğrudan öğrenciye gösterilecekse video

Varsayılan alan:

içeriğe göre general, ahlak, quran vb.

TÜRKÇE DERSLERİ İÇİN KAYNAK

Varsayılan alan:

turkish

Kategori:

içeriğe göre worksheet, visual, game, classroom_material

2- KUR'AN EĞİTİMİ

Varsayılan alan:

quran

tecvid içeriğinde tajweed

Kategori:

teacher_guide, worksheet, visual, classroom_material

AİLE KATILIMI DÖKÜMANLARI

Varsayılan kategori:

family_activity

SINIF MATERYALLERİ

Varsayılan kategori:

classroom_material

1-TEMEL DİNİ BİLGİLER VE DEĞERLER EĞİTİMİ

Alan:

içeriğe göre itikat, siyer, ahlak, ibadet

Kategori:

içeriğin kullanım amacına göre seçilir.

10. V1 Yönetim Kuralı

Yeni kategori veya subject alanı eklemek yalnız admin/ürün kararıyla yapılmalıdır.

Öğretmenler:

mevcut kategorileri kullanır,

anlamlı etiketler ekler,

yeni kategori üretmez.

Bu sayede filtreleme, raporlama ve ileride müfredatla otomatik kaynak eşleme güvenilir kalır.

11. Faz 2 İçin Hazırlık

Bu standardın en önemli amacı ileride şu eşlemeyi mümkün kılmaktır:

Müfredat Haftası → Ders Alanı → Yaş → Etiketler → Önerilen Kaynaklar

Örneğin:

11 yaş + ibadet + namaz
→ Namazla ilgili oyun, çalışma kağıdı ve görsellerin otomatik önerilebilmesi.

Bu nedenle kategori, ders alanı, yaş ve etiket verileri mümkün olduğunca düzenli tutulmalıdır.