<#
.SYNOPSIS
    Tải và ghim (Pin/Hydrate) toàn bộ file dự án từ OneDrive về ổ cứng local.
.DESCRIPTION
    Khắc phục triệt để lỗi "0x8007016A: The cloud file provider is not running" hoặc
    các lỗi compiler/build tool không đọc được file do chế độ OneDrive Files On-Demand.
    Sử dụng lệnh hệ thống attrib.exe -U +P và Windows Cloud Filter API.
.PARAMETER Path
    Đường dẫn thư mục dự án (mặc định là thư mục hiện tại).
.PARAMETER ForceAll
    Nếu bật, tải cả node_modules, .venv và .git. Mặc định sẽ bỏ qua các thư mục này để tiết kiệm băng thông và dung lượng.
#>

param (
    [string]$Path = (Get-Location).Path,
    [switch]$ForceAll
)

$ErrorActionPreference = "SilentlyContinue"
$resolvedPath = (Resolve-Path -Path $Path).Path

Write-Host "================================================================" -ForegroundColor Cyan
Write-Host " [ONEDRIVE HYDRATE & PIN] - Đang cấp ẩm toàn bộ file dự án" -ForegroundColor Cyan
Write-Host " Thư mục: $resolvedPath"
Write-Host "================================================================" -ForegroundColor Cyan

# Kiểm tra xem có nằm trong OneDrive không
$isOneDrive = $false
if ($env:OneDrive -and $resolvedPath.StartsWith($env:OneDrive, [System.StringComparison]::OrdinalIgnoreCase)) { $isOneDrive = $true }
$accounts = Get-ItemProperty -Path "HKCU:\Software\Microsoft\OneDrive\Accounts\*" -ErrorAction SilentlyContinue
foreach ($acc in $accounts) {
    if ($acc.UserFolder -and $resolvedPath.StartsWith($acc.UserFolder, [System.StringComparison]::OrdinalIgnoreCase)) {
        $isOneDrive = $true
        break
    }
}

if (-not $isOneDrive) {
    Write-Host "[NOTE] Thư mục này không thuộc OneDrive. Bỏ qua bước hydrate." -ForegroundColor Yellow
    return
}

# 1. Gọi lệnh attrib hệ thống để ghim (Pin +P) và bỏ Cloud-Only (-U)
Write-Host "[1/2] Đang áp dụng thuộc tính Pinned (+P) qua attrib.exe..." -ForegroundColor Yellow

$skipRegex = if ($ForceAll) { '^$' } else { '[\\/](\.git|node_modules|\.venv|venv|target|dist|build|\.next|\.turbo)[\\/]' }

# Ghim thư mục gốc dự án
attrib.exe -U +P "$resolvedPath" 2>$null

# 2. Duyệt qua các file cần thiết để kích hoạt Windows Cloud Filter tải nội dung về local
Write-Host "[2/2] Kích hoạt tải dữ liệu (Hydration) cho các file code & config..." -ForegroundColor Yellow

$hydratedCount = 0
$failedCount = 0

$queue = [System.Collections.Generic.Queue[string]]::new()
$queue.Enqueue($resolvedPath)

while ($queue.Count -gt 0) {
    $current = $queue.Dequeue()

    # Thư mục con
    $subDirs = [System.IO.Directory]::GetDirectories($current)
    foreach ($sd in $subDirs) {
        if ($sd -notmatch $skipRegex) {
            # Ghim thư mục con
            attrib.exe -U +P "$sd" 2>$null
            $queue.Enqueue($sd)
        }
    }

    # Files
    $files = [System.IO.Directory]::GetFiles($current)
    foreach ($f in $files) {
        if ($f -match $skipRegex) { continue }
        try {
            $attr = [System.IO.File]::GetAttributes($f)
            $attrInt = [int]$attr
            # Nếu là Cloud-only (RecallOnOpen / Offline)
            $isCloudOnly = (($attrInt -band 0x40000) -ne 0) -or (($attrInt -band 0x400000) -ne 0) -or (($attrInt -band 0x1000) -ne 0)
            if ($isCloudOnly) {
                # Ghim file
                attrib.exe -U +P "$f" 2>$null
                # Đọc 1 byte đầu tiên để ép Windows tải ngay lập tức về đĩa
                $fs = [System.IO.File]::OpenRead($f)
                $null = $fs.ReadByte()
                $fs.Close()
                $hydratedCount++
            }
        } catch {
            $failedCount++
        }
    }
}

Write-Host "================================================================" -ForegroundColor Cyan
Write-Host " [KẾT QUẢ CẤP ẨM] " -ForegroundColor Cyan
Write-Host " -> Số file đã tải về máy local thành công: $hydratedCount" -ForegroundColor Green
if ($failedCount -gt 0) {
    Write-Host " -> Số file bị lỗi hoặc đang bị khóa: $failedCount" -ForegroundColor Red
}
Write-Host " -> Dự án hiện đã sẵn sàng để compile, build và chạy mà không bị nghẽn mạng." -ForegroundColor Green
Write-Host "================================================================" -ForegroundColor Cyan
