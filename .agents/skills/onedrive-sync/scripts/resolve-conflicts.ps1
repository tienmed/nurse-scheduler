<#
.SYNOPSIS
    Phát hiện và hỗ trợ giải quyết các file xung đột đồng bộ OneDrive giữa các máy local.
.DESCRIPTION
    Khi 2 máy local cùng chỉnh sửa một file và đồng bộ qua OneDrive, OneDrive sẽ tạo ra
    các bản sao như `index-DESKTOP-ABC.js` hoặc `README - Copy.md`.
    Script này giúp:
    1. Liệt kê danh sách các cặp file xung đột.
    2. So sánh ngày sửa đổi (LastWriteTime) và dung lượng giữa file gốc và file conflict.
    3. Hỗ trợ tự động giữ file mới hơn và sao lưu file cũ vào thư mục `.conflict_backup`.
.PARAMETER Path
    Đường dẫn thư mục dự án (mặc định là thư mục hiện tại).
.PARAMETER Action
    Hành động: 'List' (chỉ xem), 'KeepNewer' (tự động giữ bản mới nhất), 'KeepOriginal' (giữ bản gốc, dọn bản conflict).
.PARAMETER BackupDir
    Thư mục sao lưu (mặc định: .onedrive_conflict_backup).
#>

param (
    [string]$Path = (Get-Location).Path,
    [ValidateSet("List", "KeepNewer", "KeepOriginal")]
    [string]$Action = "List",
    [string]$BackupDir = ".onedrive_conflict_backup"
)

$ErrorActionPreference = "SilentlyContinue"
$resolvedPath = (Resolve-Path -Path $Path).Path

Write-Host "================================================================" -ForegroundColor Cyan
Write-Host " [ONEDRIVE CONFLICT RESOLVER] - Dự án: $resolvedPath" -ForegroundColor Cyan
Write-Host " Hành động: $Action" -ForegroundColor Cyan
Write-Host "================================================================" -ForegroundColor Cyan

$conflictRegex = '(-Copy|-DESKTOP-|-LAPTOP-|-PC-|\.conflict| \(conflicted copy\)| - Copy)'
$skipRegex = '[\\/](\.git|node_modules|\.venv|dist|build|target)[\\/]'

$allFiles = Get-ChildItem -Path $resolvedPath -Recurse -File -ErrorAction SilentlyContinue |
    Where-Object { $_.FullName -notmatch $skipRegex }

$conflictPairs = @()

foreach ($cf in $allFiles) {
    if ($cf.Name -match $conflictRegex) {
        # Đoán tên file gốc bằng cách loại bỏ pattern conflict
        $baseName = $cf.BaseName -replace $conflictRegex, ''
        $possibleOriginal = Join-Path $cf.DirectoryName ($baseName + $cf.Extension)

        $origFile = $null
        if (Test-Path $possibleOriginal) {
            $origFile = Get-Item $possibleOriginal
        }

        $conflictPairs += [PSCustomObject]@{
            ConflictFile = $cf
            OriginalFile = $origFile
            ConflictPath = $cf.FullName
            OriginalPath = if ($origFile) { $origFile.FullName } else { $null }
        }
    }
}

if ($conflictPairs.Count -eq 0) {
    Write-Host "[OK] Không tìm thấy bất kỳ file xung đột OneDrive nào!" -ForegroundColor Green
    return
}

Write-Host "Tìm thấy $($conflictPairs.Count) file xung đột:" -ForegroundColor Yellow
$backupFullPath = Join-Path $resolvedPath $BackupDir

$index = 1
foreach ($pair in $conflictPairs) {
    $cf = $pair.ConflictFile
    $orig = $pair.OriginalFile

    Write-Host "----------------------------------------------------------------" -ForegroundColor Gray
    Write-Host " [$index] File xung đột: $($cf.FullName)" -ForegroundColor Red
    Write-Host "     Sửa đổi lần cuối: $($cf.LastWriteTime.ToString('yyyy-MM-dd HH:mm:ss')) | Cỡ: $($cf.Length) bytes"

    if ($orig) {
        Write-Host "     File gốc:        $($orig.FullName)" -ForegroundColor Cyan
        Write-Host "     Sửa đổi lần cuối: $($orig.LastWriteTime.ToString('yyyy-MM-dd HH:mm:ss')) | Cỡ: $($orig.Length) bytes"

        $isConflictNewer = ($cf.LastWriteTime -gt $orig.LastWriteTime)
        if ($isConflictNewer) {
            Write-Host "     -> Bản xung đột MỚI HƠN bản gốc ($(($cf.LastWriteTime - $orig.LastWriteTime).TotalMinutes.ToString('0.0')) phút)." -ForegroundColor Yellow
        } else {
            Write-Host "     -> Bản gốc MỚI HƠN bản xung đột." -ForegroundColor Green
        }
    } else {
        Write-Host "     [!] Không tìm thấy file gốc tương ứng (có thể file gốc đã bị xóa hoặc đổi tên)." -ForegroundColor DarkYellow
    }

    if ($Action -eq "KeepNewer" -or $Action -eq "KeepOriginal") {
        if (-not (Test-Path $backupFullPath)) {
            New-Item -ItemType Directory -Path $backupFullPath -Force | Out-Null
        }

        # Tạo đường dẫn backup tương đối
        $relPath = $cf.FullName.Substring($resolvedPath.Length).TrimStart('\', '/')
        $targetBackup = Join-Path $backupFullPath $relPath
        $targetBackupDir = [System.IO.Path]::GetDirectoryName($targetBackup)
        if (-not (Test-Path $targetBackupDir)) {
            New-Item -ItemType Directory -Path $targetBackupDir -Force | Out-Null
        }

        if ($Action -eq "KeepOriginal") {
            # Giữ bản gốc, di chuyển bản conflict vào backup
            Move-Item -Path $cf.FullName -Destination $targetBackup -Force
            Write-Host "     -> ĐÃ DI CHUYỂN BẢN XUNG ĐỘT VÀO SAO LƯU: $targetBackup" -ForegroundColor Green
        } elseif ($Action -eq "KeepNewer") {
            if ($orig -and ($cf.LastWriteTime -gt $orig.LastWriteTime)) {
                # Bản conflict mới hơn: backup bản gốc, thay thế bằng bản conflict
                $origRelPath = $orig.FullName.Substring($resolvedPath.Length).TrimStart('\', '/')
                $origBackup = Join-Path $backupFullPath ($origRelPath + ".old")
                Move-Item -Path $orig.FullName -Destination $origBackup -Force
                Move-Item -Path $cf.FullName -Destination $orig.FullName -Force
                Write-Host "     -> ĐÃ CẬP NHẬT BẢN GỐC THÀNH BẢN MỚI NHẤT (Bản cũ đã lưu tại: $origBackup)" -ForegroundColor Green
            } else {
                # Bản gốc mới hơn hoặc bằng: backup bản conflict
                Move-Item -Path $cf.FullName -Destination $targetBackup -Force
                Write-Host "     -> BẢN GỐC ĐÃ MỚI HƠN. Đã dọn bản xung đột vào sao lưu: $targetBackup" -ForegroundColor Green
            }
        }
    }

    $index++
}

Write-Host "================================================================" -ForegroundColor Cyan
if ($Action -eq "List") {
    Write-Host " Mẹo: Chạy lại với cờ -Action KeepNewer để tự động áp dụng bản mới nhất và sao lưu bản cũ." -ForegroundColor Cyan
} else {
    Write-Host " Xử lý hoàn tất! Tất cả bản sao lưu an toàn tại: $backupFullPath" -ForegroundColor Green
}
Write-Host "================================================================" -ForegroundColor Cyan
