<#
.SYNOPSIS
    Cài đặt skill multi-task-concurrency vào thư mục .agents của dự án.
.DESCRIPTION
    Tự động sao chép skill multi-task-concurrency vào thư mục .agents/skills của dự án.
    Khi dự án được lưu trên OneDrive hoặc Git, mọi máy local khác mở dự án đều tự động
    nhận diện và nạp skill này thông qua Hierarchical Project Discovery.
.PARAMETER TargetProject
    Đường dẫn đến thư mục dự án cần cài đặt (mặc định là thư mục hiện tại).
#>

[CmdletBinding()]
param (
    [string]$TargetProject = "."
)

[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8

$resolvedProject = (Resolve-Path $TargetProject).Path
$scriptDir = $PSScriptRoot
if (-not $scriptDir) { $scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path }
$skillRoot = Split-Path -Parent $scriptDir

$targetSkillsDir = Join-Path $resolvedProject ".agents\skills\multi-task-concurrency"

Write-Host "===============================================================================" -ForegroundColor Cyan
Write-Host "   TÍCH HỢP SKILL MULTI-TASK CONCURRENCY VÀO DỰ ÁN" -ForegroundColor Yellow
Write-Host "===============================================================================" -ForegroundColor Cyan
Write-Host "Dự án đích: $resolvedProject" -ForegroundColor White

if (-not (Test-Path $targetSkillsDir)) {
    New-Item -ItemType Directory -Path $targetSkillsDir -Force | Out-Null
}

Copy-Item -Path (Join-Path $skillRoot "*") -Destination $targetSkillsDir -Recurse -Force

Write-Host "[OK] Đã cài đặt thành công vào: $targetSkillsDir" -ForegroundColor Green
Write-Host "Mọi máy tính mở dự án này sẽ tự động nạp skill multi-task-concurrency!" -ForegroundColor Cyan
