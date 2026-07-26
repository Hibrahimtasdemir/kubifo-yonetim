KUBIFO Yönetim v0.2.0 — Staging Accepted

Genel Bakış

v0.2.0, KUBIFO Yönetim uygulamasının ilk stabil sürümünden sonra eğitim, finans, güvenlik ve staging süreçlerini önemli ölçüde geliştiren ara sürümdür.

Bu sürüm staging ortamında ana kullanıcı akışları ve rol bazlı erişim testlerinden başarıyla geçmiştir.

Öne Çıkan Yenilikler

Dinamik Ücret Tarifeleri

Eğitim aidatı, kayıt ücreti ve materyal ücreti veritabanından yönetilebilir hâle getirildi.

Yeni öğrenci kaydı aktif ücret tarifesini otomatik kullanıyor.

Önceden kaydedilmiş öğrenci ücretleri yeni tarifeden etkilenmiyor.

Ücret tarifeleri yalnızca admin erişimine açıldı.

Öğrenci Kayıt ve SEPA Altyapısı

Öğrenci, veli, sınıf ve eğitim kaydı atomik akışta oluşturuluyor.

SEPA mandat kayıtları ayrı tabloda tutuluyor.

IBAN AES-256-GCM ile şifreleniyor.

IBAN hash, son dört hane ve ülke kodu güvenli biçimde saklanıyor.

Tam IBAN kullanıcı arayüzünde veya audit log’da gösterilmiyor.

Yazdırılabilir öğrenci kayıt formuna güvenli SEPA özeti eklendi.

Öğretmen Yönetimi

Öğretmen oluşturma ve düzenleme ekranları geliştirildi.

Öğretmen başlangıç tarihi desteği eklendi.

Öğretmenler sınıflara görev rolüyle atanabiliyor.

Sorumlu / Temel Dini Bilgiler ve Kur’an öğretmeni görevleri destekleniyor.

Öğretmen Eğitim Yetkisi

Teacher rolü için Sınıflarım, Öğrenciler ve Yoklama menüleri açıldı.

Öğretmen yalnızca kendisine atanmış sınıfları görüyor.

Öğretmen yalnızca kendi sınıflarındaki öğrencileri sınırlı bilgilerle görüyor.

Veli, ödeme, aidat, SEPA ve IBAN bilgileri öğretmenden gizleniyor.

Öğretmen yalnızca kendi sınıflarında yoklama oluşturabiliyor ve güncelleyebiliyor.

Başka sınıfın gerçek ID’siyle doğrudan URL erişimi server tarafında engelleniyor.

Adminin bütün sınıfları kapsayan genel yoklama havuzu korunuyor.

Gider Yönetimi

Yayınlanmış gider kayıtları düzenlenebilir hâle getirildi.

Tutar, kategori, tarih, ödeme yöntemi, alıcı ve not güncellenebiliyor.

İptal edilmiş giderler değiştirilemiyor.

Güncelleyen kullanıcı ve güncelleme zamanı metadata olarak kaydediliyor.

Eski ve yeni değerler audit log’a yazılıyor.

Gider başarı ve hata bildirimleri toast yapısına geçirildi.

Teknik expense_updated kodu arayüzde “Gider güncellendi” olarak gösteriliyor.

Finans ve Raporlama

Düzenlenen giderler Kasa & Banka bakiyelerine otomatik yansıyor.

Düzenlenen veya iptal edilen giderler Finans Raporları ve Excel toplamlarında doğru hesaplanıyor.

Nakit ve manuel banka hareketleri ayrı hesaplanıyor.

Finans Raporu, Aidat Takip ve Excel çıktıları staging UAT kapsamında karşılaştırıldı.

Staging ve Release Süreci

Ayrı Vercel staging projesi oluşturuldu.

develop branch’i staging deployment kaynağı olarak yapılandırıldı.

Ayrı Supabase staging projesi kullanılıyor.

Migration dry-run, push ve geri development projesine linkleme akışı tanımlandı.

Rol matrisi, UAT, release, staging ve backup dokümantasyonu eklendi.

Rol Özeti

Admin

Tüm eğitim, finans, dernek, mekân, kullanıcı ve sistem alanlarına erişir.

Finance

Ödeme, gider, kasa/banka, finans raporu ve finans işlemleri için gerekli sınırlı kayıt alanlarına erişir. Admin ayarlarına ve yoklamaya erişemez.

Teacher

Yalnızca atandığı sınıfları, bu sınıflardaki öğrencileri ve bu sınıfların yoklamalarını görür. Finans ve hassas öğrenci bilgilerine erişemez.

Staging UAT Sonucu

Aşağıdaki ana alanlar PASS olarak tamamlandı:

Öğrenci ve sınıf yönetimi

Öğretmen yönetimi

Yoklama

Ödemeler ve makbuzlar

Gider oluşturma, düzenleme ve iptal

Kasa & Banka

Finans Raporları

Excel çıktıları

Admin, finance ve teacher rol kontrolleri

Doğrudan URL güvenlik kontrolleri

Öğretmen eğitim kapsamı

Vercel staging deployment

Veritabanı Değişiklikleri

Bu sürüm aralığında öne çıkan migration’lar:

20260720_create_student_sepa_mandates.sql
20260720_create_student_registration_with_sepa_v1.sql
20260723113000_add_teacher_start_date.sql
20260724091500_add_expense_update_metadata.sql

Bilinen Sonraki Çalışmalar

Son genel smoke test

Production Supabase ve Vercel ortamının hazırlanması

Backup / restore prova testi

Dashboard ve genel UI/UX yenilemesi

Role göre özelleştirilmiş dashboard

Mobil görünüm ve taşma iyileştirmeleri

Ürünleştirme ve başka dernekler için yapılandırılabilir ayarlar

Release Sonrası Önerilen Sürüm

Production ortamı, backup prosedürü ve gerçek kullanım smoke testleri tamamlandığında ilk production sürümü v1.0.0 olarak planlanabilir.