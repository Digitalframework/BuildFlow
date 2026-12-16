<#
  Build the site and publish dist/ to Cloudflare Pages (project "coresai", https://coresai.pages.dev and https://buildflow.info).

  The films, stills and turntable frames are not in git (see .gitignore), so this has to run
  on a machine that has them in public/. The script stops before uploading if any are missing.

  First time only:  npx wrangler login
  Usage:
    npm run deploy                                   # build + publish to production
    .\deploy\deploy.ps1 -Preview                     # publish to a preview URL instead
    .\deploy\deploy.ps1 -SkipBuild                   # publish the existing dist/
#>
param(
  [string]$Project = 'coresai',   # also the address: https://coresai.pages.dev
  [string]$ProductionBranch = 'main',
  [switch]$Preview,
  [switch]$SkipBuild
)

# 'Continue', not 'Stop': Windows PowerShell turns any stderr line of a program (npm notices, VS Code's
# "Debugger attached.") into a terminating error under 'Stop'. Every step checks $LASTEXITCODE instead.
$ErrorActionPreference = 'Continue'
$root = Split-Path -Parent $PSScriptRoot
$dist = Join-Path $root 'dist'
Set-Location $root

# Wrangler is called through npx.cmd with an explicit argument array: handing $args on to npx.ps1 (what a
# bare "npx" means in PowerShell) loses them, and Wrangler then only prints its help and exits 0.
function Invoke-Wrangler([string[]]$Argv) {
  $all = @('--no-install', 'wrangler') + $Argv
  & npx.cmd @all
  if ($LASTEXITCODE -ne 0) { throw "wrangler $($Argv -join ' ') failed ($LASTEXITCODE)" }
}
function Get-PagesProject {
  $json = (& npx.cmd --no-install wrangler pages project list --json 2>$null) | Out-String
  if ($LASTEXITCODE -ne 0) { throw 'wrangler pages project list failed' }
  $i = $json.IndexOf('[')   # skip anything printed before the JSON
  if ($i -lt 0) { return $null }
  return $json.Substring($i) | ConvertFrom-Json | Where-Object { $_.'Project Name' -eq $Project -or $_.name -eq $Project } | Select-Object -First 1
}

# 1. Signed in?
& npx.cmd --no-install wrangler whoami *> $null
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
  @{ Path = 'coresai/*.mp4';             Min = 2 },
  @{ Path = 'coresai/*-poster.webp';     Min = 2 },
  @{ Path = 'coresai/stills/*.webp';     Min = 1 }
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
if (-not (Get-PagesProject)) {
  Write-Host "Creating Cloudflare Pages project '$Project'..."
  Invoke-Wrangler @('pages', 'project', 'create', $Project, "--production-branch=$ProductionBranch")
  if (-not (Get-PagesProject)) { throw "Project '$Project' was not created; see the Wrangler output above." }
}

# 5. Publish. Pages uploads only files that changed and switches over in one step.
$branch = $ProductionBranch
if ($Preview) { $branch = 'preview' }
$commit = (git rev-parse --short HEAD 2>$null)
$message = (git log -1 --pretty=%s 2>$null)
Invoke-Wrangler @('pages', 'deploy', $dist, "--project-name=$Project", "--branch=$branch",
  "--commit-hash=$commit", "--commit-message=$message", '--commit-dirty=true')

if ($Preview) { Write-Host "Preview published (see the URL above)." }
else {
  # pages.dev names are shared by all Cloudflare users, so the project's address can differ from its name
  # (coresai-xyz.pages.dev when the name is taken): read it from Cloudflare instead of guessing
  $p = Get-PagesProject
  $domains = ''
  if ($p) { $domains = (@($p.'Project Domains') + @($p.domains) | Where-Object { $_ }) -join ', ' }
  if ($domains) { Write-Host "Published to production: $domains" }
  else { Write-Host "Published to production. The address is in the 'Deployment complete' line above." }
}
