$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\workspace-env.ps1"
Set-Location (Split-Path -Parent $PSScriptRoot)
foreach ($command in @('flutter', 'cargo', 'rustup', 'java')) {
    if (-not (Get-Command $command -ErrorAction SilentlyContinue)) { throw "Missing $command. Install project-local tools or use GitHub Actions." }
}
function Invoke-Checked([string]$Program, [string[]]$Arguments) {
    & $Program @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Program failed: $LASTEXITCODE" }
}
Invoke-Checked cargo @('fmt', '--manifest-path', 'core/Cargo.toml', '--check')
Invoke-Checked cargo @('clippy', '--manifest-path', 'core/Cargo.toml', '--all-targets', '--', '-D', 'warnings')
Invoke-Checked cargo @('test', '--manifest-path', 'core/Cargo.toml')
Invoke-Checked 'C:\Program Files\Git\bin\bash.exe' @('tool/bootstrap.sh')
Push-Location core
try { Invoke-Checked cargo @('ndk', '-t', 'armeabi-v7a', '--platform', '24', '-o', '../android/app/src/main/jniLibs', 'build', '--release') } finally { Pop-Location }
Invoke-Checked flutter @('analyze')
Invoke-Checked flutter @('test')
Push-Location android
try { Invoke-Checked '.\gradlew.bat' @('app:testDebugUnitTest', '--no-daemon') } finally { Pop-Location }
Invoke-Checked flutter @('build', 'apk', '--release', '--target-platform', 'android-arm', '--split-per-abi')
Copy-Item -LiteralPath 'build\app\outputs\flutter-apk\app-armeabi-v7a-release.apk' -Destination 'dist\miniserver.apk'
Invoke-Checked python @('scripts/verify_apk.py', 'dist/miniserver.apk')
