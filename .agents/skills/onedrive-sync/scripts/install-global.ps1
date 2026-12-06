<#
.SYNOPSIS
    Cài đặt skill onedrive-sync vào cấu hình toàn cục (Global) của máy hiện tại.
.DESCRIPTION
    Sao chép skill vào ~/.gemini/config/skills/onedrive-sync để mọi dự án trên máy này
    đều tự động có quyền truy cập skill onedrive-sync.
#>

$ErrorActionPreference = "Stop"

$sourceSkillDir = Split-Path -Parent $PSScriptRoot
$userProfile = [System.Environment]::GetFolderPath([System.Environment+SpecialFolder]::UserProfile)
$globalSkillDir = Join-Path $userProfile ".gemini\config\skills\onedrive-sync"

Write-Host "Đang cài đặt skill onedrive-sync vào Global Config..." -ForegroundColor Cyan
Write-Host "Nguồn: $sourceSkillDir"
Write-Host "Đích:  $globalSkillDir"

if (-not (Test-Path $globalSkillDir)) {
    New-Item -ItemType Directory -Path $globalSkillDir -Force | Out-Null
}

Copy-Item -Path (Join-Path $sourceSkillDir "SKILL.md") -Destination $globalSkillDir -Force

$globalScriptsDir = Join-Path $globalSkillDir "scripts"
if (-not (Test-Path $globalScriptsDir)) {
    New-Item -ItemType Directory -Path $globalScriptsDir -Force | Out-Null
}
Copy-Item -Path (Join-Path $sourceSkillDir "scripts\*") -Destination $globalScriptsDir -Recurse -Force

Write-Host "[THÀNH CÔNG] Đã cài đặt skill onedrive-sync toàn cục cho máy: $env:COMPUTERNAME" -ForegroundColor Green
Write-Host "Đường dẫn: $globalSkillDir" -ForegroundColor Yellow
