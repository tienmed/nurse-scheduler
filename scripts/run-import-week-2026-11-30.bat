@echo off
chcp 65001 >nul
title [NurseFlow] Nap Lich Tuan 30-11-2026
echo =====================================================================
echo  [NURSEFLOW] NAP LICH TUAN 30/11 - 04/12/2026 LEN GOOGLE SHEETS
echo =====================================================================
echo.

set "SCRIPT_DIR=%~dp0"
cd /d "%SCRIPT_DIR%.."

if exist ".env.local" (
    node --env-file=.env.local scripts\import-schedule-week-2026-11-30.mjs
) else (
    node scripts\import-schedule-week-2026-11-30.mjs
)

echo.
pause
