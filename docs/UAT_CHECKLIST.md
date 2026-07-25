KUBIFO Yönetim v0.2.0 — UAT Kontrol Listesi

Test Bilgileri

Hedef sürüm: v0.2.0

Ortam: Vercel Staging + Supabase Staging

Staging adresi: https://kubifo-yonetim-staging.vercel.app

Son doğrulama tarihi: 25.07.2026

Durum: Ana iş akışları kabul edildi

1. Kimlik Doğrulama ve Yetkilendirme

Admin tüm yönetim alanlarına erişebiliyor.

Finance finans alanlarına erişebiliyor.

Teacher yalnızca eğitim kapsamındaki yetkili alanlara erişebiliyor.

Pending veya pasif kullanıcı korumalı alanlara erişemiyor.

Çıkış sonrası korumalı URL giriş ekranına yönlendiriyor.

Doğrudan URL ile rol kontrolü aşılamıyor.

Finance yoklama ekranlarına erişemiyor.

Teacher başka sınıfın detay ve yoklama adresine erişemiyor.

2. Öğrenci ve Eğitim Yönetimi

Yeni öğrenci kaydı oluşturulabiliyor.

Öğrenci bilgileri düzenlenebiliyor.

Öğrenci sınıf ve eğitim kaydı güncellenebiliyor.

Öğrenci pasife alınabiliyor.

Öğrenci yeniden aktifleştirilebiliyor.

Pasif öğrenciye yeni ödeme girişi engelleniyor.

Kayıt sonrası başarı toast mesajı görünüyor.

Öğrenci kayıt formu yazdırılabiliyor.

Aktif ücret tarifesi yeni öğrenci kaydına uygulanıyor.

SEPA mandatı atomik kayıt akışında oluşturuluyor.

IBAN düz metin olarak saklanmıyor.

Öğrenci detayında yalnızca maskeli IBAN özeti gösteriliyor.

3. Sınıf ve Öğretmen Yönetimi

Sınıf oluşturulabiliyor.

Sınıf düzenlenebiliyor.

Sınıf arşivlenebiliyor ve geri yüklenebiliyor.

Öğretmen oluşturulabiliyor ve düzenlenebiliyor.

Öğretmen sınıfa atanabiliyor.

Teacher yalnızca kendisine atanmış sınıfları görüyor.

Teacher yalnızca kendi sınıflarındaki öğrencileri görüyor.

Teacher ekranında veli ve finans bilgileri görünmüyor.

4. Yoklama

Admin bütün sınıfların genel yoklama havuzunu görebiliyor.

Teacher yalnızca kendi sınıflarının yoklama özetini görebiliyor.

Teacher kendi sınıfında yoklama oluşturabiliyor.

Aynı tarihli yoklama güncellenebiliyor.

Geldi, gelmedi, izinli ve geç geldi durumları kaydedilebiliyor.

Admin bütün sınıfların yoklama durumunu kontrol edebiliyor.

Finance doğrudan yoklama URL’sinde engelleniyor.

5. Ödemeler ve Makbuzlar

Eğitim aidatı kaydedilebiliyor.

Nakit ve manuel banka ödemesi kaydedilebiliyor.

Makbuz numarası oluşturuluyor.

Makbuz açılıyor ve yazdırılabiliyor.

Ödeme iptal edilebiliyor.

İptal edilen ödeme gelir toplamlarından çıkarılıyor.

İşlem geçmişi kullanıcı dostu Türkçe açıklama gösteriyor.

6. Giderler

Gider kategorisi oluşturulabiliyor.

Gider kaydedilebiliyor.

Gider düzenlenebiliyor.

Gider iptal edilebiliyor.

İptal edilen gider düzenlenemiyor.

Gider oluşturma, güncelleme ve iptal bildirimleri toast olarak gösteriliyor.

expense_updated işlem kodu arayüzde “Gider güncellendi” olarak gösteriliyor.

Güncellenen gider Kasa & Banka ve Finans Raporuna doğru yansıyor.

7. Kasa & Banka

Kasa başlangıç bakiyesi kullanılabiliyor.

Banka başlangıç bakiyesi kullanılabiliyor.

Başlangıç bakiyesi her ay yeniden girilmiyor.

Nakit gelir ve giderler yalnızca kasaya yansıyor.

Manuel banka gelir ve giderleri yalnızca bankaya yansıyor.

İptal edilen hareketler güncel bakiyeden çıkarılıyor.

Aylık özet ile güncel bakiye birbirinden doğru şekilde ayrılıyor.

8. Finans Raporları ve Excel

Toplam gelir doğru.

Toplam gider doğru.

Net durum doğru.

Gider kategori dağılımı doğru.

İptal edilen ödeme ve giderler hariç tutuluyor.

Düzenlenen gider yeni tutarıyla rapora yansıyor.

Aidat Takip ve Finans Raporu toplamları uyumlu.

Excel toplamları ekran toplamlarıyla eşleşiyor.

Excel para formatları ve Türkçe karakterler doğru.

9. Son Smoke Testte Tekrar Kontrol Edilecek Alanlar

Üye listesi, yeni kayıt ve detay sayfası açılıyor.

Bağışçı listesi, yeni kayıt ve detay sayfası açılıyor.

Yönetim Kurulu sayfası açılıyor.

Mekân kullanımı ve rezervasyon listesi açılıyor.

Türkçe / Almanca dil geçişi temel sayfalarda çalışıyor.

375 px mobil görünümde menü ve ana işlemler kullanılabiliyor.

768 px tablet görünümünde yatay taşma yok.

Chrome ve Edge üzerinde son smoke test tamamlandı.

Tarayıcı konsolunda kritik runtime hatası yok.

10. UAT Sonucu

Alan

Sonuç

Öğrenci ve sınıf yönetimi

PASS

Yoklama

PASS

Ödemeler ve makbuzlar

PASS

Giderler

PASS

Kasa & Banka

PASS

Finans raporları ve Excel

PASS

Rol ve yetkiler

PASS

Öğretmen eğitim kapsamı

PASS

Son genel smoke

BEKLENİYOR

Production hazırlığı

BEKLENİYOR