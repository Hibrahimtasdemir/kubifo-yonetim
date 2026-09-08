[CmdletBinding()]
param(
  [switch]$SkipInstall,
  [switch]$SkipBuild,
  [switch]$RequireDevelopSync,
  [switch]$RunSupabaseDryRun,
  [string]$ExpectedSupabaseProjectRef = ""
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$PinnedSupabaseCliVersion = "2.116.0"
$RepositoryRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$StartedAtUtc = (Get-Date).ToUniversalTime()

function Assert-CommandExists {
  param([Parameter(Mandatory = $true)][string]$Name)

  if (-not (Get-Command $Name -ErrorAction SilentlyContinue)) {
    throw "Gerekli komut bulunamadı: $Name"
  }
}

function Invoke-CheckedCommand {
  param(
    [Parameter(Mandatory = $true)][string]$Label,
    [Parameter(Mandatory = $true)][string]$Command,
    [Parameter(Mandatory = $true)][string[]]$Arguments
  )

  Write-Host ""
  Write-Host "[$Label]" -ForegroundColor Cyan
  & $Command @Arguments

  if ($LASTEXITCODE -ne 0) {
    throw "$Label başarısız oldu. Exit code: $LASTEXITCODE"
  }
}

function Get-CheckedCommandOutput {
  param(
    [Parameter(Mandatory = $true)][string]$Label,
    [Parameter(Mandatory = $true)][string]$Command,
    [Parameter(Mandatory = $true)][string[]]$Arguments
  )

  $Output = @(& $Command @Arguments)

  if ($LASTEXITCODE -ne 0) {
    throw "$Label başarısız oldu. Exit code: $LASTEXITCODE"
  }

  return $Output
}

Push-Location $RepositoryRoot

try {
  if (-not (Test-Path -LiteralPath "package.json" -PathType Leaf)) {
    throw "Repository kökü doğrulanamadı: package.json bulunamadı."
  }

  if (-not (Test-Path -LiteralPath "supabase/migrations" -PathType Container)) {
    throw "supabase/migrations klasörü bulunamadı."
  }

  Assert-CommandExists -Name "git"
  Assert-CommandExists -Name "node"
  Assert-CommandExists -Name "npm.cmd"
  Assert-CommandExists -Name "npx.cmd"

  $Branch = (
    Get-CheckedCommandOutput -Label "Branch kontrolü" -Command "git" -Arguments @(
      "branch",
      "--show-current"
    )
  ) -join ""
  $Branch = $Branch.Trim()

  if ([string]::IsNullOrWhiteSpace($Branch)) {
    throw "Detached HEAD üzerinde cutover preflight çalıştırılamaz."
  }

  $DirtyEntries = @(
    Get-CheckedCommandOutput -Label "Working tree kontrolü" -Command "git" -Arguments @(
      "status",
      "--porcelain"
    )
  )

  if ($DirtyEntries.Count -gt 0) {
    throw "Working tree temiz değil. Preflight öncesi değişiklikleri commit edin veya güvenli biçimde ayırın."
  }

  Invoke-CheckedCommand -Label "Git whitespace kontrolü" -Command "git" -Arguments @(
    "diff",
    "--check"
  )

  $TrackedEnvironmentFiles = @(
    Get-CheckedCommandOutput -Label "Tracked environment dosyaları" -Command "git" -Arguments @(
      "ls-files",
      ".env*"
    )
  )

  $UnexpectedEnvironmentFiles = @(
    $TrackedEnvironmentFiles | Where-Object { $_ -ne ".env.example" }
  )

  if ($UnexpectedEnvironmentFiles.Count -gt 0) {
    throw "Beklenmeyen tracked environment dosyası bulundu. Secret içeriğini ekrana yazdırmadan Git geçmişini inceleyin."
  }

  $MigrationFiles = @(
    Get-ChildItem -LiteralPath "supabase/migrations" -File -Filter "*.sql" |
      Sort-Object -Property Name
  )

  if ($MigrationFiles.Count -eq 0) {
    throw "Migration dosyası bulunamadı."
  }

  $InvalidMigrationFiles = @(
    $MigrationFiles | Where-Object {
      $_.Name -notmatch "^[0-9]{14}_[a-z0-9_]+[.]sql$"
    }
  )

  if ($InvalidMigrationFiles.Count -gt 0) {
    throw "Standart dışı migration dosya adı bulundu: $($InvalidMigrationFiles.Name -join ', ')"
  }

  $DuplicateMigrationTimestamps = @(
    $MigrationFiles |
      Group-Object { $_.Name.Substring(0, 14) } |
      Where-Object { $_.Count -gt 1 }
  )

  if ($DuplicateMigrationTimestamps.Count -gt 0) {
    throw "Aynı timestamp ile birden fazla migration bulundu: $($DuplicateMigrationTimestamps.Name -join ', ')"
  }

  if ($RequireDevelopSync) {
    if ($Branch -ne "develop") {
      throw "-RequireDevelopSync yalnız develop branch'inde kullanılabilir. Aktif branch: $Branch"
    }

    Invoke-CheckedCommand -Label "Origin fetch" -Command "git" -Arguments @(
      "fetch",
      "origin",
      "--prune"
    )

    $Divergence = (
      Get-CheckedCommandOutput -Label "Develop eşitlik kontrolü" -Command "git" -Arguments @(
        "rev-list",
        "--left-right",
        "--count",
        "develop...origin/develop"
      )
    ) -join ""
    $DivergenceParts = @($Divergence.Trim() -split "\s+")

    if (
      $DivergenceParts.Count -ne 2 -or
      $DivergenceParts[0] -ne "0" -or
      $DivergenceParts[1] -ne "0"
    ) {
      throw "develop ile origin/develop eşit değil: $Divergence"
    }
  }

  $NodeVersion = (
    Get-CheckedCommandOutput -Label "Node sürümü" -Command "node" -Arguments @(
      "--version"
    )
  ) -join ""
  $NpmVersion = (
    Get-CheckedCommandOutput -Label "npm sürümü" -Command "npm.cmd" -Arguments @(
      "--version"
    )
  ) -join ""

  if (-not $SkipInstall) {
    Invoke-CheckedCommand -Label "Temiz bağımlılık kurulumu" -Command "npm.cmd" -Arguments @(
      "ci"
    )
  }

  Invoke-CheckedCommand -Label "Lint" -Command "npm.cmd" -Arguments @(
    "run",
    "lint"
  )
  Invoke-CheckedCommand -Label "TypeScript noEmit" -Command "npx.cmd" -Arguments @(
    "tsc",
    "--noEmit"
  )
  Invoke-CheckedCommand -Label "TR/DE mesaj audit'i" -Command "npm.cmd" -Arguments @(
    "run",
    "i18n:audit"
  )
  Invoke-CheckedCommand -Label "TR/DE UI audit'i" -Command "npm.cmd" -Arguments @(
    "run",
    "i18n:ui-audit"
  )

  if (-not $SkipBuild) {
    Invoke-CheckedCommand -Label "Production build" -Command "npm.cmd" -Arguments @(
      "run",
      "build"
    )
  }

  $LinkedSupabaseProjectRef = "not-checked"

  if ($RunSupabaseDryRun) {
    if ([string]::IsNullOrWhiteSpace($ExpectedSupabaseProjectRef)) {
      throw "-RunSupabaseDryRun için -ExpectedSupabaseProjectRef zorunludur."
    }

    $ProjectRefPath = "supabase/.temp/project-ref"

    if (-not (Test-Path -LiteralPath $ProjectRefPath -PathType Leaf)) {
      throw "Bağlı Supabase project ref bulunamadı. Önce hedef projeyi açıkça linkleyin."
    }

    $LinkedSupabaseProjectRef = (
      Get-Content -LiteralPath $ProjectRefPath -Raw
    ).Trim()

    if ($LinkedSupabaseProjectRef -ne $ExpectedSupabaseProjectRef.Trim()) {
      throw "Bağlı Supabase projesi beklenen ref ile eşleşmiyor. Dry-run durduruldu."
    }

    Invoke-CheckedCommand -Label "Supabase CLI yardım kontrolü" -Command "npx.cmd" -Arguments @(
      "--yes",
      "supabase@$PinnedSupabaseCliVersion",
      "db",
      "push",
      "--help"
    )
    Invoke-CheckedCommand -Label "Supabase migration dry-run" -Command "npx.cmd" -Arguments @(
      "--yes",
      "supabase@$PinnedSupabaseCliVersion",
      "db",
      "push",
      "--linked",
      "--dry-run",
      "--skip-vault"
    )
  }

  $FinishedAtUtc = (Get-Date).ToUniversalTime()

  Write-Host ""
  Write-Host "PRODUCTION CUTOVER PREFLIGHT SONUCU" -ForegroundColor Green
  Write-Host "------------------------------------"

  [PSCustomObject]@{
    Branch = $Branch
    GitWorkingTreeClean = $true
    DevelopSyncRequired = [bool]$RequireDevelopSync
    MigrationFileCount = $MigrationFiles.Count
    MigrationNamesValid = $true
    MigrationTimestampsUnique = $true
    UnexpectedTrackedEnvFiles = $false
    NodeVersion = $NodeVersion.Trim()
    NpmVersion = $NpmVersion.Trim()
    InstallRun = -not [bool]$SkipInstall
    LintPassed = $true
    TypeScriptNoEmitPassed = $true
    I18nAuditsPassed = $true
    BuildRun = -not [bool]$SkipBuild
    SupabaseDryRun = [bool]$RunSupabaseDryRun
    SupabaseProjectRef = $LinkedSupabaseProjectRef
    StartedAtUtc = $StartedAtUtc.ToString("o")
    FinishedAtUtc = $FinishedAtUtc.ToString("o")
    ProductionWritePerformed = $false
  } | Format-List

  Write-Host "KUBIFO PRODUCTION CUTOVER PREFLIGHT: PASSED" -ForegroundColor Green
  Write-Warning "Bu sonuç production GO kararı değildir. Backup/restore, environment, migration uygulama ve rol smoke kanıtları ayrıca tamamlanmalıdır."
}
finally {
  Pop-Location
}
