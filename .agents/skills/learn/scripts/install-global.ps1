<#
.SYNOPSIS
    Cài đặt skill learn vào thư mục toàn cục của người dùng (~/.gemini/config/skills/learn).
#>

$ErrorActionPreference = "Stop"

$sourceSkillDir = Split-Path -Parent $PSScriptRoot
$userProfile = [System.Environment]::GetFolderPath([System.Environment+SpecialFolder]::UserProfile)
$targetGlobalDir = Join-Path $userProfile ".gemini\config\skills\learn"

Write-Host "Đang cài đặt skill learn vào toàn cục máy tính..." -ForegroundColor Cyan
Write-Host "Nguồn: $sourceSkillDir"
Write-Host "Đích:  $targetGlobalDir"

if (-not (Test-Path $targetGlobalDir)) {
    New-Item -ItemType Directory -Path $targetGlobalDir -Force | Out-Null
}

Copy-Item -Path (Join-Path $sourceSkillDir "SKILL.md") -Destination $targetGlobalDir -Force

$targetScriptsDir = Join-Path $targetGlobalDir "scripts"
if (-not (Test-Path $targetScriptsDir)) {
    New-Item -ItemType Directory -Path $targetScriptsDir -Force | Out-Null
}
Copy-Item -Path (Join-Path $sourceSkillDir "scripts\*") -Destination $targetScriptsDir -Recurse -Force

Write-Host "[THÀNH CÔNG] Đã cài đặt skill learn vào toàn cục: $targetGlobalDir" -ForegroundColor Green
