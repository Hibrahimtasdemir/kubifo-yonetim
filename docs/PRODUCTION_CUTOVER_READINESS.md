# KUBIFO Production Cutover Readiness

Tarih: 9 Eylül 2026  
Kaynak branch: `develop`  
Çalışma branch'i: `chore/production-cutover-readiness`  
Karar durumu: **NO-GO / HAZIRLIK DEVAM EDİYOR**

## 1. Amaç

Bu belge production geçişinin tek takip noktasıdır. Tamamlanan kanıtları,
açık kapıları, sorumluları ve nihai GO/NO-GO kararını bir arada tutar.

Bu branch production veritabanına migration göndermez, Vercel production
deployment'ı oluşturmaz, environment değeri değiştirmez ve gerçek e-posta
göndermez.

## 2. Doğrulanmış mevcut durum

| Kontrol | Sonuç | Kanıt |
| --- | --- | --- |
| Staging Supabase project ref | TAMAM | `kfiycnrsugidadhvxxty` |
| Staging Vercel project | TAMAM | `kubifo-yonetim-staging` |
| Staging environment strict inventory | PASSED | `StrictFailureCount: 0` |
| Staging rol/yetki smoke | PASSED | 192 statik kontrol, 162 korumalı giriş noktası ve 5 rol manuel testi |
| Production Supabase adayı | KISMEN TAMAM | `hpnleybsjanddoavbrxc`; staging ref'inden farklı |
| Production migration baseline | KAYITLI | 11/79 uygulanmış; 68 bekliyor; remote-only migration yok |
| Production veri baseline'ı | KAYITLI | 35 public tabloda tahmini 0, 4 eski Auth kimliği, 0 Storage bucket |
| Repository preflight | PASSED | Lint, TypeScript, i18n ve build başarılı |
| Git çalışma alanı | TAMAM | Temiz branch üzerinde doğrulandı |
| Secret sızıntısı kontrolü | TAMAM | Environment değerleri yazdırılmadı; env dosyası ignored/untracked |
| Production write | YAPILMADI | Scriptler salt-okunur çalıştı |
| Resend güvenli durumu | TAMAM | DNS tamamlanana kadar fail-closed |

Resend tamamlanana kadar production ortamında aşağıdaki durum korunmalıdır:

```text
EMAIL_COMMUNICATION_MODULE_ENABLED=false
EMAIL_DELIVERY_MODE=disabled
EMAIL_PRODUCTION_DOMAIN_VERIFIED=false
```

## 3. Açık production kapıları

| Sıra | Kapı | Durum | Kapanma kanıtı |
| --- | --- | --- | --- |
| 1 | Production sahipleri | BEKLENİYOR | GitHub, Vercel, Supabase ve secret manager için primary/yedek sorumlu |
| 2 | Production Supabase kimliği | ADAY DOĞRULANDI / AÇIK | Ref, organization, region ve Free/Nano plan kayıtlı; adlandırma, sahiplik ve iki kişi onayı bekleniyor |
| 3 | Production Vercel kimliği | BEKLENİYOR | Project adı, production domain ve Git production branch'i |
| 4 | Production environment | BEKLENİYOR | Strict inventory `PASSED`; secret değerleri kaydedilmeden iki kişi kontrolü |
| 5 | Backup ve restore provası | BEKLENİYOR | DB dump, Storage export, hash manifest ve boş test hedefinde başarılı restore |
| 6 | Migration dry-run | BEKLENİYOR | Beklenen production ref üzerinde yalnız beklenen migration listesi |
| 7 | Migration uygulama | BEKLENİYOR | Ayrı açık insan onayı, başarılı push ve migration history eşitliği |
| 8 | Production deployment | BEKLENİYOR | Onaylı Vercel deployment ref'i ve rollback deployment ref'i |
| 9 | Rol bazlı smoke | BEKLENİYOR | Admin, finance, teacher, guardian ve pending matrisi |
| 10 | Log kontrolü | BEKLENİYOR | Vercel ve Supabase loglarında kritik hata yok |
| 11 | GO kararı | BEKLENİYOR | Tüm kritik/yüksek kapılar kapalı, iki yetkili ve UTC zamanı kayıtlı |

## 4. Sonraki güvenli adım: production kimliği ve sahiplik

Production üzerinde herhangi bir komut çalıştırmadan önce aşağıdaki envanter
doldurulmalıdır. Secret veya connection string bu belgeye yazılmaz.

| Alan | Değer/durum | Sorumlu | Kanıt zamanı UTC |
| --- | --- | --- | --- |
| Production Supabase project adı | `Hibrahimtasdemir's Project` (yeniden adlandırma bekliyor) |  | 2026-09-09 |
| Production Supabase project ref | `hpnleybsjanddoavbrxc` (aday) |  | 2026-09-09 |
| Supabase organization | `Kubifo-Yonetim` |  | 2026-09-09 |
| Supabase region | West EU (Ireland), `eu-west-1` |  | 2026-09-09 |
| Supabase plan | Free/Nano aday; ücretli değişiklik onaysız yasak |  | 2026-09-09 |
| Supabase primary/yedek owner | BEKLENİYOR |  |  |
| Production Vercel project adı | BEKLENİYOR |  |  |
| Production domain | BEKLENİYOR |  |  |
| Vercel Git production branch | BEKLENİYOR |  |  |
| Vercel primary/yedek owner | BEKLENİYOR |  |  |
| Secret manager primary/yedek owner | BEKLENİYOR |  |  |
| Google Drive primary/yedek yönetici | BEKLENİYOR |  |  |
| DNS/Wix sorumlusu | ERTELENDİ/BİLİNMİYOR |  |  |

Production adayı migration ve veri baseline'ı:

- 79 local migration'ın ilk 11'i remote ile birebir eşleşir.
- Remote-only veya sıra dışı migration bulunmaz.
- 68 migration bekler; gerçek push için henüz onay verilmemiştir.
- 35 public tablo için istatistiksel satır tahmini 0'dır.
- 4 eski Auth kimliği proje bazında ayrıdır ve backup/oturum temizliği öncesinde silinmez.
- Storage bucket bulunmamıştır; backup anında yeniden kontrol edilir.
- Lokal Supabase link'i staging ref'inde kalmıştır.

Production Supabase ref ve Vercel project adı doğrulandıktan sonra
`docs/PRODUCTION_ENVIRONMENT_INVENTORY.md` içindeki production strict
kontrolü çalıştırılır.

## 5. Production strict inventory kapısı

Yetkili ve Git-ignore edilmiş production environment dosyası kontrollü
oturumda hazırlanır. Dosyanın içeriği terminale, ekran görüntüsüne, PR'a veya
bu belgeye yazılmaz.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass `
  -File .\scripts\production-environment-inventory.ps1 `
  -ExpectedEnvironment production `
  -ExpectedSupabaseProjectRef "<PRODUCTION_PROJECT_REF>" `
  -ExpectedVercelProjectName "<PRODUCTION_VERCEL_PROJECT_NAME>" `
  -EnvironmentFile ".env.production.local" `
  -Strict
```

Beklenen sonuçlar:

- `StrictFailureCount: 0`
- `EnvironmentRefMatchesExpected: True`
- `LinkedRefMatchesExpected: True`
- `VercelProjectMatchesExpected: True`
- `ProductionUsesKnownStagingRef: False`
- `UnexpectedTrackedEnvFiles: False`
- `SecretValuesPrinted: False`
- `ProductionWritePerformed: False`

Bu kapı geçmeden backup/restore ve migration aşamasına ilerlenmez.

## 6. Backup ve restore kapısı

Mevcut production adayının migration öncesi baseline logical backup'ı,
production environment kapısını kapatmadan da koruyucu bir salt-okunur işlem
olarak alınabilir. Bu ara backup cutover backup/restore kapısını tek başına
kapatmaz; Auth kapsamı, Storage envanteri, şifreli arşiv ve lokal restore
ayrıca doğrulanır.

Backup dosyasının yalnızca oluşturulması yeterli değildir. Aşağıdaki kanıtların
tamamı gerekir:

- Production logical database dump
- Private/public Storage bucket envanteri ve obje export'u
- Dosya ve export hash manifest'i
- Yedeklerin erişim kontrollü konumu ve sorumlusu
- Boş, production olmayan test hedefinde restore
- Şema, temel kayıt sayıları ve Storage obje sayısı karşılaştırması
- Restore başlangıç/bitiş UTC zamanı ve sonucu

Bu kapı kapanmadan gerçek migration push yapılmaz.

## 7. Migration kapısı

Önce CLI seçenekleri güncel yardım çıktısından doğrulanır:

```powershell
npx.cmd --yes supabase@2.116.0 db push --help
```

Ardından yalnız doğrulanmış production ref ile preflight dry-run çalıştırılır:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass `
  -File .\scripts\production-cutover-preflight.ps1 `
  -SkipInstall `
  -SkipBuild `
  -RunSupabaseDryRun `
  -ExpectedSupabaseProjectRef "<PRODUCTION_PROJECT_REF>"
```

Dry-run çıktısı incelendikten, backup/restore kapısı kapandıktan ve hedef
project ref ikinci kişi tarafından doğrulandıktan sonra gerçek `db push`
için ayrıca açık onay alınır.

Production üzerinde `db reset`, kontrolsüz `DROP`, `TRUNCATE` veya kör
`seed` çalıştırılmaz.

## 8. Deployment ve smoke kapısı

Migration history eşitliği doğrulandıktan sonra Vercel production deployment'ı
oluşturulur veya onaylı deployment promote edilir. Son bilinen iyi deployment
ref'i rollback için önceden kaydedilir.

| Rol | Olumlu test | Olumsuz/doğrudan URL testi | Sonuç |
| --- | --- | --- | --- |
| Admin | Yönetim, gider belgesi, Drive eşleştirme, kullanıcı/audit | Silinmiş/yetkisiz kayıtta güvenli hata | BEKLENİYOR |
| Finance | Ödeme, gider, belge, kasa/banka, yıl sonu raporu | Eğitim ve admin URL'leri reddedilir | BEKLENİYOR |
| Teacher | Atanmış sınıf, yoklama, bağlı Drive klasörü | Başka sınıf, finans ve yönetim reddedilir | BEKLENİYOR |
| Guardian | Kendi aile kapsamı | Başka aile ve yönetim reddedilir | BEKLENİYOR |
| Pending | Bekleme/engelli deneyim | Tüm korumalı modüller reddedilir | BEKLENİYOR |

Ek regresyonlar:

- Gider belgeleri PDF/JPG/PNG ve en fazla 4 MB kabul eder.
- Private gider belgelerine yalnız admin/finance erişir.
- Drive tekli/toplu eşleştirme doğru haftayı açar; uygulama Google iznini aşmaz.
- Finans raporu ekran/yazdırma/Excel toplamları eşleşir.
- İptal kayıtlar toplamlardan çıkarılır.
- TR/DE, mobil görünüm, toast, login/logout ve kritik loglar kontrol edilir.
- Resend kapalıyken provider isteği oluşmaz.

## 9. GO / NO-GO kuralı

`GO` yalnız şu koşulların tamamında verilir:

- Production Supabase ve Vercel kimlikleri staging'den ayrıdır.
- Production environment strict inventory geçmiştir.
- Backup değil, başarılı restore sonucu kanıtlanmıştır.
- Migration dry-run incelenmiş ve gerçek uygulama ayrıca onaylanmıştır.
- Migration history eşittir.
- Rol bazlı smoke matrisi geçmiştir.
- Kritik Vercel/Supabase log hatası yoktur.
- Rollback sorumlusu ve son iyi deployment ref'i bellidir.
- Resend hazır değilse üç fail-closed bayrağı kapalıdır.
- İki yetkili GO kararını isim ve UTC zamanı ile kaydetmiştir.

Koşullardan biri eksikse karar **NO-GO** veya planlı ertelemedir.

## 10. Nihai karar kaydı

| Alan | Kayıt |
| --- | --- |
| Karar | NO-GO / BEKLENİYOR |
| Karar zamanı UTC |  |
| Primary onaylayan |  |
| İkinci onaylayan |  |
| Production commit/tag |  |
| Production deployment ref |  |
| Rollback deployment ref |  |
| Production Supabase ref |  |
| Backup/restore kanıt referansı |  |
| Migration kanıt referansı |  |
| Smoke test kanıt referansı |  |
| Log kontrol kanıt referansı |  |
