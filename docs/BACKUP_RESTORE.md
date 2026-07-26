KUBIFO Yönetim — Backup ve Restore Rehberi

Amaç

Bu belge Supabase veritabanının release öncesi yedeklenmesi ve gerektiğinde kontrollü biçimde geri yüklenmesi için temel prosedürü tanımlar.

Güvenlik Kuralları

Backup dosyaları Git’e eklenmez.

Veritabanı bağlantı adresi, parola ve anahtarlar dokümana yazılmaz.

Backup dosyaları şifreli ve erişimi kontrollü bir konumda saklanır.

Restore işlemi önce yeni veya boş bir test projesinde denenir.

Production üzerine doğrudan restore son çare olarak uygulanır.

Restore sırasında uygulama kullanıma kapatılır ve bakım penceresi duyurulur.

Storage dosyaları kullanılıyorsa veritabanı backup’ının yalnızca metadata içerdiği dikkate alınır.

1. Backup Klasörü Oluşturma

PowerShell:

$Date = Get-Date -Format "yyyyMMdd-HHmm"
$BackupDir = "backups\$Date"
New-Item -ItemType Directory -Force -Path $BackupDir

backups/ klasörü .gitignore içinde bulunmalıdır:

backups/
*.backup

2. Kaynak Supabase Projesine Bağlanma

npx supabase login
npx supabase link --project-ref <PROJECT_REF>

Bağlantıyı doğrula:

npx supabase migration list

3. Mantıksal Backup Alma

Supabase Dashboard içindeki Connect bölümünden alınan bağlantı adresini geçici ortam değişkeni olarak tanımla:

$env:SOURCE_DB_URL = "<DATABASE_CONNECTION_STRING>"

Roller:

npx supabase db dump `
  --db-url $env:SOURCE_DB_URL `
  -f "$BackupDir\roles.sql" `
  --role-only

Şema:

npx supabase db dump `
  --db-url $env:SOURCE_DB_URL `
  -f "$BackupDir\schema.sql"

Veriler:

npx supabase db dump `
  --db-url $env:SOURCE_DB_URL `
  -f "$BackupDir\data.sql" `
  --use-copy `
  --data-only `
  -x "storage.buckets_vectors" `
  -x "storage.vector_indexes"

Migration geçmişi:

npx supabase db dump `
  --db-url $env:SOURCE_DB_URL `
  -f "$BackupDir\migration-history-schema.sql" `
  --schema supabase_migrations

npx supabase db dump `
  --db-url $env:SOURCE_DB_URL `
  -f "$BackupDir\migration-history-data.sql" `
  --use-copy `
  --data-only `
  --schema supabase_migrations

4. Backup Doğrulama

Get-ChildItem $BackupDir
Get-FileHash "$BackupDir\roles.sql" -Algorithm SHA256
Get-FileHash "$BackupDir\schema.sql" -Algorithm SHA256
Get-FileHash "$BackupDir\data.sql" -Algorithm SHA256

Kontrol:

Dosyalar boş değil

schema.sql tablo ve fonksiyonları içeriyor

data.sql beklenen COPY bölümlerini içeriyor

Backup tarihi ve kaynak ortam kaydedildi

SHA-256 değerleri ayrı bir release notuna kaydedildi

Backup klasörü Git tarafından izlenmiyor

git status --short

5. Restore Öncesi Hazırlık

Yeni veya boş bir Supabase projesi oluştur.

Gerekli extension’ları hedef projede etkinleştir.

Hedef veritabanı bağlantı adresini al.

Uygulamanın hedef veritabanına bağlı olmadığını doğrula.

Restore sırasında hedef projede kullanıcı işlemi yapılmadığından emin ol.

$env:TARGET_DB_URL = "<TARGET_DATABASE_CONNECTION_STRING>"

6. Yeni Projeye Restore

PostgreSQL psql aracı kurulu olmalıdır.

PowerShell:

psql `
  --single-transaction `
  --variable ON_ERROR_STOP=1 `
  --file "$BackupDir\roles.sql" `
  --file "$BackupDir\schema.sql" `
  --command "SET session_replication_role = replica" `
  --file "$BackupDir\data.sql" `
  --dbname $env:TARGET_DB_URL

Migration geçmişini geri yüklemek gerekiyorsa:

psql `
  --single-transaction `
  --variable ON_ERROR_STOP=1 `
  --file "$BackupDir\migration-history-schema.sql" `
  --file "$BackupDir\migration-history-data.sql" `
  --dbname $env:TARGET_DB_URL

7. Restore Sonrası Kontroller

Tablolar mevcut

Migration geçmişi mevcut

Auth kullanıcıları ve user_profiles ilişkileri kontrol edildi

Aktif öğrenci sayısı kaynakla eşleşiyor

Aktif sınıf sayısı kaynakla eşleşiyor

Ödeme ve gider toplamları kaynakla eşleşiyor

Kasa ve banka bakiyeleri kaynakla eşleşiyor

Öğretmen sınıf atamaları mevcut

Yoklama kayıtları mevcut

SEPA mandat kayıtları mevcut

Uygulama yeni hedef üzerinde açılıyor

Admin, finance ve teacher girişleri test edildi

8. Uygulama Ortam Değişkenleri

Restore sonrası yeni Supabase projesine ait değerler hedef Vercel ortamına girilir:

NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
SUPABASE_SECRET_KEY
KUBIFO_OWNER_EMAIL
SEPA_ENCRYPTION_KEY

SEPA_ENCRYPTION_KEY değiştirilirse daha önce şifrelenen IBAN verileri çözülemez. Restore edilen ortamda kaynak veriler okunacaksa aynı güvenli anahtar kullanılmalıdır.

Ortam değişkeni değişiklikleri mevcut deployment’a geriye dönük uygulanmaz. Yeni deployment oluşturulmalıdır.

9. Acil Rollback Prosedürü

Uygulama release’i hatalı ancak migration geri döndürülebilir durumdaysa:

Vercel’de son çalışan deployment’ı yeniden production’a al.

Yeni veri yazımını durdur.

Hata migration kaynaklıysa önce veri kaybı riskini değerlendir.

Otomatik ve kontrolsüz DROP, TRUNCATE veya remote db reset çalıştırma.

Gerekirse backup’ı yeni Supabase projesine restore et.

Uygulama ortam değişkenlerini restore edilen projeye yönlendir.

Admin, finance ve teacher smoke testini tamamla.

Olay ve yapılan işlemleri release kayıtlarına ekle.

10. Kesinlikle Çalıştırılmaması Gereken Komutlar

Production üzerinde açık ve onaylı bir kurtarma planı olmadan:

npx supabase db reset --linked

veya kontrolsüz veri silme SQL’leri çalıştırılmaz.