$ErrorActionPreference = "Stop"
$destZip = Join-Path $PSScriptRoot "..\balaji-garments-management-system.zip"
if (Test-Path $destZip) { Remove-Item $destZip -Force }

$tempFolder = Join-Path $env:TEMP ("bg_pack_" + (Get-Random))
New-Item -ItemType Directory -Path $tempFolder | Out-Null

$items = @("backend", "frontend", "scripts", "tests", "package.json", ".env.example", "README.md", "server.js", "start.bat", "init-db.bat", "backup.bat")
foreach ($item in $items) {
    $src = Join-Path $PSScriptRoot "..\$item"
    if (Test-Path $src) {
        Copy-Item -Path $src -Destination $tempFolder -Recurse -Force
    }
}

# Remove temporary sqlite WAL/SHM locks from storage in temp
Get-ChildItem -Path (Join-Path $tempFolder "backend\storage") -Filter "*.sqlite-*" | Remove-Item -Force -ErrorAction SilentlyContinue

Add-Type -AssemblyName System.IO.Compression.FileSystem
[System.IO.Compression.ZipFile]::CreateFromDirectory($tempFolder, $destZip)
Remove-Item -Path $tempFolder -Recurse -Force

Write-Host "Archive created successfully:"
Get-Item $destZip | Select-Object Name, Length, LastWriteTime | Format-Table -AutoSize
