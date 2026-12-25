param(
  [string]$ApiBase = 'http://localhost:8080',
  [string]$Teacher = 'demo_teacher',
  [switch]$SkipApprove
)

# After run-demo-reset.ps1 -Mode Apply: press "Cap nhat" for the demo class through the real API and
# (unless -SkipApprove) hand one review assignment to the student who repeats the ordering error,
# so the Support screen shows one finished case next to the open ones.
# The demo password is NOT stored in the repo: put it in $env:DEMO_PASSWORD for this session only.
$ErrorActionPreference = 'Stop'
$password = $env:DEMO_PASSWORD
if (-not $password) { throw 'Set $env:DEMO_PASSWORD (the shared demo password) for this PowerShell session first.' }

function Get-CsrfHeader {
  $csrf = Invoke-RestMethod -Uri "$ApiBase/api/v1/auth/csrf" -WebSession $script:session
  return @{ $csrf.headerName = $csrf.token }
}

# Windows PowerShell 5.1 would read the UTF-8 answers as Latin-1 and return a JSON array as ONE object,
# so decode the raw bytes ourselves and unroll the array.
function Invoke-Api([string]$Method, [string]$Path, [string]$Body = '', [switch]$Csrf) {
  $call = @{ Method = $Method; Uri = "$ApiBase$Path"; WebSession = $script:session; UseBasicParsing = $true }
  if ($Csrf) { $call.Headers = Get-CsrfHeader }
  if ($Body) { $call.ContentType = 'application/json'; $call.Body = $Body }
  $response = Invoke-WebRequest @call
  $text = [System.Text.Encoding]::UTF8.GetString($response.RawContentStream.ToArray())
  if ([string]::IsNullOrWhiteSpace($text)) { return $null }
  return ($text | ConvertFrom-Json | ForEach-Object { $_ })
}

$null = Invoke-RestMethod -Uri "$ApiBase/api/v1/auth/csrf" -SessionVariable session
$loginBody = @{ identifier = $Teacher; password = $password } | ConvertTo-Json
$null = Invoke-Api -Method Post -Path '/api/v1/auth/login' -Body $loginBody -Csrf

$classes = @(Invoke-Api -Method Get -Path '/api/v1/teacher/classes')
if ($classes.Count -eq 0) { throw 'The demo teacher has no class. Run run-demo-reset.ps1 -Mode Apply first.' }
$classId = $classes[0].id
Write-Host "Class id $classId ($($classes[0].studentCount) students)"

$recs = @(Invoke-Api -Method Post -Path "/api/v1/teacher/classes/$classId/recommendations/refresh" -Csrf)
Write-Host "Recommendations after refresh: $($recs.Count)"
foreach ($rec in $recs) { Write-Host ("  #{0} {1} {2} {3}" -f $rec.id, $rec.studentName, $rec.skillCode, $rec.status) }

if (-not $SkipApprove) {
  # NUM-04 (ordering numbers): the teacher picks the "Sap xep cac so" exercise, due in three days at 20:00 (UTC+7).
  $ordering = [regex]::Unescape('S\u1eafp x\u1ebfp c\u00e1c s\u1ed1')
  $target = $recs | Where-Object { $_.skillCode -eq 'NUM-04' -and $_.status -eq 'PENDING' } | Select-Object -First 1
  if (-not $target) {
    Write-Host 'No pending NUM-04 recommendation to approve; skipped.'
  } else {
    $choice = $target.exerciseChoices | Where-Object { $_.title -eq $ordering } | Select-Object -First 1
    if (-not $choice) { throw 'The ordering exercise is not among the suggested choices.' }
    $zone = [TimeZoneInfo]::FindSystemTimeZoneById('SE Asia Standard Time')
    $localDue = [datetime]::SpecifyKind(([datetime]::UtcNow.AddHours(7).Date.AddDays(3).AddHours(20)), [DateTimeKind]::Unspecified)
    $dueUtc = [TimeZoneInfo]::ConvertTimeToUtc($localDue, $zone).ToString('yyyy-MM-ddTHH:mm:ssZ')
    $body = @{ recommendationIds = @($target.id); decision = 'MODIFIED'; exerciseId = $choice.id; dueAt = $dueUtc } | ConvertTo-Json
    $result = Invoke-Api -Method Post -Path "/api/v1/teacher/classes/$classId/recommendations/review-batch" -Body $body -Csrf
    Write-Host "Approved #$($target.id) for $($target.studentName) -> assignment $($result.assignmentId), due $dueUtc"
  }
}
Write-Host 'Done. Open /teacher/errors to see the groups.'
