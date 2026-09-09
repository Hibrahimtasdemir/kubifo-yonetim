param(
  [Parameter(Mandatory = $true)]
  [ValidateSet("development", "staging", "production")]
  [string]$Environment,

  [Parameter(Mandatory = $true)]
  [ValidatePattern("^[a-z0-9]{20}$")]
  [string]$ProjectRef,

  [string]$DatabaseUrl = $env:SOURCE_DB_URL,

  [ValidatePattern("^[0-9]+\.[0-9]+\.[0-9]+$")]
  [string]$SupabaseCliVersion = "2.116.0",

  [ValidateNotNullOrEmpty()]
  [string]$OutputRoot = "backups",

  [switch]$AllowProduction
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$ScriptVersion = "2.0.1"
$KnownStagingProjectRef = "kfiycnrsugidadhvxxty"
$BackupCompleted = $false
$BackupDirAbsolute = $null

function Assert-LastExitCode {
  param(
    [Parameter(Mandatory = $true)]
    [string]$Operation,

    [Parameter(Mandatory = $true)]
    [int]$ExitCode
  )

  if ($ExitCode -ne 0) {
    throw "$Operation başarısız oldu. Exit code: $ExitCode"
  }
}

function Invoke-SupabaseDump {
  param(
    [Parameter(Mandatory = $true)]
    [string[]]$Arguments,

    [Parameter(Mandatory = $true)]
    [string]$Operation
  )

  $PreviousErrorActionPreference = $ErrorActionPreference
  $ErrorActionPreference = "Continue"

  try {
    & $NpxExecutable `
      --yes `
      "supabase@$SupabaseCliVersion" `
      @Arguments

    $DumpExitCode = $LASTEXITCODE
  }
  finally {
    $ErrorActionPreference = $PreviousErrorActionPreference
  }

  Assert-LastExitCode `
    -Operation $Operation `
    -ExitCode $DumpExitCode
}

function Test-FileHasContent {
  param(
    [Parameter(Mandatory = $true)]
    [string]$Path,

    [Parameter(Mandatory = $true)]
    [string]$Description
  )

  if (
    -not (
      Test-Path `
        -LiteralPath $Path `
        -PathType Leaf
    )
  ) {
    throw "$Description oluşmadı: $Path"
  }

  $Item = Get-Item -LiteralPath $Path

  if ($Item.Length -le 0) {
    throw "$Description boş: $Path"
  }
}

try {
  if ([string]::IsNullOrWhiteSpace($DatabaseUrl)) {
    throw (
      "DatabaseUrl boş. SOURCE_DB_URL ortam değişkenini " +
      "tanımlayın veya -DatabaseUrl verin."
    )
  }

  if (
    -not (
      $DatabaseUrl.StartsWith(
        "postgresql://",
        [StringComparison]::OrdinalIgnoreCase
      ) -or
      $DatabaseUrl.StartsWith(
        "postgres://",
        [StringComparison]::OrdinalIgnoreCase
      )
    )
  ) {
    throw (
      "DatabaseUrl geçerli bir PostgreSQL connection " +
      "string görünmüyor."
    )
  }

  if (
    $DatabaseUrl.Contains("[YOUR-PASSWORD]") -or
    $DatabaseUrl.Contains("<DATABASE_PASSWORD>")
  ) {
    throw "DatabaseUrl hâlâ parola placeholder'ı içeriyor."
  }

  try {
    $DatabaseUri = [Uri]$DatabaseUrl
  }
  catch {
    throw "DatabaseUrl güvenli biçimde ayrıştırılamadı."
  }

  $DatabaseHost = $DatabaseUri.Host.ToLowerInvariant()
  $DatabaseName = $DatabaseUri.AbsolutePath.Trim("/")

  $EncodedDatabaseUser = (
    $DatabaseUri.UserInfo -split ":", 2
  )[0]

  $DatabaseUser = [Uri]::UnescapeDataString(
    $EncodedDatabaseUser
  )

  if ($DatabaseName -ne "postgres") {
    throw (
      "Beklenen database adı 'postgres'. Connection string " +
      "farklı bir database gösteriyor."
    )
  }

  $ExpectedDirectHost = (
    "db.$ProjectRef.supabase.co"
  ).ToLowerInvariant()

  $ExpectedPoolerUser = (
    "postgres.$ProjectRef"
  ).ToLowerInvariant()

  $DirectConnectionMatches = (
    $DatabaseHost -eq $ExpectedDirectHost
  )

  $PoolerConnectionMatches = (
    $DatabaseHost.EndsWith(
      ".pooler.supabase.com",
      [StringComparison]::OrdinalIgnoreCase
    ) -and
    $DatabaseUser.ToLowerInvariant() -eq
      $ExpectedPoolerUser
  )

  if (
    -not (
      $DirectConnectionMatches -or
      $PoolerConnectionMatches
    )
  ) {
    throw (
      "DatabaseUrl ile ProjectRef aynı Supabase projesini " +
      "göstermiyor. Backup başlatılmadı."
    )
  }

  if (
    $Environment -eq "staging" -and
    $ProjectRef -ne $KnownStagingProjectRef
  ) {
    throw (
      "Staging için beklenmeyen ProjectRef. " +
      "Backup başlatılmadı."
    )
  }

  if ($Environment -eq "production") {
    if (-not $AllowProduction) {
      throw (
        "Production backup bilinçli olarak bloklandı. " +
        "Kurul/onay süreci tamamlandıysa ayrıca " +
        "-AllowProduction kullanın."
      )
    }

    if ($ProjectRef -eq $KnownStagingProjectRef) {
      throw (
        "Production etiketi staging ProjectRef ile " +
        "kullanılamaz."
      )
    }
  }

  $NpxCommand = Get-Command `
    "npx.cmd" `
    -ErrorAction SilentlyContinue

  if ($null -eq $NpxCommand) {
    $NpxCommand = Get-Command `
      "npx" `
      -ErrorAction SilentlyContinue
  }

  if ($null -eq $NpxCommand) {
    throw "npx bulunamadı. Node/npm kurulumunu kontrol edin."
  }

  $NpxExecutable = $NpxCommand.Source

  $GitCommand = Get-Command `
    "git" `
    -ErrorAction SilentlyContinue

  if ($null -eq $GitCommand) {
    throw "git bulunamadı."
  }

  $DockerCommand = Get-Command `
    "docker" `
    -ErrorAction SilentlyContinue

  if ($null -eq $DockerCommand) {
    throw (
      "Docker bulunamadı. Supabase db dump Docker " +
      "gerektirir."
    )
  }

  $DockerVersionOutput = @(
    & $DockerCommand.Source `
      version `
      --format "{{.Server.Version}}" 2>&1
  )

  $DockerExitCode = $LASTEXITCODE

  if ($DockerExitCode -ne 0) {
    throw "Docker Engine çalışmıyor. Backup başlatılmadı."
  }

  $DockerServerVersion = (
    $DockerVersionOutput |
      Select-Object -Last 1
  ).ToString().Trim()

  $PreviousErrorActionPreference = $ErrorActionPreference
  $ErrorActionPreference = "Continue"

  try {
    $CliVersionOutput = @(
      & $NpxExecutable `
        --yes `
        "supabase@$SupabaseCliVersion" `
        --version 2>&1
    )

    $CliVersionExitCode = $LASTEXITCODE
  }
  finally {
    $ErrorActionPreference = $PreviousErrorActionPreference
  }

  Assert-LastExitCode `
    -Operation "Supabase CLI sürüm kontrolü" `
    -ExitCode $CliVersionExitCode

  $ActualCliVersion = @(
    $CliVersionOutput |
      ForEach-Object {
        ([string]$_).Trim()
      } |
      Where-Object {
        $_ -match "^[0-9]+\.[0-9]+\.[0-9]+$"
      }
  ) | Select-Object -Last 1

  if ($ActualCliVersion -ne $SupabaseCliVersion) {
    throw (
      "Supabase CLI sürümü doğrulanamadı. Beklenen: " +
      "$SupabaseCliVersion, bulunan: $ActualCliVersion"
    )
  }

  git rev-parse --is-inside-work-tree *> $null

  Assert-LastExitCode `
    -Operation "Git repository kontrolü" `
    -ExitCode $LASTEXITCODE

  $RepoRoot = (
    git rev-parse --show-toplevel
  ).Trim()

  Assert-LastExitCode `
    -Operation "Git repository kökü kontrolü" `
    -ExitCode $LASTEXITCODE

  if (
    [string]::IsNullOrWhiteSpace($RepoRoot) -or
    -not (
      Test-Path `
        -LiteralPath $RepoRoot `
        -PathType Container
    )
  ) {
    throw "Git repository kökü belirlenemedi."
  }

  # git rev-parse may return forward slashes on Windows while .NET path
  # helpers return backslashes. Normalize before containment checks.
  $RepoRoot = (
    Resolve-Path -LiteralPath $RepoRoot
  ).Path

  if ([IO.Path]::IsPathRooted($OutputRoot)) {
    throw (
      "OutputRoot repository içinde göreli bir yol " +
      "olmalıdır."
    )
  }

  $OutputRootAbsolute = [IO.Path]::GetFullPath(
    (Join-Path -Path $RepoRoot -ChildPath $OutputRoot)
  )

  $RepoPrefix = (
    $RepoRoot.TrimEnd("\", "/") +
    [IO.Path]::DirectorySeparatorChar
  )

  if (
    -not $OutputRootAbsolute.StartsWith(
      $RepoPrefix,
      [StringComparison]::OrdinalIgnoreCase
    )
  ) {
    throw "OutputRoot repository dışına çıkamaz."
  }

  Set-Location -LiteralPath $RepoRoot

  $OutputRootGitPath = (
    $OutputRoot.TrimEnd("\", "/") -replace "\\", "/"
  )

  $IgnoreProbePath = (
    "$OutputRootGitPath/.kubifo-backup-ignore-probe"
  )

  git check-ignore `
    -q `
    --no-index `
    -- `
    $IgnoreProbePath

  $BackupRootIgnored = ($LASTEXITCODE -eq 0)

  if (-not $BackupRootIgnored) {
    throw (
      "OutputRoot Git tarafından ignore edilmiyor: " +
      "$OutputRootGitPath"
    )
  }

  $GitCommit = (
    git rev-parse HEAD
  ).Trim()

  Assert-LastExitCode `
    -Operation "Git commit kontrolü" `
    -ExitCode $LASTEXITCODE

  $Timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
  $BackupFolderName = "$Environment-$ProjectRef-$Timestamp"

  $BackupDirAbsolute = Join-Path `
    -Path $OutputRootAbsolute `
    -ChildPath $BackupFolderName

  $BackupDirGitPath = "$OutputRootGitPath/$BackupFolderName"

  if (Test-Path -LiteralPath $BackupDirAbsolute) {
    throw "Backup klasörü zaten mevcut: $BackupDirAbsolute"
  }

  New-Item `
    -ItemType Directory `
    -Path $BackupDirAbsolute `
    -ErrorAction Stop `
    | Out-Null

  git check-ignore `
    -q `
    --no-index `
    -- `
    $BackupDirGitPath

  if ($LASTEXITCODE -ne 0) {
    throw (
      "Oluşturulan backup klasörü Git tarafından " +
      "ignore edilmiyor."
    )
  }

  $RolesPath = Join-Path `
    -Path $BackupDirAbsolute `
    -ChildPath "roles.sql"

  $SchemaPath = Join-Path `
    -Path $BackupDirAbsolute `
    -ChildPath "schema.sql"

  $DataPath = Join-Path `
    -Path $BackupDirAbsolute `
    -ChildPath "data.sql"

  $MigrationSchemaPath = Join-Path `
    -Path $BackupDirAbsolute `
    -ChildPath "migration-history-schema.sql"

  $MigrationDataPath = Join-Path `
    -Path $BackupDirAbsolute `
    -ChildPath "migration-history-data.sql"

  Write-Host ""
  Write-Host "KUBIFO Supabase logical database backup"
  Write-Host "------------------------------------"
  Write-Host "Script version : $ScriptVersion"
  Write-Host "CLI version    : $ActualCliVersion"
  Write-Host "Environment    : $Environment"
  Write-Host "Project ref    : $ProjectRef"
  Write-Host "Database host  : $DatabaseHost"
  Write-Host "Git commit     : $GitCommit"
  Write-Host "Output         : $BackupDirAbsolute"
  Write-Host ""
  Write-Host (
    "Database connection string güvenlik nedeniyle " +
    "yazdırılmıyor."
  )
  Write-Host ""

  Invoke-SupabaseDump `
    -Operation "Role backup" `
    -Arguments @(
      "db", "dump", "--db-url", $DatabaseUrl,
      "-f", $RolesPath, "--role-only"
    )

  Invoke-SupabaseDump `
    -Operation "Schema backup" `
    -Arguments @(
      "db", "dump", "--db-url", $DatabaseUrl,
      "-f", $SchemaPath
    )

  Invoke-SupabaseDump `
    -Operation "Data backup" `
    -Arguments @(
      "db", "dump", "--db-url", $DatabaseUrl,
      "-f", $DataPath, "--use-copy", "--data-only",
      "-x", "storage.buckets_vectors",
      "-x", "storage.vector_indexes"
    )

  Invoke-SupabaseDump `
    -Operation "Migration history schema backup" `
    -Arguments @(
      "db", "dump", "--db-url", $DatabaseUrl,
      "-f", $MigrationSchemaPath,
      "--schema", "supabase_migrations"
    )

  Invoke-SupabaseDump `
    -Operation "Migration history data backup" `
    -Arguments @(
      "db", "dump", "--db-url", $DatabaseUrl,
      "-f", $MigrationDataPath, "--use-copy", "--data-only",
      "--schema", "supabase_migrations"
    )

  $RequiredDumpFiles = @(
    [PSCustomObject]@{ Path = $RolesPath; Description = "Role backup" },
    [PSCustomObject]@{ Path = $SchemaPath; Description = "Schema backup" },
    [PSCustomObject]@{ Path = $DataPath; Description = "Data backup" },
    [PSCustomObject]@{
      Path = $MigrationSchemaPath
      Description = "Migration history schema backup"
    },
    [PSCustomObject]@{
      Path = $MigrationDataPath
      Description = "Migration history data backup"
    }
  )

  foreach ($RequiredFile in $RequiredDumpFiles) {
    Test-FileHasContent `
      -Path $RequiredFile.Path `
      -Description $RequiredFile.Description
  }

  if (
    -not (
      Select-String `
        -LiteralPath $SchemaPath `
        -Pattern "CREATE TABLE|CREATE FUNCTION|CREATE VIEW" `
        -Quiet
    )
  ) {
    throw "schema.sql beklenen schema nesnelerini içermiyor."
  }

  if (
    -not (
      Select-String `
        -LiteralPath $DataPath `
        -Pattern "^COPY " `
        -Quiet
    )
  ) {
    throw "data.sql beklenen COPY bölümlerini içermiyor."
  }

  if (
    -not (
      Select-String `
        -LiteralPath $MigrationDataPath `
        -Pattern "schema_migrations" `
        -Quiet
    )
  ) {
    throw (
      "Migration history data backup beklenen kayıtları " +
      "içermiyor."
    )
  }

  $CreatedAtUtc = (
    Get-Date
  ).ToUniversalTime().ToString("o")

  $Metadata = [ordered]@{
    backup_format = "supabase_logical_cli"
    script_version = $ScriptVersion
    supabase_cli_version = $ActualCliVersion
    docker_server_version = $DockerServerVersion
    environment = $Environment
    project_ref = $ProjectRef
    database_host = $DatabaseHost
    database_name = $DatabaseName
    created_at_utc = $CreatedAtUtc
    git_commit = $GitCommit
    database_url_recorded = $false
    database_dump_complete = $true
    storage_objects_included = $false
    storage_backup_required = $true
    encrypted_archive_created = $false
    local_restore_test_completed = $false
  }

  $MetadataPath = Join-Path `
    -Path $BackupDirAbsolute `
    -ChildPath "backup-metadata.json"

  $Metadata |
    ConvertTo-Json -Depth 4 |
    Set-Content `
      -LiteralPath $MetadataPath `
      -Encoding utf8

  $StorageNoticePath = Join-Path `
    -Path $BackupDirAbsolute `
    -ChildPath "STORAGE_BACKUP_REQUIRED.txt"

  @"
IMPORTANT

Bu logical database backup Supabase Storage içindeki gerçek dosya byte'larını
yedeklemez.

Release/disaster-recovery backup seti TAM kabul edilmeden önce kullanılan
Storage bucket'larındaki dosyalar ayrıca yedeklenmeli ve doğrulanmalıdır.

Tam backup kapanışı için:
- Storage dosyalarını ayrı güvenli export ile saklayın.
- Bucket, obje sayısı ve toplam byte değerlerini kaydedin.
- Storage dosyaları için ayrı SHA-256 manifesti oluşturun.
- Database ve Storage manifestlerini ana manifest altında birleştirin.
- Tam paketi dosya adları da gizlenen şifreli bir arşive alın.
- Arşivi parola ile açarak bütünlük testinden geçirin.
- Backup dosyalarını Git dışında saklayın.
"@ | Set-Content `
    -LiteralPath $StorageNoticePath `
    -Encoding utf8

  $CompletionPath = Join-Path `
    -Path $BackupDirAbsolute `
    -ChildPath "DATABASE_BACKUP_COMPLETE.txt"

  @"
KUBIFO DATABASE LOGICAL BACKUP: COMPLETE

Environment: $Environment
Project ref: $ProjectRef
Created at UTC: $CreatedAtUtc
Git commit: $GitCommit
Supabase CLI: $ActualCliVersion

Bu kayıt yalnızca logical database backup bölümünün tamamlandığını gösterir.
Storage export, şifreli arşiv ve restore testi tamamlanmadan paket TAM sistem
backup'ı olarak kabul edilmez.
"@ | Set-Content `
    -LiteralPath $CompletionPath `
    -Encoding utf8

  $ChecksumPath = Join-Path `
    -Path $BackupDirAbsolute `
    -ChildPath "SHA256SUMS.txt"

  $HashTargets = @(
    $RolesPath,
    $SchemaPath,
    $DataPath,
    $MigrationSchemaPath,
    $MigrationDataPath,
    $MetadataPath,
    $StorageNoticePath,
    $CompletionPath
  )

  $ChecksumLines = foreach ($File in $HashTargets) {
    $Hash = (
      Get-FileHash `
        -LiteralPath $File `
        -Algorithm SHA256
    ).Hash.ToLowerInvariant()

    $Name = Split-Path -Leaf $File
    "$Hash  $Name"
  }

  $ChecksumLines |
    Set-Content `
      -LiteralPath $ChecksumPath `
      -Encoding ascii

  Test-FileHasContent -Path $MetadataPath -Description "Backup metadata"
  Test-FileHasContent `
    -Path $StorageNoticePath `
    -Description "Storage uyarı kaydı"
  Test-FileHasContent `
    -Path $CompletionPath `
    -Description "Database backup tamamlanma kaydı"
  Test-FileHasContent -Path $ChecksumPath -Description "SHA-256 manifest"

  $ManifestLines = @(
    Get-Content -LiteralPath $ChecksumPath
  )

  if ($ManifestLines.Count -ne $HashTargets.Count) {
    throw "SHA-256 manifest dosya sayısı beklenen değerde değil."
  }

  $ManifestVerificationPassed = $true

  foreach ($File in $HashTargets) {
    $ExpectedHash = (
      Get-FileHash `
        -LiteralPath $File `
        -Algorithm SHA256
    ).Hash.ToLowerInvariant()

    $Name = Split-Path -Leaf $File
    $ExpectedLine = "$ExpectedHash  $Name"

    if ($ManifestLines -notcontains $ExpectedLine) {
      $ManifestVerificationPassed = $false
      break
    }
  }

  if (-not $ManifestVerificationPassed) {
    throw "SHA-256 manifest doğrulaması başarısız oldu."
  }

  git check-ignore `
    -q `
    --no-index `
    -- `
    $BackupDirGitPath

  $BackupDirectoryGitIgnored = ($LASTEXITCODE -eq 0)

  if (-not $BackupDirectoryGitIgnored) {
    throw "Backup klasörü Git-ignore kontrolünden geçmedi."
  }

  $BackupCompleted = $true

  Write-Host ""
  Write-Host "DATABASE LOGICAL BACKUP SONUCU"
  Write-Host "------------------------------------"

  [PSCustomObject]@{
    ScriptVersion = $ScriptVersion
    SupabaseCliVersion = $ActualCliVersion
    Environment = $Environment
    ProjectRef = $ProjectRef
    DatabaseHost = $DatabaseHost
    GitCommit = $GitCommit
    BackupDirectory = $BackupDirAbsolute
    DumpFileCount = $RequiredDumpFiles.Count
    ManifestEntryCount = $ManifestLines.Count
    ManifestVerificationPassed = $ManifestVerificationPassed
    DatabaseUrlRecorded = $false
    DatabaseBackupComplete = $true
    StorageBackupRequired = $true
    EncryptedArchiveRequired = $true
    LocalRestoreTestRequired = $true
    BackupDirectoryGitIgnored = $BackupDirectoryGitIgnored
    ProductionOverrideUsed = (
      $Environment -eq "production" -and
      [bool]$AllowProduction
    )
  } | Format-List

  Write-Host `
    "`nKUBIFO DATABASE LOGICAL BACKUP: PASSED" `
    -ForegroundColor Green

  Write-Warning (
    "Bu henüz TAM sistem backup'ı değildir: " +
    "Supabase Storage dosyaları ayrıca yedeklenmelidir."
  )

  Write-Warning (
    "Backup klasörü plaintext durumdadır. Storage ve " +
    "restore kontrollerinden sonra şifreli arşiv oluşturun."
  )
}
catch {
  if (
    -not [string]::IsNullOrWhiteSpace($BackupDirAbsolute) -and
    (
      Test-Path `
        -LiteralPath $BackupDirAbsolute `
        -PathType Container
    )
  ) {
    $FailureMarkerPath = Join-Path `
      -Path $BackupDirAbsolute `
      -ChildPath "BACKUP_INCOMPLETE.txt"

    @"
KUBIFO BACKUP: INCOMPLETE

Bu klasördeki backup tamamlanmamış veya doğrulanmamıştır.
Güvenli restore kaynağı olarak kullanmayın.
Oluşturulma zamanı UTC: $((Get-Date).ToUniversalTime().ToString("o"))
"@ | Set-Content `
      -LiteralPath $FailureMarkerPath `
      -Encoding utf8 `
      -ErrorAction SilentlyContinue
  }

  throw
}
finally {
  $DatabaseUrl = $null

  if (Test-Path Env:SOURCE_DB_URL) {
    Remove-Item `
      Env:SOURCE_DB_URL `
      -ErrorAction SilentlyContinue
  }

  if (-not $BackupCompleted) {
    Write-Warning (
      "Backup tamamlanmadı. Varsa BACKUP_INCOMPLETE.txt " +
      "bulunan klasörü güvenli backup olarak kullanmayın."
    )
  }
}
