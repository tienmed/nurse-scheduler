<#
.SYNOPSIS
    Tự động kiểm tra và cài đặt graphify (graphifyy) trên máy local mới.
.DESCRIPTION
    Khi một máy local khác (Laptop, Desktop...) mở dự án trên OneDrive,
    script này tự động phát hiện Python, pip, uv, pipx và cài đặt gói `graphifyy`
    nếu máy đó chưa có, đảm bảo lệnh /graphify hoạt động ngay lập tức 100%.
#>

$ErrorActionPreference = "Continue"

Write-Host "=== KIỂM TRA MÔI TRƯỜNG GRAPHIFY ĐA MÁY ===" -ForegroundColor Cyan

# 1. Kiểm tra lệnh graphify trực tiếp
$graphifyCmd = Get-Command graphify -ErrorAction SilentlyContinue
if ($graphifyCmd) {
    Write-Host "[OK] Lệnh graphify đã có sẵn trong PATH: $($graphifyCmd.Source)" -ForegroundColor Green
    exit 0
}

# 2. Kiểm tra qua Python import graphify
$pythonCmd = Get-Command python -ErrorAction SilentlyContinue
if (-not $pythonCmd) {
    $pythonCmd = Get-Command py -ErrorAction SilentlyContinue
}

if ($pythonCmd) {
    & $pythonCmd.Source -c "import graphify" 2>$null
    if ($LASTEXITCODE -eq 0) {
        Write-Host "[OK] graphify đã được cài đặt trong môi trường Python: $($pythonCmd.Source)" -ForegroundColor Green
        exit 0
    }
}

Write-Host "[THÔNG BÁO] Máy tính này chưa cài đặt gói graphify. Bắt đầu tự động cài đặt..." -ForegroundColor Yellow

# 3. Thử cài qua uv (nếu có - siêu tốc < 3s)
$uvCmd = Get-Command uv -ErrorAction SilentlyContinue
if ($uvCmd) {
    Write-Host "-> Phát hiện uv, đang cài đặt qua 'uv tool install graphifyy'..." -ForegroundColor Cyan
    & uv tool install graphifyy
    if ($LASTEXITCODE -eq 0) {
        Write-Host "[THÀNH CÔNG] Đã cài đặt graphify qua uv tool!" -ForegroundColor Green
        exit 0
    }
}

# 4. Thử cài qua pipx (nếu có)
$pipxCmd = Get-Command pipx -ErrorAction SilentlyContinue
if ($pipxCmd) {
    Write-Host "-> Phát hiện pipx, đang cài đặt qua 'pipx install graphifyy'..." -ForegroundColor Cyan
    & pipx install graphifyy
    if ($LASTEXITCODE -eq 0) {
        Write-Host "[THÀNH CÔNG] Đã cài đặt graphify qua pipx!" -ForegroundColor Green
        exit 0
    }
}

# 5. Cài đặt qua python pip
if ($pythonCmd) {
    Write-Host "-> Đang cài đặt graphifyy qua Python pip ($($pythonCmd.Source))..." -ForegroundColor Cyan
    & $pythonCmd.Source -m pip install --upgrade graphifyy
    if ($LASTEXITCODE -eq 0) {
        Write-Host "[THÀNH CÔNG] Đã cài đặt graphifyy qua pip!" -ForegroundColor Green
        exit 0
    }
}

Write-Host "[CẢNH BÁO] Không tìm thấy Python để tự động cài graphifyy." -ForegroundColor Red
Write-Host "Vui lòng cài đặt Python (>= 3.10) hoặc chạy: winget install Python.Python.3.11" -ForegroundColor Yellow
exit 1
