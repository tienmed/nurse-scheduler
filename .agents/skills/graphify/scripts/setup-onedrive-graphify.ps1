<#
.SYNOPSIS
    Tối ưu hóa và bảo vệ thư mục graphify-out trên OneDrive khi dùng chung đa máy.
.DESCRIPTION
    1. Bảo vệ đồng bộ tri thức: graph.json, graph.html, GRAPH_REPORT.md luôn được đồng bộ
       và cấp ẩm (+P) để máy khác có thể truy vấn ngay mà không phải quét lại từ đầu.
    2. Cách ly bộ nhớ đệm (cache): Loại trừ graphify-out/cache/ khỏi Git và tránh xung đột
       hàng ngàn file AST cache nhỏ trên OneDrive.
.PARAMETER TargetProject
    Thư mục dự án (mặc định là thư mục hiện tại).
#>

param (
    [string]$TargetProject = (Get-Location).Path
)

$ErrorActionPreference = "Continue"

$resolvedTarget = (Resolve-Path $TargetProject).Path
$graphifyOut = Join-Path $resolvedTarget "graphify-out"

Write-Host "=== TỐI ƯU HÓA GRAPHIFY TRÊN ONEDRIVE ===" -ForegroundColor Cyan
Write-Host "Dự án: $resolvedTarget"

# 1. Đảm bảo .gitignore loại trừ cache nhưng giữ lại graph.json và graph.html
$gitignorePath = Join-Path $resolvedTarget ".gitignore"
$cacheIgnoreRule = "graphify-out/cache/"
$cacheIgnoreRuleStar = "graphify-out/cache/*"

$needsUpdate = $true
if (Test-Path $gitignorePath) {
    $content = Get-Content $gitignorePath -Raw
    if ($content -match "graphify-out/cache") {
        $needsUpdate = $false
        Write-Host "[OK] .gitignore đã cấu hình bỏ qua graphify-out/cache/" -ForegroundColor Green
    }
}

if ($needsUpdate) {
    Write-Host "-> Đang bổ sung quy tắc loại trừ cache vào .gitignore..." -ForegroundColor Cyan
    $ruleLines = @(
        "",
        "# Graphify cache (chống nghẽn OneDrive & Git index lock)",
        "graphify-out/cache/",
        "graphify-out/cache/*"
    )
    $ruleBlock = $ruleLines -join "`r`n"
    Add-Content -Path $gitignorePath -Value $ruleBlock
    Write-Host "[THÀNH CÔNG] Đã cập nhật .gitignore!" -ForegroundColor Green
}

# 2. Cấp ẩm (Hydrate & Pin) các file kết quả cốt lõi nếu đã tồn tại
if (Test-Path $graphifyOut) {
    $coreFiles = @("graph.json", "graph.html", "GRAPH_REPORT.md", "manifest.json")
    foreach ($file in $coreFiles) {
        $filePath = Join-Path $graphifyOut $file
        if (Test-Path $filePath) {
            # Bỏ cloud-only (-U), ghim luôn giữ trên máy (+P)
            & attrib.exe -U +P "$filePath" 2>$null
            Write-Host "[PINNED] Đã ghim sẵn sàng trên đĩa: $file" -ForegroundColor Green
        }
    }
}

Write-Host "[HOÀN TẤT] Cấu hình Graphify trên OneDrive đã sẵn sàng cho đa máy!" -ForegroundColor Green
