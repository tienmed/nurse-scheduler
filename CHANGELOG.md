# Changelog — NurseScheduler

## [v1.13.0] — [28/12/2026, 08:34:00] — Tích hợp Luật Khám bệnh, chữa bệnh (VBHN 214/2026/VBHN-LQ-VPQH) vào Khảo sát Năng lực Điều dưỡng
- Tạo ngân hàng 14 tình huống SJT chuẩn 5 bậc Patricia Benner tại `src/lib/competency-luat-kbcb-bank.ts` bám sát **Luật Khám bệnh, chữa bệnh số 15/2023/QH15 (Văn bản hợp nhất số 214/2026/VBHN-LQ-VPQH)** (quyền bảo mật & cung cấp tóm tắt hồ sơ/chi phí, quyền từ chối KBCB có cam kết văn bản, người đại diện hợp pháp, cấm tẩy xóa hồ sơ & cấm tiết lộ giới tính thai nhi theo Luật Dân số 113/2025 hiệu lực 01/07/2026, quyền bảo vệ an toàn hành nghề & khi xảy ra sự cố y khoa, ưu tiên cấp cứu, chăm sóc người bệnh, KSNK, đăng ký hành nghề/CME, quản lý thiết bị y tế theo lộ trình Luật 54/2026 hiệu lực 01/03/2027, và tình huống nhân văn riêng cho Điều dưỡng Tổng quát ngoài PK).
- Tích hợp vào ngân hàng nền (`src/lib/competency-fallback-bank.ts`), prompt AI sinh đề (`src/lib/competency-ai.ts`), Hội đồng 6 Chuyên gia độc lập (`src/lib/independent-expert-panel.ts`), kiểu `VerifiedBankOrigin` (`src/lib/cvi-verified-bank.ts`) và bổ sung cờ `--from-luat-kbcb` vào `scripts/ingest-verified-question-bank.mjs`.
- Kiểm chứng độc lập: `tsc --noEmit` (`TS_CLEAN_TARGET_FILES`, 0 lỗi TS nội bộ) và chấm mù CVI 6 Chuyên gia (`100%` Strict Free `0đ`) nạp thành công **`11/14` câu đạt chuẩn CVI `6/6`** vào `data/cvi-verified-question-bank.json` (tổng kho tăng lên **`78` câu**).

## [v1.12.15] — [26/12/2026, 07:47:00] — Cập nhật ShopAIKey Router v2.5.0 & đồng bộ 15 tác vụ Strict Free 0đ trên SERVERLAPTOP
- Cập nhật ShopAIKey Smart Router trên máy chính `SERVERLAPTOP` lên **`v2.5.0`** (`127.0.0.1:8787`), xác minh sống `/health` (`freeUpstreamAvailable: true`) và bắn thử `/v1/chat/completions` với `X-Force-Free-Upstream: 1` + `X-Strict-Free-Only: 1` trả `HTTP 200`, `upstream: freellmapi`, chi phí `0đ`.
- Đồng bộ `HEAD` repo `NurseScheduler` về `origin/main` (`815883b`), khôi phục `.agents/rules/competency_roadmap_and_governance_rules.md`, kiểm tra cú pháp `scripts/local-task-runner.mjs` & `scripts/pregenerate-weekend-surveys.mjs` (`SYNTAX_OK`), và đăng ký lại đủ **15 tác vụ `NurseFlow_*`** (`Priority = 4`, gồm 3 nhịp tạo đề Strict Free 0đ từ tối Thứ Năm `18:00`) trong Windows Task Scheduler (`scripts/cron-host-owner.json`).

## [Unreleased]
### [27/12/2026, 12:31:23] — Cấp bù & dọn CVI 100% bảng khảo sát tuần 2026-12-21 (Strict Free 0đ)
- Chạy `scripts/pregenerate-weekend-surveys.mjs --week=2026-12-21 --concurrency=1` ở chế độ 100% Local Strict-Free 0đ (`SHOPAIKEY_LOCAL_FORCE_FREE=1`, `SHOPAIKEY_LOCAL_STRICT_FREE=1`, fallback cụm AI nội viện `pnt.badt.vn`) để dọn CVI 6 chuyên gia & cấp bù cho 4/26 nhân sự còn `pending_cvi`: **Nguyễn Phú Thịnh** (`21→25/25`), **Nguyễn Thị Bích Thảo** (`20→25/25`), **Vũ Thanh Hiền** (`21→25/25`), **Nguyễn Thị Kiều Trang** (`24→25/25`).
- Bổ sung `+67` câu hỏi đạt chuẩn CVI 6/6 vào kho `data/cvi-verified-question-bank.json` và xác minh độc lập trên Google Sheets: **26/26 nhân sự** đạt trạng thái sẵn sàng/đang làm/hoàn tất (`pending: 0`, `missing: 0`, `failed: 0`).

### [21/12/2026, 15:08:00] — Chỉ gửi email xác nhận phê duyệt nghỉ phép riêng cho người nghỉ phép
- Cập nhật `sendLeaveApprovedNotificationEmail` trong `src/lib/email-service.ts`, luồng gọi trong `src/app/dang-ky-phep/actions.ts` và thông báo kết quả tại `src/app/api/leave/approve/route.ts`: bỏ hoàn toàn gửi/BCC tới Quản lý Tiến (`tienmed@gmail.com`) và ĐD Nghĩa (`nghiadn.pk@pnt.edu.vn`) cho mọi email xác nhận phê duyệt nghỉ phép (cả duyệt tay lẫn tự động duyệt), chỉ gửi duy nhất tới cá nhân người nghỉ phép.
- Bổ sung unit test `tests/unit/leave-approved-email.test.ts`; xác minh Vitest (`38/38` PASS) và `tsc --noEmit` (`0` lỗi).

### [21/12/2026, 15:07:00] — Bổ sung mốc 60 ngày tới & tra cứu ngày cụ thể tại Lịch nghỉ thành viên
- Bổ sung tùy chọn **60 ngày tới** (`7 / 14 / 30 / 60 ngày tới`) và ô chọn **Tra cứu ngày cụ thể** bằng `VnDatePicker` (chuẩn `dd/mm/yyyy`, lịch T2–CN) tại tab `Lịch thành viên` (`/dang-ky-phep?tab=calendar`), cho biết ngay ngày đó có lịch nghỉ phép đã duyệt hay không.
- Tách hàm thuần `filterAndGroupMemberLeaves` trong `src/lib/leave-logic.ts`, tắt `horizon` lọc quá khứ cho `tab=calendar` trong `src/app/dang-ky-phep/page.tsx`, bổ sung 4 unit test trong `tests/unit/leave-calendar-filter.test.ts` (`40/40` tests & `tsc --noEmit` PASS).

### [21/12/2026, 09:25:20] — Giãn cách 10s chống spam khi gửi email hàng loạt
- Nâng giãn cách gửi email hàng loạt lên 10 giây (`10_000ms`) cho 2 script phát hành (`email-magazine-broadcast.mjs`, `email-project-invite.mjs`), `sendMagazineIssueEmail` & luồng batch `sendWeekendSurveyInviteEmail` trong `src/lib/email-service.ts`, cùng 2 route mời tham gia dự án (`cron/project-invite` có kiểm soát time budget Vercel, `project-consent/admin`); xác minh `node --check` & `tsc --noEmit` PASS.
