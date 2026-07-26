KUBIFO Yönetim v0.2.0 — Release Kontrol Listesi

Release Hedefi

Sürüm: v0.2.0

Release adı: KUBIFO Yönetim v0.2.0 — Staging Accepted

Kaynak branch: develop

Hazırlık branch’i: chore/release-readiness-v0.2.0

Production hedefi: Ayrı production Vercel ve Supabase ortamı hazırlandıktan sonra

1. Branch ve Çalışma Alanı

git branch --show-current
git status --short
git diff --check

Aktif branch chore/release-readiness-v0.2.0

Beklenmeyen dosya değişikliği yok

Gizli anahtar veya .env dosyası stage edilmemiş

git diff --check temiz

2. Sürüm Numarası

Proje kökünde:

npm version 0.2.0 --no-git-tag-version

Bu komut package.json ve varsa package-lock.json sürümünü birlikte günceller.

package.json sürümü 0.2.0

package-lock.json sürümü 0.2.0

Bu aşamada Git tag oluşturulmadı

3. Kod Kalitesi

npm ci
npm run lint
npm run build
git diff --check

npm ci başarılı

Lint hatası yok

Production build başarılı

TypeScript hatası yok

Kritik build uyarısı yok

Çalışma alanında beklenmeyen üretilmiş dosya yok

4. Veritabanı ve Migration Kontrolü

npx supabase migration list

Local migration listesi beklenen sırada

Staging migration listesi local ile uyumlu

Bekleyen migration yok

Migration dosyaları sonradan değiştirilmemiş

Production project ref henüz source code içine yazılmamış

user_profiles veya diğer kritik tablolar üzerinde kontrolsüz truncate bulunmuyor

Yeni migration varsa önce:

npx supabase db push --dry-run

Dry-run yalnızca beklenen migration’ları gösteriyor

Backup alındıktan sonra db push uygulanıyor

5. Ortam Değişkenleri

Her ortamda ayrı değer kullanılmalıdır:

NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
SUPABASE_SECRET_KEY
KUBIFO_OWNER_EMAIL
SEPA_ENCRYPTION_KEY

Development değerleri yalnızca development Supabase’e bağlı

Staging değerleri yalnızca staging Supabase’e bağlı

Production değerleri yalnızca production Supabase’e bağlı

SUPABASE_SECRET_KEY client tarafına gönderilmiyor

SEPA_ENCRYPTION_KEY tüm server runtime’larında tanımlı

Anahtarlar Git geçmişinde bulunmuyor

Ortam değişkeni değişikliğinden sonra yeni deployment oluşturuldu

6. Veri Güvenliği

Staging’de gerçek IBAN kullanılmıyor

Staging’de gerçek öğrenci veya veli iletişim verisi bulunmuyor

Test verileri açık biçimde demo/test olarak ayırt ediliyor

Production öncesi veritabanı backup’ı alındı

Backup dosyaları Git’e eklenmedi

Backup dosyaları erişimi kontrollü bir konumda saklanıyor

Admin hesabında güçlü parola ve MFA etkin

Supabase ve Vercel ekip erişimleri gözden geçirildi

7. Son Staging Smoke Test

Admin

Giriş ve çıkış

Dashboard

Öğrenci listesi ve detay

Sınıf listesi ve detay

Genel yoklama havuzu

Ödeme, gider, kasa/banka ve finans raporu

Kullanıcı ve işlem geçmişi

Finance

Giriş ve çıkış

Ödeme oluşturma

Gider oluşturma ve düzenleme

Kasa & Banka

Finans Raporları ve Excel

Admin sayfalarının engellenmesi

Yoklama sayfalarının engellenmesi

Teacher

Sınıflarım

Öğrenciler

Yoklama özeti

Kendi sınıfında yoklama oluşturma ve güncelleme

Başka sınıfa doğrudan URL erişiminin engellenmesi

Finans ve veli bilgilerinin görünmemesi

Genel

Türkçe / Almanca dil değişimi

Mobil menü

375 px ve 768 px görünüm

Kritik console hatası yok

Kritik 500 hatası yok

8. Commit ve Pull Request

git add docs package.json package-lock.json
git status --short
git commit -m "chore: prepare v0.2.0 release readiness"
git push -u origin chore/release-readiness-v0.2.0

PR:

Base: develop
Compare: chore/release-readiness-v0.2.0

PR başlığı:

chore: prepare v0.2.0 release readiness

PR açıklamasında dokümantasyon ve sürüm değişikliği listelendi

Vercel preview başarılı

GitHub kontrolleri başarılı

Review tamamlandı

Squash and merge ile develop branch’ine birleştirildi

9. Staging Release Tag

Merge sonrası:

git switch develop
git pull --ff-only origin develop
git tag -a v0.2.0 -m "KUBIFO Yönetim v0.2.0 - Staging Accepted"
git push origin v0.2.0

Tag doğru commit üzerinde

GitHub Release oluşturuldu

RELEASE_NOTES_V0.2.0.md release açıklamasında kullanıldı

Staging deployment Ready

Staging final smoke PASS

10. Rollback Kararı

Aşağıdakilerden biri varsa release durdurulur:

Yetkisiz kullanıcı hassas veriye erişebiliyorsa

Finans toplamları veya bakiyeler yanlışsa

Migration yarım uygulanmışsa

SEPA şifreleme anahtarı eksik veya değişmişse

Öğrenci, ödeme ya da gider işlemi veri kaybına yol açıyorsa

Login veya logout akışı çalışmıyorsa

Production backup doğrulanmamışsa

Rollback adımları docs/BACKUP_RESTORE.md içinde tanımlanmıştır.