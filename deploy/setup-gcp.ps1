<#
  One-time setup: a public Cloud Storage bucket served through a global external HTTPS load balancer
  with Cloud CDN and a Google-managed certificate. Safe to run again: anything that exists is skipped.

  What it creates (all names start with -Name, default "buildflow"):
    gs://<Bucket>                 the files, public read, index.html / 404.html as website pages
    <Name>-ip                     a global static IP; point your domain's A record at it
    <Name>-backend                backend bucket with Cloud CDN and automatic compression
    <Name>-map                    URL map that serves the bucket
    <Name>-cert                   Google-managed SSL certificate for -Domain
    <Name>-https / -https-rule    HTTPS proxy and forwarding rule on port 443
    <Name>-redirect / -http ...   port 80 sends everyone to HTTPS

  Without -Domain there is no certificate and port 80 serves the site directly, so you can check it
  on http://<ip>/ before the domain is ready. Run again with -Domain to add HTTPS.

  Usage:
    .\deploy\setup-gcp.ps1 -Project my-project -Bucket buildflow-site
    .\deploy\setup-gcp.ps1 -Project my-project -Bucket buildflow-site -Domain buildflow.de,www.buildflow.de
#>
param(
  [Parameter(Mandatory = $true)][string]$Project,
  [Parameter(Mandatory = $true)][string]$Bucket,
  [string[]]$Domain = @(),
  [string]$Name = 'buildflow',
  [string]$Location = 'EU'
)

$ErrorActionPreference = 'Stop'

function Invoke-Gcloud {
  & gcloud @args --project $Project
  if ($LASTEXITCODE -ne 0) { throw "gcloud $($args -join ' ') failed ($LASTEXITCODE)" }
}
function Test-Gcloud {
  # Windows PowerShell turns redirected stderr into an error under 'Stop'; a missing resource is expected here.
  $ErrorActionPreference = 'Continue'
  & gcloud @args --project $Project --format='value(name)' 2>$null | Out-Null
  return ($LASTEXITCODE -eq 0)
}
function Step($what, $exists, $create) {
  if (& $exists) { Write-Host "  exists   $what" } else { Write-Host "  create   $what"; & $create }
}

$ip       = "$Name-ip"
$backend  = "$Name-backend"
$map      = "$Name-map"
$cert     = "$Name-cert"
$https    = "$Name-https"
$redirect = "$Name-redirect"
$http     = "$Name-http"

Write-Host "Project $Project, bucket gs://$Bucket"

Write-Host "APIs"
Invoke-Gcloud services enable compute.googleapis.com storage.googleapis.com

Write-Host "Bucket"
Step "gs://$Bucket" { Test-Gcloud storage buckets describe "gs://$Bucket" } {
  Invoke-Gcloud storage buckets create "gs://$Bucket" --location=$Location --uniform-bucket-level-access
}
Invoke-Gcloud storage buckets update "gs://$Bucket" --web-main-page-suffix=index.html --web-error-page=404.html
# Fails if the organization enforces public access prevention; then allow it for this bucket first.
Invoke-Gcloud storage buckets add-iam-policy-binding "gs://$Bucket" --member=allUsers --role=roles/storage.objectViewer

Write-Host "Load balancer"
Step $ip { Test-Gcloud compute addresses describe $ip --global } {
  Invoke-Gcloud compute addresses create $ip --global --ip-version=IPV4
}
Step $backend { Test-Gcloud compute backend-buckets describe $backend } {
  Invoke-Gcloud compute backend-buckets create $backend --gcs-bucket-name=$Bucket --enable-cdn --compression-mode=AUTOMATIC
}
Step $map { Test-Gcloud compute url-maps describe $map --global } {
  Invoke-Gcloud compute url-maps create $map --default-backend-bucket=$backend --global
}

if ($Domain.Count) {
  Step $cert { Test-Gcloud compute ssl-certificates describe $cert --global } {
    Invoke-Gcloud compute ssl-certificates create $cert --domains=($Domain -join ',') --global
  }
  Step $https { Test-Gcloud compute target-https-proxies describe $https --global } {
    Invoke-Gcloud compute target-https-proxies create $https --url-map=$map --ssl-certificates=$cert --global
  }
  Step "$https-rule" { Test-Gcloud compute forwarding-rules describe "$https-rule" --global } {
    Invoke-Gcloud compute forwarding-rules create "$https-rule" --global --address=$ip `
      --target-https-proxy=$https --ports=443 --load-balancing-scheme=EXTERNAL_MANAGED
  }

  # Port 80: redirect to HTTPS. If an earlier run without -Domain served the site on port 80,
  # point that proxy at the redirect map instead.
  Step $redirect { Test-Gcloud compute url-maps describe $redirect --global } {
    $yaml = Join-Path $env:TEMP "$redirect.yaml"
    @"
name: $redirect
defaultUrlRedirect:
  httpsRedirect: true
  redirectResponseCode: MOVED_PERMANENTLY_DEFAULT
"@ | Out-File -FilePath $yaml -Encoding ascii
    Invoke-Gcloud compute url-maps import $redirect --source=$yaml --global --quiet
    Remove-Item $yaml
  }
  $httpMap = $redirect
} else {
  $httpMap = $map
}

Step $http { Test-Gcloud compute target-http-proxies describe $http --global } {
  Invoke-Gcloud compute target-http-proxies create $http --url-map=$httpMap --global
}
Invoke-Gcloud compute target-http-proxies update $http --url-map=$httpMap --global
Step "$http-rule" { Test-Gcloud compute forwarding-rules describe "$http-rule" --global } {
  Invoke-Gcloud compute forwarding-rules create "$http-rule" --global --address=$ip `
    --target-http-proxy=$http --ports=80 --load-balancing-scheme=EXTERNAL_MANAGED
}

$addr = & gcloud compute addresses describe $ip --global --project $Project --format='value(address)'
Write-Host ""
Write-Host "IP address: $addr"
if ($Domain.Count) {
  Write-Host "Point an A record for $($Domain -join ', ') at $addr."
  Write-Host "The certificate turns ACTIVE 15-60 minutes after DNS resolves. Check with:"
  Write-Host "  gcloud compute ssl-certificates describe $cert --global --project $Project --format='value(managed.status)'"
} else {
  Write-Host "No domain yet: after the first deploy the site is on http://$addr/"
}
Write-Host "Next: .\deploy\deploy.ps1 -Bucket $Bucket -Project $Project"
