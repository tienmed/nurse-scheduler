---
trigger: always_on
---

# Quy Chuẩn Vận Hành Lịch Tự Động (Cron) & Thao Tác Kỹ Thuật Local

## 1. Vận Hành Lịch Tự Động (Local Windows Task Scheduler)
- Toàn bộ **11 tác vụ tự động định kỳ (`NurseFlow_*`)** chạy tập trung trên **Windows Task Scheduler cục bộ** (cài đặt đa máy bằng `scripts/install-all-local-tasks.ps1`, chạy ngầm chuẩn `[P0-NO-CONSOLE-FLASH]` qua `wscript.exe //B //NoLogo` → `scripts/run-task-silent.vbs` → `scripts/local-task-runner.mjs`, **`Priority = 4` (Normal)**, log lưu ngoài OneDrive tại `%LOCALAPPDATA%\NurseScheduler\logs`).
- **Danh sách & mốc giờ chuẩn (`Asia/Ho_Chi_Minh`):** đã bỏ `NurseFlow_Daily_Notify` (`07:30`); `NurseFlow_Weekly_Schedule_Email` chạy **`09:30` Chủ Nhật**; `NurseFlow_Generate_Weekly_Schedule` (`18:00` CN); `NurseFlow_Daily_Leave_Email` (`19:00` CN–T5); `NurseFlow_Survey_Pregenerate_Fri1645` (`16:45` T6); `NurseFlow_Survey_Review_Email_Fri1700` (`17:00` T6); `NurseFlow_Survey_Saturday_Invite_0700` (`07:00` T7); **`NurseFlow_Survey_Sunday_Reminder_2000` (`20:00` CN — PWA Web Push trực tiếp trên điện thoại cá nhân cho người còn bài khảo sát chưa làm, không gửi email)**; **`NurseFlow_Survey_Weekly_Eval_Mon1130` (`11:30` T2 — tổng hợp & thẩm định 6 chuyên gia 2 bảng đánh giá tuần, chỉ lưu Web, không gửi email tự động)**; `NurseFlow_Magazine_Broadcast_Day01` & `Day15` (`11:00` ngày 1 & 15); `NurseFlow_Monthly_Timesheet` (`08:00` ngày 1).
- **Cấm chạy song song gây gửi trùng email:** Không tạo cron song song trên `cron-job.org`, Vercel Cron (`vercel.json`) hay bật lại `schedule:` trong `.github/workflows/scheduled-tasks.yml` (chỉ giữ `workflow_dispatch:` để chạy thủ công khi cần).
- **Bảo vệ chống treo OneDrive Files On-Demand:** Luôn pin cục bộ (`attrib -U +P`) `.env.local`, `scripts`, `src` và các gói lõi trong `node_modules` (`googleapis`, `google-auth-library`, `googleapis-common`, `gaxios`, `nodemailer`, `date-fns`, `exceljs`, `zod`).

## 2. Quy Tắc Thao Tác Git, Router & Đối Chiếu Kiểu Dữ Liệu
- **Đẩy GitHub thủ công mặc định:** Agent chỉnh sửa, kiểm toán và cập nhật `graphify` tại máy local — **việc `git push` lên GitHub chỉ thực hiện khi người dùng yêu cầu trực tiếp**.
- **ShopAIKey Smart Router (`localhost:8787`) cho batch output dài:** Bắt buộc dùng **`stream: true` (SSE streaming)** để TTFT `< 0.8s`, tránh lỗi `503 TTFT_TIMEOUT` do ngưỡng stall `1.5s` của router.
- **Bắt buộc đối chiếu `src/lib/types.ts` trước khi `git push` (khi local không có `node_modules`):** Mọi hàm mới nhận/trả dữ liệu từ `competency-store.ts` (`CompetencySurvey`, `CompetencyResponse`, `CompetencySummary`, `CompetencyQuestion`...) phải đối chiếu trực tiếp định nghĩa interface trong `src/lib/types.ts` (ví dụ `CompetencyResponse` dùng `questionIndex: number`, không có `questionId`; `COMPETENCY_DOMAINS` dùng `shortLabel` và `fullLabel`, không có `label`) để tránh lỗi TypeScript trên Vercel build.
- **Dọn `.git/index.lock` trên OneDrive & kiểm tra HTTP Vercel trên Windows:** Nếu `.git/index.lock` 0-byte còn sót (đã xác nhận không có tiến trình `git`) mà PowerShell `Remove-Item` không xóa được, dùng `cmd /c del /f /a ".git\index.lock"`. Sau `git push` khi `npx vercel inspect` đạt `Ready`, dùng `node -e "fetch('<prod-url>').then(r=>console.log('HTTP', r.status, r.statusText))"` để xác minh `HTTP 200 OK` thay cho `curl.exe` (tránh lỗi Schannel `exit 60`).
