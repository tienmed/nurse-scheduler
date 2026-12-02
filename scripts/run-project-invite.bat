@echo off
chcp 65001 >nul
set "SCRIPT_DIR=%~dp0"
cd /d "%SCRIPT_DIR%.."

if not exist "logs" mkdir "logs"
set "LOG_FILE=logs\project-invite-2026-12-04.log"

echo ================================================================ >> "%LOG_FILE%"
echo [START] %DATE% %TIME% >> "%LOG_FILE%"

if exist "email.env" (
  node --env-file=.env.local --env-file=email.env scripts\email-project-invite.mjs --sync-and-send --competency-only --deadline=07/12/2026 %* >> "%LOG_FILE%" 2>&1
) else (
  node --env-file=.env.local scripts\email-project-invite.mjs --sync-and-send --competency-only --deadline=07/12/2026 %* >> "%LOG_FILE%" 2>&1
)

set "EXIT_CODE=%ERRORLEVEL%"
echo [END] %DATE% %TIME% (EXIT=%EXIT_CODE%) >> "%LOG_FILE%"
exit /b %EXIT_CODE%
