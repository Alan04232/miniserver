# Run locally, never in a public repo or CI. Requires JDK keytool and GitHub CLI.
$ErrorActionPreference = 'Stop'
$repo = 'Alan04232/miniserver'
$dir = Join-Path $env:USERPROFILE '.helix-signing'
$key = Join-Path $dir 'helix-release.p12'
$cert = Join-Path $dir 'helix-release.cer'
function Check-Exit { if ($LASTEXITCODE -ne 0) { throw 'Command failed. Signing key (if created) is preserved.' } }
Get-Command keytool, gh -ErrorAction Stop | Out-Null
gh auth status
Check-Exit
New-Item -ItemType Directory -Force -Path $dir | Out-Null
if (!(Test-Path $key)) {
    keytool -genkeypair -keystore $key -storetype PKCS12 -alias helix -keyalg RSA -keysize 3072 -validity 10000 -dname 'CN=HELIX Android'
    Check-Exit
} else { Write-Host 'Using existing signing key. Do not replace it.' }
keytool -exportcert -keystore $key -alias helix -file $cert
Check-Exit
$fingerprint = (Get-FileHash -Algorithm SHA256 -Path $cert).Hash.ToLowerInvariant()
[Convert]::ToBase64String([IO.File]::ReadAllBytes($key)) | gh secret set HELIX_SIGNING_KEYSTORE_BASE64 --repo $repo
Check-Exit
Write-Host 'Enter the same keystore password when GitHub CLI prompts for the secret.'
gh secret set HELIX_SIGNING_PASSWORD --repo $repo
Check-Exit
gh variable set HELIX_SIGNING_CERT_SHA256 --repo $repo --body $fingerprint
Check-Exit
Write-Host "Signing setup complete. Keep a secure offline backup of $key and its password."
