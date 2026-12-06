<#
.SYNOPSIS
    Cài đặt skill graphify trực tiếp vào dự án (.agents/skills/graphify).
.DESCRIPTION
    Khi skill được nhúng vào thư mục .agents/skills của dự án trên OneDrive:
    - OneDrive tự động đồng bộ skill này sang tất cả các máy local khác.
    - Bất kỳ máy nào mở dự án cũng tự động kích hoạt /graphify qua Hierarchical Discovery.
    - Kèm theo script bootstrap để tự động cài đặt graphifyy nếu máy đích chưa có Python package.
.PARAMETER TargetProject
    Đường dẫn thư mục dự án (mặc định là thư mục hiện tại).
#>

param (
    [string]$TargetProject = (Get-Location).Path
)

$ErrorActionPreference = "Stop"

$sourceSkillDir = Split-Path -Parent $PSScriptRoot
$resolvedTarget = (Resolve-Path $TargetProject).Path
$targetSkillDir = Join-Path $resolvedTarget ".agents\skills\graphify"

Write-Host "Đang sao chép skill graphify vào dự án..." -ForegroundColor Cyan
Write-Host "Nguồn: $sourceSkillDir"
Write-Host "Đích:  $targetSkillDir"

if (-not (Test-Path $targetSkillDir)) {
    New-Item -ItemType Directory -Path $targetSkillDir -Force | Out-Null
}

# Sao chép SKILL.md và phiên bản
Copy-Item -Path (Join-Path $sourceSkillDir "SKILL.md") -Destination $targetSkillDir -Force
$verFile = Join-Path $sourceSkillDir ".graphify_version"
if (Test-Path $verFile) {
    Copy-Item -Path $verFile -Destination $targetSkillDir -Force
}

# Sao chép references nếu có
$sourceRef = Join-Path $sourceSkillDir "references"
$targetRef = Join-Path $targetSkillDir "references"
if (Test-Path $sourceRef) {
    if (-not (Test-Path $targetRef)) {
        New-Item -ItemType Directory -Path $targetRef -Force | Out-Null
    }
    Copy-Item -Path (Join-Path $sourceRef "*") -Destination $targetRef -Recurse -Force
}

# Sao chép thư mục scripts
$targetScriptsDir = Join-Path $targetSkillDir "scripts"
if (-not (Test-Path $targetScriptsDir)) {
    New-Item -ItemType Directory -Path $targetScriptsDir -Force | Out-Null
}
Copy-Item -Path (Join-Path $sourceSkillDir "scripts\*") -Destination $targetScriptsDir -Recurse -Force

# Tự động tối ưu OneDrive & Gitignore cho graphify-out
$setupScript = Join-Path $targetScriptsDir "setup-onedrive-graphify.ps1"
if (Test-Path $setupScript) {
    & powershell -ExecutionPolicy Bypass -File "$setupScript" -TargetProject "$resolvedTarget"
}

Write-Host "[THÀNH CÔNG] Skill graphify đã được tích hợp vào dự án tại: $targetSkillDir" -ForegroundColor Green
Write-Host "Mọi máy tính local mở dự án này qua OneDrive sẽ có thể dùng ngay lệnh /graphify!" -ForegroundColor Yellow
