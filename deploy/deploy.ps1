<#
  Build the site and publish dist/ to Cloudflare Pages (project "buildflow", https://buildflow.info).

  The films, stills and turntable frames are not in git (see .gitignore), so this has to run
  on a machine that has them in public/. The script stops before uploading if any are missing.

  First time only:  npx wrangler login
  Usage:
    npm run deploy                                   # build + publish to production
    .\deploy\deploy.ps1 -Preview                     # publish to a preview URL instead
    .\deploy\deploy.ps1 -SkipBuild                   # publish the existing dist/
#>
param(
  [string]$Project = 'buildflow',
  [string]$ProductionBranch = 'main',
  [switch]$Preview,
  [switch]$SkipBuild
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$dist = Join-Path $root 'dist'
Set-Location $root

function Invoke-Wrangler {
  & npx --no-install wrangler @args
  if ($LASTEXITCODE -ne 0) { throw "wrangler $($args -join ' ') failed ($LASTEXITCODE)" }
}

# 1. Signed in?
& npx --no-install wrangler whoami *> $null
if ($LASTEXITCODE -ne 0) { throw 'Not signed in to Cloudflare. Run: npx wrangler login' }

# 2. Build
if (-not $SkipBuild) {
  npm run build
  if ($LASTEXITCODE -ne 0) { throw 'npm run build failed' }
}

# 3. Check that the media that only live on this machine made it into dist/
$required = @(
  @{ Path = 'index.html';                Min = 1 },
  @{ Path = '404.html';                  Min = 1 },
  @{ Path = '_headers';                  Min = 1 },
  @{ Path = 'viewer/orbit/800/*.webp';   Min = 72 },
  @{ Path = 'viewer/orbit/1600/*.webp';  Min = 72 },
  @{ Path = 'viewer/zoom/*.mp4';         Min = 2 },
  @{ Path = 'buildflow/*.mp4';           Min = 2 },
  @{ Path = 'buildflow/*-poster.webp';   Min = 2 },
  @{ Path = 'buildflow/stills/*.webp';   Min = 1 }
)
$missing = @()
foreach ($r in $required) {
  $n = @(Get-ChildItem -Path (Join-Path $dist $r.Path) -File -ErrorAction SilentlyContinue).Count
  if ($n -lt $r.Min) { $missing += "$($r.Path) (found $n, need $($r.Min))" }
}
# Cloudflare Pages refuses files over 25 MiB
$tooBig = @(Get-ChildItem -Path $dist -Recurse -File | Where-Object { $_.Length -gt 25MB })
foreach ($f in $tooBig) { $missing += "$($f.FullName.Substring($dist.Length + 1)) is $([math]::Round($f.Length / 1MB, 1)) MB (limit 25 MB)" }
if ($missing.Count) {
  throw "dist/ is not ready, not uploading:`n  " + ($missing -join "`n  ")
}

# 4. Create the Pages project on the first run
$projects = (& npx --no-install wrangler pages project list --json) | Out-String | ConvertFrom-Json
if (-not ($projects | Where-Object { $_.'Project Name' -eq $Project -or $_.name -eq $Project })) {
  Write-Host "Creating Cloudflare Pages project '$Project'..."
  Invoke-Wrangler pages project create $Project --production-branch=$ProductionBranch
}

# 5. Publish. Pages uploads only files that changed and switches over in one step.
$branch = $ProductionBranch
if ($Preview) { $branch = 'preview' }
$commit = (git rev-parse --short HEAD 2>$null)
$message = (git log -1 --pretty=%s 2>$null)
Invoke-Wrangler pages deploy $dist --project-name=$Project --branch=$branch `
  --commit-hash=$commit --commit-message="$message" --commit-dirty=true

if ($Preview) { Write-Host "Preview published (see the URL above)." }
else { Write-Host "Published to production: https://$Project.pages.dev (and your custom domain once it is connected)." }
