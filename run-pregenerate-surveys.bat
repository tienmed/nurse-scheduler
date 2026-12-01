@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo [NurseFlow] Dang sinh san bo khao sat nang luc cuoi tuan (21:00 Thu 6)...
node scripts\pregenerate-weekend-surveys.mjs
