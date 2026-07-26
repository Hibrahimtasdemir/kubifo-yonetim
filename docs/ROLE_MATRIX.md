KUBIFO Yönetim — Rol ve Yetki Matrisi

Amaç

Bu belge, uygulamadaki kullanıcı rollerinin hangi modüllere ve işlemlere erişebildiğini tanımlar. Menüde bir bağlantının gizlenmesi tek başına yetkilendirme sayılmaz. Koruma, sayfa ve server action seviyesinde de uygulanmalıdır.

Roller

admin: Uygulamanın tüm yönetim alanlarına erişir.

finance: Finans işlemleri ile finans için gerekli sınırlı öğrenci, sınıf, üye ve bağışçı bilgilerine erişir.

teacher: Yalnızca kendisine atanmış sınıflar, bu sınıflardaki öğrenciler ve bu sınıfların yoklama işlemlerine erişir.

pending: Aktif yetkisi bulunmayan, yönetici onayı bekleyen kullanıcıdır.

Yetki Matrisi

Modül / İşlem

Admin

Finance

Teacher

Pending

Dashboard

Tam erişim

Finans odaklı erişim

Yok

Yok

Öğretmen yönetimi

Tam erişim

Yok

Yok

Yok

Tüm öğrenci listesi

Tam erişim

Görüntüleme

Yok

Yok

Atandığı sınıfların öğrencileri

Tam erişim

Görüntüleme

Sınırlı görüntüleme

Yok

Öğrenci profili

Tam erişim

Yetkili görünüm

Yok

Yok

Öğrenci oluşturma / düzenleme

Tam erişim

Yok

Yok

Yok

Öğrenci pasife alma / silme

Tam erişim

Yok

Yok

Yok

Veli iletişim bilgileri

Tam erişim

Yetkili görünüm

Yok

Yok

Aidat / ödeme bilgileri

Tam erişim

Tam erişim

Yok

Yok

SEPA / IBAN özeti

Tam erişim

Yetkili görünüm

Yok

Yok

Tüm sınıflar

Tam erişim

Görüntüleme

Yok

Yok

Atandığı sınıflar

Tam erişim

Görüntüleme

Görüntüleme

Yok

Sınıf oluşturma / düzenleme / arşivleme

Tam erişim

Yok

Yok

Yok

Öğretmen atama

Tam erişim

Yok

Yok

Yok

Genel yoklama havuzu

Tüm sınıflar

Yok

Yalnızca atandığı sınıflar

Yok

Yoklama oluşturma / güncelleme

Tüm sınıflar

Yok

Yalnızca atandığı sınıflar

Yok

Ödemeler ve makbuzlar

Tam erişim

Tam erişim

Yok

Yok

Giderler

Tam erişim

Tam erişim

Yok

Yok

Gider kategorileri

Tam erişim

Yok

Yok

Yok

Kasa & Banka

Tam erişim

Tam erişim

Yok

Yok

Aidat Takip

Tam erişim

Yetkili finans erişimi

Yok

Yok

Finans Raporları / Excel

Tam erişim

Tam erişim

Yok

Yok

Üyeler

Tam erişim

Finans için gerekli erişim

Yok

Yok

Bağışçılar

Tam erişim

Finans için gerekli erişim

Yok

Yok

Yönetim Kurulu

Tam erişim

Yok

Yok

Yok

Mekân kullanımı

Tam erişim

Yetki tanımına göre

Yok

Yok

Ücret tarifeleri

Tam erişim

Yok

Yok

Yok

Kullanıcı yönetimi

Tam erişim

Yok

Yok

Yok

İşlem geçmişi

Tam erişim

Yok

Yok

Yok

Öğretmen Rolü İçin Güvenlik Kuralları

Öğretmenin erişebildiği sınıflar aktif class_teacher_assignments kayıtlarından belirlenir.

Öğretmen başka bir sınıfın ID’sini URL’ye yazarak erişemez.

Öğretmen öğrenci ödeme, aidat, SEPA, IBAN ve veli iletişim bilgilerini göremez.

Öğretmen öğrenci profiline, düzenleme ekranına veya durum değiştirme işlemlerine erişemez.

Yoklama sayfasında yetki kontrolü veriler sorgulanmadan önce yapılır.

Yoklama server action’ı, sınıf yetkisini kaydetme işleminden önce tekrar kontrol eder.

Finance Rolü İçin Güvenlik Kuralları

Finance rolü yoklama oluşturamaz veya düzenleyemez.

Finance rolü gider kategorileri, ücret tarifeleri ve kullanıcı yönetimi gibi admin alanlarına erişemez.

Finance rolü yalnızca finans işlemleri için gerekli kişisel verilere erişmelidir.

Doğrudan URL erişimi sayfa ve server action seviyesinde engellenmelidir.

Yetki Değişikliklerinde Zorunlu Testler

Menü bağlantısı doğru role göre görünür veya gizlenir.

Doğrudan URL erişimi test edilir.

Server action doğrudan çağrıya karşı korumalıdır.

Başka sınıfa veya başka kullanıcıya ait gerçek ID ile erişim denenir.

Çıkış sonrası korumalı içerik tekrar görüntülenemez.

Hassas veriler kısa süreliğine bile ekranda görünmez.