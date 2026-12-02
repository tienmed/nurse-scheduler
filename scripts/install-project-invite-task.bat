@echo off
chcp 65001 >nul
set "SCRIPT_DIR=%~dp0"
set "RUN_BAT=%SCRIPT_DIR%run-project-invite.bat"
set "TASK_NAME=NurseFlow_Project_Invite_20261204"
set "START_DATE=04/12/2026"

echo Dang cai dat Windows Task Scheduler: %TASK_NAME%
echo Thoi gian chay 1 lan duy nhat: %START_DATE% luc 12:00
echo Lenh thuc thi: "%RUN_BAT%"

schtasks /create /tn "%TASK_NAME%" /tr "\"%RUN_BAT%\"" /sc ONCE /sd %START_DATE% /st 12:00 /f
if not "%ERRORLEVEL%"=="0" (
  echo [LOI] Khong the tao tac vu %TASK_NAME%.
  exit /b 1
)

echo [OK] Da tao thanh cong tac vu %TASK_NAME%.
schtasks /query /tn "%TASK_NAME%" /fo LIST /v | findstr /i "TaskName Status Next Run Time Task To Run"
exit /b 0
