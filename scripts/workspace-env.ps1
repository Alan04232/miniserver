$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
if ($projectRoot -ne 'D:\workspace\miniserver') { throw 'Use the designated workspace.' }
$locations = @{
    GRADLE_USER_HOME = '.cache\gradle'; PUB_CACHE = '.cache\pub'
    CARGO_HOME = '.cache\cargo'; RUSTUP_HOME = '.cache\rustup'
    CARGO_TARGET_DIR = 'build\rust'; TEMP = '.temp'; TMP = '.temp'
    ANDROID_USER_HOME = '.cache\android'; ANDROID_EMULATOR_HOME = '.cache\android\emulator'
    ANDROID_AVD_HOME = '.cache\android\avd'; PYTHONPYCACHEPREFIX = '.cache\python'
}
foreach ($entry in $locations.GetEnumerator()) {
    $destination = Join-Path $projectRoot $entry.Value
    New-Item -ItemType Directory -Path $destination -Force | Out-Null
    [Environment]::SetEnvironmentVariable($entry.Key, $destination, 'Process')
}
foreach ($folder in @('logs', 'dist', 'tools')) {
    New-Item -ItemType Directory -Path (Join-Path $projectRoot $folder) -Force | Out-Null
}
# Dot-source this file in each build shell. No persistent/global environment changes.
