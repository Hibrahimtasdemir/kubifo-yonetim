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
    throw "Gerekli komut bulunamadi: $Name"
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
    if ($Label -eq "Temiz bagimlilik kurulumu" -and $LASTEXITCODE -eq -4048) {
      throw "npm ci bir dosyayi degistiremedi. Calisan npm run dev / Next.js / Node sureclerini kapatip komutu yeniden calistirin."
    }

    throw "$Label basarisiz oldu. Exit code: $LASTEXITCODE"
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
    throw "$Label basarisiz oldu. Exit code: $LASTEXITCODE"
  }

  return $Output
}

Push-Location $RepositoryRoot

try {
  if (-not (Test-Path -LiteralPath "package.json" -PathType Leaf)) {
    throw "Repository koku dogrulanamadi: package.json bulunamadi."
  }

  if (-not (Test-Path -LiteralPath "supabase/migrations" -PathType Container)) {
    throw "supabase/migrations klasoru bulunamadi."
  }

  Assert-CommandExists -Name "git"
  Assert-CommandExists -Name "node"
  Assert-CommandExists -Name "npm.cmd"
  Assert-CommandExists -Name "npx.cmd"

  $Branch = (
    Get-CheckedCommandOutput -Label "Branch kontrolu" -Command "git" -Arguments @(
      "branch",
      "--show-current"
    )
  ) -join ""
  $Branch = $Branch.Trim()

  if ([string]::IsNullOrWhiteSpace($Branch)) {
    throw "Detached HEAD uzerinde cutover preflight calistirilamaz."
  }

  $DirtyEntries = @(
    Get-CheckedCommandOutput -Label "Working tree kontrolu" -Command "git" -Arguments @(
      "status",
      "--porcelain"
    )
  )

  if ($DirtyEntries.Count -gt 0) {
    throw "Working tree temiz degil. Preflight oncesi degisiklikleri commit edin veya guvenli bicimde ayirin."
  }

  Invoke-CheckedCommand -Label "Git whitespace kontrolu" -Command "git" -Arguments @(
    "--no-pager",
    "diff",
    "--check"
  )

  $TrackedEnvironmentFiles = @(
    Get-CheckedCommandOutput -Label "Tracked environment dosyalari" -Command "git" -Arguments @(
      "ls-files",
      ".env*"
    )
  )

  $UnexpectedEnvironmentFiles = @(
    $TrackedEnvironmentFiles | Where-Object { $_ -ne ".env.example" }
  )

  if ($UnexpectedEnvironmentFiles.Count -gt 0) {
    throw "Beklenmeyen tracked environment dosyasi bulundu. Secret icerigini ekrana yazdirmadan Git gecmisini inceleyin."
  }

  $MigrationFiles = @(
    Get-ChildItem -LiteralPath "supabase/migrations" -File -Filter "*.sql" |
      Sort-Object -Property Name
  )

  if ($MigrationFiles.Count -eq 0) {
    throw "Migration dosyasi bulunamadi."
  }

  $InvalidMigrationFiles = @(
    $MigrationFiles | Where-Object {
      $_.Name -notmatch "^[0-9]{14}_[a-z0-9_]+[.]sql$"
    }
  )

  if ($InvalidMigrationFiles.Count -gt 0) {
    throw "Standart disi migration dosya adi bulundu: $($InvalidMigrationFiles.Name -join ', ')"
  }

  $DuplicateMigrationTimestamps = @(
    $MigrationFiles |
      Group-Object { $_.Name.Substring(0, 14) } |
      Where-Object { $_.Count -gt 1 }
  )

  if ($DuplicateMigrationTimestamps.Count -gt 0) {
    throw "Ayni timestamp ile birden fazla migration bulundu: $($DuplicateMigrationTimestamps.Name -join ', ')"
  }

  if ($RequireDevelopSync) {
    if ($Branch -ne "develop") {
      throw "-RequireDevelopSync yalniz develop branch'inde kullanilabilir. Aktif branch: $Branch"
    }

    Invoke-CheckedCommand -Label "Origin fetch" -Command "git" -Arguments @(
      "fetch",
      "origin",
      "--prune"
    )

    $Divergence = (
      Get-CheckedCommandOutput -Label "Develop esitlik kontrolu" -Command "git" -Arguments @(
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
      throw "develop ile origin/develop esit degil: $Divergence"
    }
  }

  $NodeVersion = (
    Get-CheckedCommandOutput -Label "Node surumu" -Command "node" -Arguments @(
      "--version"
    )
  ) -join ""
  $NpmVersion = (
    Get-CheckedCommandOutput -Label "npm surumu" -Command "npm.cmd" -Arguments @(
      "--version"
    )
  ) -join ""

  if (-not $SkipInstall) {
    Invoke-CheckedCommand -Label "Temiz bagimlilik kurulumu" -Command "npm.cmd" -Arguments @(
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
      throw "-RunSupabaseDryRun icin -ExpectedSupabaseProjectRef zorunludur."
    }

    $ProjectRefPath = "supabase/.temp/project-ref"

    if (-not (Test-Path -LiteralPath $ProjectRefPath -PathType Leaf)) {
      throw "Bagli Supabase project ref bulunamadi. Once hedef projeyi acikca linkleyin."
    }

    $LinkedSupabaseProjectRef = (
      Get-Content -LiteralPath $ProjectRefPath -Raw
    ).Trim()

    if ($LinkedSupabaseProjectRef -ne $ExpectedSupabaseProjectRef.Trim()) {
      throw "Bagli Supabase projesi beklenen ref ile eslesmiyor. Dry-run durduruldu."
    }

    Invoke-CheckedCommand -Label "Supabase CLI yardim kontrolu" -Command "npx.cmd" -Arguments @(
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
  Write-Warning "Bu sonuc production GO karari degildir. Backup/restore, environment, migration uygulama ve rol smoke kanitlari ayrica tamamlanmalidir."
}
finally {
  Pop-Location
}
