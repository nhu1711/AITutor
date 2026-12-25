param(
  [string]$ApiBase = 'http://localhost:8080',
  [string]$Teacher = 'demo_teacher',
  [switch]$SkipApprove
)

# After run-demo-reset.ps1 -Mode Apply: read the Support suggestions of the demo class through the real API
# (one suggestion per wrong question, worked out from the latest answers) and, unless -SkipApprove, hand one
# review assignment to the student who got the ordering questions wrong, so the Support screen shows one
# finished case next to the open ones.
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
  try { $response = Invoke-WebRequest @call }
  catch {
    $detail = ''
    if ($_.Exception.Response) { $detail = (New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream(), [System.Text.Encoding]::UTF8)).ReadToEnd() }
    throw "$Method $Path failed: $($_.Exception.Message) $detail"
  }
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

$recs = @(Invoke-Api -Method Get -Path "/api/v1/teacher/classes/$classId/recommendations")
$open = @($recs | Where-Object { $_.status -eq 'PENDING' })
Write-Host "Suggestions (one per wrong question): $($open.Count) open, $($recs.Count - $open.Count) already decided"
foreach ($rec in $open) { Write-Host ("  {0} | {1} | {2}" -f $rec.studentName, $rec.skillCode, $rec.exerciseTitle) }

function Send-Review($group, [string]$what) {
  $zone = [TimeZoneInfo]::FindSystemTimeZoneById('SE Asia Standard Time')
  $localDue = [datetime]::SpecifyKind(([datetime]::UtcNow.AddHours(7).Date.AddDays(3).AddHours(20)), [DateTimeKind]::Unspecified)
  $dueUtc = [TimeZoneInfo]::ConvertTimeToUtc($localDue, $zone).ToString('yyyy-MM-ddTHH:mm:ssZ')
  $items = @($group | ForEach-Object { @{ studentId = $_.studentId; exerciseId = $_.exerciseId; attemptId = $_.attemptId } })
  $body = @{ items = $items; decision = 'ACCEPTED'; dueAt = $dueUtc } | ConvertTo-Json -Depth 5
  $result = Invoke-Api -Method Post -Path "/api/v1/teacher/classes/$classId/recommendations/review-batch" -Body $body -Csrf
  Write-Host "Gave $($result.reviewed) review question(s) ($what) to $(@($group)[0].studentName) -> assignment $($result.assignmentIds -join ','), due $dueUtc"
}

if (-not $SkipApprove) {
  # 1) NUM-04 (ordering numbers): the teacher gives one student all of their wrong NUM-04 questions, due in three days at 20:00 (UTC+7).
  $target = $open | Where-Object { $_.skillCode -eq 'NUM-04' } | Group-Object studentId | Sort-Object Count -Descending | Select-Object -First 1
  if (-not $target) { Write-Host 'No open NUM-04 suggestion to approve; skipped.' }
  else { Send-Review $target.Group 'NUM-04' }

  # 2) The student the demo parent account is linked to gets a review for the questions she got wrong while practising,
  #    so the Parent "Bai duoc giao" page has a finished review next to tests and practice. Her test mistakes stay open.
  #    "Bao Anh" is built from code points so this file stays ASCII and works in Windows PowerShell 5.1.
  $childName = 'B' + [char]0x1EA3 + 'o Anh'
  $mine = @($open | Where-Object { $_.studentName -eq $childName -and $_.context -eq 'PRACTICE' })
  if ($mine.Count -eq 0) { Write-Host "No open practice suggestion for the parent's child; skipped." }
  else { Send-Review $mine 'practice' }
}
Write-Host 'Done. Open /teacher/errors to see the groups.'
