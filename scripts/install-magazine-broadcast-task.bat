@echo off
echo ==============================================================================
echo Dang thiet lap lich phat hanh tu dong TAP CHI DIEU DUONG NGOAI TRU NURSEFLOW
echo Lich phat hanh: Ngay 1 va Ngay 15 hang thang vao luc 11:00 sang
echo ==============================================================================

set "SCRIPT_DIR=%~dp0"
set "BAT_FILE=%SCRIPT_DIR%run-magazine-broadcast.bat"

echo Dang tao task phat hanh Ngay 1 hang thang luc 11:00...
schtasks /create /tn "NurseFlow_Magazine_Broadcast_Day01" /tr "\"%BAT_FILE%\"" /sc monthly /d 1 /st 11:00 /f

echo Dang tao task phat hanh Ngay 15 hang thang luc 11:00...
schtasks /create /tn "NurseFlow_Magazine_Broadcast_Day15" /tr "\"%BAT_FILE%\"" /sc monthly /d 15 /st 11:00 /f

if %errorlevel% equ 0 (
    echo.
    echo ==============================================================================
    echo [THANH CONG] Da thiet lap thanh cong 2 task tu dong trong Windows Task Scheduler:
    echo   1. NurseFlow_Magazine_Broadcast_Day01: 11:00 sang Ngay 01 hang thang
    echo   2. NurseFlow_Magazine_Broadcast_Day15: 11:00 sang Ngay 15 hang thang
    echo.
    echo Vao dung thoi diem tren, he thong se tu dong quet danh sach dieu duong dang
    echo hoat dong tren Google Sheets va gui ban tin email HTML responsive ca nhan hoa.
    echo ==============================================================================
) else (
    echo.
    echo [CANH BAO] Co loi khi dang ky task. Vui long click chuot phai va chon 'Run as administrator'.
)

echo.
pause
