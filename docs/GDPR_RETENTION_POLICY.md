# KUBIFO GDPR / DSGVO Veri Saklama ve Silme Politikası

Tarih: 5 Ekim 2026
Durum: KUBIFO iç operasyon politikası
Kapsam: Kunst und Bildungsforum e.V. – KUBIFO Yönetim Uygulaması

## 1. Amaç

Bu belge KUBIFO Yönetim Uygulamasında tutulan kişisel verilerin ne kadar süreyle
saklanacağını, hangi durumda pasifleştirileceğini, anonimleştirileceğini veya
silineceğini tanımlar.

Temel ilke:

> Kişisel veri yalnızca ilgili işlem, sözleşme, eğitim ilişkisi, dernek ilişkisi,
> yasal saklama yükümlülüğü veya belgelenmiş meşru ihtiyaç devam ettiği sürece tutulur.

Bir kayıt artık operasyonel olarak gerekli değilse fakat yasal saklama zorunluluğu
bulunuyorsa kayıt silinmez; erişimi sınırlandırılır ve yalnız gerekli amaç için tutulur.

---

## 2. Temel kurallar

KUBIFO aşağıdaki prensipleri uygular:

- Veri minimizasyonu
- Amaçla sınırlı kullanım
- Rol bazlı erişim
- Server-side yetkilendirme
- Gereksiz kişisel verinin anonimleştirilmesi veya silinmesi
- Finansal ve yasal kayıtların zorunlu süre boyunca korunması
- Kritik veri değişikliklerinin audit kaydına alınması
- Backup içinde bulunan kişisel verinin de retention politikasına tabi olması

Silme veya anonimleştirme işlemi uygulanmadan önce aşağıdaki kontroller yapılır:

1. Aktif ilişki devam ediyor mu?
2. Aktif öğrenci, sınıf veya veli bağlantısı var mı?
3. Açık ödeme veya finansal yükümlülük var mı?
4. Vergisel veya başka bir yasal saklama zorunluluğu var mı?
5. Devam eden hukuki uyuşmazlık veya legal hold var mı?

Bu koşullardan biri mevcutsa otomatik silme yapılmaz.

---

## 3. KUBIFO veri yaşam döngüsü

KUBIFO mümkün olduğunda fiziksel silme yerine önce aşağıdaki yaşam döngüsünü kullanır:

ACTIVE
→ INACTIVE
→ RETENTION REVIEW
→ ANONYMIZED / DELETED

Finansal veya hukuken saklanması gereken kayıtlar için:

ACTIVE
→ INACTIVE
→ RESTRICTED RETENTION
→ DELETE AFTER LEGAL RETENTION

Pasifleştirme GDPR açısından silme değildir.

---

## 4. Saklama matrisi

| Veri türü | Aktif kullanım | İlişki bittikten sonra | Son işlem |
| --- | --- | --- | --- |
| Öğrenci temel profil verisi | Eğitim ilişkisi boyunca | En geç 12 ay içinde retention review | Anonimleştirme |
| Veli iletişim ve profil verisi | Aktif bağlı öğrenci bulunduğu sürece | Son aktif öğrenci ilişkisinden sonra en geç 12 ay içinde review | Anonimleştirme + portal hesabını kapatma |
| Öğretmen operasyonel profil verisi | Görev süresince | Görev bitiminden sonra yıllık review | Gereksiz alanları silme / anonimleştirme |
| Üye temel profil verisi | Üyelik süresince | Üyelik sona erdiğinde retention review | Yasal ihtiyaç yoksa silme / anonimleştirme |
| Bağışçı iletişim bilgileri | Bağış ve iletişim ihtiyacı boyunca | Son ilişkinin ardından retention review | Yasal ihtiyaç yoksa anonimleştirme |
| Eğitim gelişim / Kur'an / Tecvid verileri | Aktif eğitim süresince | Son aktif eğitim yılından sonra en fazla 24 ay operasyonel saklama | Anonimleştirme / silme |
| Yoklama kayıtları | Eğitim ve takip süresince | Son eğitim yılından sonra en fazla 24 ay operasyonel saklama | Anonimleştirme / silme |
| Bildirim / push subscription | Aktif kullanıcı hesabı süresince | Hesap kapatıldığında | Derhal silme |
| E-posta kampanya alıcı ve teslimat bilgileri | Kampanya ve teslimat takibi sırasında | Gönderimden sonra en fazla 12 ay | Silme / anonimleştirme |
| Audit log | Güvenlik ve izlenebilirlik için | İşlem tarihinden itibaren 3 yıl normal hedef | Silme / anonimleştirme |
| Ödeme ve gider Buchungsbelege | Finans işlemleri için | İlgili yasal saklama süresince | Süre sonunda kontrollü silme |
| Gider makbuzu / belge dosyaları | Finans işlemleri için | Bağlı muhasebe kaydıyla aynı süre | Kontrollü silme |
| Yıllık hesap / muhasebe ana kayıtları | Finans ve vergi işlemleri için | Uygulanabilir yasal saklama süresince | Süre sonunda kontrollü silme |
| İş / ticari yazışmalar | İlgili işlem için | Uygulanabilir yasal saklama süresince | Süre sonunda silme |
| SEPA / IBAN verileri | Aktif ödeme ilişkisi boyunca | Yalnız zorunlu finansal veya hukuki amaç kaldığı sürece | Şifreli tutma, sonra silme |
| Geçici export / Excel / PDF | Kullanıcının işlemi süresince | Kalıcı uygulama depolamasında tutulmamalı | İşlem sonrası kaldırma |
| Backup | Disaster recovery için | Aşağıdaki backup politikasına göre | Güvenli silme |

---

## 5. Finansal kayıtlar

Finansal belgelerde GDPR silme talebi tek başına yasal saklama zorunluluğunu
ortadan kaldırmaz.

KUBIFO aşağıdaki kategorileri referans alır:

### 10 yıl

Vergi hukuku kapsamında bu kategoriye giren defter, kayıt, yıllık hesap ve
benzeri belgeler uygulanabilir olduğu ölçüde 10 yıl saklanır.

### 8 yıl

Buchungsbelege, fatura, ödeme veya gideri kanıtlayan muhasebe belgeleri
uygulanabilir olduğu ölçüde 8 yıl saklanır.

KUBIFO içindeki gider makbuzları ve finansal belge arşivi ilgili muhasebe
kaydının saklama süresinden önce silinmez.

### 6 yıl

Vergi mevzuatında bu kategoriye giren ticari / işlemsel yazışmalar
uygulanabilir olduğu ölçüde 6 yıl saklanır.

Yasal süre hesabı belge türüne ve oluştuğu takvim yılına göre yapılmalıdır.

Bu sınıflandırmanın KUBIFO e.V. üzerindeki somut uygulaması production
öncesinde Steuerberater tarafından doğrulanmalıdır.

---

## 6. Öğrenci verileri

Aktif öğrenci profilleri silinmez veya anonimleştirilmez.

Anonimleştirme yalnız şu koşullarda yapılabilir:

- öğrenci pasif durumda,
- aktif enrollment bulunmuyor,
- açık operasyonel ihtiyaç bulunmuyor,
- yasal saklama gerektiren bağlı kayıtlar ayrıca korunuyor.

KUBIFO anonimleştirme işlemi öğrenci kimliğini sistem ilişkilerini bozmayacak
şekilde koruyabilir; doğrudan kişisel alanlar geri döndürülemez biçimde
minimize edilir.

Finansal geçmiş anonimleştirme sırasında otomatik olarak silinmez.

---

## 7. Veli verileri

Veli profili aşağıdaki durumda anonimleştirilebilir:

- veliye bağlı aktif öğrenci bulunmuyor,
- gerekli veri subject / minimization review yapılmış,
- portal bağlantısında bütünlük problemi bulunmuyor.

Anonimleştirme sonrasında bağlı Guardian portal hesabı kapatılır.

Push subscription ve kullanıcıya özel bildirim durumları artık gerekli
olmadığında silinir.

---

## 8. Öğretmen verileri

Öğretmen görevden ayrıldığında kayıt doğrudan fiziksel olarak silinmez.

Önce:

1. öğretmen pasif yapılır,
2. sınıf atamaları sonlandırılır,
3. açık eğitim sorumlulukları kontrol edilir,
4. hesap erişimi kapatılır,
5. profil yıllık retention review listesine alınır.

Vergi, ücret, sözleşme veya hukuki işlemle ilgili kayıtlar operasyonel öğretmen
profilinden ayrı değerlendirilir.

---

## 9. Üye ve bağışçı verileri

Üyelik veya bağış ilişkisi sona erdiğinde bütün geçmiş kayıtları otomatik
olarak silmek doğru değildir.

Ayrım yapılır:

- iletişim / adres / telefon gibi operasyonel kişisel veriler,
- üyelik ilişkisini kanıtlayan gerekli kayıtlar,
- bağış veya ödeme gibi vergisel kayıtlar.

Vergisel kayıtların saklama süresi sona ermeden bu kayıtların kanıt niteliği
ortadan kaldırılmaz.

İletişim için artık gerekli olmayan veri mümkün olan en erken zamanda
minimize edilir.

---

## 10. Audit log

Audit kayıtlarının amacı:

- güvenlik,
- yetkisiz işlemlerin araştırılması,
- yönetimsel izlenebilirlik,
- veri değişikliklerinin kanıtlanmasıdır.

Normal hedef saklama süresi 3 yıldır.

Ancak açık güvenlik olayı, dava, inceleme veya legal hold bulunuyorsa ilgili
audit kaydı olay kapanana kadar silinmez.

Audit metadata içine gereksiz hassas kişisel veri yazılmamalıdır.

---

## 11. E-posta ve bildirim verileri

E-posta kampanyalarında yalnız gönderim için gerekli alıcı bilgisi saklanır.

Provider message ID, gönderim sonucu ve hata kodları operasyonel hata takibi
için en fazla 12 ay tutulur.

E-posta gövdesinde gereksiz özel nitelikli kişisel veri kullanılmamalıdır.

Portal hesabı kapatıldığında kullanılmayan push subscription kayıtları
tutulmamalıdır.

---

## 12. Dosya ve Storage verileri

Supabase Storage içindeki kişisel veya finansal belge de veritabanı kaydıyla
aynı retention sınıfına tabidir.

Bir database satırının silinmesi Storage objesinin otomatik olarak gereksiz
olduğu anlamına gelmez; bağlı yasal saklama yükümlülüğü ayrıca kontrol edilir.

Buna karşılık:

- orphan dosyalar,
- başarısız upload kalıntıları,
- artık hiçbir kayıtla ilişkisi olmayan geçici dosyalar

periyodik olarak tespit edilip silinmelidir.

---

## 13. Backup retention

Backup'lar production verisinin kopyasıdır ve GDPR kapsamındadır.

KUBIFO backup politikası:

### Normal operasyon backup'ı

Rolling retention hedefi: 30 gün.

30 günden eski backup'lar ayrıca saklama gerekçesi yoksa güvenli şekilde silinir.

### Release / production cutover backup'ı

Maksimum normal retention hedefi: 90 gün.

Daha uzun saklama yalnız belgelenmiş operasyonel veya hukuki gerekçeyle yapılır.

### Restore test kopyaları

Restore testi tamamlandıktan ve sonuç kaydedildikten sonra geçici restore
database'i ve plaintext backup kopyaları silinir.

Kalıcı backup yalnız:

- şifrelenmiş,
- erişimi sınırlandırılmış,
- bütünlük hash'i doğrulanmış

şekilde tutulur.

Backup silme işlemi production kayıtlarını silme işlemiyle karıştırılmamalıdır.

---

## 14. Legal hold

Aşağıdaki durumda normal silme süreci geçici olarak durdurulabilir:

- devam eden dava,
- vergi incelemesi,
- resmi makam talebi,
- güvenlik olayı,
- devam eden veri subject request incelemesi,
- açık finansal uyuşmazlık.

Legal hold nedeni, kapsamı, başlangıç tarihi ve sorumlusu kaydedilmelidir.

Legal hold sona erince kayıt tekrar normal retention politikasına alınır.

---

## 15. Veri subject request

Silme talebi geldiğinde KUBIFO yöneticisi şu sırayı uygular:

1. Kimlik ve yetki doğrulanır.
2. İlgili kişinin uygulamadaki kayıtları belirlenir.
3. Aktif ilişki olup olmadığı kontrol edilir.
4. Yasal saklama yükümlülükleri ayrılır.
5. Silinebilen veriler silinir veya anonimleştirilir.
6. Saklanması zorunlu kayıtların erişimi sınırlandırılır.
7. Yapılan işlem audit kaydına alınır.
8. Sonuç ilgili kişiye açıklanır.

"Silme talebi" bütün verilerin koşulsuz ve anında fiziksel olarak silinmesi
anlamına gelmez.

---

## 16. Periyodik review

Admin en az yılda bir kez aşağıdaki grupları kontrol eder:

- uzun süredir pasif öğrenciler,
- aktif öğrencisi kalmamış veliler,
- pasif öğretmenler,
- sona ermiş üyelikler,
- eski bağışçı iletişim kayıtları,
- eski kampanya recipient kayıtları,
- orphan Storage objeleri,
- retention süresi dolmuş audit kayıtları,
- süresi dolmuş backup'lar.

Review sonucu tarih ve sorumlu kişiyle kaydedilir.

---

## 17. Sorumluluk

KUBIFO teknik sistemi retention işlemlerini destekler.

Ancak yasal saklama süresinin dolup dolmadığına ilişkin nihai operasyon kararı
yetkili KUBIFO yöneticisine aittir.

Vergisel kayıtların sınıflandırılması gerektiğinde Steuerberater ile
doğrulanır.

DSGVO konusunda belirsiz veya yüksek riskli bir durumda silme işlemi
uygulanmadan önce veri koruma konusunda uzman görüşü alınır.

---

## 18. Referans hukuki çerçeve

Bu politika hazırlanırken özellikle aşağıdaki hükümler esas alınmıştır:

- DSGVO Art. 5 – veri minimizasyonu ve storage limitation
- DSGVO Art. 17 – silme hakkı ve istisnaları
- AO § 147 – vergisel belge saklama süreleri
- HGB § 257 – ticari belge saklama süreleri, uygulanabildiği ölçüde
- BGB §§ 195 ve 199 – düzenli zamanaşımı süresi

Bu belge hukuki danışmanlık yerine geçmez.

---

## 19. KUBIFO için kabul edilen operasyon kararı

KUBIFO'da varsayılan yaklaşım:

- aktif kayıt → korunur,
- ilişki bitti → pasifleştirilir,
- kişisel veri → retention review sonrası minimize edilir,
- finansal kanıt → yasal süre boyunca korunur,
- gereksiz portal/bildirim verisi → silinir,
- backup → sınırlı süre ve şifreli olarak tutulur,
- açık hukuki neden → legal hold uygulanır.

Amaç "her şeyi sonsuza kadar tutmak" veya "her şeyi hemen silmek" değildir.

Amaç yalnızca gerekli veriyi, gerekli süre boyunca, gerekli kullanıcıların
erişebileceği şekilde tutmaktır.