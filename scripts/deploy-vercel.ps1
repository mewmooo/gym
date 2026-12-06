<#
  Buat project Vercel, set Environment Variables (Production), lalu deploy.
  Rahasia dibaca dari .secrets/vercel.env + .secrets/supabase.env (lokal,
  di-ignore git) dan tidak pernah dicetak.

  Pakai:
    powershell -ExecutionPolicy Bypass -File scripts/deploy-vercel.ps1
#>
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$vercelSecrets = Join-Path $repoRoot '.secrets\vercel.env'
$supabaseSecrets = Join-Path $repoRoot '.secrets\supabase.env'

function Read-EnvFile([string]$path) {
  $cfg = @{}
  if (-not (Test-Path $path)) { return $cfg }
  foreach ($line in @(Get-Content $path -ErrorAction SilentlyContinue)) {
    if ($null -eq $line) { continue }
    $t = $line.Trim()
    if ($t -eq '' -or $t.StartsWith('#')) { continue }
    $i = $t.IndexOf('=')
    if ($i -lt 1) { continue }
    $k = $t.Substring(0, $i).Trim()
    $v = $t.Substring($i + 1).Trim()
    if ($v.Length -ge 2) {
      $a = $v.Substring(0, 1); $b = $v.Substring($v.Length - 1, 1)
      if (($a -eq '"' -and $b -eq '"') -or ($a -eq "'" -and $b -eq "'")) { $v = $v.Substring(1, $v.Length - 2) }
    }
    $cfg[$k] = $v
  }
  return $cfg
}

if (-not (Test-Path $vercelSecrets)) {
  Write-Host "File .secrets/vercel.env belum ada. Salin template:" -ForegroundColor Yellow
  Write-Host "  Copy-Item scripts\vercel.env.example .secrets\vercel.env" -ForegroundColor Cyan
  exit 1
}

$v = Read-EnvFile $vercelSecrets
$s = Read-EnvFile $supabaseSecrets

$token = $v['VERCEL_TOKEN']
if (-not $token) {
  Write-Host "Isi VERCEL_TOKEN di .secrets/vercel.env." -ForegroundColor Red
  Write-Host "Buat di https://vercel.com/account/tokens (bisa dicabut setelah selesai)." -ForegroundColor Yellow
  exit 1
}

$project = if ($v['VERCEL_PROJECT_NAME']) { $v['VERCEL_PROJECT_NAME'] } else { 'fitquest' }
$scope = $v['VERCEL_SCOPE']
$frontendUrl = $v['FRONTEND_URL']
$teamQ = if ($scope) { "slug=$([uri]::EscapeDataString($scope))" } else { '' }
function WithTeam([string]$path) {
  if (-not $teamQ) { return $path }
  if ($path.Contains('?')) { return "$path&$teamQ" }
  return "$path`?$teamQ"
}

# --- Resolve Supabase connection values (same rules as apply-supabase.ps1) ---
$ref = $s['SUPABASE_PROJECT_REF']
$region = if ($s['SUPABASE_REGION']) { $s['SUPABASE_REGION'] } else { 'ap-southeast-1' }
$dbPassword = $s['SUPABASE_DB_PASSWORD']
$serviceKey = $s['SUPABASE_SERVICE_ROLE_KEY']
$poolerHost = if ($s['SUPABASE_POOLER_HOST']) { $s['SUPABASE_POOLER_HOST'] } else { "aws-1-$region.pooler.supabase.com" }
$databaseUrl = $s['DATABASE_URL']
$directUrl = $s['DIRECT_URL']
if (-not $databaseUrl -or -not $directUrl) {
  if (-not $ref -or -not $dbPassword) { throw 'Data Supabase di .secrets/supabase.env belum lengkap.' }
  $enc = [uri]::EscapeDataString($dbPassword)
  $directUrl = "postgresql://postgres.$ref`:$enc@$poolerHost`:5432/postgres?sslmode=require"
  $databaseUrl = "postgresql://postgres.$ref`:$enc@$poolerHost`:6543/postgres?pgbouncer=true&connection_limit=1&sslmode=require"
}
$supabaseUrl = if ($s['SUPABASE_URL']) { $s['SUPABASE_URL'] } else { "https://$ref.supabase.co" }
$bucket = if ($s['SUPABASE_STORAGE_BUCKET']) { $s['SUPABASE_STORAGE_BUCKET'] } else { 'fitquest' }

# --- JWT secret: reuse if present, else generate + persist locally ---
$jwt = $v['JWT_SECRET']
if (-not $jwt) {
  $chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
  $bytes = New-Object byte[] 48
  [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
  $jwt = -join ($bytes | ForEach-Object { $chars[$_ % $chars.Length] })
  Add-Content -Path $vercelSecrets -Value "JWT_SECRET=$jwt"
}

$envVars = [ordered]@{
  NODE_ENV                    = 'production'
  FRONTEND_URL                = $frontendUrl
  DATABASE_URL                = $databaseUrl
  DIRECT_URL                  = $directUrl
  JWT_SECRET                  = $jwt
  JWT_ACCESS_TTL              = '900'
  JWT_REFRESH_TTL             = '2592000'
  COOKIE_SECURE               = 'true'
  APP_TIMEZONE                = 'Asia/Jakarta'
  STORAGE_DRIVER              = 'supabase'
  SUPABASE_URL                = $supabaseUrl
  SUPABASE_SERVICE_ROLE_KEY   = $serviceKey
  SUPABASE_STORAGE_BUCKET     = $bucket
}
foreach ($k in @('AI_GATEWAY_URL','AI_API_KEY','AI_MODEL_TEXT','AI_MODEL_VISION','AI_MAX_TOKENS','AI_TIMEOUT_MS')) {
  if ($v[$k]) { $envVars[$k] = $v[$k] }
}

$headers = @{ Authorization = "Bearer $token"; 'Content-Type' = 'application/json' }
function Invoke-Vercel([string]$method, [string]$path, $body) {
  $params = @{ Method = $method; Uri = "https://api.vercel.com$path"; Headers = $headers; ErrorAction = 'Stop' }
  if ($null -ne $body) { $params.Body = ($body | ConvertTo-Json -Depth 8 -Compress) }
  try { return Invoke-RestMethod @params }
  catch {
    $detail = ''
    try {
      $stream = $_.Exception.Response.GetResponseStream()
      if ($stream) { $detail = (New-Object System.IO.StreamReader($stream)).ReadToEnd() }
    } catch { }
    throw "Vercel API $method $path gagal: $($_.Exception.Message) $detail"
  }
}

# --- Ensure project exists ---
$projectPath = "/v9/projects/$([uri]::EscapeDataString($project))"
$projObj = $null
try { $projObj = Invoke-Vercel 'GET' (WithTeam $projectPath) $null }
catch { $projObj = $null }

if (-not $projObj) {
  $projObj = Invoke-Vercel 'POST' (WithTeam '/v11/projects') @{ name = $project }
  Write-Host "Project Vercel dibuat: $($projObj.name)" -ForegroundColor Green
} else {
  Write-Host "Project Vercel sudah ada: $project" -ForegroundColor Cyan
}

if (-not $frontendUrl) {
  try {
    $domains = Invoke-Vercel 'GET' (WithTeam "/v9/projects/$($projObj.id)/domains") $null
    $dom = ($domains.domains | Where-Object { $_.verified } | Select-Object -First 1)
    if ($dom) { $frontendUrl = "https://$($dom.name)" }
  } catch { }
  if (-not $frontendUrl) { $frontendUrl = "https://$project.vercel.app" }
}
Write-Host "FRONTEND_URL: $frontendUrl" -ForegroundColor Cyan

# --- Upsert env vars (Production) ---
Write-Host "==> Set Environment Variables (Production)..." -ForegroundColor Cyan
foreach ($key in $envVars.Keys) {
  $body = @{ key = $key; value = [string]$envVars[$key]; type = 'encrypted'; target = @('production') }
  Invoke-Vercel 'POST' (WithTeam "/v10/projects/$([uri]::EscapeDataString($project))/env?upsert=true") $body | Out-Null
}
Write-Host ("    {0} variabel diset." -f $envVars.Count) -ForegroundColor Green

# --- Link + deploy via CLI (uploads source, builds on Vercel) ---
Push-Location $repoRoot
# Native CLIs (vercel/npx) write progress to stderr; don't let that become a
# terminating error. We verify success via the Vercel API below instead.
$ErrorActionPreference = 'Continue'
try {
  $scopeArgs = @()
  if ($scope) { $scopeArgs = @('--scope', $scope) }

  Write-Host "==> Link project..." -ForegroundColor Cyan
  npx --silent --yes vercel link --yes --project $project --token $token @scopeArgs
  if ($LASTEXITCODE -ne 0) { throw 'vercel link gagal' }

  Write-Host "==> Deploy production..." -ForegroundColor Cyan
  $deployOut = npx --silent --yes vercel deploy --prod --yes --token $token @scopeArgs 2>&1
  $deployOut | ForEach-Object {
    $_ -replace 'postgres(ql)?://[^ @]+@','postgresql://***@' -replace 'vcp_[A-Za-z0-9]+','vcp_***'
  }

  $deps = Invoke-Vercel 'GET' (WithTeam "/v6/deployments?projectId=$($projObj.id)&limit=1") $null
  $latest = $deps.deployments[0]
  Write-Host ("Deployment state: " + $latest.state) -ForegroundColor Cyan
  if ($latest.state -ne 'READY') {
    throw "vercel deploy gagal (state=$($latest.state)); buka Inspect URL untuk log"
  }
  Write-Host ("Deployment URL: https://" + $latest.url) -ForegroundColor Green
}
finally { Pop-Location }

Write-Host "Selesai. Production: $frontendUrl" -ForegroundColor Green
Write-Host "Cek: $frontendUrl/api/v1/health" -ForegroundColor Green
