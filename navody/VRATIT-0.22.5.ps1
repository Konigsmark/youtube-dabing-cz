# Restores application files only. Chrome settings and recordings are not modified.
[CmdletBinding(SupportsShouldProcess = $true)]
param()
$ErrorActionPreference = 'Stop'
$restoreRoot = [IO.Path]::GetFullPath($PSScriptRoot)
$backupRoot = Join-Path $restoreRoot 'zaloha-pred-audioworklet-0.22.5'
$targetRoot = Join-Path $restoreRoot 'youtube-dabing-cz-0.16.0'
$checks = Get-Content -LiteralPath (Join-Path $restoreRoot 'zaloha-0.22.5-sha256.json') -Raw | ConvertFrom-Json
if (!(Test-Path -LiteralPath $targetRoot -PathType Container)) { throw 'Application directory not found.' }
# OneDrive files also have ReparsePoint; only reject actual directory links.
foreach ($directory in @((Get-Item -LiteralPath $targetRoot)) + @(Get-ChildItem -LiteralPath $targetRoot -Directory -Recurse)) {
    if ($directory.LinkType -in @('SymbolicLink', 'Junction')) { throw 'Refusing a linked application directory.' }
}
foreach ($entry in $checks) {
    $backupFile = [IO.Path]::GetFullPath((Join-Path $backupRoot $entry.path))
    $targetFile = [IO.Path]::GetFullPath((Join-Path $targetRoot $entry.path))
    if (!$backupFile.StartsWith($backupRoot + '\', [StringComparison]::OrdinalIgnoreCase) -or !$targetFile.StartsWith($targetRoot + '\', [StringComparison]::OrdinalIgnoreCase)) { throw 'Invalid backup path.' }
    if ((Get-FileHash -LiteralPath $backupFile -Algorithm SHA256).Hash -ne $entry.sha256) { throw ('Backup checksum mismatch: ' + $entry.path) }
}
$extraFile = Join-Path $targetRoot 'src\recording-worklet.js'
$extraHash = (Get-Content -LiteralPath (Join-Path $restoreRoot 'audioworklet-0.22.6-sha256.txt') -Raw).Trim()
if ((Test-Path -LiteralPath $extraFile) -and (Get-FileHash -LiteralPath $extraFile -Algorithm SHA256).Hash -ne $extraHash) { throw 'The new worklet has later edits. Restore manually to avoid losing them.' }
if ($PSCmdlet.ShouldProcess($targetRoot, 'Restore verified version 0.22.5')) {
    foreach ($entry in $checks) { Copy-Item -LiteralPath (Join-Path $backupRoot $entry.path) -Destination (Join-Path $targetRoot $entry.path) -Force }
    if (Test-Path -LiteralPath $extraFile) { Remove-Item -LiteralPath $extraFile }
    foreach ($entry in $checks) {
        if ((Get-FileHash -LiteralPath (Join-Path $targetRoot $entry.path) -Algorithm SHA256).Hash -ne $entry.sha256) { throw ('Restored file verification failed: ' + $entry.path) }
    }
    Write-Host 'Version 0.22.5 restored and verified. Reload the extension in Chrome, then reload YouTube.'
}
