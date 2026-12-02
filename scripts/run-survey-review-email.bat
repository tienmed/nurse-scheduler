@echo off
chcp 65001 >nul
cd /d "%~dp0.."
echo [NurseFlow] Dang kiem tra bo de va gui email nhac duyet toi tienmed@gmail.com (17:00 Thu 6)...
node scripts\pregenerate-weekend-surveys.mjs --mode=review-email
