# Packs the extension into dist/proton-tweaks-v<version>.zip
# ready for Chrome Web Store upload (Brave installs from the same store).
# Usage: powershell -File scripts\pack.ps1

$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$manifest = Get-Content (Join-Path $root "manifest.json") -Raw | ConvertFrom-Json
$version = $manifest.version

$dist = Join-Path $root "dist"
New-Item -ItemType Directory -Force $dist | Out-Null
$zip = Join-Path $dist "proton-tweaks-v$version.zip"

if (Test-Path $zip) { Remove-Item $zip -Force }

# Only ship what the extension needs — no README, scripts or dist.
$include = @("manifest.json", "content", "popup", "icons")
$paths = $include | ForEach-Object { Join-Path $root $_ }

Compress-Archive -Path $paths -DestinationPath $zip

# Stable-named copy for the GitHub release "latest" download URL.
$stable = Join-Path $dist "proton-apps-tweaks.zip"
Copy-Item $zip $stable -Force

Write-Output "Packed: $zip"
Write-Output "Stable copy: $stable"
Write-Output "Contents:"
Add-Type -AssemblyName System.IO.Compression.FileSystem
$archive = [System.IO.Compression.ZipFile]::OpenRead($zip)
$archive.Entries | ForEach-Object { Write-Output ("  " + $_.FullName) }
$archive.Dispose()
