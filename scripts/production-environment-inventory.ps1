[CmdletBinding()]
param(
  [ValidateSet("discovery", "staging", "production")]
  [string]$ExpectedEnvironment = "discovery",

  [string]$ExpectedSupabaseProjectRef = "",

  [string]$ExpectedVercelProjectName = "",

  [string]$EnvironmentFile = ".env.local",

  [switch]$Strict
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$KnownStagingProjectRef = "kfiycnrsugidadhvxxty"
$RepositoryRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$ProductionWritePerformed = $false
$NetworkRequestPerformed = $false

function Get-CheckedGitOutput {
  param(
    [Parameter(Mandatory = $true)]
    [string[]]$Arguments
  )

  $Output = @(& git @Arguments 2>$null)

  if ($LASTEXITCODE -ne 0) {
    throw "Git komutu basarisiz oldu: git $($Arguments -join ' ')"
  }

  return $Output
}

function ConvertTo-RepositoryRelativePath {
  param(
    [Parameter(Mandatory = $true)]
    [string]$AbsolutePath
  )

  $RepositoryPrefix = (
    $RepositoryRoot.TrimEnd("\", "/") +
    [IO.Path]::DirectorySeparatorChar
  )

  if (
    -not $AbsolutePath.StartsWith(
      $RepositoryPrefix,
      [StringComparison]::OrdinalIgnoreCase
    )
  ) {
    throw "Environment dosyasi repository disinda olamaz."
  }

  return (
    $AbsolutePath.Substring($RepositoryPrefix.Length) -replace "\\", "/"
  )
}

function Get-EnvironmentFileMap {
  param(
    [Parameter(Mandatory = $true)]
    [string]$Path
  )

  $Map = @{}

  foreach ($Line in Get-Content -LiteralPath $Path) {
    if ($Line -notmatch "^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=(.*)$") {
      continue
    }

    $Name = $Matches[1]
    $Value = $Matches[2].Trim()

    if (
      $Value.Length -ge 2 -and
      (
        ($Value.StartsWith('"') -and $Value.EndsWith('"')) -or
        ($Value.StartsWith("'") -and $Value.EndsWith("'"))
      )
    ) {
      $Value = $Value.Substring(1, $Value.Length - 2)
    }

    $Map[$Name] = $Value
  }

  return $Map
}

function Test-MapValuePresent {
  param(
    [Parameter(Mandatory = $true)]
    [hashtable]$Map,

    [Parameter(Mandatory = $true)]
    [string]$Name
  )

  return (
    $Map.ContainsKey($Name) -and
    -not [string]::IsNullOrWhiteSpace([string]$Map[$Name])
  )
}

function Get-SupabaseProjectRefFromUrl {
  param([string]$Value)

  if ([string]::IsNullOrWhiteSpace($Value)) {
    return "not-found"
  }

  try {
    $Uri = [Uri]$Value
  }
  catch {
    return "invalid-url"
  }

  if ($Uri.Host -match "^([a-z0-9]{20})[.]supabase[.]co$") {
    return $Matches[1]
  }

  return "not-derived"
}

function Test-SepaEncryptionKeyFormat {
  param([string]$Value)

  if ([string]::IsNullOrWhiteSpace($Value)) {
    return $false
  }

  if ($Value -match "^[0-9a-fA-F]{64}$") {
    return $true
  }

  try {
    $Decoded = [Convert]::FromBase64String($Value)
    return ($Decoded.Length -eq 32)
  }
  catch {
    return $false
  }
}

Push-Location $RepositoryRoot

try {
  if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
    throw "git komutu bulunamadi."
  }

  if (-not (Test-Path -LiteralPath "package.json" -PathType Leaf)) {
    throw "Repository koku dogrulanamadi."
  }

  if (
    -not [string]::IsNullOrWhiteSpace($ExpectedSupabaseProjectRef) -and
    $ExpectedSupabaseProjectRef -notmatch "^[a-z0-9]{20}$"
  ) {
    throw "ExpectedSupabaseProjectRef 20 karakterli bir project ref olmalidir."
  }

  if (
    $ExpectedEnvironment -eq "production" -and
    $ExpectedSupabaseProjectRef -eq $KnownStagingProjectRef
  ) {
    throw "Production, bilinen staging Supabase project ref ile dogrulanamaz."
  }

  $Branch = (
    Get-CheckedGitOutput -Arguments @("branch", "--show-current")
  ) -join ""
  $Branch = $Branch.Trim()

  $DirtyEntries = @(
    Get-CheckedGitOutput -Arguments @("status", "--porcelain")
  )

  $TrackedEnvironmentFiles = @(
    Get-CheckedGitOutput -Arguments @("ls-files", ".env*")
  )

  $UnexpectedTrackedEnvironmentFiles = @(
    $TrackedEnvironmentFiles | Where-Object { $_ -ne ".env.example" }
  )

  if ($UnexpectedTrackedEnvironmentFiles.Count -gt 0) {
    throw "Beklenmeyen tracked environment dosyasi bulundu."
  }

  $EnvironmentFileAbsolute = [IO.Path]::GetFullPath(
    (Join-Path $RepositoryRoot $EnvironmentFile)
  )
  $EnvironmentFileRelative = ConvertTo-RepositoryRelativePath `
    -AbsolutePath $EnvironmentFileAbsolute
  $EnvironmentFileExists = Test-Path `
    -LiteralPath $EnvironmentFileAbsolute `
    -PathType Leaf

  $EnvironmentFileIgnored = $false
  $EnvironmentFileTracked = $false
  $EnvironmentValues = @{}

  if ($EnvironmentFileExists) {
    & git check-ignore -q --no-index -- $EnvironmentFileRelative
    $EnvironmentFileIgnored = ($LASTEXITCODE -eq 0)

    $TrackedEnvironmentFileEntries = @(
      Get-CheckedGitOutput -Arguments @(
        "ls-files",
        "--",
        $EnvironmentFileRelative
      )
    )
    $EnvironmentFileTracked = ($TrackedEnvironmentFileEntries.Count -gt 0)

    if ($EnvironmentFileTracked) {
      throw "Environment dosyasi Git tarafindan izleniyor. Islem durduruldu."
    }

    if (-not $EnvironmentFileIgnored) {
      throw "Environment dosyasi Git tarafindan ignore edilmiyor."
    }

    $EnvironmentValues = Get-EnvironmentFileMap `
      -Path $EnvironmentFileAbsolute
  }

  $RequiredCoreVariables = @(
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    "SUPABASE_SECRET_KEY",
    "SEPA_ENCRYPTION_KEY",
    "KUBIFO_OWNER_EMAIL"
  )

  $PresentCoreVariables = @(
    $RequiredCoreVariables | Where-Object {
      Test-MapValuePresent -Map $EnvironmentValues -Name $_
    }
  )
  $MissingCoreVariables = @(
    $RequiredCoreVariables | Where-Object {
      -not (Test-MapValuePresent -Map $EnvironmentValues -Name $_)
    }
  )

  $SupabaseUrl = ""

  if (Test-MapValuePresent -Map $EnvironmentValues -Name "NEXT_PUBLIC_SUPABASE_URL") {
    $SupabaseUrl = [string]$EnvironmentValues["NEXT_PUBLIC_SUPABASE_URL"]
  }

  $EnvironmentProjectRef = Get-SupabaseProjectRefFromUrl -Value $SupabaseUrl

  $LinkedProjectRef = "not-found"
  $LinkedProjectRefPath = "supabase/.temp/project-ref"

  if (Test-Path -LiteralPath $LinkedProjectRefPath -PathType Leaf) {
    $LinkedProjectRef = (
      Get-Content -LiteralPath $LinkedProjectRefPath -Raw
    ).Trim()

    if ($LinkedProjectRef -notmatch "^[a-z0-9]{20}$") {
      $LinkedProjectRef = "invalid"
    }
  }

  $EnvironmentRefMatchesExpected = $false
  $LinkedRefMatchesExpected = $false

  if (-not [string]::IsNullOrWhiteSpace($ExpectedSupabaseProjectRef)) {
    $EnvironmentRefMatchesExpected = (
      $EnvironmentProjectRef -eq $ExpectedSupabaseProjectRef
    )
    $LinkedRefMatchesExpected = (
      $LinkedProjectRef -eq $ExpectedSupabaseProjectRef
    )
  }

  $SepaEncryptionKeyFormatValid = $false

  if (Test-MapValuePresent -Map $EnvironmentValues -Name "SEPA_ENCRYPTION_KEY") {
    $SepaEncryptionKeyFormatValid = Test-SepaEncryptionKeyFormat `
      -Value ([string]$EnvironmentValues["SEPA_ENCRYPTION_KEY"])
  }

  $EmailModuleValue = ""
  $EmailDeliveryModeValue = ""
  $EmailDomainVerifiedValue = ""

  if ($EnvironmentValues.ContainsKey("EMAIL_COMMUNICATION_MODULE_ENABLED")) {
    $EmailModuleValue = [string](
      $EnvironmentValues["EMAIL_COMMUNICATION_MODULE_ENABLED"]
    )
  }

  if ($EnvironmentValues.ContainsKey("EMAIL_DELIVERY_MODE")) {
    $EmailDeliveryModeValue = [string](
      $EnvironmentValues["EMAIL_DELIVERY_MODE"]
    )
  }

  if ($EnvironmentValues.ContainsKey("EMAIL_PRODUCTION_DOMAIN_VERIFIED")) {
    $EmailDomainVerifiedValue = [string](
      $EnvironmentValues["EMAIL_PRODUCTION_DOMAIN_VERIFIED"]
    )
  }

  $EmailModuleDisabled = ($EmailModuleValue -eq "false")
  $EmailDeliveryDisabled = ($EmailDeliveryModeValue -eq "disabled")
  $EmailProductionDomainUnverified = ($EmailDomainVerifiedValue -eq "false")
  $EmailFailClosed = (
    $EmailModuleDisabled -and
    $EmailDeliveryDisabled -and
    $EmailProductionDomainUnverified
  )

  $VercelLinkPath = ".vercel/project.json"
  $VercelLinkExists = Test-Path `
    -LiteralPath $VercelLinkPath `
    -PathType Leaf
  $VercelProjectName = "not-found"
  $VercelProjectMatchesExpected = $false

  if ($VercelLinkExists) {
    try {
      $VercelLink = Get-Content `
        -LiteralPath $VercelLinkPath `
        -Raw |
        ConvertFrom-Json

      $ProjectNameProperty = $VercelLink.PSObject.Properties["projectName"]

      if (
        $null -ne $ProjectNameProperty -and
        -not [string]::IsNullOrWhiteSpace(
          [string]$ProjectNameProperty.Value
        )
      ) {
        $VercelProjectName = [string]$ProjectNameProperty.Value
      }
    }
    catch {
      $VercelProjectName = "invalid-project-json"
    }
  }

  if (-not [string]::IsNullOrWhiteSpace($ExpectedVercelProjectName)) {
    $VercelProjectMatchesExpected = (
      $VercelProjectName -eq $ExpectedVercelProjectName
    )
  }

  $StrictFailures = @()

  if ($Strict) {
    if ($ExpectedEnvironment -eq "discovery") {
      $StrictFailures += "Strict modda staging veya production secilmelidir."
    }

    if ($DirtyEntries.Count -gt 0) {
      $StrictFailures += "Working tree temiz degil."
    }

    if ([string]::IsNullOrWhiteSpace($ExpectedSupabaseProjectRef)) {
      $StrictFailures += "Beklenen Supabase project ref verilmedi."
    }

    if ([string]::IsNullOrWhiteSpace($ExpectedVercelProjectName)) {
      $StrictFailures += "Beklenen Vercel project name verilmedi."
    }

    if (-not $EnvironmentFileExists) {
      $StrictFailures += "Environment dosyasi bulunamadi."
    }

    if ($MissingCoreVariables.Count -gt 0) {
      $StrictFailures += "Zorunlu core environment degiskenleri eksik."
    }

    if (-not $SepaEncryptionKeyFormatValid) {
      $StrictFailures += "SEPA encryption key formati gecersiz veya eksik."
    }

    if (-not $EnvironmentRefMatchesExpected) {
      $StrictFailures += "Environment Supabase URL beklenen project ref ile eslesmiyor."
    }

    if (-not $LinkedRefMatchesExpected) {
      $StrictFailures += "Supabase CLI linked project ref beklenen ref ile eslesmiyor."
    }

    if (-not $VercelLinkExists) {
      $StrictFailures += "Vercel project link dosyasi bulunamadi."
    }

    if (-not $VercelProjectMatchesExpected) {
      $StrictFailures += "Vercel project name beklenen deger ile eslesmiyor."
    }

    if (
      $ExpectedEnvironment -eq "production" -and
      -not $EmailFailClosed
    ) {
      $StrictFailures += "Production e-posta bayraklari fail-closed durumda degil."
    }
  }

  $Result = [PSCustomObject]@{
    ExpectedEnvironment = $ExpectedEnvironment
    Branch = $Branch
    GitWorkingTreeClean = ($DirtyEntries.Count -eq 0)
    UnexpectedTrackedEnvFiles = $false
    EnvironmentFile = $EnvironmentFileRelative
    EnvironmentFileExists = $EnvironmentFileExists
    EnvironmentFileIgnored = $EnvironmentFileIgnored
    EnvironmentFileTracked = $EnvironmentFileTracked
    RequiredCoreVariableCount = $RequiredCoreVariables.Count
    PresentCoreVariableCount = $PresentCoreVariables.Count
    MissingCoreVariableNames = ($MissingCoreVariables -join ", ")
    EnvironmentSupabaseProjectRef = $EnvironmentProjectRef
    LinkedSupabaseProjectRef = $LinkedProjectRef
    ExpectedSupabaseProjectRefProvided = (
      -not [string]::IsNullOrWhiteSpace($ExpectedSupabaseProjectRef)
    )
    EnvironmentRefMatchesExpected = $EnvironmentRefMatchesExpected
    LinkedRefMatchesExpected = $LinkedRefMatchesExpected
    ProductionUsesKnownStagingRef = (
      $ExpectedEnvironment -eq "production" -and
      (
        $EnvironmentProjectRef -eq $KnownStagingProjectRef -or
        $LinkedProjectRef -eq $KnownStagingProjectRef
      )
    )
    SepaEncryptionKeyFormatValid = $SepaEncryptionKeyFormatValid
    EmailFailClosed = $EmailFailClosed
    VercelLinkExists = $VercelLinkExists
    VercelProjectName = $VercelProjectName
    ExpectedVercelProjectNameProvided = (
      -not [string]::IsNullOrWhiteSpace($ExpectedVercelProjectName)
    )
    VercelProjectMatchesExpected = $VercelProjectMatchesExpected
    StrictMode = [bool]$Strict
    StrictFailureCount = $StrictFailures.Count
    SecretValuesPrinted = $false
    NetworkRequestPerformed = $NetworkRequestPerformed
    ProductionWritePerformed = $ProductionWritePerformed
  }

  Write-Host ""
  Write-Host "KUBIFO PRODUCTION ENVIRONMENT INVENTORY" -ForegroundColor Cyan
  Write-Host "---------------------------------------"
  $Result | Format-List

  Write-Host "Environment degerleri guvenlik nedeniyle yazdirilmadi."
  Write-Host "Bu script Supabase veya Vercel'e ag istegi gondermez."

  if ($StrictFailures.Count -gt 0) {
    Write-Host ""
    Write-Host "STRICT DOGRULAMA HATALARI" -ForegroundColor Red

    foreach ($Failure in $StrictFailures) {
      Write-Host "- $Failure" -ForegroundColor Red
    }

    throw "Production environment inventory strict dogrulamadan gecemedi."
  }

  if ($Strict) {
    Write-Host ""
    Write-Host "KUBIFO PRODUCTION ENVIRONMENT INVENTORY: PASSED" `
      -ForegroundColor Green
  }
  else {
    Write-Host ""
    Write-Warning (
      "Discovery sonucu production GO kaniti degildir. " +
      "Beklenen degerlerle -Strict calistirilmalidir."
    )
  }
}
finally {
  Pop-Location
}
