<#
  Terapkan migrasi Prisma + seed ke project Supabase, lalu pastikan bucket
  storage ada. Rahasia HANYA dibaca dari .secrets/supabase.env (lokal,
  di-ignore git) dan tidak pernah dicetak.

  Pakai:
    powershell -ExecutionPolicy Bypass -File scripts/apply-supabase.ps1
#>
$ErrorActionPreference = 'Stop'

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$secretsPath = Join-Path $repoRoot '.secrets\supabase.env'
$examplePath = Join-Path $repoRoot 'scripts\supabase.env.example'

if (-not (Test-Path $secretsPath)) {
  Write-Host "File rahasia belum ada. Salin template dulu:" -ForegroundColor Yellow
  Write-Host "  Copy-Item `"$examplePath`" `"$secretsPath`"" -ForegroundColor Cyan
  exit 1
}

# Baca key=value tanpa mencetak nilai.
$cfg = @{}
$lines = @(Get-Content $secretsPath -ErrorAction SilentlyContinue)
foreach ($line in $lines) {
  if ($null -eq $line) { continue }
  $trim = $line.Trim()
  if ($trim -eq '' -or $trim.StartsWith('#')) { continue }
  $idx = $trim.IndexOf('=')
  if ($idx -lt 1) { continue }
  $key = $trim.Substring(0, $idx).Trim()
  $val = $trim.Substring($idx + 1).Trim()
  if ($val.Length -ge 2) {
    $q1 = $val.Substring(0, 1); $q2 = $val.Substring($val.Length - 1, 1)
    if (($q1 -eq '"' -and $q2 -eq '"') -or ($q1 -eq "'" -and $q2 -eq "'")) {
      $val = $val.Substring(1, $val.Length - 2)
    }
  }
  $cfg[$key] = $val
}

$ref        = $cfg['SUPABASE_PROJECT_REF']
$region     = if ($cfg['SUPABASE_REGION']) { $cfg['SUPABASE_REGION'] } else { 'ap-southeast-1' }
$dbPassword = $cfg['SUPABASE_DB_PASSWORD']
$serviceKey = $cfg['SUPABASE_SERVICE_ROLE_KEY']
$poolerHost = if ($cfg['SUPABASE_POOLER_HOST']) { $cfg['SUPABASE_POOLER_HOST'] } else { "aws-0-$region.pooler.supabase.com" }

$databaseUrl = $cfg['DATABASE_URL']
$directUrl   = $cfg['DIRECT_URL']

if (-not $databaseUrl -or -not $directUrl) {
  if (-not $ref -or -not $dbPassword) {
    Write-Host "Isi SUPABASE_PROJECT_REF dan SUPABASE_DB_PASSWORD di .secrets/supabase.env," -ForegroundColor Red
    Write-Host "atau isi DATABASE_URL & DIRECT_URL persis dari dashboard Supabase." -ForegroundColor Red
    exit 1
  }
  $enc = [uri]::EscapeDataString($dbPassword)
  $directUrl   = "postgresql://postgres.$ref`:$enc@$poolerHost`:5432/postgres"
  $databaseUrl = "postgresql://postgres.$ref`:$enc@$poolerHost`:6543/postgres?pgbouncer=true&connection_limit=1"
}

$supabaseUrl = $cfg['SUPABASE_URL']
if (-not $supabaseUrl -and $ref) { $supabaseUrl = "https://$ref.supabase.co" }
$bucket = if ($cfg['SUPABASE_STORAGE_BUCKET']) { $cfg['SUPABASE_STORAGE_BUCKET'] } else { 'fitquest' }

$env:DATABASE_URL = $databaseUrl
$env:DIRECT_URL   = $directUrl

Push-Location $repoRoot
try {
  Write-Host "==> Prisma migrate deploy ke Supabase..." -ForegroundColor Cyan
  npm run db:deploy
  if ($LASTEXITCODE -ne 0) { throw 'db:deploy gagal' }

  Write-Host "==> Seed data referensi (idempotent)..." -ForegroundColor Cyan
  $env:DATABASE_URL = $directUrl
  npm run db:seed -w backend
  if ($LASTEXITCODE -ne 0) { throw 'db:seed gagal' }

  if ($serviceKey -and $supabaseUrl) {
    Write-Host "==> Pastikan bucket storage '$bucket' (public, 8MB, MIME allowlist)..." -ForegroundColor Cyan
    $env:SUPABASE_URL = $supabaseUrl
    $env:SUPABASE_SERVICE_ROLE_KEY = $serviceKey
    $env:SUPABASE_STORAGE_BUCKET = $bucket
    node scripts/create-bucket.mjs
    if ($LASTEXITCODE -ne 0) { throw 'create-bucket gagal' }
  } else {
    Write-Host "Lewati bucket: SUPABASE_SERVICE_ROLE_KEY / project ref belum diisi." -ForegroundColor Yellow
  }
}
finally {
  Pop-Location
  'DATABASE_URL','DIRECT_URL','SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY','SUPABASE_STORAGE_BUCKET' |
    ForEach-Object { Remove-Item "Env:$_" -ErrorAction SilentlyContinue }
}

Write-Host "Selesai: migrasi + seed (+ bucket) diterapkan ke Supabase." -ForegroundColor Green
