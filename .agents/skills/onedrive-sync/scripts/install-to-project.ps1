<#
.SYNOPSIS
    Cài đặt skill onedrive-sync trực tiếp vào dự án (.agents/skills/onedrive-sync).
.DESCRIPTION
    Khi skill được nhúng vào thư mục .agents/skills của dự án nằm trên OneDrive:
    - OneDrive sẽ tự động đồng bộ skill này sang tất cả các máy local khác (Desktop, Laptop, v.v.).
    - Bất kỳ máy tính nào mở dự án này bằng Antigravity sẽ tự động nhận diện và kích hoạt
      skill onedrive-sync ngay lập tức thông qua cơ chế Hierarchical Project Skill Discovery.
.PARAMETER TargetProject
    Đường dẫn thư mục dự án (mặc định là thư mục hiện tại).
#>

param (
    [string]$TargetProject = (Get-Location).Path
)

$ErrorActionPreference = "Stop"

$sourceSkillDir = Split-Path -Parent $PSScriptRoot
$resolvedTarget = (Resolve-Path $TargetProject).Path
$targetSkillDir = Join-Path $resolvedTarget ".agents\skills\onedrive-sync"

Write-Host "Đang sao chép skill onedrive-sync vào dự án..." -ForegroundColor Cyan
Write-Host "Nguồn: $sourceSkillDir"
Write-Host "Đích:  $targetSkillDir"

if (-not (Test-Path $targetSkillDir)) {
    New-Item -ItemType Directory -Path $targetSkillDir -Force | Out-Null
}

# Sao chép SKILL.md
Copy-Item -Path (Join-Path $sourceSkillDir "SKILL.md") -Destination $targetSkillDir -Force

# Sao chép thư mục scripts
$targetScriptsDir = Join-Path $targetSkillDir "scripts"
if (-not (Test-Path $targetScriptsDir)) {
    New-Item -ItemType Directory -Path $targetScriptsDir -Force | Out-Null
}
Copy-Item -Path (Join-Path $sourceSkillDir "scripts\*") -Destination $targetScriptsDir -Recurse -Force

Write-Host "[THÀNH CÔNG] Skill đã được tích hợp vào dự án tại: $targetSkillDir" -ForegroundColor Green
Write-Host "Bây giờ, khi bạn mở dự án này trên bất kỳ máy local nào khác có cài Antigravity qua OneDrive:" -ForegroundColor Yellow
Write-Host "-> Antigravity trên máy đó sẽ TỰ ĐỘNG nhận diện và kích hoạt skill này ngay lập tức!" -ForegroundColor Green
