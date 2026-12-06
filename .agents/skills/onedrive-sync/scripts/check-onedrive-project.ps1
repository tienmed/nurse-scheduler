<#
.SYNOPSIS
    Kiểm tra trạng thái dự án nằm trên OneDrive khi mở trên máy local.
.DESCRIPTION
    Script thực hiện:
    1. Phát hiện đường dẫn dự án có thuộc thư mục OneDrive không (Personal / Business / Custom).
    2. Kiểm tra tiến trình OneDrive.exe có đang chạy không.
    3. Quét các file xung đột đồng bộ (Conflict files giữa các máy local).
    4. Kiểm tra độ toàn vẹn của .git và các file lock (.git/index.lock).
    5. Kiểm tra trạng thái cấp ẩm (Hydration / Files On-Demand / Cloud-only files).
    6. Cảnh báo các thư mục nặng (node_modules, .venv, target, dist) gây nghẽn đồng bộ.
.PARAMETER Path
    Đường dẫn thư mục dự án (mặc định là thư mục hiện tại).
.PARAMETER MaxFiles
    Giới hạn số file quét tối đa để đảm bảo SLA < 10s (mặc định 2000).
.PARAMETER Json
    Xuất kết quả dưới định dạng JSON cho agent hoặc công cụ tự động.
#>

param (
    [string]$Path = (Get-Location).Path,
    [int]$MaxFiles = 2000,
    [switch]$Json,
    [switch]$Detailed
)

$ErrorActionPreference = "SilentlyContinue"

# 1. Phát hiện tất cả thư mục OneDrive trên máy
$oneDriveFolders = [System.Collections.Generic.List[string]]::new()

if ($env:OneDrive -and (Test-Path $env:OneDrive)) { $oneDriveFolders.Add($env:OneDrive) }
if ($env:OneDriveConsumer -and (Test-Path $env:OneDriveConsumer)) { $oneDriveFolders.Add($env:OneDriveConsumer) }
if ($env:OneDriveCommercial -and (Test-Path $env:OneDriveCommercial)) { $oneDriveFolders.Add($env:OneDriveCommercial) }

# Tra cứu Registry
$accounts = Get-ItemProperty -Path "HKCU:\Software\Microsoft\OneDrive\Accounts\*" -ErrorAction SilentlyContinue
foreach ($acc in $accounts) {
    if ($acc.UserFolder -and (Test-Path $acc.UserFolder)) {
        if (-not $oneDriveFolders.Contains($acc.UserFolder)) {
            $oneDriveFolders.Add($acc.UserFolder)
        }
    }
}

$resolvedPath = (Resolve-Path -Path $Path).Path
$matchedOneDrive = $null

foreach ($od in $oneDriveFolders) {
    $odNormalized = [System.IO.Path]::GetFullPath($od).TrimEnd('\', '/')
    $currentNormalized = [System.IO.Path]::GetFullPath($resolvedPath).TrimEnd('\', '/')
    if ($currentNormalized.StartsWith($odNormalized, [System.StringComparison]::OrdinalIgnoreCase)) {
        $matchedOneDrive = $odNormalized
        break
    }
}

# 2. Kiểm tra tiến trình OneDrive
$odProcess = Get-Process -Name "OneDrive" -ErrorAction SilentlyContinue
$isOneDriveRunning = ($null -ne $odProcess)

# 3. Quét thông minh (bỏ qua các thư mục nặng và .git ngay từ đầu)
$skipDirs = @(".git", "node_modules", ".venv", "venv", "target", "dist", "build", ".next", ".turbo", ".cache", "bin", "obj")
$conflictRegex = '(-Copy|-DESKTOP-|-LAPTOP-|-PC-|\.conflict| \(conflicted copy\)| - Copy)'

$conflictFiles = [System.Collections.Generic.List[PSCustomObject]]::new()
$unhydratedFiles = [System.Collections.Generic.List[PSCustomObject]]::new()
$totalFilesChecked = 0

# Dùng Queue để duyệt thư mục nhanh và an toàn
$dirQueue = [System.Collections.Generic.Queue[string]]::new()
$dirQueue.Enqueue($resolvedPath)

while ($dirQueue.Count -gt 0 -and $totalFilesChecked -lt $MaxFiles) {
    $currentDir = $dirQueue.Dequeue()
    
    # Lấy danh sách thư mục con
    $subDirs = [System.IO.Directory]::GetDirectories($currentDir)
    foreach ($sd in $subDirs) {
        $dirName = [System.IO.Path]::GetFileName($sd)
        if ($skipDirs -notcontains $dirName) {
            $dirQueue.Enqueue($sd)
        }
    }

    # Lấy danh sách files trong currentDir
    $files = [System.IO.Directory]::GetFiles($currentDir)
    foreach ($f in $files) {
        $totalFilesChecked++
        $fileName = [System.IO.Path]::GetFileName($f)

        # Kiểm tra conflict
        if ($fileName -match $conflictRegex) {
            $fInfo = [System.IO.FileInfo]::new($f)
            $conflictFiles.Add([PSCustomObject]@{
                FullName = $f
                Name = $fileName
                Size = $fInfo.Length
                LastWriteTime = $fInfo.LastWriteTime
            })
        }

        # Kiểm tra hydration
        try {
            $attr = [System.IO.File]::GetAttributes($f)
            $attrInt = [int]$attr
            # 0x40000 = RecallOnOpen, 0x400000 = RecallOnDataAccess, 0x1000 = Offline
            $isCloudOnly = (($attrInt -band 0x40000) -ne 0) -or (($attrInt -band 0x400000) -ne 0) -or (($attrInt -band 0x1000) -ne 0)
            if ($isCloudOnly) {
                $fInfo = [System.IO.FileInfo]::new($f)
                $unhydratedFiles.Add([PSCustomObject]@{
                    FullName = $f
                    Name = $fileName
                    Size = $fInfo.Length
                })
            }
        } catch {}

        if ($totalFilesChecked -ge $MaxFiles) { break }
    }
}

# 4. Kiểm tra Git
$gitPath = Join-Path $resolvedPath ".git"
$gitStatus = @{
    HasGit = (Test-Path $gitPath)
    LockFiles = @()
    IsClean = $false
    GitError = $null
}

if ($gitStatus.HasGit) {
    $locks = @(
        (Join-Path $gitPath "index.lock"),
        (Join-Path $gitPath "HEAD.lock"),
        (Join-Path $gitPath "config.lock")
    )
    foreach ($l in $locks) {
        if (Test-Path $l) {
            $gitStatus.LockFiles += $l
        }
    }
    try {
        $prevPwd = Get-Location
        Set-Location $resolvedPath
        $gs = git status --porcelain 2>&1
        if ($LASTEXITCODE -eq 0) {
            $gitStatus.IsClean = ($gs.Count -eq 0)
        } else {
            $gitStatus.GitError = ($gs -join " ")
        }
    } catch {
        $gitStatus.GitError = $_.Exception.Message
    } finally {
        Set-Location $prevPwd
    }
}

# 5. Kiểm tra các thư mục nặng có nguy cơ nghẽn sync
$heavyDirs = @("node_modules", ".venv", "venv", "target", "dist", "build", ".next", ".turbo")
$detectedHeavyDirs = @()
foreach ($d in $heavyDirs) {
    $dirFullPath = Join-Path $resolvedPath $d
    if (Test-Path $dirFullPath) {
        $detectedHeavyDirs += $d
    }
}

# Tổng hợp kết quả
$report = [PSCustomObject]@{
    ProjectPath        = $resolvedPath
    IsInOneDrive       = ($null -ne $matchedOneDrive)
    OneDriveRoot       = $matchedOneDrive
    OneDriveRunning    = $isOneDriveRunning
    TotalFilesScanned  = $totalFilesChecked
    UnhydratedCount    = $unhydratedFiles.Count
    UnhydratedFiles    = $unhydratedFiles
    ConflictCount      = $conflictFiles.Count
    ConflictFiles      = $conflictFiles
    Git                = $gitStatus
    HeavyDirsDetected  = $detectedHeavyDirs
    Timestamp          = (Get-Date).ToString("yyyy-MM-dd HH:mm:ss")
}

if ($Json) {
    $report | ConvertTo-Json -Depth 4
    return
}

# Hiển thị trực quan cho người dùng
Write-Host "================================================================" -ForegroundColor Cyan
Write-Host " [ONEDRIVE PROJECT SYNC DIAGNOSTIC] - Máy: $env:COMPUTERNAME" -ForegroundColor Cyan
Write-Host "================================================================" -ForegroundColor Cyan
Write-Host " Thư mục dự án: $resolvedPath"

if ($report.IsInOneDrive) {
    Write-Host " [OK] Nằm trong OneDrive: $($report.OneDriveRoot)" -ForegroundColor Green
} else {
    Write-Host " [NOTE] Thư mục này KHÔNG nằm trong thư mục OneDrive của máy này!" -ForegroundColor Yellow
}

if ($report.OneDriveRunning) {
    Write-Host " [OK] Tiến trình OneDrive đang chạy." -ForegroundColor Green
} else {
    Write-Host " [CẢNH BÁO] Tiến trình OneDrive.exe KHÔNG chạy! Các thay đổi sẽ không được đồng bộ." -ForegroundColor Red
}

Write-Host "----------------------------------------------------------------" -ForegroundColor Gray
Write-Host " 1. Trạng thái Hydration (Files On-Demand):"
if ($report.UnhydratedCount -eq 0) {
    Write-Host "    -> 100% file đã tải sẵn trên máy local ($($report.TotalFilesScanned) files quét)." -ForegroundColor Green
} else {
    Write-Host "    -> CẢNH BÁO: Phát hiện $($report.UnhydratedCount) file đang ở dạng Cloud-Only (chưa tải về)!" -ForegroundColor Red
    Write-Host "       Cần chạy 'hydrate-project.ps1' để tải trước khi build/compile để tránh lỗi 0x8007016A." -ForegroundColor Yellow
    if ($Detailed) {
        $report.UnhydratedFiles | ForEach-Object { Write-Host "       - $($_.Name)" -ForegroundColor DarkGray }
    }
}

Write-Host "----------------------------------------------------------------" -ForegroundColor Gray
Write-Host " 2. Xung đột đồng bộ (Conflict Files giữa các máy):"
if ($report.ConflictCount -eq 0) {
    Write-Host "    -> Không có file xung đột đồng bộ nào." -ForegroundColor Green
} else {
    Write-Host "    -> CẢNH BÁO: Phát hiện $($report.ConflictCount) file xung đột do chỉnh sửa đồng thời trên các máy!" -ForegroundColor Red
    foreach ($cf in $report.ConflictFiles) {
        Write-Host "       [!] $($cf.Name)" -ForegroundColor Yellow
    }
}

Write-Host "----------------------------------------------------------------" -ForegroundColor Gray
Write-Host " 3. Kiểm tra an toàn Git (.git):"
if (-not $report.Git.HasGit) {
    Write-Host "    -> Không sử dụng Git trong thư mục này." -ForegroundColor Gray
} else {
    if ($report.Git.LockFiles.Count -gt 0) {
        Write-Host "    -> CẢNH BÁO NGUY HIỂM: Phát hiện lock file bị kẹt trong .git:" -ForegroundColor Red
        foreach ($lf in $report.Git.LockFiles) {
            Write-Host "       - $lf" -ForegroundColor Red
        }
        Write-Host "       OneDrive đồng bộ file lock có thể làm crash Git. Hãy xóa lock file nếu không có tiến trình git nào đang chạy." -ForegroundColor Yellow
    } else {
        Write-Host "    -> Không có file lock kẹt trong .git." -ForegroundColor Green
    }
}

Write-Host "----------------------------------------------------------------" -ForegroundColor Gray
Write-Host " 4. Thư mục phụ thuộc nặng (Dependency / Cache):"
if ($report.HeavyDirsDetected.Count -gt 0) {
    Write-Host "    -> Phát hiện thư mục nặng nằm trong OneDrive: $($report.HeavyDirsDetected -join ', ')" -ForegroundColor Yellow
    Write-Host "       LƯU Ý: Không nên để OneDrive đồng bộ node_modules/.venv giữa các máy khác hệ điều hành/CPU." -ForegroundColor Yellow
} else {
    Write-Host "    -> Tốt: Không thấy thư mục nặng nào trong root dự án." -ForegroundColor Green
}

Write-Host "================================================================" -ForegroundColor Cyan
