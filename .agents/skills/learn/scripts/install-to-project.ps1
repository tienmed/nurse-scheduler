<#
.SYNOPSIS
    Cài đặt skill learn trực tiếp vào dự án (.agents/skills/learn).
.DESCRIPTION
    Khi skill được nhúng vào thư mục .agents/skills của dự án trên OneDrive:
    - OneDrive tự động đồng bộ skill này sang tất cả các máy local khác.
    - Mọi máy tính khi mở dự án đều có thể gõ /learn và ghi tri thức vào .agents/rules/
      để chia sẻ ngay lập tức cho các máy còn lại.
.PARAMETER TargetProject
    Đường dẫn thư mục dự án (mặc định là thư mục hiện tại).
#>

param (
    [string]$TargetProject = (Get-Location).Path
)

$ErrorActionPreference = "Stop"

$sourceSkillDir = Split-Path -Parent $PSScriptRoot
$resolvedTarget = (Resolve-Path $TargetProject).Path
$targetSkillDir = Join-Path $resolvedTarget ".agents\skills\learn"

Write-Host "Đang sao chép skill learn vào dự án..." -ForegroundColor Cyan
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

# Đảm bảo thư mục .agents/rules cũng sẵn sàng
$rulesDir = Join-Path $resolvedTarget ".agents\rules"
if (-not (Test-Path $rulesDir)) {
    New-Item -ItemType Directory -Path $rulesDir -Force | Out-Null
}

Write-Host "[THÀNH CÔNG] Skill learn đã được tích hợp vào dự án tại: $targetSkillDir" -ForegroundColor Green
Write-Host "Mọi máy tính local mở dự án này qua OneDrive sẽ có thể dùng ngay lệnh /learn!" -ForegroundColor Yellow
