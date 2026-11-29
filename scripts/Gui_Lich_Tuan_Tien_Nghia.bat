@echo off
chcp 65001 >nul
title [NurseFlow] Gửi Email Lịch Tuần Cho Tiến & Nghĩa
echo =====================================================================
echo  [NURSEFLOW] KÍCH HOẠT GỬI EMAIL LỊCH TUẦN GỢI Ý CHO TIẾN & NGHĨA
echo =====================================================================
echo.
echo Đang gửi yêu cầu tới hệ thống NurseFlow...
echo Người nhận: BS. Tiến (tienmed@gmail.com) & Đặng Nhân Nghĩa (nghiadn.pk@pnt.edu.vn)
echo.

powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$url = 'https://nurse-scheduler-flax.vercel.app/api/schedule/send-weekly-email';" ^
  "try {" ^
  "  $resp = Invoke-RestMethod -Uri $url -Method Get -TimeoutSec 45;" ^
  "  if ($resp.success) {" ^
  "    Write-Host '>>> GỬI EMAIL THÀNH CÔNG!' -ForegroundColor Green;" ^
  "    Add-Type -AssemblyName System.Windows.Forms;" ^
  "    [System.Windows.Forms.MessageBox]::Show('Đã gửi email Lịch tuần gợi ý thành công tới BS. Tiến (tienmed@gmail.com) và Đặng Nhân Nghĩa (nghiadn.pk@pnt.edu.vn)!', 'NurseFlow Thông Báo', [System.Windows.Forms.MessageBoxButtons]::OK, [System.Windows.Forms.MessageBoxIcon]::Information);" ^
  "  } else {" ^
  "    Write-Host ('>>> LỖI TỪ HỆ THỐNG: ' + $resp.error) -ForegroundColor Red;" ^
  "    Add-Type -AssemblyName System.Windows.Forms;" ^
  "    [System.Windows.Forms.MessageBox]::Show('Lỗi gửi email: ' + $resp.error, 'NurseFlow Thông Báo Lỗi', [System.Windows.Forms.MessageBoxButtons]::OK, [System.Windows.Forms.MessageBoxIcon]::Warning);" ^
  "  }" ^
  "} catch {" ^
  "  Write-Host ('>>> LỖI KẾT NỐI: ' + $_.Exception.Message) -ForegroundColor Red;" ^
  "  Add-Type -AssemblyName System.Windows.Forms;" ^
  "  [System.Windows.Forms.MessageBox]::Show('Lỗi kết nối tới server NurseFlow: ' + $_.Exception.Message, 'NurseFlow Lỗi Kết Nối', [System.Windows.Forms.MessageBoxButtons]::OK, [System.Windows.Forms.MessageBoxIcon]::Error);" ^
  "}"
echo.
timeout /t 5
