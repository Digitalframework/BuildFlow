<#
  Build the site and upload dist/ to the Cloud Storage bucket behind the load balancer.

  The films, stills and turntable frames are not in git (see .gitignore), so this has to run
  on a machine that has them in public/. The script stops before uploading if any are missing.

  Usage:
    .\deploy\deploy.ps1 -Bucket buildflow-site
    .\deploy\deploy.ps1 -Bucket buildflow-site -SkipBuild      # upload the existing dist/
    .\deploy\deploy.ps1 -Bucket buildflow-site -Invalidate     # also flush the Cloud CDN cache
#>
param(
  [Parameter(Mandatory = $true)][string]$Bucket,
  [string]$Project = '',
  [string]$UrlMap = 'buildflow-map',
  [switch]$SkipBuild,
  [switch]$Invalidate
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$dist = Join-Path $root 'dist'
$dest = "gs://$Bucket"
$projectArgs = @()
if ($Project) { $projectArgs = @('--project', $Project) }

function Invoke-Gcloud {
  & gcloud @args @projectArgs
  if ($LASTEXITCODE -ne 0) { throw "gcloud $($args -join ' ') failed ($LASTEXITCODE)" }
}

# 1. Build
if (-not $SkipBuild) {
  Push-Location $root
  try {
    npm run build
    if ($LASTEXITCODE -ne 0) { throw 'npm run build failed' }
  } finally { Pop-Location }
}

# 2. Check that the media that only live on this machine made it into dist/
$required = @(
  @{ Path = 'index.html';                         Min = 1 },
  @{ Path = '404.html';                           Min = 1 },
  @{ Path = 'viewer/orbit/800/*.webp';            Min = 72 },
  @{ Path = 'viewer/orbit/1600/*.webp';           Min = 72 },
  @{ Path = 'viewer/zoom/*.mp4';                  Min = 2 },
  @{ Path = 'buildflow/*.mp4';                    Min = 2 },
  @{ Path = 'buildflow/*-poster.webp';            Min = 2 },
  @{ Path = 'buildflow/stills/*.webp';            Min = 1 }
)
$missing = @()
foreach ($r in $required) {
  $n = @(Get-ChildItem -Path (Join-Path $dist $r.Path) -File -ErrorAction SilentlyContinue).Count
  if ($n -lt $r.Min) { $missing += "$($r.Path) (found $n, need $($r.Min))" }
}
if ($missing.Count) {
  throw "dist/ is incomplete, not uploading:`n  " + ($missing -join "`n  ") + "`nCopy the media into public/ and build again."
}

# 3. Upload. Order matters: new bundles and media first, then the HTML that points at them,
#    and only then delete what the new version no longer uses, so no visitor sees a broken page.
$noHtml = '.*\.html$'
$appDir = '^_app[/\\].*'   # gcloud matches against the local relative path, which uses \ on Windows

Write-Host "Uploading hashed bundles (cached for a year)..."
if (Test-Path (Join-Path $dist '_app')) {
  Invoke-Gcloud storage rsync (Join-Path $dist '_app') "$dest/_app" --recursive `
    --cache-control='public, max-age=31536000, immutable'
}

Write-Host "Uploading media, scripts and styles (cached for an hour)..."
Invoke-Gcloud storage rsync $dist $dest --recursive `
  --exclude="$appDir|$noHtml" `
  --cache-control='public, max-age=3600'

Write-Host "Uploading pages (always revalidated)..."
Invoke-Gcloud storage rsync $dist $dest --recursive `
  --exclude='^(?!.*\.html$).*' `
  --cache-control='no-cache'

Write-Host "Removing files the new version no longer uses..."
Invoke-Gcloud storage rsync $dist $dest --recursive --delete-unmatched-destination-objects

if ($Invalidate) {
  Write-Host "Flushing the Cloud CDN cache..."
  Invoke-Gcloud compute url-maps invalidate-cdn-cache $UrlMap --path='/*' --global --async
}

Write-Host "Done. Uploaded $dist to $dest."
