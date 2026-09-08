KUBIFO Yönetim — Rol ve Yetki Matrisi

Amaç

Bu belge, uygulamadaki kullanıcı rollerinin hangi modül ve işlemlere erişebildiğini tanımlar.

Menüde bir bağlantının gizlenmesi tek başına yetkilendirme sayılmaz. Koruma; sayfa, server action ve gerektiğinde kayıt/sınıf sahipliği seviyesinde de uygulanmalıdır.

Bu belge lib/permissions.ts içindeki güncel permission modelini açıklayıcı şekilde yansıtır.

Roller

admin

Uygulamanın tüm yönetim alanlarına ve tüm izinlere erişir.

finance

Finans işlemlerine; finans için gerekli öğrenci, sınıf, üye ve bağışçı alanlarına erişir. Eğitim değerlendirmesi, Kur’an/Ezber takibi, yoklama, müfredat yönetimi ve sistem yönetimi alanlarına erişmez.

teacher

Kendisine atanmış sınıflar ve bu sınıflardaki öğrenciler üzerinde eğitim odaklı işlemler yapabilir. Atanmış müfredat, ders hazırlığı, öğrenci gelişimi, Kur’an/Ezber ve yoklama işlemlerini yönetebilir.

Dernek tarafında yönetim kurulu, üye ve bağışçı bilgilerini yalnızca görüntüler. Mekân rezervasyonu oluşturabilir ve yalnızca kendi rezervasyonlarını yönetebilir. Finans işlemlerine erişmez.

guardian

Yalnızca kendi aile kapsamındaki çocukları, kampanyaları ve takvim kayıtlarını görüntüler. Duyurulara ve bildirimlere erişebilir. Sınıf/eğitim yönetimi, finans, dernek yönetimi ve sistem yönetimi alanlarına erişmez.

pending

Aktif yetkisi bulunmayan, yönetici onayı bekleyen kullanıcıdır.

Yetki Matrisi

Modül / İşlem

Admin

Finance

Teacher

Pending

Dashboard

Tam erişim

Finans odaklı erişim

Öğretmen dashboard erişimi

Yok

Öğretmen listesi

Tam erişim

Yok

Görüntüleme

Yok

Öğretmen oluşturma / düzenleme / pasife alma / silme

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

Görüntüleme

Yok

Öğrenci profili

Tam erişim

Finans için yetkili görünüm

Yalnızca atanmış öğrenciler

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

Finansal öğrenci bilgileri / aidat / ödeme

Tam erişim

Tam erişim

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

Dönem yönetimi

Tam erişim

Yok

Yok

Yok

Müfredat kataloğu

Tam erişim

Yok

Atanmış kapsam

Yok

Müfredat yönetimi

Tüm sınıflar

Yok

Yalnızca atanmış sınıflar

Yok

Ders hazırlığı

Tüm sınıflar

Yok

Yalnızca atanmış sınıflar

Yok

Öğrenci gelişim takibi

Tüm öğrenciler

Yok

Yalnızca atanmış öğrenciler

Yok

Ezber / Kur’an takibi

Tüm öğrenciler

Yok

Yalnızca atanmış öğrenciler

Yok

Yoklama

Tüm sınıflar

Yok

Yalnızca atanmış sınıflar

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

Görüntüleme / finans erişimi

Yok

Yok

Eğitim Aidatı Takip

Tam erişim

Finans erişimi

Yok

Yok

Finans Raporları / Excel

Tam erişim

Tam erişim

Yok

Yok

Yönetim Kurulu

Tam erişim

Yok

Salt okunur

Yok

Yönetim Kurulu Toplantı Protokolleri

Tam erişim

Yok

Yok

Yok

Üyeler

Tam erişim

Görüntüleme ve yönetim

Salt okunur

Yok

Bağışçılar

Tam erişim

Görüntüleme ve yönetim

Salt okunur

Yok

Mekân kullanımı

Tam erişim

Yok

Görüntüleme

Yok

Mekân alanı yönetimi

Tam erişim

Yok

Yok

Yok

Mekân rezervasyonu oluşturma

Tam erişim

Yok

Var

Yok

Tüm mekân rezervasyonlarını yönetme

Tam erişim

Yok

Yok

Yok

Kendi mekân rezervasyonunu yönetme

Tam erişim

Yok

Var

Yok

E-posta iletişim merkezi

İzin tanımına göre; modül kapalıysa erişilemez

Yok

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

Permission Kaynağı

Uygulamadaki permission isimleri lib/permissions.ts içinde tanımlıdır.

Eğitim

education.teachers.view

education.teachers.manage

education.students.viewAll

education.students.viewAssigned

education.classes.viewAll

education.classes.viewAssigned

education.term.manage

education.curriculum.catalog.view

education.curriculum.manageAll

education.curriculum.manageAssigned

education.lessonPreparations.manageAll

education.lessonPreparations.manageAssigned

education.studentProgress.viewAll

education.studentProgress.manageAll

education.studentProgress.viewAssigned

education.studentProgress.manageAssigned

education.quranTracking.viewAll

education.quranTracking.manageAll

education.quranTracking.viewAssigned

education.quranTracking.manageAssigned

education.attendance.manageAll

education.attendance.manageAssigned

Finans

finance.payments.manage

finance.expenses.manage

finance.expenseCategories.manage

finance.cashBank.view

finance.feeTracking.view

finance.reports.view

Dernek

association.board.view

association.board.manage

association.boardMinutes.view

association.boardMinutes.manage

association.members.view

association.members.manage

association.members.viewFinancial

association.donors.view

association.donors.manage

İletişim

communication.email.view

communication.email.send

communication.email.viewHistory

Mekân

venue.view

venue.areas.manage

venue.bookings.create

venue.bookings.manageOwn

venue.bookings.manageAll

Sistem

system.feePlans.manage

system.users.manage

system.audit.view

Öğretmen Rolü İçin Güvenlik Kuralları

Öğretmenin erişebildiği sınıflar aktif class_teacher_assignments kayıtlarından belirlenir.

Öğretmen başka bir sınıfın veya öğrencinin ID’sini URL’ye yazarak atanmadığı kayda erişemez.

Öğretmen öğrenci ödeme, aidat, SEPA/IBAN ve diğer finansal alanlara erişemez.

Öğretmen öğrenci oluşturamaz, genel öğrenci düzenleme ekranını kullanamaz ve öğrenci durumunu değiştiremez.

Öğretmen yalnızca atanmış öğrencilerde öğrenci gelişimi ile Ezber/Kur’an takibini görüntüleyip yönetebilir.

Öğretmen yoklamayı yalnızca atanmış sınıflarda oluşturup güncelleyebilir.

Öğretmen yönetim kurulu, üyeler ve bağışçıları yalnızca görüntüler; yönetemez.

Öğretmen mekân rezervasyonu oluşturabilir ve yalnızca kendi rezervasyonlarını yönetebilir.

Server action’lar kayıt sahipliği / sınıf ataması kontrolünü veri değişikliğinden önce tekrar yapmalıdır.

Finance Rolü İçin Güvenlik Kuralları

Finance rolü öğrenci ve sınıfları finans süreçleri için görüntüleyebilir.

Finance rolü ödeme, gider, kasa/banka, aidat takip ve finans raporlarına erişebilir.

Finance rolü üye ve bağışçı kayıtlarını yönetebilir.

Finance rolü yoklama, müfredat, ders hazırlığı, öğrenci gelişimi veya Ezber/Kur’an değerlendirmesi yapamaz.

Finance rolü gider kategorileri, dönem yönetimi, ücret tarifeleri, kullanıcı yönetimi ve işlem geçmişi gibi admin alanlarına erişemez.

Finance rolü yönetim kurulu ve toplantı protokollerine erişemez.

Doğrudan URL erişimi sayfa ve server action seviyesinde engellenmelidir.

Guardian Rolü İçin Güvenlik Kuralları

Guardian yalnızca kendisine bağlı çocukları ve kendi aile kapsamındaki kampanya/takvim kayıtlarını görebilir.

İlişkisiz öğrenci veya aile kaydı ID’si doğrudan URL ya da server action ile kullanıldığında erişim reddedilmelidir.

Guardian sınıf yönetimi, eğitim değerlendirmesi, finans, üye/bağışçı, kullanıcı yönetimi ve işlem geçmişi alanlarına erişemez.

Guardian erişimi, menü görünürlüğünün yanında kayıt sahipliği kontrolüyle de doğrulanmalıdır.

Pending Rolü İçin Güvenlik Kuralları

pending rolüne hiçbir uygulama permission’ı verilmez.

Menü bağlantısı göstermemek tek başına yeterli değildir; korumalı sayfa ve server action erişimleri de reddedilmelidir.

Yetki Değişikliklerinde Zorunlu Testler

Menü bağlantısının doğru role göre görünüp görünmediği test edilir.

Doğrudan URL erişimi test edilir.

Server action’ın doğrudan çağrıya karşı korumalı olduğu doğrulanır.

Başka sınıfa, öğrenciye veya kullanıcıya ait gerçek ID ile erişim denenir.

Öğretmen için atanmış ve atanmamış kayıt senaryoları ayrı test edilir.

Finance rolünün eğitim değerlendirme alanlarına giremediği doğrulanır.

Pending rolünün korumalı modüllere erişemediği doğrulanır.

Çıkış sonrası korumalı içerik tekrar görüntülenemez.

Hassas verilerin yetkisiz role kısa süreliğine bile render edilmediği doğrulanır.