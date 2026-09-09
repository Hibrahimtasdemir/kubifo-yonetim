KUBIFO Yönetim — Backup ve Restore Rehberi

Amaç ve kapsam

Bu belge KUBIFO Supabase veritabanı ve Storage dosyalarının release öncesinde
yedeklenmesi, backup paketinin doğrulanması ve gerektiğinde kontrollü biçimde
geri yüklenmesi için temel prosedürü tanımlar.

Tam bir KUBIFO backup seti aşağıdaki parçalardan oluşur:

Logical database dump'ları

Supabase migration geçmişi

Storage bucket envanteri ve gerçek obje dosyaları

Bütünlük manifestleri

Dosya adları da gizlenen şifreli arşiv

Lokal clean-restore test kaydı

Yalnızca database dump alınması tam sistem backup'ı sayılmaz.

Güvenlik kuralları

Backup dosyaları Git'e eklenmez.

Connection string, parola, secret key ve encryption key dokümana, script'e,
commit mesajına veya release notuna yazılmaz.

Connection string yalnızca geçici ortam değişkeni olarak kullanılır.

Backup çıktısı başlangıçta plaintext'tir; kalıcı veya senkronize bir klasörde
bırakılmaz.

Tam paket güçlü ve benzersiz bir parola ile şifrelenir; parola ayrı bir parola
yöneticisinde saklanır.

Restore önce lokal, boş ve geçici bir test veritabanında denenir.

Ücretli Supabase projesi yalnızca açık maliyet onayından sonra oluşturulur.

Production restore son çaredir ve bakım penceresi gerektirir.

SEPA_ENCRYPTION_KEY kaybedilirse şifrelenmiş IBAN verileri geri açılamaz.

Production üzerinde otomatik db reset, kontrolsüz DROP veya TRUNCATE
çalıştırılmaz.

Sabit araç sürümleri

KUBIFO backup akışı şu Supabase CLI sürümüyle doğrulanmıştır:

2.116.0

Windows üzerinde komutlar şu kalıpla çalıştırılır:

npx.cmd --yes supabase@2.116.0 <COMMAND>

Gereksinimler:

Node.js ve npx.cmd

Git

Çalışır durumda Docker Desktop

Restore için PostgreSQL psql

Şifreli arşiv için 7-Zip

1. Git-ignore kontrolü

Repository kökündeki .gitignore en az şu kuralları içermelidir:

.env*
!.env.example
/backups/
*.backup
*.dump
*.dump.gz
supabase/.temp/
supabase/.branches/

Backup klasörünün ignore edildiğini doğrula:

git check-ignore -q --no-index -- "backups/.kubifo-backup-ignore-probe"

if ($LASTEXITCODE -ne 0) {
  throw "backups klasörü Git tarafından ignore edilmiyor."
}

2. Kaynak bağlantıyı geçici olarak tanımlama

Supabase Dashboard içindeki Connect bölümünden Session Pooler veya direct
connection string alınır. Parola URL içinde kullanılacaksa özel karakterler
percent-encode edilmiş olmalıdır.

$env:SOURCE_DB_URL = "<DATABASE_CONNECTION_STRING>"

Connection string'i ekrana yazdırma, terminal çıktısına kopyalama veya commit
etme.

Staging ProjectRef:

kfiycnrsugidadhvxxty

3. Logical database backup

Repository kökünde çalıştır:

powershell -NoProfile -ExecutionPolicy Bypass `
  -File ".\scripts\backup-supabase.ps1" `
  -Environment staging `
  -ProjectRef "kfiycnrsugidadhvxxty"

Production adayı baseline backup

9 Eylül 2026 tarihinde doğrulanan mevcut production adayı:

Project ref: hpnleybsjanddoavbrxc

Project adı: Hibrahimtasdemir's Project (yeniden adlandırma bekliyor)

Region/plan: West EU (Ireland), eu-west-1, Free/Nano

Migration baseline: 79 local, 11 remote, 68 bekleyen; remote-only migration yok

Veri baseline: 35 public tabloda istatistiksel satır tahmini 0, 4 eski Auth
kimliği ve 0 Storage bucket

Bu aday üzerinde herhangi bir migration veya kullanıcı temizliği yapılmadan
önce Connect ekranından yalnız bu project ref'e ait connection string geçici
ortam değişkenine atanır. Değer ekrana yazdırılmaz:

$env:SOURCE_DB_URL = "<PRODUCTION_CANDIDATE_DATABASE_CONNECTION_STRING>"

Ardından koruyucu, salt-okunur logical baseline backup çalıştırılır:

powershell -NoProfile -ExecutionPolicy Bypass `
  -File ".\scripts\backup-supabase.ps1" `
  -Environment production `
  -ProjectRef "hpnleybsjanddoavbrxc" `
  -AllowProduction

-Environment production ve -AllowProduction yalnız bu backup çalıştırmasına
açık onay verir; migration, reset, repair veya kullanıcı silme yetkisi vermez.
Script URL host/user bilgisinin verilen project ref ile eşleşmediğini görürse
backup başlamadan durur.

Backup tamamlandıktan sonra connection string parent PowerShell oturumundan
kaldırılır:

Remove-Item Env:SOURCE_DB_URL -ErrorAction SilentlyContinue

Bu baseline backup tek başına production backup/restore kapısını kapatmaz.
Supabase CLI dump'ının managed Auth kayıtlarını içerdiği varsayılmaz. Dört eski
Auth kimliği ayrıca envanterlenir; silme öncesinde oturum temizliği planlanır.
Storage bucket sorgusu baseline'da boş olsa da migration öncesinde tekrar
çalıştırılır. Backup hash doğrulaması ve boş lokal hedefe restore geçmeden
gerçek migration push yapılmaz.

Script şu kontrolleri backup başlamadan yapar:

Supabase CLI sürümü tam olarak 2.116.0

Docker Engine çalışıyor

ProjectRef ve connection string aynı projeye ait

Staging etiketi doğru KUBIFO staging projesini gösteriyor

Output yolu repository içinde ve Git tarafından ignore ediliyor

Production için açıkça -AllowProduction verilmiş

Script şu dosyaları üretir:

roles.sql
schema.sql
data.sql
migration-history-schema.sql
migration-history-data.sql
backup-metadata.json
STORAGE_BACKUP_REQUIRED.txt
DATABASE_BACKUP_COMPLETE.txt
SHA256SUMS.txt

Beklenen final mesajı:

KUBIFO DATABASE LOGICAL BACKUP: PASSED

Bu mesaj yalnızca database bölümünün tamamlandığını gösterir.

İşlem bittiğinde parent PowerShell oturumundaki connection string'i temizle:

Remove-Item Env:SOURCE_DB_URL -ErrorAction SilentlyContinue

4. Logical dump içeriğini doğrulama

$BackupDir = "<BACKUP_DIRECTORY>"

Get-ChildItem -LiteralPath $BackupDir
Get-Content -LiteralPath "$BackupDir\SHA256SUMS.txt"

Kontrol listesi:

Tüm dosyalar mevcut ve boş değil

schema.sql tablo, fonksiyon veya view tanımları içeriyor

data.sql beklenen COPY bölümlerini içeriyor

Migration history dump'ları boş değil

Metadata doğru environment, ProjectRef, CLI sürümü ve Git commit'i içeriyor

database_url_recorded değeri false

SHA-256 manifestindeki tüm kayıtlar yeniden hesaplanarak doğrulandı

Backup klasörü Git tarafından izlenmiyor

Supabase CLI, pg_dump üzerinde Supabase'e özgü filtreleme uygular. Managed
auth, storage ve extension şemalarının kapsamı CLI sürümüne göre ayrıca
doğrulanmalıdır. Auth kullanıcılarının veya Storage metadata'sının bulunduğu
varsayılmaz; dump içeriği ve restore sonucu kontrol edilir.

5. Storage dosyalarının ayrı backup'ı

Database backup, Supabase Storage içinde saklanan gerçek obje byte'larını tam
sistem backup'ına dönüştürmez. Storage ayrıca export edilmelidir.

Her kullanılan bucket için:

Bucket adı ve private/public durumu kaydedilir.

Kaynak obje sayısı ve toplam byte değeri alınır.

Gerçek obje dosyaları storage/<bucket-name>/ altına export edilir.

Export edilen dosya sayısı ve toplam byte değeri kaynakla karşılaştırılır.

Her obje için SHA-256 hesaplanır.

STORAGE_SHA256SUMS.txt ve storage-inventory.json oluşturulur.

Kontrol listesi:

Tüm kullanılan bucket'lar envanterde

Kaynak ve export obje sayıları eşit

Kaynak ve export toplam byte değerleri eşit

Her dosyanın hash değeri kayıtlı

Storage export Git dışında

Database ve Storage aynı backup timestamp/release kaydına bağlı

6. Ana manifest ve tamamlama kaydı

Storage export doğrulandıktan sonra tüm paketi kapsayan ana manifest oluştur:

$BackupDir = (Resolve-Path "<BACKUP_DIRECTORY>").Path
$CompleteManifest = Join-Path $BackupDir "COMPLETE_SHA256SUMS.txt"

$Files = @(
  Get-ChildItem `
    -LiteralPath $BackupDir `
    -File `
    -Recurse |
    Where-Object {
      $_.FullName -ne $CompleteManifest
    } |
    Sort-Object FullName
)

$Lines = foreach ($File in $Files) {
  $Hash = (
    Get-FileHash `
      -LiteralPath $File.FullName `
      -Algorithm SHA256
  ).Hash.ToLowerInvariant()

  $RelativeName = $File.FullName.Substring(
    $BackupDir.Length
  ).TrimStart("\", "/") -replace "\\", "/"

  "$Hash  $RelativeName"
}

$Lines |
  Set-Content `
    -LiteralPath $CompleteManifest `
    -Encoding ascii

Ana manifest oluşturulduktan sonra dosya sayısı, database manifesti, Storage
manifesti ve restore test sonucu release kaydına yazılır.

7. Lokal clean-restore testi

Ücretli bir proje oluşturmadan önce backup lokal, boş ve geçici bir PostgreSQL
veya Supabase instance'ına restore edilir.

Güvenlik kuralları:

Hedef port ve container adı açıkça doğrulanır.

Hedef database boş olmalıdır.

Staging ve production connection string'leri restore komutunda kullanılmaz.

Restore tek transaction ve ON_ERROR_STOP=1 ile çalışır.

Hata durumunda hedef test database'i güvenli backup kabul edilmez.

Temel restore sırası:

$env:TARGET_DB_URL = "<LOCAL_EMPTY_DATABASE_CONNECTION_STRING>"

psql `
  --single-transaction `
  --variable ON_ERROR_STOP=1 `
  --file "$BackupDir\roles.sql" `
  --file "$BackupDir\schema.sql" `
  --command "SET session_replication_role = replica" `
  --file "$BackupDir\data.sql" `
  --dbname $env:TARGET_DB_URL

Migration geçmişi gerekiyorsa:

psql `
  --single-transaction `
  --variable ON_ERROR_STOP=1 `
  --file "$BackupDir\migration-history-schema.sql" `
  --file "$BackupDir\migration-history-data.sql" `
  --dbname $env:TARGET_DB_URL

Restore sonrasında en az şu kontroller yapılır:

Beklenen tablo sayısı

Migration kayıt sayısı ve son migration versiyonu

Kaynak ve hedef kritik tablo satır sayıları

Aktif öğrenci ve sınıf sayıları

Ödeme ve gider toplamları

Kasa ve banka bakiyeleri

Öğretmen sınıf atamaları

Yoklama kayıtları

SEPA mandat kayıtları

Auth kullanıcıları mevcutsa kullanıcı/profile ilişkileri

Storage metadata mevcutsa export edilen gerçek objelerle tutarlılık

Gerekli extension'lar

Test bittikten sonra:

Remove-Item Env:TARGET_DB_URL -ErrorAction SilentlyContinue

8. Şifreli arşiv oluşturma ve test etme

Bu aşama yalnızca database, Storage, ana manifest ve lokal restore testi
başarıyla tamamlandıktan sonra çalıştırılır.

Parola:

En az 24 karakter olmalı

Benzersiz olmalı

Parola yöneticisinde saklanmalı

Arşivle aynı konumda tutulmamalı

Terminal komutuna açık metin olarak yazılmamalı

$SevenZipPath = "C:\Program Files\7-Zip\7z.exe"
$BackupDir = (Resolve-Path "<BACKUP_DIRECTORY>").Path
$BackupParent = Split-Path -Parent $BackupDir
$BackupFolderName = Split-Path -Leaf $BackupDir
$ArchivePath = Join-Path $BackupParent "$BackupFolderName.7z"

if (Test-Path -LiteralPath $ArchivePath) {
  throw "Arşiv zaten mevcut; üzerine yazılmadı."
}

Push-Location $BackupParent

try {
  & $SevenZipPath `
    a `
    -t7z `
    -mx=9 `
    -mhe=on `
    -p `
    -y `
    $ArchivePath `
    $BackupFolderName

  if ($LASTEXITCODE -ne 0) {
    throw "Şifreli arşiv oluşturulamadı."
  }
}
finally {
  Pop-Location
}

# Test komutunda bilerek -p kullanılmaz.
# Böylece 7-Zip parolayı interaktif olarak tekrar sorar.
& $SevenZipPath t $ArchivePath

if ($LASTEXITCODE -ne 0) {
  throw "Arşiv parola veya bütünlük testinden geçemedi."
}

$ArchiveItem = Get-Item -LiteralPath $ArchivePath
$ArchiveHash = (
  Get-FileHash `
    -LiteralPath $ArchivePath `
    -Algorithm SHA256
).Hash.ToLowerInvariant()

$ArchiveHashPath = "$ArchivePath.sha256.txt"

"$ArchiveHash  $($ArchiveItem.Name)" |
  Set-Content `
    -LiteralPath $ArchiveHashPath `
    -Encoding ascii

Beklenen 7-Zip çıktısı:

Method = ... 7zAES
Everything is Ok

-mhe=on, dosya adlarını da şifreler. Parola girilirken karakter veya yıldız
görünmemesi normaldir.

Parola panoya kopyalandıysa işlem sonrası panoyu ez:

Set-Clipboard -Value "KUBIFO_BACKUP_PASSWORD_CLEARED"

9. İkinci kopya ve plaintext temizliği

Şu iki dosya birlikte korunur:

<backup-name>.7z
<backup-name>.7z.sha256.txt

En az bir ikinci kopya harici disk veya erişimi kontrollü güvenilir bir konuma
alınır. Kopyalama sonrasında SHA-256 yeniden hesaplanır ve eşitlik doğrulanır.

Plaintext backup klasörü yalnızca şu koşulların tamamı sağlandıktan sonra
silinebilir:

Lokal clean-restore testi geçti

Storage export doğrulandı

Ana manifest doğrulandı

Şifreli arşiv parola ile açıldı

Arşiv SHA-256 değeri kaydedildi

En az iki şifreli kopya doğrulandı

Arşiv parolası parola yöneticisinde mevcut

Silme hedefi tam yol ile ayrıca doğrulanmadan recursive silme yapılmaz.

10. Yeni Supabase projesine restore

Bu aşama yalnızca proje ve maliyet açıkça onaylandıktan sonra uygulanır.

Ön koşullar:

Yeni proje doğru organizasyonda

Region ve plan onaylı

Gerekli extension'lar etkin

Hedef proje boş ve uygulama henüz hedefe bağlı değil

Maintenance/cutover planı hazır

Staging backup ve lokal restore testi güncel

Hedef bağlantı:

$env:TARGET_DB_URL = "<TARGET_DATABASE_CONNECTION_STRING>"

Restore sonrasında yeni projeye ait Auth, SMTP, Storage, OAuth, Edge Functions,
Realtime, Cron, Vault ve redirect URL ayarları ayrıca karşılaştırılır. Bunların
tamamının logical database dump ile taşındığı varsayılmaz.

11. Uygulama ortam değişkenleri

Restore ve smoke test sonrasında hedef Vercel ortamına şu değerler girilir:

NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
SUPABASE_SECRET_KEY
KUBIFO_OWNER_EMAIL
SEPA_ENCRYPTION_KEY

SUPABASE_SECRET_KEY ve SEPA_ENCRYPTION_KEY hiçbir zaman NEXT_PUBLIC_
değişkeni olarak tanımlanmaz.

SEPA_ENCRYPTION_KEY değiştirilirse daha önce şifrelenen IBAN verileri
çözülemez. Kaynak veriler okunacaksa aynı güvenli anahtar kullanılmalıdır.

Ortam değişkeni değişiklikleri mevcut deployment'a geriye dönük uygulanmaz;
yeni deployment gerekir.

12. Production cutover ve rollback

Production cutover öncesinde:

Bakım penceresi duyurulur

Yeni veri yazımı durdurulur

Son delta/final backup alınır

Uygulama environment değerleri yeni projeye yönlendirilir

Admin, finance ve teacher smoke testleri tamamlanır

Hata oranları ve loglar izlenir

Release hatalıysa:

Yeni veri yazımını durdur.

Vercel'de son çalışan deployment'ı yeniden production'a al.

Migration kaynaklıysa veri kaybı riskini değerlendir.

Kontrolsüz ters migration çalıştırma.

Gerekirse doğrulanmış backup'ı yeni ve temiz hedefe restore et.

Ortam değişkenlerini doğrulanmış hedefe yönlendir.

Smoke testleri tekrar çalıştır.

Olay ve yapılan işlemleri release kaydına ekle.

13. Kesinlikle çalıştırılmaması gereken komutlar

Production üzerinde açık, doğrulanmış ve onaylı bir kurtarma planı olmadan:

npx.cmd --yes supabase@2.116.0 db reset --linked

veya kontrolsüz DROP, TRUNCATE, kullanıcı silme ya da Storage temizleme
komutları çalıştırılmaz.

Kaynaklar

Supabase CLI database dump referansı

Supabase CLI backup ve restore rehberi

Supabase platform projesini self-hosted ortama restore etme