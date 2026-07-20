# KUBIFO APP — Release Stabilizasyon Kontrol Listesi

## Hedef Sürüm

- Sürüm: `v0.1.0`
- Amaç: KUBIFO içinde kontrollü gerçek kullanım öncesi ilk stabil sürüm
- Kural: Stabilizasyon süresince kritik hata düzeltmeleri dışında yeni özellik eklenmez.

---

## 1. Başlangıç ve Sürüm Dondurma

### Git kontrolü

```bash
git status
git add .
git commit -m "chore: prepare release stabilization"
git checkout -b release/v0.1.0
```

### Temiz kurulum ve temel kontroller

```bash
npm ci
npm run lint
npm run build
```

Sonuçlar:

- [ ] `npm ci` başarılı
- [ ] `npm run lint` hatasız
- [ ] `npm run build` hatasız
- [ ] Konsolda kritik runtime hatası yok
- [ ] Uygulama giriş ekranı açılıyor
- [ ] Dashboard açılıyor

---

## 2. Test Ortamı ve Veri Güvenliği

- [ ] Testler production veritabanında yapılmıyor
- [ ] Supabase veritabanının güncel yedeği alındı
- [ ] `.env.local` Git'e dahil değil
- [ ] `SUPABASE_SERVICE_ROLE_KEY` Git'e dahil değil
- [ ] `SEPA_ENCRYPTION_KEY` Git'e dahil değil
- [ ] Gerçek IBAN içeren test kayıtları tespit edildi
- [ ] Gereksiz gerçek finansal test verileri silindi veya kontrollü tutuluyor
- [ ] Test kullanıcıları admin ve finance rolleriyle hazır

Önerilen test kullanıcıları:

| Kullanıcı | Rol | Amaç |
|---|---|---|
| release.admin@kubifo.test | admin | Tüm yönetim akışları |
| release.finance@kubifo.test | finance | Finans ve ödeme yetkileri |

---

## 3. Kritik Akışlar — P0

Aşağıdaki senaryoların tamamı başarılı olmadan sürüm yayınlanmaz.

### 3.1 Giriş ve Yetkilendirme

- [ ] Admin giriş yapabiliyor
- [ ] Finance kullanıcısı giriş yapabiliyor
- [ ] Çıkış işlemi çalışıyor
- [ ] Giriş yapmayan kullanıcı korumalı sayfalara erişemiyor
- [ ] Finance kullanıcısı yalnızca izin verilen ekranlara erişebiliyor
- [ ] Finance kullanıcısı admin işlemlerini yapamıyor
- [ ] Doğrudan URL yazarak rol kontrolü aşılamıyor

### 3.2 Ücret Tarifesi

- [ ] Aktif ücret tarifesi oluşturulabiliyor
- [ ] Aynı anda yalnızca bir aktif tarife bulunuyor
- [ ] Eski tarife pasife alınabiliyor
- [ ] Yeni tarife aktive edilebiliyor
- [ ] Negatif ücret kaydedilemiyor
- [ ] Geçersiz akademik yıl kaydedilemiyor
- [ ] Geçerlilik tarihleri hatalıysa işlem engelleniyor
- [ ] Eski öğrencilerin kayıtlı ücretleri tarife değişince değişmiyor

### 3.3 Yeni Öğrenci Kaydı

- [ ] Zorunlu alanlar boşken kayıt engelleniyor
- [ ] Doğum tarihi `GG/AA/YYYY` düzeninde giriliyor
- [ ] Geçersiz tarih engelleniyor
- [ ] Gelecekteki doğum tarihi engelleniyor
- [ ] Aktif sınıf seçilebiliyor
- [ ] Aktif ücret tarifesi otomatik uygulanıyor
- [ ] Aylık Eğitim Aidatı doğru kaydediliyor
- [ ] Kayıt ücreti doğru kaydediliyor
- [ ] Materyal ücreti doğru kaydediliyor
- [ ] GDPR onayı olmadan kayıt yapılamıyor
- [ ] Başarılı kayıttan sonra öğrenci detay sayfasına yönleniyor
- [ ] Başarı toast mesajı görünüyor

### 3.4 SEPA Yetki Kaydı

- [ ] Geçersiz IBAN engelleniyor
- [ ] Geçerli IBAN kabul ediliyor
- [ ] Geçersiz BIC engelleniyor
- [ ] BIC boş bırakılabiliyor
- [ ] SEPA onayı olmadan kayıt yapılamıyor
- [ ] `student_sepa_mandates` satırı oluşuyor
- [ ] `iban_encrypted` düz metin IBAN içermiyor
- [ ] `iban_last4` doğru
- [ ] `iban_country_code` doğru
- [ ] Mandat referansı oluşuyor
- [ ] Aynı öğrenci için yalnızca bir aktif mandat bulunuyor
- [ ] Tam IBAN audit log'a yazılmıyor
- [ ] Öğrenci detayında yalnızca maskeli IBAN görünüyor
- [ ] Kayıt formunda yetkili kullanıcı tam IBAN'ı görebiliyor
- [ ] Uygulamanın bankaya bağlı olmadığı bilgisi görünüyor
- [ ] Gläubiger-ID boşken sayfa çökmüyor

### 3.5 Transaction Kontrolü

Bu test özellikle önemlidir.

- [ ] Geçerli öğrenci bilgileri gir
- [ ] SEPA tarafında bilinçli hata oluştur
- [ ] İşlem başarısız olduğunda öğrenci satırı oluşmadığını kontrol et
- [ ] Veli satırı oluşmadığını kontrol et
- [ ] Enrollment oluşmadığını kontrol et
- [ ] SEPA mandatı oluşmadığını kontrol et

Beklenen sonuç: İşlem tamamen geri alınmalı, yarım kayıt oluşmamalı.

### 3.6 Öğrenci Düzenleme ve Durum Yönetimi

- [ ] Öğrenci bilgileri düzenlenebiliyor
- [ ] Veli bilgileri düzenlenebiliyor
- [ ] Sınıf/eğitim kaydı güncellenebiliyor
- [ ] Öğrenci pasife alınabiliyor
- [ ] Pasif öğrenciye ödeme butonu gösterilmiyor
- [ ] Pasif öğrenci doğrudan ödeme URL'sinden ödeme oluşturamıyor
- [ ] Server action pasif öğrenci ödemesini engelliyor
- [ ] Öğrenci yeniden aktifleştirilebiliyor
- [ ] Aktif enrollment yoksa yeni enrollment oluşturulabiliyor

### 3.7 Ödeme ve Makbuz

- [ ] Aktif öğrenciye ödeme girilebiliyor
- [ ] Eğitim Aidatı doğru aya kaydediliyor
- [ ] Nakit ödeme kaydedilebiliyor
- [ ] Manuel banka ödemesi kaydedilebiliyor
- [ ] Makbuz numarası oluşuyor
- [ ] Makbuz detay sayfası açılıyor
- [ ] Makbuz yazdırılabiliyor
- [ ] Ödeme iptal edilebiliyor
- [ ] İptal nedeni kaydediliyor
- [ ] İptal edilen ödeme toplam gelirden düşüyor
- [ ] İptal edilen ödeme silinmiyor
- [ ] Audit log oluşuyor

### 3.8 Gider, Kasa ve Banka

- [ ] Gider oluşturulabiliyor
- [ ] Gider kategorisi seçilebiliyor
- [ ] Gider düzenlenebiliyor
- [ ] Kasa hareketi doğru oluşuyor
- [ ] Banka hareketi doğru oluşuyor
- [ ] Nakit ve banka toplamları birbirine karışmıyor
- [ ] İptal edilen hareket raporlara yanlış yansımıyor

### 3.9 Finans Raporları

- [ ] Tarih filtresi çalışıyor
- [ ] Eğitim Aidatı toplamı doğru
- [ ] Bağış toplamı doğru
- [ ] Üyelik aidatı toplamı doğru
- [ ] Gider toplamı doğru
- [ ] Net bakiye doğru
- [ ] İptal edilen ödemeler hariç tutuluyor
- [ ] Grafik ve tablo toplamları birbiriyle eşleşiyor
- [ ] Excel çıktısı ekran toplamlarıyla eşleşiyor

### 3.10 Üye ve Bağışçı

- [ ] Üye oluşturulabiliyor
- [ ] Üye detay sayfası açılıyor
- [ ] Üye güncellenebiliyor
- [ ] Bağışçı oluşturulabiliyor
- [ ] Bağışçı detay sayfası açılıyor
- [ ] Bağışçı güncellenebiliyor
- [ ] Telefon ve e-posta bağlantıları çalışıyor
- [ ] Boş alanlarda sayfa çökmüyor

---

## 4. Yazdırma ve Belge Kontrolleri

### Öğrenci kayıt formu

- [ ] A4 önizlemesi düzgün
- [ ] Sayfa yatay taşmıyor
- [ ] Logo net
- [ ] Öğrenci bilgileri doğru
- [ ] Veli bilgileri doğru
- [ ] Eğitim bilgileri doğru
- [ ] Dinamik ücretler doğru
- [ ] SEPA bilgileri doğru
- [ ] Almanca mandat metni görünüyor
- [ ] Türkçe açıklama görünüyor
- [ ] Datenschutz metni görünüyor
- [ ] İmza alanları uygun
- [ ] Yazdırmada butonlar görünmüyor
- [ ] PDF olarak kaydetme düzgün

### Makbuz

- [ ] A4 veya makbuz düzeni düzgün
- [ ] Makbuz numarası doğru
- [ ] Tutar doğru
- [ ] Ödeme yöntemi doğru
- [ ] Öğrenci bilgisi doğru
- [ ] Yazdırmada uygulama navigasyonu görünmüyor

---

## 5. Responsive ve Tarayıcı Kontrolü

Kontrol edilecek ekran genişlikleri:

- [ ] 375 px mobil
- [ ] 768 px tablet
- [ ] 1024 px küçük masaüstü
- [ ] 1440 px masaüstü

Tarayıcılar:

- [ ] Chrome
- [ ] Edge
- [ ] Firefox

Kontrol noktaları:

- [ ] Yatay taşma yok
- [ ] Menü kullanılabilir
- [ ] Modal ve dropdown ekran dışına çıkmıyor
- [ ] Tablolar kontrollü kaydırılıyor
- [ ] Form alanları erişilebilir
- [ ] Klavye ile temel akış tamamlanabiliyor
- [ ] Focus göstergeleri görünüyor

---

## 6. Veri Bütünlüğü Kontrolleri

Aşağıdaki durumlar bulunmamalıdır:

- [ ] Birden fazla aktif ücret tarifesi
- [ ] Bir öğrenci için birden fazla aktif enrollment
- [ ] Bir öğrenci için birden fazla aktif SEPA mandatı
- [ ] Öğrencisiz enrollment
- [ ] Öğrencisiz ödeme
- [ ] Öğrencisiz SEPA mandatı
- [ ] Birincil velisi olmayan yeni öğrenci
- [ ] Negatif ödeme veya gider tutarı
- [ ] Geçersiz ödeme durumu
- [ ] Açık metin IBAN içeren kayıt veya log

Bu kontroller için ayrı SQL dosyası hazırlanacaktır:

```text
supabase/diagnostics/release_health_check.sql
```

---

## 7. Hata Sınıflandırması

### P0 — Yayını durdurur

- Veri kaybı
- Yetkisiz erişim
- Açık metin IBAN veya service key sızıntısı
- Yanlış finans toplamı
- Yarım öğrenci/SEPA kaydı
- Giriş yapılamaması

### P1 — Yayından önce düzeltilmeli

- Kritik ana akışın çalışmaması
- Ödeme veya makbuz hatası
- Kayıt formunun yanlış veri göstermesi
- Rol bazlı erişim hatası

### P2 — Planlanabilir

- Orta seviye UI sorunu
- Belirli ekran genişliğinde taşma
- Yardımcı filtre veya sıralama sorunu

### P3 — Sonraki sürüm

- Küçük görsel uyumsuzluk
- Metin iyileştirmesi
- Yeni özellik önerisi

---

## 8. Hata Kayıt Şablonu

Her hata şu formatta kaydedilir:

```md
## BUG-001 — Kısa başlık

- Öncelik: P0 / P1 / P2 / P3
- Modül:
- Rol:
- Ortam:
- Tarayıcı:
- Ön koşul:
- Adımlar:
  1.
  2.
  3.
- Beklenen sonuç:
- Gerçek sonuç:
- Ekran görüntüsü:
- Konsol hatası:
- İlgili kayıt ID:
- Durum: Open / Fixed / Retest / Closed
```

Önerilen dosya:

```text
docs/release/BUG-LOG-v0.1.0.md
```

---

## 9. Release Çıkış Kriterleri

Sürüm yalnızca aşağıdaki şartlarda hazır kabul edilir:

- [ ] `npm run lint` başarılı
- [ ] `npm run build` başarılı
- [ ] Tüm P0 testleri başarılı
- [ ] Açık P0 hata yok
- [ ] Açık P1 hata yok
- [ ] Finans toplamları doğrulandı
- [ ] RLS ve rol kontrolleri doğrulandı
- [ ] IBAN güvenliği doğrulandı
- [ ] Öğrenci kayıt formu doğrulandı
- [ ] Makbuz çıktısı doğrulandı
- [ ] Veritabanı yedeği alındı
- [ ] Geri dönüş planı hazır
- [ ] Yönetimden en az bir kullanıcı kabul testi yaptı

---

## 10. Stabilizasyon Çalışma Sırası

1. Temel build/lint kontrolü
2. Test verisi hazırlama
3. P0 öğrenci ve SEPA akışı
4. Ödeme ve makbuz akışı
5. Finans ve rapor doğrulaması
6. Rol ve güvenlik kontrolü
7. Responsive ve yazdırma kontrolü
8. Veri bütünlüğü SQL kontrolü
9. Yönetim kullanıcı kabul testi
10. Release kararı