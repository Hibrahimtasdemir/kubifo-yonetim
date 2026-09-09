# KUBIFO Production Environment Inventory

Tarih: 9 Eylül 2026
Durum: **DOLDURULUYOR / PRODUCTION GO KANITI DEĞİL**

## 1. Amaç

Bu belge KUBIFO staging ve production altyapısının birbirinden ayrıldığını,
doğru sahiplik altında bulunduğunu ve uygulamanın doğru ortama bağlandığını
secret değerleri kaydetmeden doğrulamak için kullanılır.

Bu aşama salt-okunurdur. Migration uygulanmaz, deployment oluşturulmaz,
Supabase/Vercel ayarı değiştirilmez ve gerçek e-posta gönderilmez.

## 2. Kesin güvenlik kuralları

- Secret değerleri bu belgeye, terminal çıktısına, ekran görüntüsüne, issue'ya
  veya PR açıklamasına yazılmaz.
- `SUPABASE_SECRET_KEY`, `SEPA_ENCRYPTION_KEY`, `VAPID_PRIVATE_KEY` ve
  `RESEND_API_KEY` yalnız **mevcut/eksik** olarak doğrulanır.
- Production environment dosyası Git'e eklenmez ve kalıcı olarak paylaşılmaz.
- Project ref, Vercel project adı, region, plan ve domain envanter bilgisidir;
  API key veya database parolası değildir.
- Production Supabase project ref, bilinen staging ref ile aynı olamaz.
- Production e-posta teslimatı Resend DNS tamamlanana kadar kapalı kalır.

## 3. Şu an doğrulanmış durum

| Kontrol | Sonuç | Kanıt |
| --- | --- | --- |
| Bilinen staging Supabase project ref | `kfiycnrsugidadhvxxty` | Mevcut backup runbook ve doğrulanmış staging backup akışı |
| GitHub Actions kalite kapısı | TAMAM | `Quality Gates`: lint, TypeScript, i18n ve build |
| Production Supabase project ref | ADAY DOĞRULANDI | `hpnleybsjanddoavbrxc`; staging ref'inden farklı, ikinci kişi onayı bekleniyor |
| Production Supabase plan/region | ADAY DOĞRULANDI | Free/Nano; West EU (Ireland), `eu-west-1`; go-live plan kararı bekleniyor |
| Production Vercel project ve domain | BEKLENİYOR | Vercel project settings/domains kaydı |
| Production environment scope | BEKLENİYOR | Değişken adları ve scope kontrolü; değerler kaydedilmez |
| Primary/yedek operasyon sahibi | BEKLENİYOR | Yetkili isimleri ve erişim testi |
| Drive primary/yedek yöneticisi | BEKLENİYOR | Paylaşım ve öğretmen erişim örneklemi |
| Resend production domain | ERTELENDİ | Wix DNS sahibi belirlendikten sonra devam edilecek |

### 3.1 Production Supabase aday baseline'ı

9 Eylül 2026 tarihinde mevcut ilk KUBIFO projesi salt-okunur yöntemlerle
production adayı olarak incelendi. Aday kimliğinin kaydedilmesi production
`GO` kararı, migration onayı veya ücretli plan onayı değildir.

| Kontrol | Sonuç | Kanıt |
| --- | --- | --- |
| Project ref ayrımı | PASS | Production adayı `hpnleybsjanddoavbrxc`; staging `kfiycnrsugidadhvxxty` |
| Migration hattı | PASS | İlk 11 local/remote migration birebir eşleşiyor; remote-only migration yok |
| Migration seviyesi | AÇIK | 79 local migration'ın 11'i uygulanmış, 68'i bekliyor |
| Son uygulanan migration | KAYITLI | `20260728143000` |
| İlk bekleyen migration | KAYITLI | `20260729100000` |
| Son local migration | KAYITLI | `20260907063751` |
| Public tablo envanteri | ADAY BOŞ | 35 tabloda `pg_stat_user_tables.n_live_tup` tahmini 0 |
| Auth envanteri | TEMİZLİK BEKLİYOR | 4 eski Auth kimliği; `user_profiles` tahmini 0 |
| Storage envanteri | BOŞ | `storage.buckets` sorgusu satır döndürmedi |
| Lokal Supabase link'i | KORUNDU | Kontrol öncesi/sonrası staging ref'i `kfiycnrsugidadhvxxty` |

Public tablo değerleri PostgreSQL istatistiğidir ve kesin satır sayısı olarak
yorumlanmaz. Baseline logical backup ve restore doğrulaması tamamlanmadan eski
verinin bulunmadığı varsayılmaz. Dört Auth kimliği staging'deki benzer
hesaplardan proje bazında ayrıdır; backup ve oturum temizliği tamamlanmadan
silinmez.

## 4. Ortam envanteri

Yalnız envanter bilgisi girilir. Secret veya connection string girilmez.

| Alan | Staging | Production | Durum/kanıt |
| --- | --- | --- | --- |
| Supabase project adı | `kubifo-staging` | `Hibrahimtasdemir's Project` (yeniden adlandırma bekliyor) | Dashboard |
| Supabase project ref | `kfiycnrsugidadhvxxty` | `hpnleybsjanddoavbrxc` (production adayı) | Dashboard URL ve CLI migration list |
| Supabase organization | `Kubifo-Yonetim` | `Kubifo-Yonetim` | Dashboard organization |
| Region | Central EU (Frankfurt), `eu-central-1` | West EU (Ireland), `eu-west-1` | Dashboard overview |
| Plan | Free/Nano | Free/Nano production adayı | Ücretli değişiklik yalnız açık yönetim onayıyla |
| Primary owner | BEKLENİYOR | BEKLENİYOR | Erişim testi |
| Backup owner | BEKLENİYOR | BEKLENİYOR | Erişim testi |
| Vercel project adı | `kubifo-yonetim-staging` olarak doğrula | BEKLENİYOR | Project settings |
| Uygulama domain'i | Preview URL | BEKLENİYOR | Domains |
| Auth Site URL | Staging URL olarak doğrula | Production URL olarak doğrula | Supabase Auth URL config |
| Auth redirect URL'leri | Preview/staging | Yalnız beklenen production origin'leri | Supabase Auth URL config |
| Storage bucket envanteri | BEKLENİYOR | 0 bucket (9 Eylül 2026 baseline) | Backup öncesinde yeniden doğrulanır |

## 5. Environment değişkeni kontrolü

Tabloya değer yazılmaz. Yalnız `MEVCUT`, `EKSİK`, `UYGULANMIYOR` ve kontrol
tarihi yazılır.

| Değişken | Preview/Staging | Production | Kural |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | BEKLENİYOR | BEKLENİYOR | Ref'ler farklı olmalı |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | BEKLENİYOR | BEKLENİYOR | Doğru projeye ait olmalı |
| `SUPABASE_SECRET_KEY` | BEKLENİYOR | BEKLENİYOR | Server-only; değer gösterilmez |
| `SEPA_ENCRYPTION_KEY` | BEKLENİYOR | BEKLENİYOR | 32 byte; güvenli yedeği olmalı |
| `KUBIFO_OWNER_EMAIL` | BEKLENİYOR | BEKLENİYOR | Yetkili ve erişilebilir hesap |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Özellik durumuna göre | Özellik durumuna göre | Aynı key pair |
| `VAPID_PRIVATE_KEY` | Özellik durumuna göre | Özellik durumuna göre | Server-only |
| `VAPID_SUBJECT` | Özellik durumuna göre | Özellik durumuna göre | Beklenen iletişim adresi |
| `EMAIL_COMMUNICATION_MODULE_ENABLED` | `false` beklenir | `false` zorunlu | DNS tamamlanana kadar |
| `EMAIL_DELIVERY_MODE` | `disabled` beklenir | `disabled` zorunlu | DNS tamamlanana kadar |
| `RESEND_API_KEY` | Boş olabilir | Boş olabilir | Teslimat kapalıyken zorunlu değil |
| `EMAIL_PRODUCTION_DOMAIN_VERIFIED` | `false` beklenir | `false` zorunlu | DNS tamamlanana kadar |

## 6. Lokal salt-okunur keşif

Script yalnız lokal repository, ignore edilmiş environment dosyası,
`supabase/.temp/project-ref` ve `.vercel/project.json` dosyasını okur. Ağa
bağlanmaz ve hiçbir değeri değiştirmez.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass `
  -File .\scripts\production-environment-inventory.ps1
```

Bu komut eksikleri gösterir ancak production doğrulaması sayılmaz.

Bilinen staging environment için strict kontrol:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass `
  -File .\scripts\production-environment-inventory.ps1 `
  -ExpectedEnvironment staging `
  -ExpectedSupabaseProjectRef "kfiycnrsugidadhvxxty" `
  -ExpectedVercelProjectName "kubifo-yonetim-staging" `
  -EnvironmentFile ".env.local" `
  -Strict
```

Production kimliği kesinleştikten ve güvenli, Git-ignore edilmiş environment
dosyası kontrollü oturumda hazırlandıktan sonra:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass `
  -File .\scripts\production-environment-inventory.ps1 `
  -ExpectedEnvironment production `
  -ExpectedSupabaseProjectRef "<PRODUCTION_PROJECT_REF>" `
  -ExpectedVercelProjectName "<PRODUCTION_VERCEL_PROJECT_NAME>" `
  -EnvironmentFile ".env.production.local" `
  -Strict
```

Production environment dosyası yalnız yetkili kontrol sırasında oluşturulur,
Git-ignore durumu doğrulanır ve iş bittiğinde güvenli biçimde kaldırılır. Dosya
içeriği ekran görüntüsüne veya terminale basılmaz.

## 7. Dashboard üzerinde manuel çift kontrol

İki yetkili aynı oturumda şu alanları karşılaştırır:

1. Supabase Dashboard URL'sindeki project ref ile kayıtlı production ref.
2. Production project adı, organization, region ve plan.
3. Supabase Auth Site URL ve redirect URL listesi.
4. Storage bucket adları ve private/public ayarları.
5. Vercel project adı, production domain ve Git production branch'i.
6. Vercel environment variable adlarının doğru scope'ta bulunması.
7. Public Supabase URL'nin production ref'i göstermesi.
8. Server secret'larının `NEXT_PUBLIC_` prefix'i taşımaması.
9. Resend bayraklarının fail-closed durumda olması.

Değerler karşılaştırılır fakat kanıt ekran görüntüsünde secret değerleri açık
bırakılmaz. Gerekirse değer alanları maskelenir.

## 8. Sahiplik ve erişim kanıtı

| Sistem | Primary sorumlu | Yedek sorumlu | Son erişim testi UTC | Sonuç |
| --- | --- | --- | --- | --- |
| GitHub | BEKLENİYOR | BEKLENİYOR |  |  |
| Vercel | BEKLENİYOR | BEKLENİYOR |  |  |
| Supabase | BEKLENİYOR | BEKLENİYOR |  |  |
| Password/secret manager | BEKLENİYOR | BEKLENİYOR |  |  |
| Google Drive | BEKLENİYOR | BEKLENİYOR |  |  |
| DNS/Wix | BİLİNMİYOR | BEKLENİYOR |  | Resend için bloke |

## 9. Kapının kapanma kriterleri

Production environment kapısı yalnız şu koşulların tamamında kapanır:

- Staging ve production Supabase project ref'leri farklıdır.
- Production planı, region ve iki sahip doğrulanmıştır.
- Vercel production domain ve project eşleşmesi doğrulanmıştır.
- Zorunlu değişkenler Production scope'ta mevcuttur.
- Secret değerler public prefix ile tanımlanmamıştır.
- SEPA key güvenli parola yöneticisinde yedeklenmiştir.
- Auth redirect URL'leri yalnız beklenen origin'leri içerir.
- Storage bucket envanteri kaydedilmiştir.
- Resend bayrakları DNS tamamlanana kadar fail-closed durumdadır.
- Script beklenen production ref ve project adıyla strict modda geçmiştir.
- İki yetkili kontrol zamanı ve kanıt referansı kaydedilmiştir.

Bu kapı kapandıktan sonra sıradaki aşama production backup/restore provasıdır.
