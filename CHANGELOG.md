# Changelog — NurseScheduler

## [Unreleased]
### [21/12/2026, 15:08:00] — Chỉ gửi email xác nhận phê duyệt nghỉ phép riêng cho người nghỉ phép
- Cập nhật `sendLeaveApprovedNotificationEmail` trong `src/lib/email-service.ts`, luồng gọi trong `src/app/dang-ky-phep/actions.ts` và thông báo kết quả tại `src/app/api/leave/approve/route.ts`: bỏ hoàn toàn gửi/BCC tới Quản lý Tiến (`tienmed@gmail.com`) và ĐD Nghĩa (`nghiadn.pk@pnt.edu.vn`) cho mọi email xác nhận phê duyệt nghỉ phép (cả duyệt tay lẫn tự động duyệt), chỉ gửi duy nhất tới cá nhân người nghỉ phép.
- Bổ sung unit test `tests/unit/leave-approved-email.test.ts`; xác minh Vitest (`38/38` PASS) và `tsc --noEmit` (`0` lỗi).

### [21/12/2026, 15:07:00] — Bổ sung mốc 60 ngày tới & tra cứu ngày cụ thể tại Lịch nghỉ thành viên
- Bổ sung tùy chọn **60 ngày tới** (`7 / 14 / 30 / 60 ngày tới`) và ô chọn **Tra cứu ngày cụ thể** bằng `VnDatePicker` (chuẩn `dd/mm/yyyy`, lịch T2–CN) tại tab `Lịch thành viên` (`/dang-ky-phep?tab=calendar`), cho biết ngay ngày đó có lịch nghỉ phép đã duyệt hay không.
- Tách hàm thuần `filterAndGroupMemberLeaves` trong `src/lib/leave-logic.ts`, tắt `horizon` lọc quá khứ cho `tab=calendar` trong `src/app/dang-ky-phep/page.tsx`, bổ sung 4 unit test trong `tests/unit/leave-calendar-filter.test.ts` (`40/40` tests & `tsc --noEmit` PASS).

### [21/12/2026, 09:25:20] — Giãn cách 10s chống spam khi gửi email hàng loạt
- Nâng giãn cách gửi email hàng loạt lên 10 giây (`10_000ms`) cho 2 script phát hành (`email-magazine-broadcast.mjs`, `email-project-invite.mjs`), `sendMagazineIssueEmail` & luồng batch `sendWeekendSurveyInviteEmail` trong `src/lib/email-service.ts`, cùng 2 route mời tham gia dự án (`cron/project-invite` có kiểm soát time budget Vercel, `project-consent/admin`); xác minh `node --check` & `tsc --noEmit` PASS.
