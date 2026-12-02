@echo off
chcp 65001 >nul
echo Dang thiet lap 2 lich tu dong chieu Thu 6 hang tuan cho Khao sat Nang luc NurseFlow...

set "ROOT_DIR=%~dp0.."
set "PREGEN_BAT=%ROOT_DIR%\run-pregenerate-surveys.bat"
set "EMAIL_BAT=%~dp0run-survey-review-email.bat"

schtasks /create /tn "NurseFlow_Survey_Pregenerate_Fri1645" /tr "\"%PREGEN_BAT%\"" /sc weekly /d FRI /st 16:45 /f
schtasks /create /tn "NurseFlow_Survey_Review_Email_Fri1700" /tr "\"%EMAIL_BAT%\"" /sc weekly /d FRI /st 17:00 /f

if %errorlevel% equ 0 (
    echo.
    echo Cai dat thanh cong 2 tac vu dinh ky chieu Thu 6:
    echo   1. NurseFlow_Survey_Pregenerate_Fri1645  - 16:45 Thu 6: Sinh san bo khao sat ca nhan hoa
    echo   2. NurseFlow_Survey_Review_Email_Fri1700 - 17:00 Thu 6: Gui email nhac duyet toi tienmed@gmail.com
) else (
    echo.
    echo Co loi xay ra. Vui long click chuot phai vao file nay va chon 'Run as administrator'.
)

pause
