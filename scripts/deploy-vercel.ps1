#requires -Version 5.1
<#
.SYNOPSIS
  Deploy the Najma agent (static landing + /respond and /health serverless functions) to Vercel, CLI only.

.DESCRIPTION
  Steps:
    1. Build the landing page (Vite) into landing/dist
    2. Resolve auth: $env:VERCEL_TOKEN, else an existing vercel login session, else device login
    3. Create + link the Vercel project, then push environment variables from .env over stdin
    4. vercel deploy --prod --yes (and --verify the two live paths)

  CLI notes (Vercel CLI 69.x):
    - 'vercel link' has no --name; use --project <name>
    - 'vercel env add' needs --environment <env>; the positional environment is deprecated
    - 'vercel env add --value' is deliberately NOT used: the value is piped over stdin
      so no secret ends up in the process argument list

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts\deploy-vercel.ps1

.EXAMPLE
  $env:VERCEL_TOKEN = "<token>"
  powershell -ExecutionPolicy Bypass -File scripts\deploy-vercel.ps1 -ProjectName najma-agent
#>
[CmdletBinding()]
param(
  [string]$ProjectName = 'najma-agent',
  [switch]$Preview,
  [switch]$SkipEnv,
  [string]$Scope = ''
)

# Native commands (npx/vercel) print banners and progress on stderr; with 'Stop' that
# becomes a fatal NativeCommandError. Stay non-terminating and check $LASTEXITCODE.
$ErrorActionPreference = 'Continue'

$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

$vercelArgs = @('--yes', 'vercel@latest')
if ($Scope) { $vercelArgs += @('--scope', $Scope) }

function Invoke-Vercel {
  param([Parameter(ValueFromRemainingArguments = $true)][string[]]$VArgs)
  Write-Host "> vercel $($VArgs -join ' ')" -ForegroundColor DarkGray
  & npx @vercelArgs @VArgs 2>&1
  $code = $LASTEXITCODE
  if ($code -ne 0) { throw "vercel $($VArgs -join ' ') failed (exit $code)" }
}

function Get-EnvValue {
  param([string]$Name)
  # A real value in the process environment wins over the local .env file
  # (this is how a secret handed over outside chat gets in).
  $fromEnv = [Environment]::GetEnvironmentVariable($Name)
  if ($fromEnv -and $fromEnv.Trim()) { return $fromEnv.Trim().Trim('"').Trim("'") }
  if (-not (Test-Path '.env')) { return $null }
  $line = Get-Content '.env' | Where-Object { $_ -match ("^" + [regex]::Escape($Name) + "=") } | Select-Object -First 1
  if (-not $line) { return $null }
  $value = ($line -split '=', 2)[1].Trim()
  $value = $value.Trim('"').Trim("'")
  if (-not $value) { return $null }
  return $value
}

function Test-Placeholder {
  param([string]$Value)
  # .env.example ships fake values like 'your_model_api_key' - never push those.
  return ($Value -match '^your_' -or $Value -match '^<.*>$')
}

Write-Host '== 1/5 build landing ==' -ForegroundColor Cyan
if (Test-Path 'landing\package-lock.json') { npm --prefix landing ci } else { npm --prefix landing install }
if ($LASTEXITCODE -ne 0) { throw 'npm install failed' }
npm --prefix landing run build
if ($LASTEXITCODE -ne 0) { throw 'landing build failed' }

Write-Host '== 2/5 authentication ==' -ForegroundColor Cyan
& npx @vercelArgs whoami *>$null 2>&1
$loggedIn = ($LASTEXITCODE -eq 0)
if (-not $loggedIn -and -not $env:VERCEL_TOKEN) {
  Write-Host 'Not logged in - starting the Vercel device login. Open the URL it prints, confirm, then re-run this script.' -ForegroundColor Yellow
  & npx @vercelArgs login
  Write-Host 'Login finished. Re-run this script to deploy.' -ForegroundColor Green
  exit 0
}
if ($loggedIn) { Write-Host 'Using the existing vercel login session.' -ForegroundColor Green }
else { Write-Host 'Using VERCEL_TOKEN from the environment.' -ForegroundColor Green }

Write-Host "== 3/5 project ($ProjectName) ==" -ForegroundColor Cyan
& npx @vercelArgs project create $ProjectName *>$null 2>&1
if ($LASTEXITCODE -ne 0) { Write-Host '  project already exists' -ForegroundColor DarkGray }
Invoke-Vercel -VArgs @('link', '--yes', '--project', $ProjectName)

if (-not $SkipEnv) {
  Write-Host '== 4/5 environment variables ==' -ForegroundColor Cyan
  $plain = @('LLM_BASE_URL', 'LLM_MODEL', 'LLM_API', 'CORS_ALLOW_ORIGIN')
  $secret = @('LLM_API_KEY', 'NAJMA_API_KEY')
  foreach ($name in ($plain + $secret)) {
    $value = Get-EnvValue $name
    if ($name -eq 'CORS_ALLOW_ORIGIN') { $value = '*' }
    elseif (-not $value) { Write-Host "  skipped $name (not set)" -ForegroundColor DarkGray; continue }
    elseif (Test-Placeholder $value) { Write-Host "  skipped $name (placeholder value)" -ForegroundColor Yellow; continue }
    if ($name -eq 'NAJMA_API_URL') { continue }
    $flag = if ($secret -contains $name) { '--sensitive' } else { '--no-sensitive' }
    # Value goes over stdin, never as a command-line argument.
    $value | & npx @vercelArgs env add $name --environment production --force --project $ProjectName $flag *>$null 2>&1
    if ($LASTEXITCODE -ne 0) { Write-Host "  failed to set $name" -ForegroundColor Red }
    else { Write-Host "  set $name" -ForegroundColor DarkGray }
  }
  # The bank API must be reachable from the public internet to work on Vercel.
  $bankUrl = Get-EnvValue 'NAJMA_API_URL'
  if (-not $bankUrl) { Write-Host '  skipped NAJMA_API_URL (not set)' -ForegroundColor DarkGray }
  elseif ($bankUrl -match '^(https?://)?(localhost|127\.0\.0\.1)') { Write-Host '  skipped NAJMA_API_URL (points at localhost, unreachable from Vercel)' -ForegroundColor Yellow }
  else {
    $bankUrl | & npx @vercelArgs env add NAJMA_API_URL --environment production --force --no-sensitive --project $ProjectName *>$null 2>&1
    if ($LASTEXITCODE -ne 0) { Write-Host '  failed to set NAJMA_API_URL' -ForegroundColor Red } else { Write-Host '  set NAJMA_API_URL' -ForegroundColor DarkGray }
  }
}

Write-Host '== 5/5 deploy ==' -ForegroundColor Cyan
$target = if ($Preview) { 'preview' } else { 'production' }
$deployArgs = @('deploy', '--environment', $target, '--yes', '--project', $ProjectName)
$deployArgs += @('--verify', '--verify-path', '/', '--verify-path', '/api/health')
Invoke-Vercel -VArgs $deployArgs

Write-Host 'Done. Use npx --yes vercel@latest ls to list deployments.' -ForegroundColor Green
