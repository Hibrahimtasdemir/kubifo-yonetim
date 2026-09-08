# KUBIFO Final Production Cutover Audit

Tarih: 8 Eylül 2026  
Audit başlangıç kaynağı: `develop`  
Audit başlangıç commit'i: `84f3a137a3b8eef4dd3e5978d665c11a7d47cc91`

## 1. Sonuç

Uygulama kodu kontrollü production geçişine hazırlanabilecek durumdadır; ancak
bu belge içinde **AÇIK** olarak işaretlenen operasyon kapıları tamamlanmadan
production için `GO` kararı verilmemelidir.

Resend alan adı doğrulamasının Wix DNS nedeniyle beklemesi ana uygulamanın
production geçişini engellemez. Bunun koşulu e-posta modülünün ve teslimatın
production ortamında kapalı kalmasıdır.

Bu audit branch'i production veritabanına migration göndermez, Vercel ayarı
değiştirmez ve gerçek e-posta göndermez.

## 2. Denetlenen güncel kapsam

- Yıl sonu finans raporu ve Excel çıktısı
- Ödeme listesinde sayfa başına 10 kayıt
- Gider makbuzu/belgesi için private Storage arşivi
- Gider detay sayfası belge alanı UI/UX düzeni
- Müfredat haftası Google Drive klasör bağlantıları
- Toplu Drive hafta eşleştirmesi
- Resend e-posta teslimat entegrasyonu ve fail-closed feature flag'leri
- Mevcut rol/yetki modeli, backup/restore ve staging süreci

## 3. Açık production kapıları

| Öncelik | Kapı | Durum | `GO` için gerekli kanıt |
| --- | --- | --- | --- |
| Kritik | Production Supabase ayrımı | AÇIK | Production project ref, plan ve sahiplik kaydı; staging ile farklı URL/ref |
| Kritik | Tam backup ve restore provası | AÇIK | DB dump + Storage export + hash manifest + boş test DB'ye başarılı restore |
| Kritik | Production migration eşitliği | AÇIK | Doğru project ref üzerinde dry-run incelemesi, onaylı push ve migration list eşitliği |
| Yüksek | Production environment değişkenleri | AÇIK | Vercel Production scope kontrolü; hiçbir secret değeri belgeye veya log'a yazılmadan iki kişi doğrulaması |
| Yüksek | Rol bazlı production smoke | AÇIK | Admin, finance, teacher, guardian ve pending test sonuçları |
| Yüksek | Repository merge kontrolü | KISMEN AÇIK | GitHub Actions kalite workflow'u mevcuttur; `develop` için required check/branch protection veya production PR'ında iki kişi tarafından kaydedilmiş manuel kalite onayı gerekir |
| Orta | Drive erişim sahipliği | AÇIK | Drive yöneticisi, yedek yönetici ve öğretmen erişim örneklemi kayıt altına alınmış |
| Ertelenmiş | Resend DNS doğrulaması | BLOKE/ERTELENDİ | DNS yöneticisi belirlendiğinde DKIM/SPF doğrulaması ve yalnız allowlist ile test gönderimi |

GitHub Actions kalite workflow'u PR ve `develop`/`main` push'larında lint,
TypeScript, i18n ve build kontrollerini çalıştırır. Ancak `develop` protected
görünmemektedir. İlk başarılı workflow koşusundan sonra repository planı izin
veriyorsa bu job required check yapılmalıdır. Bu mümkün değilse production
PR'ında workflow ve Vercel sonuçları iki kişi tarafından manuel kanıt olarak
kaydedilmelidir; doğrudan push'ın kalite kapısını atlayabileceği unutulmamalıdır.

## 4. Environment matrisi

Secret değerlerini terminal çıktısına, ekran görüntüsüne, issue/PR metnine
veya bu belgeye yazmayın.

Staging/production kimliği, sahiplik ve environment scope kanıtları
`docs/PRODUCTION_ENVIRONMENT_INVENTORY.md` içinde takip edilir.
`scripts/production-environment-inventory.ps1` lokal değerleri yazdırmadan ve
remote servislere bağlanmadan tutarlılık kontrolü sağlar.

| Değişken | Preview/Staging | Production | Kural |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Staging URL | Production URL | Ortamlar farklı olmalı |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Staging key | Production key | Public key olsa da doğru projeye ait olmalı |
| `SUPABASE_SECRET_KEY` | Staging secret | Production secret | Yalnız server-side |
| `SEPA_ENCRYPTION_KEY` | Kontrollü staging key | Yedeklenmiş production key | 32 byte; plansız rotasyon yapılmaz |
| `KUBIFO_OWNER_EMAIL` | Staging sahibi | Production sahibi | Yetkili ve erişilebilir hesap |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Özellik açıksa | Özellik açıksa | Private key ile aynı çifte ait olmalı |
| `VAPID_PRIVATE_KEY` | Özellik açıksa | Özellik açıksa | Yalnız server-side |
| `VAPID_SUBJECT` | Beklenen iletişim adresi | Beklenen iletişim adresi | Örn. `mailto:info@kubifo.de` |

Resend tamamlanana kadar Production scope'ta beklenen güvenli durum:

```text
EMAIL_COMMUNICATION_MODULE_ENABLED=false
EMAIL_DELIVERY_MODE=disabled
EMAIL_PRODUCTION_DOMAIN_VERIFIED=false
```

Bu durumda `RESEND_API_KEY` boş bırakılabilir. Üç bayraktan herhangi biri
değiştirilmeden önce `docs/email-delivery-resend.md` akışı tamamlanmalıdır.

## 5. Supabase migration kapısı

### 5.1 Güvenlik bulgusu

`expense_documents` tablosu RLS etkin, `public`, `anon` ve `authenticated`
rollerinden erişimi kaldırılmış, yalnız `service_role` için yetkilidir.
`expense-receipts` bucket'ı private olarak oluşturulur. Drive bağlantıları ise
aynı server-side erişim modelini kullanan mevcut `curriculum_weeks` tablosuna
eklenmiştir.

Production push öncesinde bu özellikler ayrıca gerçek rol ve doğrudan URL
testleriyle doğrulanmalıdır; migration dosyasını okumak tek başına yeterli
kanıt değildir.

### 5.2 Son migration etkileri

| Migration | Etki | Cutover kontrolü |
| --- | --- | --- |
| `20260906132113_create_expense_receipt_archive.sql` | `expense_documents` tablosu ve private `expense-receipts` bucket'ı | PDF/JPG/PNG yükle-aç-indir-sil; 4 MB sınırı; finance/admin erişimi; Storage backup |
| `20260907063751_add_curriculum_week_drive_links.sql` | Haftalara canonical Drive klasör URL/ID ve audit metadata alanları | Admin tekli/toplu eşleştirme; teacher yalnız bağlı klasörü açabilme; geçersiz link reddi |

### 5.3 Production öncesi salt-okunur kontrol

Önce repository preflight'ını production yazma yapmadan çalıştırın:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\production-cutover-preflight.ps1 -RequireDevelopSync
```

Supabase dry-run için önce CLI yardımını ve bağlı proje kimliğini doğrulayın:

```powershell
npx.cmd --yes supabase@2.116.0 db push --help
Get-Content .\supabase\.temp\project-ref
```

Ardından yalnız beklenen production project ref ile:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\production-cutover-preflight.ps1 -SkipInstall -SkipBuild -RunSupabaseDryRun -ExpectedSupabaseProjectRef "<PRODUCTION_PROJECT_REF>"
```

Dry-run yalnız beklenen migration'ları gösteriyorsa ve backup/restore kapısı
kapanmışsa, gerçek `db push` ayrı bir insan onayıyla çalıştırılır. Production
üzerinde `db reset`, kontrolsüz `DROP`, `TRUNCATE` veya kör `seed` çalıştırılmaz.

## 6. Önerilen cutover sırası

1. Değişiklik dondurma zamanını ve sorumluları ilan edin.
2. `develop` ile `origin/develop` eşitliğini ve temiz çalışma alanını doğrulayın.
3. Preflight script'ini `-RequireDevelopSync` ile çalıştırın.
4. Production Supabase project ref ve planını iki kişi doğrulasın.
5. Logical database backup, Storage export, hash manifest ve restore provasını tamamlayın.
6. Production environment değişkenlerini Vercel Production scope'ta iki kişi kontrol etsin.
7. Production Supabase üzerinde migration dry-run yapın ve çıktıyı inceleyin.
8. Onaydan sonra migration'ları uygulayın; migration history eşitliğini doğrulayın.
9. Vercel production deployment'ını oluşturun veya onaylı deployment'ı promote edin.
10. Aşağıdaki rol ve özellik smoke testlerini çalıştırın.
11. Vercel Function ve Supabase loglarında kritik hata bulunmadığını doğrulayın.
12. Kanıt tablosunu doldurun ve `GO`/`NO-GO` kararını isim ve UTC zamanıyla kaydedin.

## 7. Zorunlu smoke test matrisi

| Rol | Olumlu test | Olumsuz/doğrudan URL testi |
| --- | --- | --- |
| Admin | Tüm yönetim, gider belgeleri, Drive eşleştirme, kullanıcı/audit | Yetkisiz veya silinmiş kayıtta güvenli hata |
| Finance | Ödeme, gider, belge, kasa/banka, yıl sonu raporu ve Excel | Müfredat, yoklama, sistem ve admin URL'leri reddedilir |
| Teacher | Atanmış sınıf, öğrenci, yoklama, haftanın bağlı Drive klasörü | Başka sınıf, finans, gider belgesi ve yönetim URL'leri reddedilir |
| Guardian | Kendi aile kapsamı ve izinli bildirim/takvim | Başka aile, eğitim yönetimi ve finans URL'leri reddedilir |
| Pending | Giriş sonrası bekleme/engelli deneyim | Tüm korumalı modüller reddedilir |

Son özellik regresyonları:

- Ödemelerde ilk sayfa 10 kayıt gösterir; filtre/arama sırasında sayfalama doğru kalır.
- 1 ve 2 yıllık yıl sonu rapor toplamları ekran, yazdırma ve Excel'de eşleşir.
- İptal ödeme ve giderler rapor toplamından çıkarılır.
- Gider belgesi yalnız PDF/JPG/PNG ve en fazla 4 MB kabul eder.
- Private gider belgesi yalnız admin/finance tarafından açılır, indirilir ve silinir.
- Gider belgesi yüklendikten sonra Storage backup envanterinde görünür.
- Drive tekli ve toplu eşleştirme doğru haftayı açar; KUBIFO Drive iznini değiştirmez.
- Drive erişimi olmayan öğretmen Google tarafında güvenli biçimde erişim isteği/ret sonucu görür; uygulama yetki atlamaz.
- Resend kapalıyken gerçek provider isteği ve e-posta teslimatı oluşmaz.
- TR/DE, mobil görünüm, toast mesajları, giriş/çıkış ve kritik console/server logları kontrol edilir.

## 8. Rollback kuralları

Uygulama rollback'i için son bilinen iyi Vercel deployment'ına dönün ve hedefli
smoke test yapın. Migration uygulanmışsa eski uygulama sürümünün yeni şemayla
uyumlu olduğu doğrulanmadan yalnız uygulamayı geri almak güvenli sayılmaz.

Database migration'ını production'da otomatik tersine çevirmeyin. Veri kaybı
riski varsa trafiği durdurun, kanıtları koruyun ve `docs/BACKUP_RESTORE.md`
prosedürüne göre test edilmiş restore veya gözden geçirilmiş düzeltici migration
kullanın.

## 9. Go-live kanıt kaydı

| Kanıt | Sonuç | Sorumlu | UTC zaman | Referans |
| --- | --- | --- | --- | --- |
| Develop eşitliği ve temiz çalışma alanı | BEKLENİYOR |  |  |  |
| Lint | BEKLENİYOR |  |  |  |
| TypeScript `--noEmit` | BEKLENİYOR |  |  |  |
| Production build | BEKLENİYOR |  |  |  |
| i18n audit'leri | BEKLENİYOR |  |  |  |
| Production environment çift kontrolü | BEKLENİYOR |  |  |  |
| Tam backup + restore provası | BEKLENİYOR |  |  |  |
| Migration dry-run incelemesi | BEKLENİYOR |  |  |  |
| Migration history eşitliği | BEKLENİYOR |  |  |  |
| Vercel production deployment | BEKLENİYOR |  |  |  |
| Rol bazlı smoke matrisi | BEKLENİYOR |  |  |  |
| Log kontrolü | BEKLENİYOR |  |  |  |
| Rollback sorumlusu ve deployment ref | BEKLENİYOR |  |  |  |

## 10. GO / NO-GO kararı

`GO` yalnız şu koşulların tamamında verilir:

- Kritik ve yüksek öncelikli açık kapılar kapatılmıştır.
- Backup dosyaları değil, restore sonucu doğrulanmıştır.
- Production ile staging Supabase/Vercel değerleri karışmamıştır.
- Migration listesi eşittir ve kritik log hatası yoktur.
- Admin dışındaki gerçek rollerle yetki smoke testi geçmiştir.
- Rollback sorumlusu ve son iyi deployment referansı bellidir.
- Resend henüz hazır değilse üç güvenlik bayrağı kapalıdır.

Bunlardan biri eksikse karar `NO-GO` veya planlı ertelemedir.
