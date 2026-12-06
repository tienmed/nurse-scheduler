<#
.SYNOPSIS
    Cài đặt skill graphify vào thư mục toàn cục của người dùng (~/.gemini/config/skills/graphify).
#>

$ErrorActionPreference = "Stop"

$sourceSkillDir = Split-Path -Parent $PSScriptRoot
$userProfile = [System.Environment]::GetFolderPath([System.Environment+SpecialFolder]::UserProfile)
$targetGlobalDir = Join-Path $userProfile ".gemini\config\skills\graphify"

Write-Host "Đang cài đặt skill graphify vào toàn cục máy tính..." -ForegroundColor Cyan
Write-Host "Nguồn: $sourceSkillDir"
Write-Host "Đích:  $targetGlobalDir"

if (-not (Test-Path $targetGlobalDir)) {
    New-Item -ItemType Directory -Path $targetGlobalDir -Force | Out-Null
}

Copy-Item -Path (Join-Path $sourceSkillDir "SKILL.md") -Destination $targetGlobalDir -Force
$verFile = Join-Path $sourceSkillDir ".graphify_version"
if (Test-Path $verFile) {
    Copy-Item -Path $verFile -Destination $targetGlobalDir -Force
}

$sourceRef = Join-Path $sourceSkillDir "references"
$targetRef = Join-Path $targetGlobalDir "references"
if (Test-Path $sourceRef) {
    if (-not (Test-Path $targetRef)) {
        New-Item -ItemType Directory -Path $targetRef -Force | Out-Null
    }
    Copy-Item -Path (Join-Path $sourceRef "*") -Destination $targetRef -Recurse -Force
}

$targetScriptsDir = Join-Path $targetGlobalDir "scripts"
if (-not (Test-Path $targetScriptsDir)) {
    New-Item -ItemType Directory -Path $targetScriptsDir -Force | Out-Null
}
Copy-Item -Path (Join-Path $sourceSkillDir "scripts\*") -Destination $targetScriptsDir -Recurse -Force

Write-Host "[THÀNH CÔNG] Đã cài đặt skill graphify vào toàn cục: $targetGlobalDir" -ForegroundColor Green
