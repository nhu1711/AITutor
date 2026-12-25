param(
  [ValidateSet('DryRun', 'Apply')]
  [string]$Mode = 'DryRun'
)

# Wipes and rebuilds the Teacher/Parent demo data (class Lớp 1A of demo_teacher) in ONE transaction.
# DryRun prints a report and rolls back; Apply commits. Nothing secret is printed or stored.
# Afterwards run refresh-demo-recommendations.ps1 to hand one finished review case to a student.
$ErrorActionPreference = 'Stop'
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$envPath = Join-Path $repoRoot 'backend\.env'
if (-not (Test-Path -LiteralPath $envPath -PathType Leaf)) {
  throw 'backend/.env was not found. Configure the approved development database there first.'
}
foreach ($line in Get-Content -LiteralPath $envPath) {
  if ($line -match '^\s*(DB_HOST|DB_PORT|DB_NAME|DB_USERNAME|DB_PASSWORD|DB_SSLMODE)\s*=\s*(.*)\s*$') {
    Set-Item -Path ("Env:" + $matches[1]) -Value $matches[2].Trim().Trim('"').Trim("'")
  }
}
if (-not $env:DB_HOST -or -not $env:DB_NAME -or -not $env:DB_USERNAME -or -not $env:DB_PASSWORD) {
  throw 'Required DB settings are missing in backend/.env.'
}
if ($env:DB_NAME -ne 'postgres' -or $env:DB_HOST -notmatch 'supabase\.com') {
  throw 'This demo reset is restricted to the approved Supabase postgres database.'
}

$pgJar = Get-ChildItem -LiteralPath (Join-Path $env:USERPROFILE '.m2\repository\org\postgresql\postgresql') -Recurse -Filter 'postgresql-*.jar' |
  Sort-Object FullName | Select-Object -Last 1 -ExpandProperty FullName
if (-not $pgJar) { throw 'Maven cache is missing the PostgreSQL driver. Run the backend Maven build first.' }

$build = Join-Path $env:TEMP 'catemy-demo-reset'
New-Item -ItemType Directory -Path $build -Force | Out-Null
& javac -encoding UTF-8 -cp $pgJar -d $build (Join-Path $PSScriptRoot 'DemoResetRunner.java')
if ($LASTEXITCODE -ne 0) { throw 'Could not compile the reset runner.' }

[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
& java '-Dfile.encoding=UTF-8' '-Dstdout.encoding=UTF-8' -cp "$build;$pgJar" DemoResetRunner $Mode `
  (Join-Path $PSScriptRoot 'demo_reset_wipe.sql') (Join-Path $PSScriptRoot 'demo_reset_seed.sql')
if ($LASTEXITCODE -ne 0) { throw "Demo reset failed in $Mode mode; nothing was changed." }
