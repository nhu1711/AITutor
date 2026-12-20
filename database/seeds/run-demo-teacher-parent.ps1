param(
  [ValidateSet('DryRun', 'Apply', 'CleanupDryRun', 'Cleanup')]
  [string]$Mode = 'DryRun'
)

$ErrorActionPreference = 'Stop'
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$envPath = Join-Path $repoRoot 'backend\.env'
if (-not (Test-Path -LiteralPath $envPath -PathType Leaf)) {
  throw 'backend/.env was not found. Configure the approved development database there first.'
}

foreach ($line in Get-Content -LiteralPath $envPath) {
  if ($line -match '^\s*(DB_HOST|DB_PORT|DB_NAME|DB_USERNAME|DB_PASSWORD|DB_SSLMODE|DEMO_KHA_TP26_PASSWORD)\s*=\s*(.*)\s*$') {
    $key = $matches[1]
    $value = $matches[2].Trim().Trim('"').Trim("'")
    Set-Item -Path "Env:$key" -Value $value
  }
}

if (-not $env:DB_HOST -or -not $env:DB_NAME -or -not $env:DB_USERNAME -or -not $env:DB_PASSWORD) {
  throw 'Required DB settings are missing in backend/.env.'
}
if ($env:DB_NAME -ne 'postgres' -or $env:DB_HOST -notmatch 'supabase\.com') {
  throw 'This dev seed is restricted to the approved Supabase postgres database.'
}

if ($Mode -ne 'Cleanup' -and -not $env:DEMO_KHA_TP26_PASSWORD) {
  $ignoreCheck = & git -C $repoRoot check-ignore --quiet -- backend/.env
  if ($LASTEXITCODE -ne 0) {
    throw 'backend/.env is not git-ignored. Add the demo password outside the repository before seeding.'
  }
  $passwordBytes = New-Object byte[] 24
  $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
  try { $rng.GetBytes($passwordBytes) } finally { $rng.Dispose() }
  $demoPassword = [Convert]::ToBase64String($passwordBytes).TrimEnd('=').Replace('+', '-').Replace('/', '_') + 'Aa7'
  [System.IO.File]::AppendAllText(
    $envPath,
    [Environment]::NewLine + "DEMO_KHA_TP26_PASSWORD=$demoPassword" + [Environment]::NewLine,
    [System.Text.UTF8Encoding]::new($false)
  )
  $env:DEMO_KHA_TP26_PASSWORD = $demoPassword
  Write-Output 'Generated one demo student password and stored it in ignored backend/.env. The value was not printed.'
}

$m2Root = Join-Path $env:USERPROFILE '.m2\repository'
$pgJar = Get-ChildItem -LiteralPath (Join-Path $m2Root 'org\postgresql\postgresql') -Recurse -Filter 'postgresql-*.jar' | Sort-Object FullName | Select-Object -Last 1 -ExpandProperty FullName
$cryptoJar = Get-ChildItem -LiteralPath (Join-Path $m2Root 'org\springframework\security\spring-security-crypto') -Recurse -Filter 'spring-security-crypto-*.jar' | Sort-Object FullName | Select-Object -Last 1 -ExpandProperty FullName
$coreJar = Get-ChildItem -LiteralPath (Join-Path $m2Root 'org\springframework\spring-core') -Recurse -Filter 'spring-core-*.jar' | Sort-Object FullName | Select-Object -Last 1 -ExpandProperty FullName
$jclJar = Get-ChildItem -LiteralPath (Join-Path $m2Root 'org\springframework\spring-jcl') -Recurse -Filter 'spring-jcl-*.jar' | Sort-Object FullName | Select-Object -Last 1 -ExpandProperty FullName
if (-not $pgJar -or -not $cryptoJar -or -not $coreJar -or -not $jclJar) {
  throw 'Maven cache is missing PostgreSQL or Spring Security runtime jars. Run the backend Maven build first.'
}

$classPath = "$pgJar;$cryptoJar;$coreJar;$jclJar"
$buildPath = Join-Path $env:TEMP 'codex-demo-teacher-parent-seed'
New-Item -ItemType Directory -Path $buildPath -Force | Out-Null
$sourcePath = Join-Path $PSScriptRoot 'DemoTeacherParentSeedRunner.java'
& javac -cp $classPath -d $buildPath $sourcePath
if ($LASTEXITCODE -ne 0) { throw 'Could not compile the seed runner.' }

$seedPath = Join-Path $PSScriptRoot 'demo_teacher_parent_seed.sql'
$cleanupPath = Join-Path $PSScriptRoot 'demo_teacher_parent_cleanup.sql'
& java -cp "$buildPath;$classPath" DemoTeacherParentSeedRunner $Mode $seedPath $cleanupPath
if ($LASTEXITCODE -ne 0) { throw "Demo seed runner failed in $Mode mode." }
