@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo [NurseFlow] Dang sinh san bo khao sat ca nhan hoa cuoi tuan (16:45 Thu 6)...
node scripts\pregenerate-weekend-surveys.mjs --mode=pregenerate
