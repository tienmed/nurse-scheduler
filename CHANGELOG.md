# Changelog — NurseScheduler

## [Unreleased]
### [21/12/2026, 09:25:20] — Giãn cách 10s chống spam khi gửi email hàng loạt
- Nâng giãn cách gửi email hàng loạt lên 10 giây (`10_000ms`) cho 2 script phát hành (`email-magazine-broadcast.mjs`, `email-project-invite.mjs`), `sendMagazineIssueEmail` & luồng batch `sendWeekendSurveyInviteEmail` trong `src/lib/email-service.ts`, cùng 2 route mời tham gia dự án (`cron/project-invite` có kiểm soát time budget Vercel, `project-consent/admin`); xác minh `node --check` & `tsc --noEmit` PASS.
