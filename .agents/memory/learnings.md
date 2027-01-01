# Nhật Ký Bài Học Kinh Nghiệm Dự Án (NurseFlow Learnings)

> **Mục đích:** Lưu trữ các bài học nguyên tử (Atomic Learnings) về nghiệp vụ điều phối điều dưỡng, cơ sở dữ liệu Google Sheets, và quy chuẩn giao diện để Agent Antigravity không bao giờ mắc lại sai lầm cũ và luôn hành động chính xác.

---

## 📌 Danh Mục Bài Học Cốt Lõi (P0)

### [P0-OPS-34] Tách Nhóm Vị Trí Thứ 13 `thanh_trung` & Tích Hợp Chuẩn QĐ 4079/QĐ-BYT (28/12/2026) Kèm Tập San Kiểm Chứng
- **Ngày ghi nhận:** 2026-12-30
- **Quy tắc bắt buộc:**
  1. Phân loại đúng `thanh_trung` trong `classifyPositionGroup()` (không để rơi mặc định về `phong_kham`), đồng bộ đủ `13/13` nhóm vị trí trên mọi `Record<PositionGroupKey, ...>` (`>= 24` tình huống duy nhất/nhóm).
  2. Tích hợp thường trực QĐ 4079/QĐ-BYT (`competency-qd4079-bank.ts` + `thanh_trung.json` = 50 tình huống, 0% vi phạm `detectTheoreticalOrFictionalOptionFlags`, không chồng chéo chiến dịch thí điểm QĐ 4036/QĐ-BYT 4 tuần) phủ đủ 5 khu vực trọng yếu (ống nghe/băng quấn HA, Siêu âm, Da liễu–Thẩm mỹ, Nội soi TMH, RHM & Thanh trùng/KHNV) và đồng bộ Hội đồng 6 CG (#2, #4).
  3. Mọi bài pháp lý mới đưa vào Tập san Điều dưỡng (Số 3 — `01/01/2027`) bắt buộc đồng bộ `magazine-issues-2026-2027.ts` ↔ `data/magazine-issues.json` và qua kiểm chứng độc lập `/preferences` (`docs/references/qd4079-2026/`).

---

### [P0-OPS-33] Chống Timeout & Blocking Truy Vấn HIS VTYT Giờ Cao Điểm 16:30 (`READ UNCOMMITTED`, Gộp Cache & Retry 3 Lần)
- **Ngày ghi nhận:** 2026-12-18
- **Bối cảnh & Nguyên nhân gốc rễ:**
  - Lần chạy `NurseFlow_VTYT_HIS_Sync_1630` lúc `18/12/2026, 16:30:01` đồng bộ xong tháng `2026-12` nhưng thất bại ở tháng `2026-11` sau `198.00s` với thông báo rỗng `HIS SQL query thất bại (exit null):`.
  - Nguyên nhân: (1) `runHisQuery` chạy 6 lượt `spawnSync("powershell.exe")` không có `SET TRANSACTION ISOLATION LEVEL READ UNCOMMITTED` nên bị blocking giờ khóa sổ cuối ngày trên HIS OLTP (`PKPNT_HIS_PRO`); (2) truy vấn `currentStockRows` và `movementRows` bị chạy lặp thừa qua từng tháng, và `COALESCE(v.NGAYSUDUNG, v.NGAYTAO)` không SARGable; (3) `spawnSync` timeout `120s` trả `status=null` nhưng không ghi `res.error`/`res.signal` và không có cơ chế retry.
- **Quy tắc bắt buộc:**
  1. **Mọi truy vấn chỉ đọc HIS (`scripts/sync-vtyt-from-his.mjs`) bắt buộc đặt `SET TRANSACTION ISOLATION LEVEL READ UNCOMMITTED;`** để không khóa bảng và không bị block bởi giao dịch ghi trên HIS.
  2. **Tái sử dụng cache 1 lần** cho `currentStockRows` và `movementRows` (từ mốc tháng sớm nhất), dùng điều kiện ngày SARGable cho `TT_PHAUTHUAT_VTYT` (`NGAYSUDUNG` hoặc `NGAYSUDUNG IS NULL AND NGAYTAO`).
  3. **Retry tự phục hồi 3 lần (backoff 3s/6s) cho cả HIS SQL & Google Sheets, log đủ `exit`/`signal`/`error.code`/`stderr`** với `spawnSync timeout = 150s` (`> CommandTimeout 90s`), kết hợp `RestartCount = 2` / `RestartInterval = 5 phút` trong `scripts/install-all-local-tasks.ps1` và Windows Task Scheduler.
- **Phạm vi áp dụng:** [VTYT HIS Sync | Legacy OLTP Read-Only | Task Scheduler Resilience | `scripts/sync-vtyt-from-his.mjs`, `scripts/install-all-local-tasks.ps1`]

---

### [P0-OPS-32] Hạ 100% Chuyên Gia Về ShopAIKey `economy` + Local Auto `0đ`, Vá Khớp `ext.id` Ngoài PK & Chuẩn Văn Phong Thành Quả Tập Thể
- **Ngày ghi nhận:** 2026-12-16
- **Bối cảnh & Nguyên nhân gốc rễ:**
  1. Trên Vercel Production (`VERCEL=1`), `ShopAIKeyExpertGateway` gọi trực tiếp `api.shopaikey.com` (không thể gọi về `FreeLLMAPI Sidecar 127.0.0.1:8788` ở máy cá nhân); 2 điểm còn dùng model `standard` đắt/chậm (`claude-sonnet-4-6`, `o3-mini`, `gemini-3.5-flash`) dễ tốn phí và chạm timeout 24s.
  2. Trong `buildWeeklyEvaluationReportsData`, dòng gán `staffId: \`ext:${ext.id}\`` cho `externalSubscribers` tạo ra `ext:ext-rhm-...` không khớp với `ext.id` thật trong `surveys`/`summaries`, khiến toàn bộ nhóm Ngoài PK bị báo `0%` (lệch `11/24` vs `13/24`).
  3. Màn hình Thành quả Tập thể hiển thị huy hiệu nội bộ *"Hội đồng 6 chuyên gia yêu cầu rà soát lại..."*, nội dung lặp khuôn mẫu câu ở `domainTrendSummary`/`upcomingSupportFocus` và fallback `collectiveStrengths` từng kéo nhầm miền `focus` vào mục *Điểm sáng*.
- **Quy tắc bắt buộc:**
  1. **100% pool `economy` + Local `X-Force-Free-Upstream: 1` (`shopaikey-expert-gateway.ts`, `independent-expert-panel.ts`, `competency-ai.ts`):** Toàn bộ Hội đồng 6 CG (kể cả Red-Team `#6`: `gpt-4.1-mini` / fallback `claude-haiku-5-5`) và khâu sinh/viết lại câu hỏi (`claude-haiku-5-5` → `gpt-4.1-mini` → `gemini-3.1-flash-lite`) dùng 100% nhóm `economy` (giữ đủ 4 họ model với `local_qwen3`). Khi chạy cục bộ (`!VERCEL`, `shopaikey_router`), mặc định gửi `X-Force-Free-Upstream: 1` qua `127.0.0.1:8787 → 8788` (0đ, tắt bằng `SHOPAIKEY_LOCAL_FORCE_FREE=0`); trên Vercel luôn `forceFreeUpstream: false`.
  2. **Khớp trực tiếp `ext.id` cho nhân sự Ngoài PK (`competency-weekly-report.ts`):** Tuyệt đối dùng `staffId: ext.id`, không nối thêm tiền tố `ext:`.
  3. **Giao diện & văn phong Thành quả Tập thể (`weekly-team-report-view.tsx`, `competency-weekly-report.ts`):** Ẩn hoàn toàn `expertReviewBadge` khỏi màn hình Tập thể; viết nội dung chân thành đứng từ góc nhìn lợi ích trực tiếp cho điều dưỡng (diễn tiến nhiều tuần, mặt làm được, mặt chưa được & cam kết hỗ trợ riêng từng miền `C1..P3`, không lặp khuôn/khẩu hiệu sáo rỗng, bật `whitespace-pre-line`); luôn lọc `d.trendStatus !== "focus"` khi chọn `collectiveStrengths` fallback.
- **Phạm vi áp dụng:** [ShopAIKey Economy & Local Free 0đ | Weekly Report External Matching | Collective Report UX]

---

### [P0-OPS-31] Chống OOM Cho GitHub Actions CI (`NODE_OPTIONS=4096`), Scope `workflow` Trên `gh` CLI & Khôi Phục An Toàn File OneDrive Bị Rỗng `0B`
- **Ngày ghi nhận:** 2026-12-15
- **Bối cảnh & Nguyên nhân gốc rễ:**
  1. CI Run `49446007547` (commit `df27859`) và `f9d6b9b` bị lỗi flaky `FATAL ERROR: JavaScript heap out of memory` (`SIGABRT`) ở bước `Build` (`next build --webpack` → `Running TypeScript`) do chạm trần heap mặc định ~2048 MB trên runner `ubuntu-latest`.
  2. Trên máy mới đăng nhập `gh` CLI, token OAuth mặc định chỉ có scopes `'gist', 'read:org', 'repo'`, nên GitHub từ chối push thay đổi `.github/workflows/*.yml` nếu thiếu scope `'workflow'`; đồng thời `git commit` lỗi nếu chưa cấu hình `user.name`/`user.email`.
  3. Khi đồng bộ đa máy OneDrive, file có thể bị làm rỗng thành `0B` kèm bản `.conflict1` (gặp ở `Tuan_02_2026-12-07.doc`/`.md`) và sinh bản `-<HOSTNAME>` cũ hơn.
- **Quy tắc bắt buộc:**
  1. **Giữ `NODE_OPTIONS: --max-old-space-size=4096`** ở cấp `jobs.checks.env` trong `.github/workflows/ci.yml`.
  2. **Cấp quyền `workflow` hợp lệ & author commit máy mới:** Khi push `.github/workflows/*.yml` bị từ chối thiếu `workflow` scope, yêu cầu người dùng chạy `gh auth refresh -h github.com -s workflow`. Nếu máy chưa đặt `user.name`/`user.email`, lấy từ `origin/main` qua `git -c`.
  3. **Kiểm tra kích thước trước khi xóa file xung đột OneDrive:** Luôn so sánh `Length` và `LastWriteTime` giữa file gốc và file `.conflict1` / `-<HOSTNAME>`; nếu file gốc bị `0B`, khôi phục từ `git checkout -- <file>` và xác nhận `Length > 0` rồi mới xóa file xung đột.
  4. **Không commit dữ liệu runtime/test:** Luôn loại trừ `data/competency-store.json` (dữ liệu runtime) và thay đổi timestamp test fixture trong `data/magazine-feedbacks.json` khi commit các task hoàn chỉnh.
- **Phạm vi áp dụng:** [GitHub Actions CI | Multi-Machine Git Auth | OneDrive Conflict Recovery | `.github/workflows/ci.yml`]

---

### [P0-OPS-30] Đồng Bộ 2 Nơi Nhận Email Báo Cáo Nghỉ Phép Ngày Mai, Đẩy Commit Qua `git worktree` Tạm & URL Production Thật
- **Ngày ghi nhận:** 2026-12-15
- **Bối cảnh & Nguyên nhân gốc rễ:**
  1. Email báo cáo nghỉ phép ngày mai (19:00 CN–T5, chỉ gửi khi có người nghỉ) chạy ở 2 luồng: Windows Task Scheduler cục bộ (`scripts/email-leaves.mjs`) và Vercel API (`DAILY_LEAVE_DEFAULT_BCC` trong `src/lib/email-service.ts`). Nếu chỉ sửa 1 nơi sẽ bị lệch người nhận giữa local và web.
  2. Trên môi trường đa máy OneDrive, khi working tree có tệp sửa dở chưa commit mà `origin/main` đã đi trước, chạy `git pull`/`git rebase` trực tiếp dễ gây xung đột. Ngoài ra, đoán tên miền Vercel để kiểm tra `HTTP 200` dễ ra `404` nếu không đọc từ `.env.local`.
- **Quy tắc bắt buộc:**
  1. **Đồng bộ 2 nguồn nhận email nghỉ phép hằng ngày:** Mọi thay đổi người nhận báo cáo nghỉ phép ngày mai phải cập nhật đồng thời cả `scripts/email-leaves.mjs` và `DAILY_LEAVE_DEFAULT_BCC` trong `src/lib/email-service.ts` (cả 2 đều ưu tiên `process.env.DAILY_LEAVE_EMAIL_BCC` nếu có; mặc định hiện gồm 4 email: `tienmed@gmail.com`, `nghiadn.pk@pnt.edu.vn`, `thientrang250392pnt@gmail.com`, `blackplaybox@gmail.com` — Tiến Sang).
  2. **Đẩy commit an toàn qua `git worktree` tạm:** Khi `git push origin main` bị `fetch first` trên working tree bẩn, tạo worktree tạm tại `$env:TEMP` từ `origin/main`, `git cherry-pick` đúng commit cần đẩy, `git push origin HEAD:main`, rồi `git worktree remove --force`.
  3. **Xác minh Production URL từ `.env.local`:** Đọc `process.env.NEXT_PUBLIC_APP_URL || process.env.NEXTAUTH_URL` (`https://nurse-scheduler-flax.vercel.app`) khi kiểm tra `HTTP 200 OK` bằng Node `fetch`.
- **Phạm vi áp dụng:** [Daily Leave Email | Multi-Machine Git Worktree | Vercel Deploy Verification]

---

### [P0-OPS-29] Cá Nhân Tự Hủy Phép Đã Duyệt (Tuần Sau Tự Động, Trong Tuần Gợi Ý Vị Trí & ĐD Nghĩa Duyệt) & Khóa Marker Chống Dedup
- **Ngày ghi nhận:** 2026-12-13
- **Bối cảnh & Nguyên nhân gốc rễ:**
  1. Cá nhân cần tự hủy phép cho các ngày ở tuần sau mà không làm phiền Tiến/Nghĩa (chỉ báo cá nhân), còn ngày trong tuần hiện tại cần gợi ý vị trí quay lại làm việc cho ĐD Nghĩa duyệt trước khi báo Tiến.
  2. Bộ đọc `leaveRequests` trong `src/lib/google-sheets.ts` khử trùng lặp theo khóa `${row.staffId}|${row.date}|${shift}`, nên nếu dùng marker row có `staffId` cố định sẽ làm rơi mất yêu cầu khi 2 nhân sự cùng hủy phép trong cùng ngày/ca.
- **Quy tắc bắt buộc:**
  1. **Tuần sau (`>= T2 tuần kế tiếp`, giờ VN):** Tự hủy ngay (hỗ trợ cả `phep`/`om`/`dihoc` và hủy nửa buổi Sáng/Chiều), chỉ gửi email cho cá nhân (`sendFutureLeaveSelfCancelledEmail`), cấm CC/BCC Tiến & Nghĩa.
  2. **Trong tuần (`T2–T6` hiện tại):** Lưu marker `staffId: "__cancel_req__:<realStaffId>"`, `status: "cancel_pending"` (bảo toàn 100% `SHEET_HEADERS`), gửi email duyệt 1 chạm kèm `generateReturnToWorkPlan` tới ĐD Nghĩa (`nghiadn.pk@pnt.edu.vn`); chỉ khi Nghĩa duyệt (Email 1 chạm idempotent hoặc Web) mới hủy phép, cập nhật lịch (nếu chọn) và báo cá nhân + Tiến (`tienmed@gmail.com`).
- **Phạm vi áp dụng:** [Leave Self-Cancellation | Return-to-Work Suggestion | `leave-cancel-logic.ts`, `actions.ts`, `api/leave/cancel-approve/route.ts`, `email-service.ts`]

---

### [P0-OPS-28] Tiêu Chí Tham Chiếu Phân Lịch Tuần 2 Lớp (Bố Trí Mới Từ Cấp Trên vs Tư Duy Nhân Sự Nghĩa)
- **Ngày ghi nhận:** 2026-12-13
- **Bối cảnh & Nguyên nhân gốc rễ:**
  - Do có sự thay đổi sắp xếp nhân sự từ cấp trên (Phúc Anh + Ngọc Hạnh toàn thời gian Tiếp nhận; Thịnh giữ trục Cấp cứu + ECG và rút khỏi KSK; Lyna chuyển lâm sàng Ngoại/Sản/Nội/BSGĐ/SH và chỉ trám Tiếp nhận khi Phúc Anh vắng), cách phân phòng theo thói quen cũ của nhân sự Nghĩa (người lập lịch tuần) hiện bị lỗi thời ở một số chốt (vẫn chia Hạnh Sáng ECG+BSGĐ / Chiều Tiếp nhận, Chuyền Sáng Tiếp nhận, để trống tải buổi chiều Thịnh, xếp Hoa chạy 2 tầng).
- **Quy tắc bắt buộc:**
  1. **Giữ nguyên chuẩn bố trí mới từ cấp trên** trong `src/lib/schedule.ts` (`buildSmartWeeklyAssignments`, `suggestStaffForSlot`) làm chuẩn đích — tuyệt đối không hạ cấp thuật toán quay về thói quen cũ của Nghĩa.
  2. **Theo dõi song song 2 lớp tại `.agents/memory/schedule-reference-criteria.md`:** Mỗi tuần khi phân tích lịch Nghĩa gửi hoặc tinh chỉnh gợi ý phân lịch tuần, đối chiếu đủ 6 hạng mục giữa *Chuẩn Cấp trên* và *Tư duy thực tế của Nghĩa* để đo tiến độ chuyển dịch và cập nhật nhật ký theo dõi hằng tuần.
- **Phạm vi áp dụng:** [Weekly Schedule Reference | Policy vs Legacy Drift Tracking | `.agents/memory/schedule-reference-criteria.md`, `src/lib/schedule.ts`]

---

### [P0-OPS-27] Phân Tích & Xử Lý Câu Hỏi Khảo Sát Bị Bỏ Qua (`drop_off` vs `selective`, Marker-Row `skip-meta-*`, Lọc `< 50%` & Rào Chắn 6 CG)
- **Ngày ghi nhận:** 2026-12-12
- **Bối cảnh & Nguyên nhân gốc rễ:**
  - Trước đây câu hỏi bị bỏ qua chỉ dừng ở mức đếm `answeredCount/totalQuestions` và giữ mốc cũ cho `missingDomains`; bài chỉ trả lời vài câu vẫn có thể làm nhiễu trung bình tập thể; Hội đồng 6 CG chưa biết mẫu hình bỏ qua; câu bị nhiều người bỏ qua chưa có cơ chế gắn cờ kiểm định chất lượng.
  - Nếu ghi lý do bỏ qua vào tab `competency_responses`, các luồng cũ (`rowToResponse` mặc định `bennerLevel = 3` và đếm `uniqueQuestionIndexes`) sẽ hiểu nhầm là câu đã trả lời.
- **Quy tắc bắt buộc:**
  1. **Lưu Marker-Row sạch trên `competency_surveys` (không đổi `SHEET_HEADERS`):** Lưu lý do bỏ qua 1-chạm không bắt buộc qua `skip-meta-${weekKey}-${staffId}` (`__skip_meta__`) và danh sách câu bị Chủ dự án loại khỏi ngân hàng qua `bank-excluded-scenarios` (`__bank_excluded__`). Tự động xóa `skip-meta` nếu điều dưỡng quay lại chọn đáp án.
  2. **Phân loại `drop_off` vs `selective` & Lọc nhiễu tập thể (`competency-skip-analytics.ts`):** Tuyệt đối không trừ điểm Benner vì bỏ qua; gắn 3 mức độ tin cậy (`high >= 80%` đủ 6 miền / `medium 50–79%` / `low < 50%`); bài `< 50%` vẫn tính tỷ lệ tham gia nhưng loại khỏi trung bình/trung vị tập thể.
  3. **Rào chắn 6 Chuyên gia & Kiểm định chất lượng đề:** Prompt Hội đồng 6 CG kèm luật cấm trừ `assessedBennerLevel` vì bỏ qua; gắn cờ câu hỏi khi tỷ lệ bỏ qua chọn lọc `>= 30%` (`>= 3` người thực sự gặp, không tính oan `drop_off`) hoặc `>= 2` phản hồi *"Không đúng vị trí / Câu hỏi chưa rõ"* kèm nút duyệt tay *Viết lại (AI + CVI)* / *Loại khỏi ngân hàng*.
  4. **Vòng đời tuần sau:** Không lặp câu `selective` và `excludedBankScenarios`; cho phép tái dùng hợp lý câu `drop_off` chưa đọc tới; ưu tiên tăng tình huống mới cho các miền thiếu phủ của tuần trước (`priorityMissingDomains` trong `computeAdaptivePlan`).
- **Phạm vi áp dụng:** [Competency Skip Analytics | 6-Expert Guardrail | Question Quality | `competency-skip-analytics.ts`, `competency-store.ts`, `competency-weekly-report.ts`, `mobile-survey-runner.tsx`, `flagged-skipped-questions-panel.tsx`]

---

### [P0-OPS-26] Bất Đồng Hội Đồng 6 Chuyên Gia → Gợi Ý Khắc Phục Toàn Đề Án (Sáng Thứ 2) & Chuẩn 100% Thực Tế Phòng Khám
- **Ngày ghi nhận:** 2026-12-12
- **Bối cảnh & Nguyên nhân gốc rễ:**
  - Trước đây `disagreementSynthesis` từ Hội đồng 6 Chuyên gia chỉ đẩy vào tầng `staff` (cá nhân hóa), chưa được gom ẩn danh ở Báo cáo sáng Thứ 2 để khắc phục chung cho bộ sinh câu hỏi toàn dự án; đồng thời `246/376` câu ở 11/12 ngân hàng vị trí còn nêu tên mô hình lý thuyết (`AIDET`/`SBAR`/`Teach-Back`/`SYT v2.0`...) hoặc bịa tính năng phần mềm ảo (`màn hình cảm ứng`, `kiosk`, `gửi cảnh báo tự động tới quản trị HIS`, `VNeID/SMS tự động`...).
- **Quy tắc bắt buộc:**
  1. **Nâng cấp bất đồng 6 CG lên Toàn Đề án (`buildProjectWideDisagreementRemediations`):** Tổng hợp sáng Thứ 2 (`competency-weekly-report.ts` + `competency-practical-lessons.ts`) gom toàn bộ bất đồng (`consensusStatus === "not_reached"`) trong kỳ, ẩn danh 100% tên/mã cá nhân, gắn vào `ownerReport.projectWideDisagreementInsights` (hiển thị tại `WeeklyOwnerReportView`) và tự động đẩy vào tầng `project` (`source: "expert_disagreement"`, ưu tiên cao khi chọn bài học tuần tới) để áp dụng cho mọi điều dưỡng trong dự án.
  2. **Chuẩn 100% thực tế phòng khám & Cổng chống lý thuyết/tính năng ảo (`detectTheoreticalOrFictionalOptionFlags`):** Thân tình huống và 5 phương án xử lý bắt buộc diễn đạt 100% bằng hành động đời thực tại phòng khám (gọi nội bộ, trao đổi trực tiếp bác sĩ/thu ngân/KHNV, giải thích bằng lời dễ hiểu, điều phối ghế chờ, kiểm tra HIS/sổ thực tế); cấm nêu tên mô hình lý thuyết/số hiệu Thông tư trong `scenario`/`prompt`/`options` (chỉ giữ ở `sourceRef`) và cấm bịa tính năng phần mềm ảo; đã chuẩn hóa sạch 376/376 câu ở 12/12 ngân hàng (`0` vi phạm).
  3. **Batch biên tập ngân hàng qua ShopAIKey Smart Router (`127.0.0.1:8787`, `stream: true`):** Ưu tiên `gemini-2.5-flash` lên đầu (xử lý sạch 1 lượt, tránh `gpt-4.1-mini` bị abort 90s trên batch JSON dài).
- **Phạm vi áp dụng:** [Competency Survey | Project-Wide Disagreement Remediation | Realistic Question Banks | `competency-practical-lessons.ts`, `competency-weekly-report.ts`, `competency-ai.ts`, `competency-banks/*.json`]

---

### [P0-OPS-25] Gói Tối Ưu Pareto ShopAIKey + CVI Content-Hash Cache + 100% Local Cron (Bỏ 17:00 T6, T2 00:15)
- **Ngày ghi nhận:** 2026-12-12
- **Bối cảnh & Nguyên nhân gốc rễ:**
  - Chấm mù CVI từng câu (`1 câu × 6 chuyên gia`) với `gemini-3.5-flash` (thinking tokens tính output `$19.20/1M`) và `claude-sonnet-4-6` đốt `~140.000 đ/kỳ` (vượt ngân sách `100.000 đ/tháng` ngay trong 1 tuần), đồng thời các câu ngân hàng chuẩn bị chấm CVI lặp lại qua nhiều nhân sự.
  - Kịch bản `pregenerate-weekend-surveys.mjs` cũ gọi HTTP lên Vercel `/api/competency/pregenerate` (bị trần timeout 60s), và `run-survey-weekly-eval.mjs` thiếu `delete process.env.VERCEL` khiến `.env.local` từ `vercel env pull` ép nhầm chế độ Vercel.
- **Quy tắc bắt buộc:**
  1. **Gói Tối ưu Pareto (`independent-expert-panel.ts`):** Giữ đủ 4 họ model độc lập (Google + Anthropic + OpenAI + Local Qwen4): `question_audit` dùng `#1 gemini-3.1-flash-lite`, `#2 claude-haiku-5-5`, `#3 gpt-4.1-mini`, `#4 local_qwen3`, `#5 gpt-5-nano`, `#6 gpt-4.1-mini`; `individual_eval` vẫn giữ `claude-sonnet-4-6` cho Red-Team `#6` để bảo toàn độ sâu chốt chặn (giảm ~74% chi phí CVI).
  2. **CVI Content-Hash Cache (`src/lib/cvi-audit-cache.ts`):** Băm SHA-256 bất biến thứ tự 5 đáp án (`buildQuestionCviCacheKey`), chỉ lưu câu đạt chuẩn (`I-CVI >= 0.83`, không Red-Team flag, `>= 5` chuyên gia có `evidence >= 30` ký tự), pre-warm từ lịch sử `surveys` (`warmCviCacheFromSurveys`), tự động bypass trong unit test fake transport. Đưa tổng chi phí về `~18.000 – 25.000 đ/kỳ` (`< 100.000 đ/tháng` cho 4 kỳ).
  3. **100% Local Cron & Song song hóa (`concurrency = 3` + Failover Zero-PII):** Tác vụ tự động chạy 100% cục bộ (`delete process.env.VERCEL`, không gọi HTTP lên Vercel; Vercel chỉ phục vụ thao tác thủ công trên Web). Đã bỏ hẳn `NurseFlow_Survey_Review_Email_Fri1700` (17:00 T6), chuyển `NurseFlow_Survey_Weekly_Eval_Mon0015` sang **00:15 Thứ Hai** (12 tác vụ, `ExecutionTimeLimit = 30` phút), song song 3 nhân sự kèm write-lock Google Sheets và failover ShopAIKey Pareto khi GPU nội viện offline/timeout ở Tổ tư vấn 3 CG & thẩm định báo cáo tuần.
- **Phạm vi áp dụng:** [Competency Survey | Pareto Cost | CVI Cache | Local Cron 00:15 Mon]

---

### [P0-OPS-24] Vòng Phản Hồi Kinh Nghiệm Thực Tiễn 6 Chuyên Gia 3 Tầng (Closed-Loop PDCA) Cho Bộ Câu Hỏi Tuần Sau
- **Ngày ghi nhận:** 2026-12-12
- **Bối cảnh & Nguyên nhân gốc rễ:**
  - Hệ thống đã lưu đánh giá độc lập 6/6 chuyên gia từng bài trả lời (`IndividualExpertPanelReport`) và phản biện báo cáo tuần (`WeeklyOwnerEvaluationReport`), nhưng chưa có cơ chế khép vòng để biến nhận định thực tiễn đó thành chỉ dẫn điều chỉnh bộ câu hỏi các tuần tiếp theo.
- **Quy tắc bắt buộc:**
  1. **Lưu trữ Marker-Row an toàn & không rò rỉ phía Điều dưỡng:** Kho Kinh nghiệm 3 tầng (`project` / `position_group` / `staff`) lưu tại Marker-Row `practical-lessons-registry` (`__practical_lessons__`) trong `competency-store.ts` (giữ nguyên `SHEET_HEADERS`, tự tinh gọn `< 44KB`). Nhãn truy vết `practicalLessonIds` / `practicalLessonNote` trên câu hỏi chỉ hiện ở Dashboard Quản lý và tự động bị loại bỏ bởi `stripBennerLevels`.
  2. **Cửa sổ hiệu lực 4 tuần + Tự động đề xuất khép vòng PDCA:** `selectActivePracticalLessonsForParticipant` chỉ nạp bài học `pinned` hoặc `active` trong 28 ngày gần nhất (không đưa bài học nội bộ `project` vào nhóm Điều dưỡng ngoài PK); `evaluateResolutionSuggestions` tự động đề xuất trạng thái `resolved` ("Đã cải thiện") khi nhân sự/nhóm đạt `medianBenner >= 3.2` đồng thuận và không còn bị nhắc lại `gap`.
  3. **Tự động kích hoạt có kiểm soát:** Tự tổng hợp ngay cuối `generateAndSaveWeeklyEvaluationReports` (sau Thứ Hai 11:30) để áp dụng vào sinh đề Thứ Sáu 16:45 (3 điểm chạm: prompt 4–6 câu thực chiến, tiêu chí chấm CVI, nhãn truy vết) và cho phép Chủ dự án xem/sửa/ghim/tắt/thêm mới/xuất Nhật ký PDCA tại `PracticalLessonsPanel`.
- **Phạm vi áp dụng:** [Competency Survey | Closed-Loop PDCA | `competency-practical-lessons.ts`, `competency-ai.ts`, `competency-weekly-report.ts`, `practical-lessons-panel.tsx`]

---

### [P0-OPS-23] Hội Đồng 6 Chuyên Gia Đa Họ Model ShopAIKey (4 Họ: Google + Anthropic + OpenAI + Local Qwen4) & Zero-PII Cloud Gate
- **Ngày ghi nhận:** 2026-12-12
- **Bối cảnh & Nguyên nhân gốc rễ:**
  - Chạy 100% AI nội viện (`qwen4-35b-a3b` & `qwen2.5-7b`) dễ gặp tắc nghẽn/timeout khi thẩm định song song 6 chuyên gia và chỉ có 2 model cùng họ Qwen.
- **Quy tắc bắt buộc:**
  1. **Zero-PII Cloud Gate (`callIndependentExpertModel`):** Chỉ cho phép gọi ShopAIKey cho 2 khâu đã ẩn danh (`question_audit` và `individual_eval` với `blindingVerified === true`). Khóa cứng 100% AI nội viện (`pnt.badt.vn`) cho `orientation_consult`, `weekly_report_review`, khâu sinh/viết lại câu hỏi (tiết kiệm 50–60% output token), hoặc bất kỳ phiên nào `!blindingVerified`.
  2. **Pin 4 họ model + Fallback 2 tầng (`src/lib/shopaikey-expert-gateway.ts`):** `#1` `gemini-3.5-flash` → `gpt-4.1-mini`; `#2` `claude-sonnet-4-6` → `claude-haiku-5-5`; `#3` `gpt-4.1-mini`/`o3-mini` → `gemini-3.5-flash`; `#4` giữ mỏ neo Local `qwen3` (0đ) → `gemini-3.1-flash-lite`; `#5` `claude-haiku-5-5` → `gemini-3.1-flash-lite`; `#6` Red-Team `o3-mini`/`claude-sonnet-4-6` → `gpt-4.1-mini`; Tầng 2 luôn rơi về AI nội viện `qwen3`/`gemma4`.
  3. **Hybrid SSE Streaming, Reasoning/Thinking Model Hygiene & Cổng `validateResponse` chống từ chối HTTP 200:** Trên Local (`!VERCEL`) gọi `127.0.0.1:8787` bắt buộc `stream: true` (SSE) để tránh `503 TTFT_TIMEOUT`; trên Vercel gọi thẳng `https://api.shopaikey.com/v1/chat/completions` (timeout `< 24s`); tự động lược bỏ `temperature` và dùng `max_completion_tokens` cho `o3-*`; **nâng sàn tối thiểu `4096` tokens (`resolveEffectiveShopAIKeyMaxTokens`) cho nhóm model thinking/reasoning (`gemini-3.5-*`, `gemini-2.5-*`, `o3-*`, `o1-*`, `o4-mini`)**; truyền **`validateResponse`** vào `callShopAIKeyExpertModels`/`callIndependentExpertModel` để khi model chủ lực (như `claude-haiku-5-5` cho Chuyên gia #5) trả văn bản từ chối dạng hội thoại với HTTP 200 sẽ tự động rơi ngay sang model ShopAIKey dự phòng (`gemini-3.1-flash-lite`) mà không lãng phí retry; Circuit Breaker 3 lỗi `402/429/5xx` trong 60s tự mở mạch 120s về Local.
  4. **Chạy bù đa tuần bảo lưu chuyên gia đã chấm (`scripts/evaluate-completed-surveys-local.mjs --week=all`):** Hỗ trợ quét mọi tuần, tính cả bài hoàn tất sớm (`sv.status === "completed"` với `< 25/25` câu) lẫn bài đủ `25/25`, bảo lưu nguyên vẹn 100% quan điểm chuyên gia đã đánh giá (`existingOpinions`) và tự retry chọn lọc chỉ cho chuyên gia còn thiếu.
- **Phạm vi áp dụng:** [Competency Survey | 6-Expert Multi-Family Panel | `shopaikey-expert-gateway.ts`, `independent-expert-panel.ts`, `competency-ai.ts`, `evaluate-completed-surveys-local.mjs`]

---

### [P0-OPS-22] Hội Đồng 6/6 Chuyên Gia Độc Lập Ban Đầu Khi Hoàn Tất 100% Khảo Sát & Tổng Hợp Lý Do Bất Đồng
- **Ngày ghi nhận:** 2026-12-12
- **Bối cảnh & Nguyên nhân gốc rễ:**
  1. Bài khảo sát tuần `2026-12-07` (`25/25` câu) của Nguyễn Phú Thịnh khi nộp trên Vercel chỉ nhận được `1/6` chuyên gia phản hồi (nhưng vẫn báo ảo `Đồng thuận 100%`) do `survey/route.ts` thiếu `export const maxDuration = 60`, `independent-expert-panel.ts` cắt timeout `gemma4` (`qwen2.5-7b`) trên Vercel chỉ `5s`/`10s` (trong khi thực tế cần `8.7–20s`), và `evaluateCompetencyWith6ExpertPanel` chỉ gửi `16/25` câu + cắt chuỗi nhận xét ở `220` ký tự.
  2. Khi chạy script local trên máy có `.env.local` tạo từ `vercel env pull`, biến `VERCEL="1"` làm script local bị nhận nhầm là Vercel Serverless và áp timeout ngắn.
- **Quy tắc bắt buộc:**
  1. **Chỉ tự động kích hoạt khi hoàn tất 100% câu hỏi (`answeredCount >= totalQuestions`):** Tất cả **6/6 chuyên gia** (gồm cả `#6` Phản biện độc lập) đều chấm mù độc lập song song ngay từ đầu trên **100% bằng chứng hành vi thô** (`25/25` câu), không ai thấy điểm của ai, **tuyệt đối không định hướng đánh giá lại**.
  2. **Chuẩn tính đồng thuận & Tổng hợp lý do bất đồng (`computeSixExpertConsensusMetrics` & `synthesizeDisagreementReasonsForOwner`):** Bắt buộc đủ `6/6` chuyên gia mới tính đồng thuận (`< 6/6` -> `pending`, `consensusPercent = null`). Đạt đồng thuận khi `>= 5/6` (`>= 83%`) trong `±0.5` quanh trung vị **VÀ** biên độ `<= 1.0`. Khi không đạt đồng thuận, **giữ nguyên 6 nhận định gốc** và tổng hợp lý do phân hóa khách quan cho Chủ dự án xem xét.
  3. **Lưu trữ Marker-Row & Chấm bù chỉ chuyên gia còn thiếu:** Lưu cấu trúc đầy đủ vào `eval-panel-${weekKey}-${staffId}` (`staffId: "__eval_panel_archive__"`, bảo toàn `SHEET_HEADERS`, ẩn hoàn toàn phía Điều dưỡng). Khi chấm bù (qua API `complete_individual_expert_panel`, báo cáo tuần, hoặc `scripts/evaluate-completed-surveys-local.mjs`), bảo toàn 100% chuyên gia đã chấm xong và chỉ gọi chuyên gia còn thiếu; luôn `delete process.env.VERCEL;` trong script local và đặt timeout Vercel `>= 28s` + `maxDuration = 60`.
- **Phạm vi áp dụng:** [Competency Survey | 6-Expert Blind Independent Evaluation | `competency-ai.ts`, `independent-expert-panel.ts`, `competency-store.ts`, `survey/route.ts`, `admin/route.ts`]

---

### [P0-OPS-21] Lưu Trữ Đầy Đủ Phản Hồi 6 Chuyên Gia Qua Marker-Row Chia Chunk & Xuất Biên Bản Minh Chứng (Word/PDF)
- **Ngày ghi nhận:** 2026-12-12
- **Bối cảnh & Nguyên nhân gốc rễ:**
  - Bộ đề 25 câu hỏi kèm nhận xét chi tiết của Hội đồng 6 chuyên gia vượt trần `48.000` ký tự/ô của Google Sheets (~70k–130k ký tự), khiến `serializeSurveyQuestionsPayload()` trong `src/lib/sheet-document-store.ts` tự động nén bậc 1–4: xóa trắng `expertName`, cắt `evidence` còn `28` ký tự, cắt `rewrittenFromNotes` còn `80` ký tự hoặc xóa sạch `expertScores`.
- **Quy tắc bắt buộc:**
  1. **Tách lưu trữ `cviAudit` đầy đủ qua Marker-Row chia chunk (`cvi-audit-<surveyId>-p1..pN`):** Khi payload vượt `48.000` ký tự, `saveSurveyRow()` tự động tách toàn bộ `cviAudit` và `redTeamFlag` nguyên văn sang các marker-row (`staffId: "__cvi_audit_archive__"`, mỗi chunk `<= 42.000` ký tự, bảo toàn 100% `SHEET_HEADERS`) và `loadRawTables()` tự động hydrate ghép lại nguyên vẹn (kèm khôi phục `expertName` từ `INDEPENDENT_6_EXPERT_PANEL` cho dữ liệu cũ).
  2. **Prompt minh chứng đầy đủ & không cắt ghi chú:** Prompt chấm mù 6 chuyên gia trong `competency-ai.ts` yêu cầu viết đầy đủ `2–4` câu tiếng Việt (`45–120` từ, trần parse `1200` ký tự) và giữ đầy đủ `rewrittenFromNotes` (`2000` ký tự).
  3. **Xuất tài liệu minh chứng chuẩn hành chính (`src/lib/cvi-evidence-export.ts`):** Cung cấp nút xuất Word (`.doc` UTF-8 BOM khổ A4) và In/Lưu PDF ngay trên Dashboard Quản lý (cả cấp nhân sự lẫn cấp toàn tuần); dùng `node --import ./scripts/register-alias.mjs scripts/audit-surveys-cvi-local.mjs --week=YYYY-MM-DD --force-full-evidence` để chấm lại đầy đủ minh chứng cho các bài `ready` bị cắt ngắn trước đây.
- **Phạm vi áp dụng:** [Competency Survey | 6-Expert CVI Evidence Archive | `sheet-document-store.ts`, `competency-ai.ts`, `cvi-evidence-export.ts`]

---

### [P0-OPS-20] Tự Động Loại Bỏ Câu Rớt CVI Sau 3 Vòng & Vòng Lặp Cấp Bù Đủ Định Mức (Tối Đa 5 Đợt)
- **Ngày ghi nhận:** 2026-12-12
- **Bối cảnh & Nguyên nhân gốc rễ:**
  1. Trước đây câu hỏi rớt sau 3 vòng viết lại bị giữ lại ở trạng thái chờ duyệt tay (`manualReviewRequired: true`) và nhánh cấp bù chỉ chạy 1 đợt đơn lẻ, không viết lại câu cấp bù nếu câu cấp bù rớt CVI.
  2. Trong `generateReplenishCandidatesForDeficit`, nếu Nguồn A (`buildFallbackQuestions`) không lọc bỏ biến thể tái chế `[Tình huống nâng cao ...]`, hệ thống sẽ chọn câu tái chế thay vì chuyển sang Nguồn B (AI sinh mới) và Nguồn C (vay mượn cùng cụm).
  3. Trên Windows với Node v26 và Vitest v5.1.0, `npm.cmd run test` gặp `TypeError: Cannot read properties of undefined (reading 'config')`; chạy nhanh 0-retry bằng `npx.cmd --yes vitest@3.2.4 run <file>`.
- **Quy tắc bắt buộc:**
  1. **Loại bỏ sau 3 vòng & Cấp bù lặp (`maxReplenishRounds = 5`):** Mọi câu rớt CVI sau 3 lần viết lại (kể cả `#6 blocking` và dữ liệu cũ `manualReviewRequired: true` chưa được `accepted`) đều bị loại bỏ hoàn toàn qua `isQuestionExhaustedFailed()`, sau đó lặp cấp bù theo thứ tự **(1) Ngân hàng vị trí chính nguyên bản (lọc bỏ `[Tình huống nâng cao`) → (2) AI Tầng 1 Local `qwen3` → (3) Vay mượn cùng cụm**, chấm CVI 6 CG và tự viết lại tối đa 3 lần cho câu cấp bù cho đến khi đủ định mức `25/25` câu Đạt CVI (dừng sớm ngay nếu cụm AI nội viện offline/`503` để bảo toàn dữ liệu).
  2. **Kiểm tra sức khỏe cụm AI trước khi chạy batch lớn:** Khi `pnt.badt.vn/qwen4/v1/chat/completions` trả `503 Service Unavailable`, dừng batch và chạy lại lệnh `audit-surveys-cvi-local.mjs` khi `qwen4` phục hồi (checkpoint đã lưu từng nhân sự trên Google Sheets nên các nhân sự đạt `25/25` tự động bỏ qua).
- **Phạm vi áp dụng:** [Competency Survey | 6-Expert CVI Auto-Discard & Replenish | `competency-ai.ts`, `audit-surveys-cvi-local.mjs`]

---

### [P0-OPS-19] Tự Động Viết Lại Câu Hỏi Chưa Đạt I-CVI (Giữ Nguyên Tình Huống Lõi) Từ Ghi Chú 6 Chuyên Gia
- **Ngày ghi nhận:** 2026-12-11
- **Bối cảnh & Nguyên nhân gốc rễ:**
  - Khi câu hỏi bị Hội đồng 6 chuyên gia chấm chưa đạt I-CVI (`status === "failed"`), nếu bỏ qua ngay để sinh bù hoặc vay mượn vị trí khác sẽ làm chậm tiến độ tạo bộ câu hỏi đầy đủ và lãng phí các tình huống thực tế vốn rất sát vị trí nhưng chỉ yếu ở cách diễn đạt, độ cân bằng 5 phương án hoặc lỗi `cueing`.
- **Quy tắc bắt buộc:**
  1. **Tự động viết lại giữ nguyên tình huống lõi (`rewriteFailedQuestionFromExpertNotes`):** Mọi câu hỏi SJT (trừ câu chiến lược) bị chấm `failed` bởi Hội đồng đủ `>= 5/6` chuyên gia (`3/3` lõi) sẽ tự động đi qua vòng viết lại (tối đa `2` vòng ở chế độ trọn bộ/local, `1` vòng ở chế độ nối tiếp 60s Vercel) trước khi phải sinh bù hay vay mượn.
  2. **Nạp đầy đủ kinh nghiệm soạn thảo + ghi chú chuyên gia:** Prompt viết lại bắt buộc kết hợp `SJT_CRAFTING_BEST_PRACTICES` (giữ nguyên tình huống lõi, đúng ranh giới ngoại trú, cân bằng ~20–32 từ/phương án, cấm nêu tên mô hình/thông tư `AIDET`/`HEART`/`SBAR`/`PDCA`...) với toàn bộ ghi chú độc lập từ `extractExpertFeedbackNotes` (ưu tiên 3 chuyên gia lõi chấm `<= 2`, chuyên gia liên ngành chấm `<= 2`, và cờ `redTeamFlag` #6).
  3. **Chấm mù lại & giữ bản tốt nhất:** Bản viết lại được chấm mù độc lập lại qua 6 chuyên gia, giữ lại bản có I-CVI cao nhất, lưu `rewriteCount` và `rewrittenFromNotes` trong `cviAudit` (tự động tinh gọn khi gần chạm trần 48KB trong `sheet-document-store.ts`, ẩn hoàn toàn khỏi payload Điều dưỡng qua `stripBennerLevels`).
- **Phạm vi áp dụng:** [Competency Survey | 6-Expert CVI Auto-Rewrite | `competency-ai.ts`]

---

### [P0-OPS-18] Nhóm Chuyên Biệt `san_phu` (Nữ Hộ Sinh / Điều Dưỡng Sản - Phụ Khoa Ngoại Trú) Cho Thành Viên Ngoài PK
- **Ngày ghi nhận:** 2026-12-11
- **Bối cảnh & Nguyên nhân gốc rễ:**
  - Nguyễn Thị Kiều Trang (`ext-ngoai-pk-nguyen-thi-kieu-trang`) thuộc nhóm `Ngoài PK` nhưng xuất thân là **Nữ hộ sinh** và có trải nghiệm hằng ngày trong môi trường Sản - Phụ khoa; xếp chung vào `dieu_duong_tong_quat` (tông giọng "người bỏ nghề lâu ngày") không sát chuyên môn thực tế.
- **Quy tắc bắt buộc:**
  1. Tách riêng nhóm `san_phu` (nâng tổng lên **12/12 nhóm vị trí** đều đạt `>= 24` tình huống duy nhất), ngân hàng chuyên sâu 30 tình huống tại `src/lib/competency-banks/san_phu.json` và prompt AI chuyên biệt trong `src/lib/competency-ai.ts`.
  2. Giữ nguyên cách ly **Tập thể Ngoài PK** (`isExternal: true`) và **tắt BHYT/HIS nội bộ PK** qua helper dùng chung `isExternalWithoutInternalBhyt(group)` tại `competency-framework.ts`, `competency-survey-assembler.ts`, `admin/route.ts`, `survey/route.ts` và `competency-weekly-report.ts`; lọc sạch `san_phu` khỏi mọi câu HIS/BHYT nội bộ trong `competency-fallback-bank.ts` & các ngân hàng chung.
  3. **Chống tràn ô 49KB Google Sheets cho `questionsJson` có `cviAudit` & làm rõ rubric CVI:** `serializeSurveyRow` trong `src/lib/sheet-document-store.ts` tự động tinh gọn `cviAudit.expertScores` khi payload vượt `48,000` ký tự (tránh `SheetCellOverflowError` ~79KB); prompt thẩm định trong `src/lib/competency-ai.ts` nêu rõ chấm **chất lượng câu hỏi SJT** (không chấm mức độ nguy hiểm của ca bệnh) và tuyệt đối loại bỏ tên mô hình/thông tư (`AIDET`, `HEART`, `Teach-Back`, `SBAR`, `PDCA`) khỏi thân phương án trả lời để chống `cueing`.
- **Phạm vi áp dụng:** [Competency Survey | External Midwife OB/GYN | `san_phu`]

---

### [P0-OPS-17] Chống Lỗi `HTTP 401/403` Do `CRON_SECRET="[SENSITIVE]"` & Lỗi UTF-8 BOM Của PowerShell 5.1 Trên `cron-host-owner.json`
- **Ngày ghi nhận:** 2026-12-11
- **Bối cảnh & Nguyên nhân gốc rễ:**
  1. Hai tác vụ Thứ Sáu `NurseFlow_Survey_Pregenerate_Fri1645` và `NurseFlow_Survey_Review_Email_Fri1700` lỗi `HTTP 403` do dòng `CRON_SECRET` trong `.env.local` bị lưu nhầm chuỗi placeholder `"[SENSITIVE]"` (11 ký tự) thay vì khóa thật trên Vercel Production; đồng thời khi cập nhật biến môi trường trên Vercel phải Redeploy Production mới có hiệu lực.
  2. `Set-Content -Encoding UTF8` trong Windows PowerShell 5.1 (`scripts/install-all-local-tasks.ps1`) luôn ghi kèm UTF-8 BOM (`ef bb bf`), khiến `JSON.parse` trong `scripts/local-task-runner.mjs` báo `[WARN]` và bỏ qua bước kiểm tra `cron-host-owner.json`.
- **Quy tắc bắt buộc:**
  1. **Kiểm tra placeholder `[SENSITIVE]` & bọc ngoặc kép giá trị có `#`:** Mọi giá trị `CRON_SECRET` chứa ký tự `#`/`%` trong `.env.local` bắt buộc bọc trong `"..."`; khi kiểm tra `HTTP 401/403` Cron API, kiểm chứng ngay độ dài thực tế + `isLiteralPlaceholder` và xác minh bằng `dryRun: true` lên `/api/cron/survey-saturday-invite`.
  2. **Không bao giờ dùng `Set-Content -Encoding UTF8` trong PowerShell 5.1 để ghi JSON cho Node.js:** Bắt buộc dùng `[System.IO.File]::WriteAllText(..., New-Object System.Text.UTF8Encoding($false))` và luôn `.replace(/^\uFEFF/, "")` trước `JSON.parse` trong `scripts/local-task-runner.mjs`.
- **Phạm vi áp dụng:** [Local Windows Task Scheduler | CRON_SECRET | PowerShell 5.1 UTF-8 BOM]

---

### [P0-OPS-16] Cổng Thẩm Định I-CVI 6 Chuyên Gia Độc Lập Mù Đề Án (`> 80%`) & Vay Mượn Liên Vị Trí Trước Khi Áp Chính Thức
- **Ngày ghi nhận:** 2026-12-11
- **Bối cảnh & Nguyên nhân gốc rễ:**
  1. Hai nút *Sinh sẵn bộ câu hỏi tuần này* và *Sinh lại toàn bộ (ghi đè đề cũ)* trước đây chỉ đưa câu AI mới sinh qua `auditAndFilterRealisticQuestions` (bỏ sót toàn bộ câu ngân hàng chuẩn hóa & câu chiến lược), và khi cụm AI `< 3` chuyên gia phản hồi vẫn tự thả qua thành `status: "ready"`.
  2. Chạy `vitest` (v5.1.0) qua `cmd.exe` với ổ đĩa `c:` chữ thường trên Windows gây lỗi `TypeError: Cannot read properties of undefined (reading 'config')`.
- **Quy tắc bắt buộc:**
  1. **100% câu hỏi qua 6/6 chuyên gia chấm I-CVI mù hoàn toàn đề án (`evaluateQuestionsWith6ExpertCvi`):** Chạy song song 6 chuyên gia (Chuyên gia #6 Red-Team vừa chấm thang 1–4 vừa gắn `redTeamFlag`), tuyệt đối không truyền `bennerLevel`, `sourceRef` mang tên đề án/Tập san, `projectDirection`, `weeklyHotspots`, tên/email nhân sự; câu đạt chuẩn khi đủ `>= 5/6` chuyên gia phản hồi (3/3 lõi), `I-CVI >= 0.83` và 3/3 chuyên gia lõi `>= 3`.
  2. **Tự sinh bù + Vay mượn liên vị trí & Cổng chặn `pending_cvi`:** Nếu chưa đủ 25 câu đạt CVI, tự động sinh bù AI + ngân hàng vị trí chính, sau đó vay mượn an toàn theo `SAFE_BORROW_GROUPS` (`buildCrossPositionBorrowCandidates`) để luôn đủ câu. Chỉ áp chính thức (`ready`) khi `> 80%` câu đạt I-CVI; nếu chưa đạt → lưu `pending_cvi` (chặn hoàn toàn ở `/api/competency/survey`, bảo toàn đề `in_progress`/`completed`).
  3. **Chống timeout 60s Vercel & chạy Vitest Windows chuẩn:** Cả 2 nút *Sinh sẵn* và *Sinh lại toàn bộ* phải gọi tuần tự từng nhân sự (`staffId`) kèm tiến trình; khi chạy Vitest 5.1.0 trên Windows, chạy trực tiếp trong PowerShell bằng `.\node_modules\.bin\vitest.cmd run <files> --no-file-parallelism`.
- **Phạm vi áp dụng:** [Competency Survey | 6-Expert Blind I-CVI | Cross-Position Borrow | Vitest Windows]

---

### [P0-OPS-15] Đồng Bộ VTYT Tiêu Hao & Tồn Kho Tủ Trực Từ HIS (`PKPNT_HIS_PRO`) Vào App Cá Nhân (`/vtyt`)
- **Ngày ghi nhận:** 2026-12-10
- **Bối cảnh & Nguyên nhân gốc rễ:**
  1. CSDL HIS `PKPNT_HIS_PRO` nằm trong mạng LAN nội bộ (`172.16.254.253`) nên Vercel Cloud không thể truy vấn trực tiếp; trên HIS đã tách sẵn **Tủ trực theo từng phòng** (`TM_KHODUOC`), tồn kho theo lô (`TT_DUOC_TONKHO`), hạn dùng (`TT_DUOC_CHUNGTU_SOLONHAP.HANDUNG`), chứng từ nhập/xuất tủ trực (`TT_DUOC_CHUNGTU`/`CHITIET`) và tiêu hao gắn Mã Y tế (`TT_PHAUTHUAT_VTYT`).
  2. Nếu gom tất cả 23 phòng vào 1 ô Google Sheets duy nhất sẽ dễ vượt trần 50,000 ký tự/ô; nếu lưu họ tên bệnh nhân lên cloud sẽ vi phạm bảo mật PII.
- **Quy tắc bắt buộc:**
  1. **Lưu tách mỗi phòng 1 marker row** (`id = "vtyt-room-${monthKey}-${roomCode}"`, `staffId = "__vtyt_monthly__"`) trên tab `competency_surveys` — giữ nguyên 100% `SHEET_HEADERS`, mỗi ô < 10KB và tự động bị bỏ qua bởi mọi luồng khảo sát năng lực (`!staffId.startsWith("__")`).
  2. **100% chỉ đọc HIS & bảo mật PII:** `scripts/sync-vtyt-from-his.mjs` chỉ chạy `SELECT` qua Windows Task Scheduler cục bộ (`NurseFlow_VTYT_HIS_Sync_1130` & `NurseFlow_VTYT_HIS_Sync_1630`, `wscript.exe` không chớp cửa sổ), đọc biến `HIS_SQL_*` từ `.env.local` (gitignored), tuyệt đối không lưu họ tên bệnh nhân (chỉ lưu **Mã Y tế `MAYTE`**).
  3. **Công thức tồn đầu kỳ & cảnh báo sớm chuẩn:** `Tồn đầu kỳ = Tồn hiện tại + Tổng xuất từ đầu tháng − Tổng nhập từ đầu tháng`; cảnh báo sớm gồm 3 lớp: quá hạn (`daysLeft <= 0`), cận hạn (`1..60` ngày) và sắp hết (`tồn còn <= 25%` hoặc đủ dùng `< 5` ngày làm việc).
- **Phạm vi áp dụng:** [VTYT Tracking | HIS SQL Read-Only | Personal Portal `/vtyt` | Windows Task Scheduler]

---

### [P0-OPS-14] Gợi Ý Thay Thế Phép Đột Xuất (`[ĐIỀU PHỐI PHÉP ĐỘT XUẤT]`) Chỉ Áp Dụng Tuần Hiện Tại (T2–T6 Giờ VN)
- **Ngày ghi nhận:** 2026-12-09
- **Bối cảnh & Nguyên nhân gốc rễ:**
  1. `generateLeaveSubstitutionPlan` trong `src/lib/substitution-logic.ts` có điều kiện `if (!isCurrentWeek && !hasWeeklyScheduleForDate) continue`, nên khi `weekly_schedule` đã có sẵn dòng cho tuần sau (như `position-khnv` hoặc lịch dự thảo), đơn nghỉ tuần sau vẫn kích hoạt email `[ĐIỀU PHỐI PHÉP ĐỘT XUẤT] Gợi ý thay thế ca nghỉ`.
  2. `isIntraWeekDate` trước đây dùng `getWeekStart(referenceDate)` phụ thuộc múi giờ server (UTC trên Vercel) và cho qua cả Thứ 7/Chủ Nhật.
- **Quy tắc bắt buộc:**
  1. Chỉ sinh kế hoạch gợi ý thay thế khi `isIntraWeekDate(slot.date, referenceDate)` trả `true`: cùng tuần hiện tại theo múi giờ Việt Nam (`getVietnamCurrentWeekStart`, `Asia/Ho_Chi_Minh`) **VÀ** rơi vào **Thứ Hai đến Thứ Sáu (`1 <= weekday <= 5`)**; tuyệt đối không dùng `hasWeeklyScheduleForDate` để nới sang tuần sau.
  2. Trong đơn hỗn hợp (vừa có ca tự động duyệt vừa có ca chờ duyệt) tại `src/app/dang-ky-phep/actions.ts`, tính riêng `approvedSubstitutionPlan` theo `approvedItems` cho email tự động duyệt.
- **Phạm vi áp dụng:** [Leave Substitution | Emergency Leave Email | Vietnam Timezone]

---

### [P0-OPS-13] Chuẩn Nạp Lịch Tuần Từ Ảnh An Toàn: Bảo Toàn `KHNV` & Thứ 7, Đúng Enum `manual`/`published` & Không `values.clear` Toàn Bảng
- **Ngày ghi nhận:** 2026-12-08
- **Bối cảnh & Nguyên nhân gốc rễ:**
  1. Các kịch bản nạp lịch cũ (`import-schedule-week.mjs`, `import-schedule-week-2026-11-30.mjs`) xóa mọi dòng cùng `weekStart` (làm mất 30 dòng `position-khnv` và lịch Thứ 7 vốn không nằm trên ảnh lịch lâm sàng), ghi sai enum (`manual_import`/`approved` thay vì `manual`/`published`), và gọi `values.clear("weekly_schedule!A:Z")` toàn bảng trước `values.update`.
- **Quy tắc bắt buộc:**
  1. Khi nạp đè lịch tuần từ ảnh (`scripts/import-schedule-week-*.mjs`), chỉ thay thế dòng thuộc phạm vi `weekStart === targetWeek && date ∈ [T2..T6] && IMPORTED_POSITIONS.has(positionId)` để giữ nguyên vẹn `position-khnv` và Thứ 7.
  2. Luôn ghi `source = "manual"`, `status = "published"`; cập nhật trực tiếp từ `A1` bằng 1 lệnh `values.update` duy nhất (chỉ `values.clear` phần đuôi thừa nếu số dòng mới ít hơn cũ); kiểm chứng độc lập ngay sau khi ghi (`KHNV_KEPT`, `CONFLICTS_WITH_LEAVE === 0`, số ca theo từng ngày/ca).
- **Phạm vi áp dụng:** [Weekly Schedule Import | Google Sheets Data Safety | KHNV Preservation]

---

### [P0-OPS-12] Tách Biệt Tuyệt Đối Thành Quả Tập Thể Nội Bộ & Ngoài PK, Sửa Tiền Tố `ext:` & Chỉ Dùng `rclone` Trên Máy Local
- **Ngày ghi nhận:** 2026-12-08
- **Bối cảnh & Nguyên nhân gốc rễ:**
  1. Trong `src/lib/competency-weekly-report.ts`, nhóm ngoài phòng khám bị nối thừa tiền tố `ext:` (`ext:ext-...`) không khớp với `staffId` gốc (`ext-...`) trên Google Sheets, khiến toàn bộ thành viên ngoài PK bị xếp `not_started` (lệch `9+1` thay vì `10+1`); đồng thời `timelineTrend` không lọc theo `targetMembers` nên đếm nhầm cả `role=admin`.
  2. Nghiệp vụ yêu cầu cách ly hoàn toàn giữa **Tập thể Nội bộ** và **Tập thể Ngoài PK** để điều dưỡng nội bộ chỉ thấy số liệu/nhận định nội bộ và hoàn toàn không biết nhóm ngoài đang đồng chạy dự án.
  3. Trên máy local `Thinkpad X280`, người dùng **loại bỏ hoàn toàn ứng dụng OneDrive (`OneDrive.exe`)** và chỉ sử dụng **`rclone`** (`onedrive:`) duy nhất để đồng bộ.
- **Quy tắc bắt buộc:**
  1. Luôn dùng đúng `ext.id` gốc (`ext-...`) cho nhóm ngoài PK trong mọi báo cáo; lọc `timelineTrend` theo đúng tập `targetMemberIds` (loại `admin` và marker `__...__`).
  2. Lưu tách 3 marker row (`__eval_owner__`, `__eval_team__`, `__eval_team_external__`, không đổi `SHEET_HEADERS`); API `scope=team` tự xác định cohort của người gọi ở server và tuyệt đối không trả thông tin chéo nhóm; email thủ công tách riêng `team_internal` và `team_external`.
  3. Không nhắc hay đề xuất mở ứng dụng `OneDrive.exe` trên máy local này — mọi thao tác đồng bộ tệp giữa local và đám mây chỉ dùng `rclone` (`onedrive:Projects/NurseScheduler/...`).
- **Phạm vi áp dụng:** [Competency Weekly Reports | Cohort Privacy Isolation | rclone Sync]

---

### [P0-MAGAZINE-02] Lồng Ghép Chuyên Đề ICN 2026 Vào Chuỗi 6 Số Tập San (Số 2–7), Chọn Số Tuần Tự & Đồng Bộ Khảo Sát Năng Lực
- **Ngày ghi nhận:** 2026-12-06
- **Bối cảnh & Nguyên nhân gốc rễ:**
  1. Khi biên tập sẵn nhiều số Tập san trạng thái `draft` (Số 2 → Số 7) trong `data/magazine-issues.json`, cơ chế cũ `issues[0]` trong `scripts/email-magazine-broadcast.mjs`, `/api/cron/magazine-broadcast/route.ts` và `getLatestMagazineDigest()` sẽ chọn nhầm số `issueNumber` lớn nhất (Số 7) thay vì số kế tiếp đến hạn (Số 2), đồng thời điều dưỡng thường thấy trước các số `draft` chưa phát hành trên `/magazine`.
  2. Khi chạy `scripts/email-magazine-broadcast.mjs` qua `node --import ./scripts/register-alias.mjs` trên Node v26, import tương đối không đuôi `./magazine-issues-2026-2027` trong `src/lib/magazine-data.ts` gây lỗi `ERR_MODULE_NOT_FOUND` vì hook alias chỉ tự nối `.ts` cho đường dẫn `@/`.
- **Quy tắc bắt buộc:**
  1. Giữ nguyên bản sắc & cấu trúc 5 chuyên mục Tập san Điều dưỡng Ngoại trú (`policy`, `clinical`, `evidence`, `casestudy`, `qa_survey`) và bảo toàn Số 1 (`issue-01-2026`); lồng ghép tự nhiên thông điệp ICN 2026 (3 kỳ CBE + 3 kỳ Preceptor/Mentorship & Chống kiệt sức) qua `src/lib/magazine-issues-2026-2027.ts` (luôn import bằng alias `@/lib/magazine-issues-2026-2027`).
  2. Mọi luồng phát hành tự động (`email-magazine-broadcast.mjs`, `/api/cron/magazine-broadcast`) bắt buộc dùng `getNextIssueForBroadcast()` để gửi đúng thứ tự tuần tự Số 2 → 3 → ... → 7; trang `/magazine` và `/magazine/[id]` chỉ hiển thị số `draft` cho Quản lý (`editable`), ẩn với điều dưỡng thường.
  3. Khảo sát năng lực hàng tuần đồng bộ tự động qua `getActiveMagazineIssuesForCompetency()` trong `competency-ai.ts` và 12 tình huống SJT chuẩn 5 bậc Benner tại `src/lib/competency-icn-bank.ts` (tuân thủ ranh giới 11 nhóm vị trí, cân bằng độ dài 5 phương án 18–42 từ).
- **Phạm vi áp dụng:** [Nursing Magazine | ICN 2026 CBE & Mentorship | Broadcast Scheduling | Competency Survey]

---

### [P0-OPS-11] Theo Dõi Đủ 4 Trạng Thái Tham Gia Đánh Giá Năng Lực & Kiểm Định Nhanh Node ESM Trên Node v26
- **Ngày ghi nhận:** 2026-12-06
- **Bối cảnh & Nguyên nhân gốc rễ:**
  1. Trang quản lý năng lực của Chủ dự án (`GET /api/competency/admin` + `ManagerCompetencyDashboard`) trước đây chỉ dựa vào `completedWeeksCount` (`store.summaries`), khiến các thành viên đã có bộ khảo sát và đang làm dở (`responses > 0`, chưa bấm hoàn tất) bị ẩn như người chưa làm.
  2. Trên máy Windows cài Node v26.14 + OneDrive Files On-Demand, Vitest 5.1 gặp lỗi worker `TypeError: Cannot read properties of undefined (reading 'config')` và `tsc`/`eslint` dễ timeout nếu `node_modules` chưa pin cục bộ; `graphify` cài trong `$env:USERPROFILE\.local\bin\graphify.exe` có thể không nằm trong PATH mặc định.
- **Quy tắc bắt buộc:**
  1. Luôn tính và hiển thị đủ **4 trạng thái tham gia** tuần hiện tại qua module thuần `src/lib/competency-participation.ts`: `completed` (Đã hoàn tất), `in_progress` (Đang làm dở — đếm `questionIndex` duy nhất tránh đếm trùng khi đổi đáp án), `not_started` (Đã có đề, 0 câu), `no_survey` (Chưa sinh đề), áp dụng cho cả nội bộ và thành viên ngoài PK bật kênh `competency`.
  2. Mốc tương tác gần nhất (`lastActivityAt`) chỉ tính khi `completed` hoặc `in_progress`, hiển thị chuẩn VN `dd/mm/yyyy, hh:mm:ss` (`Intl.DateTimeFormat('en-GB', { hourCycle: 'h23' }).formatToParts` + guard `24 → 00`); không đổi cấu trúc cột Google Sheets (`SHEET_HEADERS`).
  3. Khi Vitest 5.1 lỗi worker trên Node v26, luôn giữ logic nghiệp vụ thuần trong `src/lib/*` để kiểm định tức thì (`< 1s`) bằng `node --import ./scripts/register-alias.mjs`, và chạy `graphify` bằng đường dẫn động `"$env:USERPROFILE\.local\bin\graphify.exe"` kèm `$env:GRAPHIFY_BACKEND='none'`.
- **Phạm vi áp dụng:** [Competency Dashboard | Participation Tracking | Pure Logic Testing | Graphify Windows]

---

### [P0-OPS-10] PWA Web Push Nhắc Khảo Sát 20:00 Chủ Nhật (Không Gửi Email), Dynamic Import `web-push` & Tách Logic Thuần Cho Vitest
- **Ngày ghi nhận:** 2026-12-06
- **Bối cảnh & Nguyên nhân gốc rễ:**
  1. Cần gửi thông báo đẩy trực tiếp lên điện thoại cá nhân lúc **20:00 Chủ Nhật** chỉ khi điều dưỡng còn bài khảo sát tuần chưa hoàn thành (không gửi email).
  2. Gói `web-push` là CommonJS; `import webpush from "web-push"` ở top-level bị lỗi `does not provide an export named 'default'` khi chạy kịch bản Node ESM qua `scripts/register-alias.mjs`. Đồng thời, import trực tiếp module có kéo `next/cache` vào Vitest 5.1 gây lỗi môi trường worker mặc định.
- **Quy tắc bắt buộc:**
  1. Luôn tách hàm thuần không phụ thuộc Next.js/Google Sheets sang `*-logic.ts` (`src/lib/push-logic.ts`), nạp `web-push` bằng dynamic `await import("web-push")` (`mod.default || mod`), và chạy Vitest trên Windows với `--pool=forks` khi cần cách ly worker.
  2. Lưu `WebPushSubscriptionRecord` bằng marker row `push-subscriptions-global` trên `competency_surveys` (không đổi `SHEET_HEADERS`), tự động dọn thiết bị trả `HTTP 404/410`, và loại trừ `sw.js`, `icons/` khỏi `src/proxy.ts`.
  3. Đăng ký tác vụ thứ 11 **`NurseFlow_Survey_Sunday_Reminder_2000`** (`20:00` Chủ Nhật, `wscript.exe //B //NoLogo`, `Priority = 4`); trên Vercel Production cần khai báo 3 biến `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`.
- **Phạm vi áp dụng:** [PWA Web Push | Service Worker | Windows Task Scheduler | Node ESM | Vitest]

---

### [P0-OPS-09] Hệ Thống 2 Bảng Đánh Giá Tuần Qua Tổ Thẩm Định 6 Chuyên Gia (11:30 Thứ Hai) & Shim Next.js Cho Script Node Local
- **Ngày ghi nhận:** 2026-12-06
- **Bối cảnh & Nguyên nhân gốc rễ:**
  1. Cần tự động tạo 2 bảng đánh giá sau mỗi tuần khảo sát năng lực: **Bảng 1 (Chủ dự án)** theo dõi giai đoạn, tiến triển theo thời gian và từng đối tượng; **Bảng 2 (Tập thể)** tổng quát giúp tập thể thấy rõ giá trị dự án mang lại và **ẩn danh 100%** (0% tên, email, mã nhân sự, điểm cá nhân). Cả 2 bảng bắt buộc đi qua **Tổ thẩm định 6 chuyên gia độc lập** (`I-CVI >= 0.83`, 3 chuyên gia lõi + 3 liên ngành, chạy 100% AI Tầng 1 Local `0đ` kèm fallback deterministic).
  2. Khi chạy script Node local (`scripts/run-survey-weekly-eval.mjs`) trực tiếp qua `scripts/register-alias.mjs`, các module dùng chung (`src/lib/google-sheets.ts`, `src/lib/repository.ts`) import `next/cache` và `next/headers` gây lỗi `ERR_MODULE_NOT_FOUND` ngoài runtime Next.js.
  3. Trong `src/lib/competency-framework.ts`, `COMPETENCY_DOMAINS` dùng thuộc tính `shortLabel` và `fullLabel` (không có `label`), còn `StaffMember.role` chỉ nhận `"admin" | "coordinator" | "viewer"`.
- **Quy tắc bắt buộc:**
  1. **Tác vụ tự động thứ 10 (`NurseFlow_Survey_Weekly_Eval_Mon1130`):** Chạy `11:30` Thứ Hai hằng tuần qua Windows Task Scheduler cục bộ (`wscript.exe //B //NoLogo`), chỉ lưu lên Google Sheets để hiển thị Web (không gửi email tự động; gửi email tay qua nút bấm trên `/phat-trien?view=quan-ly`).
  2. **Lưu trữ không đổi cột Google Sheets:** Lưu 2 bảng đánh giá bằng marker rows `weekly-eval-owner-${weekKey}` (`__eval_owner__`) và `weekly-eval-team-${weekKey}` (`__eval_team__`) trên `competency_surveys`; API `scope=team` chỉ trả `WeeklyTeamEvaluationReport` đã qua cổng `auditTeamReportPrivacy`.
  3. **Shim `next/cache` và `next/headers` trong `scripts/register-alias.mjs`:** Cho phép mọi kịch bản Node local import trực tiếp module `@/lib/*` mà không cần vòng qua HTTP/Vercel timeout.
  4. **Đối chiếu `types.ts` & `COMPETENCY_DOMAINS` trước khi `git push`:** Luôn dùng `COMPETENCY_DOMAINS[code].fullLabel` / `.shortLabel` và kiểm tra khớp `StaffMember` / `Position` interface để tránh lỗi TypeScript trên Vercel build.
- **Phạm vi áp dụng:** [Competency Weekly Reports | 6-Expert Panel | Privacy Audit | Windows Task Scheduler | Node ESM Shims]

---

### [P0-OPS-08] Chuyển Toàn Bộ 9 Tác Vụ Tự Động Về Windows Task Scheduler Cục Bộ Chạy Ngầm & Pin OneDrive `googleapis`
- **Ngày ghi nhận:** 2026-12-06
- **Bối cảnh & Nguyên nhân gốc rễ:**
  1. Người dùng chuyển toàn bộ tự động hóa về chạy cục bộ trên Windows Task Scheduler (`ServerLaptop`) và dọn sạch cron trên `cron-job.org` (0 job), Vercel Schedules (0 job), giữ `.github/workflows/scheduled-tasks.yml` ở chế độ `workflow_dispatch`.
  2. Các tệp `.bat` cũ dùng `--env-file=email.env` gây lỗi khi máy chỉ đồng bộ `.env.local` (chứa đủ SMTP), đồng thời gán trực tiếp `.bat` vào Task Scheduler vi phạm `[P0-NO-CONSOLE-FLASH]`.
  3. Thư mục `node_modules\googleapis` nằm trong OneDrive ở chế độ Files On-Demand (`ReparsePoint`) làm lần `import('googleapis')` đầu tiên bị treo ~5 phút.
- **Quy tắc bắt buộc:**
  1. Cài đặt đa máy qua `scripts/install-all-local-tasks.ps1` (9 tác vụ `NurseFlow_*`, đã bỏ `NurseFlow_Daily_Notify`), 100% bọc `wscript.exe //B //NoLogo "<root>\scripts\run-task-silent.vbs" <task-key>` gọi `scripts/local-task-runner.mjs` (nạp `--env-file-if-exists=.env.local --env-file-if-exists=email.env`, `windowsHide: true`, ghi log chuẩn VN `dd/mm/yyyy, hh:mm:ss` vào `%LOCALAPPDATA%\NurseScheduler\logs` ngoài OneDrive).
  2. Ghim cục bộ (`attrib -U +P`) `.env.local`, `scripts`, `src` và các gói lõi trong `node_modules` (`googleapis`, `googleapis-common`, `google-auth-library`, `gaxios`, `nodemailer`, `date-fns`, `exceljs`, `zod`) để giảm thời gian nạp `googleapis` từ ~297s xuống ~4.4s.
  3. Dùng Global Skill `/calendar` (`%OneDrive%\Projects\_GLOBAL_RULES\skills-shared\calendar\SKILL.md`) để xem nhanh lịch biểu chạy của mọi dự án sắp xếp từ gần tới xa.
  4. **Lưu ý còn mở:** 3 tác vụ khảo sát cuối tuần (`survey-pregenerate`, `survey-review-email`, `survey-saturday-invite`) hiện gọi API Production bằng `CRON_SECRET`; nếu `CRON_SECRET` trong `.env.local` lệch với Vercel (`HTTP 401`) cần đồng bộ lại `CRON_SECRET` hoặc chuyển sang chạy thuần local trước Thứ Sáu `11/12/2026`.
- **Phạm vi áp dụng:** [Windows Task Scheduler | OneDrive Sync | Silent Background Runner | Global Skill /calendar]

---

### [P0-OPS-07] Chuyển Cron Sang `cron-job.org` & Phân Tách Nghiệp Vụ Bộ Câu Hỏi Khảo Sát (KHNV / Đo Sinh Hiệu / Phòng Khám)
- **Ngày ghi nhận:** 2026-12-04
- **Sự cố thực tế & Nguyên nhân gốc rễ:**
  1. Workflow `.github/workflows/scheduled-tasks.yml` trên GitHub Actions bị kẹt đăng ký / bỏ lượt im lặng (`silent drop` — 0 lượt `event: schedule` dù đã đổi phút lẻ).
  2. Trong `src/lib/competency-fallback-bank.ts`, nhiều tình huống lâm sàng dùng chung (như `c1-post-visit-edu` tư vấn thuốc, `c1-wait-elderly` chờ khám, `c1-privacy-sensitive` khu chờ, `p1-red-flags-triage` đo sinh hiệu, `p1-legal-documentation` ghi chép kỹ thuật) thiếu `onlyGroups`/`excludeGroups` nên bị gán nhầm vào `KHNV`; câu `c1-anxious-procedure` (làm thủ thuật/lấy máu) dùng `{adjacent}` khiến biến thay thế rơi vào `"Đo sinh hiệu"`; tên phòng chuyên khoa bị gọi `"khu vực Dị ứng - Miễn dịch"` thay vì `"Phòng khám Dị ứng - Miễn dịch"`; tình huống bàn giao hồ sơ giữa 2 phòng không phản ánh đúng luồng chuyển cận lâm sàng ngoại trú (lấy máu, X-quang, siêu âm).
  3. Màn hình kiểm duyệt câu hỏi chỉ có nút *Gắn cờ* mà thiếu ô nhập `note` dù backend `regenerateSingleQuestionWithAI` đã hỗ trợ tham số `managerNote`.
- **Quy tắc bắt buộc (chi tiết tại `.agents/rules/outpatient_competency_and_cron_rules.md`):**
  1. **Lịch tự động chạy trên `cron-job.org`** (`Asia/Ho_Chi_Minh`, `POST`, header `Authorization: Bearer <CRON_SECRET>` hoặc `x-cron-secret`); gỡ `schedule:` khỏi `.github/workflows/scheduled-tasks.yml` (chỉ giữ `workflow_dispatch`) để chống chạy trùng.
  2. **Phân tách chặt `onlyGroups` / `excludeGroups`, chuẩn gọi tên & ghép phòng cùng khu vực (`competency-fallback-bank.ts`, `competency-framework.ts`):** Phòng KHNV không can thiệp lâm sàng trực tiếp (tập trung BHYT, cải tiến lập giấy nghỉ hưởng BHXH, **KSK định kỳ theo Thông tư 25/2026/TT-BYT thay cho TT 32**, điều phối lịch, giám sát chuyên môn); **Tiếp nhận** chỉ làm thủ tục hành chính/đăng ký/điện thoại/chỉ định bác sĩ đối tác/lịch Âm ngữ trị liệu và **ở cách xa Đo sinh hiệu** (không nhìn/gọi trực tiếp); **Đo sinh hiệu** không làm thủ thuật/lấy máu và chỉ ghép lân cận với **Phòng cấp cứu / Đo ECG**; **Phòng cấp cứu** là tình huống bất ngờ/báo động gọi hỗ trợ (không ghép làm phòng chờ khám thường quy); chuyển người bệnh ngoại trú là sang khu CLS (lấy máu, X-quang, siêu âm); gọi chuẩn `"Phòng khám ..."` cho các chuyên khoa (luôn chuẩn hóa `đ → d` tránh `"Phòng khám Đo sinh hiệu"`); ghép 2 phòng cùng cụm khu vực (`inferClinicCluster`): **Da liễu – Mắt – YHCT – TMH – Tâm lý - Tâm thần**, **Nội – Ngoại – Sản - Phụ – Nội thần kinh – Nhi (và CTCH)**, tách riêng **Dị ứng - Miễn dịch** hoạt động độc lập; và **11/11 nhóm vị trí đều phải có `>= 24` câu duy nhất** (0% lặp).
  3. **Kiểm duyệt câu hỏi bằng ghi chú điều chỉnh & Hội đồng Kiểm duyệt 6 Chuyên gia (I-CVI >= 0.83):** Mỗi câu hỏi khi review dùng ô nhập ghi chú truyền thẳng `note` + nội dung câu cũ vào AI Tầng 1 Local (`regenerateSingleQuestionWithAI`); mọi câu AI sinh ra đều đi qua **Hội đồng 6 Chuyên gia độc lập** (`auditAndFilterRealisticQuestions` chạy song song AI Tầng 1 Local `0đ`: 3 chuyên gia lõi **Điều dưỡng trưởng lâu năm + Bác sĩ Phòng KHNV + Chuyên gia MCQ/SJT** và 3 chuyên gia liên ngành **QLCL & An toàn người bệnh IPSG + Tâm lý Giao tiếp Y khoa + Giảng viên Điều dưỡng chuyên khung Patricia Benner**; chỉ thông qua khi đạt **`I-CVI >= 0.83`** — tối thiểu 5/6 chuyên gia chấm 3–4/4 — và cả 3 chuyên gia lõi cùng duyệt).
- **Phạm vi áp dụng:** [Cron / DevOps | Competency Survey | AI Tầng 1 Local | UI/UX Review]

---

### [P0-OPS-06] Ghi Hàng Loạt Google Sheets (Batch Write), Cấm `values.clear` Toàn Bảng & Phút Lẻ GitHub Actions Cron
- **Ngày ghi nhận:** 2026-12-04
- **Sự cố thực tế & Nguyên nhân gốc rễ:**
  1. Gọi `upsertProjectConsentInvite()` từng dòng trong vòng lặp (N nhân sự = `2N` lệnh ghi `values.clear` + `values.update`) làm vượt trần **60 Write requests/phút/user** của Google Sheets API (`HTTP 500 Quota exceeded`). Nguy hiểm hơn, khi chạm trần ngay sau `values.clear` và trước `values.update`, toàn bộ tab `project_consents` bị xóa trắng.
  2. Trên GitHub Actions, khai báo `APP_BASE_URL`/`CRON_SECRET` trong *Environment secrets* khiến workflow không gắn `environment:` không đọc được biến (`Thiếu GitHub Secret`). Ngoài ra, đặt lịch cron đúng phút `:00` trên workflow mới tạo dễ bị nghẽn đầu giờ hoặc bỏ lượt (drop).
- **Quy tắc bắt buộc:**
  1. **Batch Write duy nhất:** Mọi thao tác đồng bộ/cập nhật nhiều dòng trên Google Sheets bắt buộc gom vào bộ nhớ rồi ghi **1 lệnh `values.update` duy nhất** (`bulkUpsertProjectConsentInvites`, `markProjectConsentsInvitedBatch` trong `src/lib/project-consent-store.ts`).
  2. **Cấm `values.clear` toàn bảng trước `values.update`:** Chỉ ghi đè trực tiếp từ `A1`, chỉ `values.clear` phần đuôi thừa nếu số dòng mới thực sự ít hơn số dòng cũ.
  3. **Chống timeout 60s Vercel cho tác vụ gửi email hàng loạt:** Áp dụng ngưỡng an toàn `45s` (`SAFE_EXECUTION_BUDGET_MS`), ghi mốc `invitedAt` theo lô mỗi 10 email và luôn flush trong khối `finally` để không bao giờ gửi trùng khi chạy bù.
  4. **GitHub Actions Cron chuẩn hóa:** Khai báo Secrets tại **Repository secrets**, dùng phút lẻ (`:03`, `:07`, `:47`) tránh nghẽn phút `:00`, và luôn **Redeploy** bản Production trên Vercel sau khi thay đổi `CRON_SECRET`.
- **Phạm vi áp dụng:** [Google Sheets API | Quota & Data Safety | GitHub Actions | Vercel Cron]

---

### [P0-OPS-05] Tự Động Hóa 9 Tác Vụ Cron Trên Vercel Hobby + GitHub Actions
- **Ngày ghi nhận:** 2026-12-03
- **Bối cảnh & Nghiệp vụ:** Khi máy cài Windows Task Scheduler gặp sự cố hoặc tắt nguồn, toàn bộ 9 tác vụ tự động (Email lịch tuần 09:00 CN, Sinh lịch tuần 18:00 CN, Email nghỉ phép 19:00 trừ T6/T7, Email chấm công tháng 08:00 ngày 1, Tập san Điều dưỡng 11:00 ngày 1 & 15, Sinh khảo sát năng lực 16:45 T6, Email nhắc duyệt khảo sát 17:00 T6, Email mời khảo sát 07:00 sáng T7, Thư mời Dự án 12:00 ngày 04/12/2026) bị gián đoạn. Gói Vercel Hobby miễn phí chỉ giới hạn tối đa 2 cron job với sai số ±59 phút.
- **Giải pháp chuẩn hóa:**
  1. Đặt toàn bộ các endpoint bảo mật bằng `CRON_SECRET` (`src/lib/cron-auth.ts`, `maxDuration = 60`) tại `/api/cron/{weekly-schedule-email,generate-week,daily-leave-email,monthly-timesheet,magazine-broadcast,survey-review-email,survey-saturday-invite,project-invite}` và `/api/competency/pregenerate`.
  2. Hẹn giờ chính xác bằng GitHub Actions (`.github/workflows/scheduled-tasks.yml`) quy đổi UTC+7 → UTC, gửi `POST` (tránh redirect 308 của `src/proxy.ts`) kèm `Authorization: Bearer $CRON_SECRET` và tích hợp `workflow_dispatch` (kèm cờ `dryRun`/`force`) để kiểm thử an toàn bất kỳ lúc nào.
  3. Mọi tính toán ngày/thứ/tuần trong cron bắt buộc dùng `getVietnamDateParts`, `getAutoScheduleWeekStart`, `getVietnamTomorrowInfo` (`Asia/Ho_Chi_Minh`) để không bị lệch ngày trên server UTC, và `sendMonthlyTimesheetEmail` bắt buộc gọi `getAppData({ ignoreHorizon: true })`.
  4. Module `cron-auth.ts` dùng chuẩn Web `Request`/`Response` (không import `next/server`) để tương thích 100% với Vitest Node environment; riêng `project-invite` khóa năm 2026 và kiểm tra `invitedAt` để chống gửi trùng tuyệt đối.
- **Phạm vi áp dụng:** [DevOps | Vercel Cron | GitHub Actions | Email Service | Timezone]

---

### [P0-OPS-04] Đồng Bộ Lịch Nhanh Qua Vercel API Khi Môi Trường Local Thiếu Env / Node Modules
- **Ngày ghi nhận:** 2026-11-29
- **Bối cảnh & Nghiệp vụ:** Trong môi trường đa máy (multi-machine) đồng bộ qua OneDrive, thư mục `node_modules` và file `.env.local` thường được cách ly hoặc bị gitignore, khiến máy local phụ không thể chạy trực tiếp các kịch bản Node.js kết nối Google Sheets (`BLOCKED_MISSING_ENV`).
- **Giải pháp chuẩn hóa:**
  1. Tận dụng hạ tầng CI/CD Vercel đã cấu hình đầy đủ biến môi trường Google Sheets sản xuất (`GOOGLE_SHEET_ID`, `GOOGLE_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY`).
  2. Tạo endpoint API chuyên trách (`src/app/api/schedule/import-xxxx/route.ts`) chuẩn hóa toàn bộ ca trực và bản ghi phép.
  3. Đẩy lên nhánh `main` qua GitHub, sau khi CI/CD kiểm thử thành công và deploy, gửi request kích hoạt từ xa để cập nhật dữ liệu Google Sheets chính thức ngay lập tức.
- **Phạm vi áp dụng:** [DevOps | Remote Import | Multi-machine Deployment]

---

### [P0-SHEETS-01] Kiến Trúc Cơ Sở Dữ Liệu Google Sheets
- **Bối cảnh:** Toàn bộ dữ liệu nhân sự, lịch nền, lịch tuần, nghỉ phép và phân quyền được lưu trữ trên bảng tính Google Sheets thông qua Google Sheets API (`googleapis`).
- **Nguyên nhân kỹ thuật & rủi ro:**
  1. Google Sheets có giới hạn kích thước (tối đa 10 triệu ô tính) và giới hạn tần suất gọi API (Rate Limits / Quota).
  2. Thứ tự cột trong từng tab phụ thuộc chặt chẽ vào mảng `SHEET_HEADERS` tại `src/lib/constants.ts`. Nếu đổi thứ tự hoặc xóa cột, serializer trong `src/lib/google-sheets.ts` sẽ ghi lệch dữ liệu.
- **Quy tắc bắt buộc:**
  - **KHÔNG** tự ý thay đổi tên tab (`SHEET_NAMES`) hoặc thứ tự các cột (`SHEET_HEADERS`).
  - Mọi thao tác đọc/ghi phải đi qua adapter `src/lib/google-sheets.ts` và tận dụng React Cache + `revalidateTag` để tối ưu số lần gọi API.
  - Luôn duy trì bộ lọc giới hạn lịch sử 180 ngày gần nhất trong `weeklySchedule` để bảng tính không bị phình to gây nghẽn hiệu năng.
  - Đảm bảo cơ chế tự động thử lại (Retry) với exponential backoff khi gặp mã lỗi HTTP `408`, `425`, `429`, `500`, `502`, `503`, `504`.

---

### [P0-TIME-01] Múi Giờ Việt Nam & Quy Tắc Lập Lịch Tuần
- **Bối cảnh:** Lịch trực của điều dưỡng tính theo tuần (bắt đầu từ Thứ Hai) và chia theo ca Sáng / Chiều.
- **Quy tắc bắt buộc:**
  - **Múi giờ:** Mọi so sánh thời gian và kiểm tra ca trực đã qua (`isPastShift`) phải sử dụng múi giờ Việt Nam (`Asia/Ho_Chi_Minh` / `UTC+7`).
  - **Chủ nhật tự động sang tuần mới:** Khi người dùng mở ứng dụng vào ngày Chủ nhật (`getDay() === 0`), hàm `getWeekStartFromInput` phải tự động trỏ tới Thứ Hai của tuần kế tiếp (`getNextWeekStart`) để điều dưỡng xem lịch tuần tới.
  - **Quy tắc ca làm mặc định:**
    - Thứ 2 đến Thứ 6: Bật cả 2 ca `Sáng` và `Chiều`.
    - Thứ 7: Mặc định **chỉ bật ca Sáng**, ca Chiều tắt.
    - Ca tăng ca Thứ 7 có mã vị trí cố định là `SAT_OT` (`SATURDAY_OT_POSITION_ID`).

---

### [P0-UI-01] Ngôn Ngữ Thiết Kế NurseFlow (Teal & Glassmorphism)
- **Bối cảnh:** Xây dựng giao diện ứng dụng điều phối y tế hiện đại, giảm mỏi mắt cho điều phối viên.
- **Quy tắc bắt buộc:**
  - **Bảng màu:** Màu chủ đạo là dải màu Xanh ngọc Teal (`--teal-500: #14b8a6`, `--teal-600: #0d9488`, `--teal-700: #0f766e`), kết hợp điểm nhấn cam/indigo cho trạng thái cảnh báo.
  - **Typography:** Bắt buộc sử dụng biến font `--font-be-vietnam-pro` cho văn bản giao diện và `--font-plex-mono` cho các mã vị trí, mã nhân sự và bảng số liệu.
  - **Hiệu ứng:** Sử dụng class `.glass-card` (`bg-white/70 backdrop-blur-md border border-white/40 shadow-glass`) cho các bảng lịch và thẻ vị trí để đảm bảo chiều sâu thị giác.

---

### [P0-UI-02] Responsive Lịch Nghỉ & Hiển Thị Đầy Đủ Tên Nhân Sự (Omit Staff Code)
- **Ngày ghi nhận:** 2026-11-26
- **Bối cảnh & Nghiệp vụ:** Trên các thiết bị mobile, tablet và desktop có nhiều kích thước màn hình khác nhau, thẻ thành viên nghỉ phép tại tab Lịch thành viên (`/dang-ky-phep?tab=calendar`) trước đây bị cắt cụt tên (`truncate`) và hiển thị kèm mã nhân viên (`DD01`, `DD02`...) gây chật chội và khó nhận diện người nghỉ đối với điều phối viên.
- **Quy tắc bắt buộc:**
  1. **Hiển thị đầy đủ tên:** Bỏ `truncate`, áp dụng `leading-snug break-words` để họ và tên nhân sự hiển thị trọn vẹn trên mọi kích thước màn hình mà không bị dấu 3 chấm (`...`).
  2. **Bỏ qua mã nhân viên:** Không hiển thị mã định danh kỹ thuật (`code`), ưu tiên không gian cho tên đầy đủ, nhãn loại nghỉ phép và ký hiệu ca (`S`, `C`, `CN`).
  3. **Responsive đa thiết bị:** Bố cục dạng lưới thích ứng (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4`), tối ưu thẻ thông tin với đường phân cách thanh mảnh và badge ca trực co giãn linh hoạt.
- **Phạm vi áp dụng:** [Leave Portal | UI/UX Calendar | Responsive Design]

---

### [P0-LEAVE-01] Phân Quyền Thống Kê Phép Toàn Đơn Vị Theo Năm & Bảo Toàn Dữ Liệu Năm
- **Ngày ghi nhận:** 2026-11-26
- **Bối cảnh:** Cổng nghỉ phép (`/dang-ky-phep?tab=stats`) cần cung cấp bảng thống kê toàn bộ nhân sự theo năm cho quản lý (Tiến và Nghĩa).
- **Quy tắc phân quyền:**
  - Nhận diện quản lý qua danh sách email đặc quyền (`privilegedEmails`: `tienmed@gmail.com`, `bstien@pnt.edu.vn`, `nghiadn.pk@pnt.edu.vn`, `admin@nurseflow.local`) hoặc vai trò `admin`, `coordinator`, mã `BS`, `ADMIN`.
  - Quản lý được mặc định hiển thị chế độ xem **"Toàn bộ nhân sự"** kèm tùy chọn chuyển đổi về **"Cá nhân tôi"** và bộ chọn **Năm** (2026, 2025,...). Nhân viên thông thường chỉ xem được số liệu cá nhân của chính mình.
- **Quy tắc bảo toàn dữ liệu năm (Horizon Bypass):**
  - Mọi tác vụ thống kê theo năm bắt buộc gọi `getAppData({ ignoreHorizon: true })` để bỏ qua bộ lọc cắt tỉa 60 ngày mặc định, đảm bảo tính toán đầy đủ và chính xác 100% dữ liệu phép trong cả năm.
- **Quy chuẩn tính phép:**
  - 1 ca sáng/chiều = 0.5 ngày (1 buổi); 1 ca cả ngày = 1.0 ngày (2 buổi).
  - Tự động bỏ qua Thứ Bảy và Chủ Nhật (lịch cuối tuần trực riêng, không trừ quỹ phép năm).

---

### [P0-LEAVE-02] Khử Trùng Lặp Bản Ghi Nghỉ Phép (Leave Deduplication Invariant)
- **Ngày ghi nhận:** 2026-11-26
- **Triệu chứng & Nguyên nhân:** Nhân sự (ví dụ: DD02 ngày 27/11/2026) bị trùng hiển thị 2 thẻ nghỉ phép giống hệt nhau trên lịch, dẫn đến tính sai số người nghỉ ca Chiều (từ 2 người thành 3 người) và kích hoạt nhầm cảnh báo quá tải ảo (`Quá tải (>2/ca)`). Nguyên nhân do bảng Google Sheets có 2 dòng cùng `staffId + date + shift` (một đơn tự động duyệt qua Portal và một đơn nạp từ kịch bản đồng bộ lịch tuần).
- **Cơ chế phòng ngừa & Chuẩn hóa 2 lớp:**
  1. **Lớp Adapter Dữ Liệu (`src/lib/google-sheets.ts`):** Trong hàm `readAppDataFromSheets`, khi nạp `leaveRequests` từ Google Sheets, bắt buộc khử trùng lặp (Deduplicate) theo khóa duy nhất `staffId|date|shift` và loại bỏ dòng rác không có `staffId`/`date`.
  2. **Lớp Giao Diện Lịch Nghỉ (`src/components/leave-portal/portal-leave-calendar.tsx`):** Tại khối tính toán `approvedMemberLeaves`, lọc qua `seenMemberLeaves` theo `staffId|date|shift` trước khi nhóm theo ngày, đảm bảo tuyệt đối không có 2 thẻ cùng 1 nhân sự trong 1 ca làm việc và tính toán chính xác số lượng quá tải ca.
- **Phạm vi áp dụng:** [Leave Portal | Google Sheets Adapter | Schedule Overload Detection]

---

### [P0-LEAVE-03] Gom Ca S+C Thành Ca Cả Ngày (CN) & Chuẩn Hóa Đếm Nhân Sự Duy Nhất
- **Ngày ghi nhận:** 2026-11-26
- **Triệu chứng & Vấn đề:** Khi cùng 1 nhân sự đăng ký nghỉ cả ca Sáng (`morning`) và Chiều (`afternoon`) trong cùng một ngày, giao diện Lịch Nghỉ (`PortalLeaveCalendar`) trước đó tách thành 2 thẻ riêng biệt (`S` và `C`) và đếm số lượng ở header ngày bị cộng dồn thành 2 người (ví dụ: chỉ có 1 nhân sự nhưng báo "2 người").
- **Cơ chế xử lý chuẩn hóa:**
  1. **Gom ca thông minh (Merged Shift Card):**
     - Tại `src/components/leave-portal/portal-leave-calendar.tsx`, khi duyệt danh sách đã khử trùng lặp trong ngày, nhóm theo `staffId`.
     - Nếu một nhân sự có cả `morning` và `afternoon` trong ngày (hoặc đã có `full-day`), gom thành 1 thẻ duy nhất hiển thị ký hiệu ca **`CN` (Cả ngày)** màu tím nổi bật (`shift: "full-day"`).
  2. **Chuẩn hóa đếm số người duy nhất (`uniqueStaffCount`):**
     - Nhãn đếm số lượng người nghỉ trong ngày hiển thị ở tiêu đề ô lịch bắt buộc tính theo kích thước danh sách nhân sự duy nhất (`staffLeavesMap.size`), đảm bảo 1 người đăng ký 2 ca chỉ tính là **1 người**.
  3. **Bảo toàn cảnh báo quá tải định mức:**
     - Hàm kiểm tra quá tải `checkDayOverload` vẫn tiếp nhận toàn bộ các bản ghi ca thô (`rawLeavesForOverload`) để phân tích chính xác xem ca Sáng hay ca Chiều có vượt quá định mức > 2 người nghỉ hay không.
- **Phạm vi áp dụng:** [Leave Portal | UI/UX Calendar | Shift Grouping & Overload Detection]

---

### [P0-LEAVE-04] Miễn Trừ Cơ Số Giới Hạn Nghỉ Phép Cho BS. Trịnh Trung Tiến & Bác Sĩ (code === "BS")
- **Ngày ghi nhận:** 2026-11-26
- **Bối cảnh & Nghiệp vụ:** Cơ số trực phòng khám quy định định mức tối đa 2 người nghỉ phép/buổi và 3 người đi học/buổi đối với điều dưỡng viên. BS. Trịnh Trung Tiến (Ban Giám đốc / Phụ trách phòng khám, `tienmed@gmail.com`, `bstien@pnt.edu.vn`) và các nhân sự có mã chức danh Bác sĩ (`code === "BS"`) không thuộc cơ số điều dưỡng trực.
- **Quy tắc bắt buộc:**
  1. **Nhận diện chuẩn (`isQuotaExemptStaff` trong `src/lib/leave-logic.ts`):** Kiểm tra tên chứa "Trịnh Trung Tiến", email thuộc `EXEMPT_QUOTA_EMAILS`, mã `code === "BS"`, hoặc ghi chú chứa cờ `[MIEN_QUOTA]` / `[EXEMPT_QUOTA]`.
  2. **Không chiếm định mức điều dưỡng:** Khi tính toán số người đã nghỉ trong buổi (`evaluateSlotQuota`), bắt buộc lọc bỏ các ca nghỉ của nhân sự được miễn quota để không đẩy điều dưỡng khác vào tình trạng vượt giới hạn (≥ 2 người/buổi).
  3. **Tự động duyệt đơn Bác sĩ:** Khi chính nhân sự được miễn quota đăng ký, hệ thống luôn gán `isQuotaExceeded = false` và `status = "approved"`, không bao giờ chặn hay bắt giải trình cấp thiết.
  4. **Đồng bộ toàn diện:** Áp dụng đồng thời tại Server Action quản trị (`saveLeaveAction` trong `src/app/actions.ts`) và hàm cảnh báo quá tải đỏ trên Lịch nghỉ phép (`checkDayOverload` trong `src/components/leave-portal/portal-leave-calendar.tsx`).
- **Phạm vi áp dụng:** [Leave Portal | Quota Evaluation | Core Logic | Role-based Exemption]

---

### [P0-LEAVE-05] Nguyên Tắc Tính Ngày Vắng Mặt Toàn Diện & Ca Pending Quá Khứ
- **Ngày ghi nhận:** 2026-11-26 (Phiên bản v1.5.5)
- **Bối cảnh & Nghiệp vụ y tế:**
  1. Ngày làm việc thực tế của nhân sự liên quan trực tiếp đến mọi lý do vắng mặt: Đi học đào tạo (`dihoc`), Nghỉ không lương / Khác (`khac`), và Nghỉ ốm BHXH (`om`) đều là những ngày nhân sự **không đi làm thực tế**.
  2. Trong thực tế vận hành, nhiều ca nghỉ đột xuất hoặc được sự đồng ý miệng từ trước vẫn ở trạng thái `pending` (chưa có người bấm nút duyệt trên phần mềm).
- **Quy tắc bắt buộc:**
  1. **Tự động công nhận ca quá khứ (`isEffectiveApprovedLeave`):** Mọi ca nghỉ có trạng thái `pending` nhưng ngày nghỉ thuộc **quá khứ** (`date < hôm nay` theo giờ Việt Nam) **mặc nhiên được tính như đã duyệt**, không được loại bỏ khỏi số liệu thống kê hay để treo cảnh báo.
  2. **Tách bạch nhưng bao quát:**
     - Luôn cung cấp chỉ số **Tổng ngày vắng mặt thực tế** (Phép năm + Đi học + Nghỉ không lương/Khác + Nghỉ ốm) để đối soát ngày công đi làm thực tế.
     - Cột **Phép năm** chỉ tính trừ vào quỹ phép chuẩn 12 ngày (`reason === "phep"`).
     - Không để xảy ra tình trạng nhân sự vắng mặt nhiều ngày (đi học/không lương) nhưng lại hiển thị trống hoặc `0 ngày` gây hiểu nhầm là đi làm đầy đủ.
  3. **Phạm vi áp dụng:** Toàn bộ bảng thống kê đơn vị, cá nhân, xuất báo cáo Timesheet và logic tính toán ngày công.

---

### [P0-OPS-01] Tác Vụ Lập Lịch Windows & Cụm AI Nội Bộ
- **Bối cảnh:** Ứng dụng tích hợp các tác vụ nền Windows Task Scheduler và cụm AI chuyên dụng của phòng khám.
- **Quy tắc bắt buộc:**
  - **3 Task Windows:**
    1. `Nusres_Daily_Notify` (`07:30` hằng ngày): Chạy `run-notify.bat` thông báo trực sáng.
    2. `Nusres_Daily_Email` (`19:00` hằng ngày trừ T6/T7): Chạy `run-email.bat` gửi email nhân sự nghỉ phép ngày mai.
    3. `Nusres_Generate_Weekly_Schedule` (`18:00` Chủ nhật): Chạy `run-generate-week.bat` tự động sinh lịch tuần mới.
  - **Cụm AI Nội Viện (`https://pnt.badt.vn`):**
    - `qwen3` (`thinking_mode: true`): Chuyên trách tối ưu hóa lịch trực tháng và báo cáo điều hành.
    - `qwen2.5`: Chuyên trách kiểm tra xung đột ca làm và chính sách lao động.
    - `gemma4`: Soạn tin nhắn thông báo thân thiện.

---

### [P0-OPS-02] Mã Hóa UTF-8 & Giao Diện Email Tương Thích Mobile
- **Ngày ghi nhận:** 2026-11-09
- **Bối cảnh & Lỗi:** Email gửi thông báo nghỉ phép tự động bị lỗi font chữ tiếng Việt (Mojibake: `Ã¡`, `á»‰`, `ðŸ“‹`), bảng dữ liệu 4 cột bị co rúm trên giao diện điện thoại.
- **Nguyên nhân gốc rễ:** 
  1. Tệp script `scripts/email-leaves.mjs` bị lưu dưới dạng mã hóa nhầm (Windows-1252 / ANSI) khiến các chuỗi tiếng Việt tĩnh bị biến thành ký tự rác.

---

### [P0-OPS-03] Xử Lý Lỗi Build Vercel Do Tiện Ích Mở Rộng Ngoài (Integration Provisioning Failure)
- **Ngày ghi nhận:** 2026-11-26
- **Bối cảnh & Lỗi:** Vercel báo lỗi `Build Failed` ngay ở giai đoạn khởi tạo: *"One or more integration resources failed to provision for this deployment"* với cảnh báo đỏ ở tiện ích ngoài (ví dụ: `prisma-postgres-red-harbor`), khiến mã nguồn mới đẩy lên không thể tiến hành build hay deploy production.
- **Nguyên nhân gốc rễ:**
  - Dự án thuần túy sử dụng Google Sheets API làm cơ sở dữ liệu. Tiện ích mở rộng ngoài (Prisma / Postgres addon) đã cấu hình trước đó bị hết hạn hoặc lỗi kết nối, dẫn đến Vercel tự động hủy ngang toàn bộ tiến trình nạp tài nguyên trước khi chạy lệnh build Next.js.
- **Quy tắc xử lý:**
  1. Khi gặp lỗi `Provisioning Integrations Failed`: Vào ngay **Settings -> Integrations** trên Vercel Dashboard để ngắt kết nối (`Disconnect / Remove`) các addon không dùng.
  2. Nâng version hoặc bấm `Redeploy` để kích hoạt lại bản build sạch.
- **Phạm vi áp dụng:** [Vercel Deployment | CI/CD | Integrations]
  2. Bảng `<table>` truyền thống bị tràn ngang hoặc co ép các cột trên màn hình điện thoại dưới 400px.
- **Quy tắc phòng ngừa:**
  - Luôn đảm bảo tất cả tệp kịch bản `.mjs` được lưu dưới bảng mã `UTF-8 without BOM`.
  - Mẫu email bắt buộc có `<meta charset="UTF-8">`, `<meta name="viewport" content="width=device-width, initial-scale=1.0">`.
  - Thiết kế danh sách nghỉ phép theo dạng thẻ hàng (Card Item) bo góc, responsive 100% thay vì bảng nhiều cột để đảm bảo trải nghiệm đọc trên mobile mượt mà, không bị co kéo chữ.
- **Phạm vi:** [Windows Tasks | UI Design | Email Notification]

---

### [P0-RULES-01] Quy Chuẩn Điều Phối Vị Trí & Nhân Sự Cố Định
- **Ngày ghi nhận:** 2026-11-10
- **Bối cảnh & Nghiệp vụ:** Điều phối các vị trí then chốt (Tiếp nhận, Hồ sơ thời vụ, Hành chính KHNV).
- **Quy tắc bắt buộc:**
  1. **Tiếp nhận (Sảnh):**
     - **Vị trí Tiếp nhận đúng 2 nhân sự/ca** (không bố trí dư 3 người).
     - Hiện thời **xoay đều giữa 3 điều dưỡng: Lyna (DD21), Phúc Anh (DD20), Thủy (DD11)** để đảm bảo công bằng và sẵn sàng thay thế khi 1 người vắng.
     - Khi có ≥ 2 người trong nhóm xoay nghỉ cùng ca mới bổ sung người khác và phát cảnh báo.
  2. **Làm hồ sơ thời vụ (Nhập liệu KSK):**
     - **Thịnh (Nguyễn Phú Thịnh - DD10)** chỉ làm công việc hồ sơ theo thời vụ; các tuần tiếp theo vẫn tiếp tục duy trì làm hồ sơ (không điều chuyển sang phòng khám lâm sàng).
  3. **Hành chính KHNV:**
     - **Tú Trang (Đặng Lê Tú Trang - DD01)** CHỈ làm những công việc hành chính tại phòng KHNV (không điều động sang làm hồ sơ KSK hay tiếp nhận).
  4. **Cặp phòng Chăm sóc da (P2.4) & Da liễu (P2.6):**
     - `Phòng Chăm sóc da (P2.4)` đi theo lịch hoạt động của phòng `Da Liễu`.
     - Mặc nhiên phân công cho **Mỹ Nhiên (Đoàn Thị Mỹ Nhiên - DD06)** kiêm cả 2 phòng này khi đi làm; chỉ phân điều dưỡng khác vào 2 phòng này khi Mỹ Nhiên nghỉ phép/vắng trong ca đó.
     - Khi cần người hỗ trợ thay thế Mỹ Nhiên, **Chăm sóc da (P2.4) và Da liễu (P2.6) vẫn phải đi đồng bộ cùng 1 điều dưỡng** trong cùng ca (không tách 2 người khác nhau).
  5. **Siêu âm (P1.6), Cấp cứu (P1.7), ECG (P1.8), Phòng khám Chuyên gia, Thanh Trùng & RHM:**
     - **Siêu âm (P1.6), Cấp cứu (P1.7), Đo ECG (P1.8):** Thường trực tất cả các ngày/buổi phòng khám có làm việc (không tắt theo `schedule-embed`).
     - **Siêu âm (P1.6):** Thường trực mặc nhiên là **Bích Thảo (DD09)**; có thêm **Lyna (DD21)** hỗ trợ khi cần.
     - **Phòng khám Chuyên gia:** Thường trực mặc nhiên là **Kim Hoa (DD03)**.
     - **Thanh Trùng & Phòng khám YHCT (P2.5):** Thường trực mặc nhiên là **ĐD Nhân (Lê Thị Nhân - DD16)** (tránh nhầm Đặng Nhân Nghĩa - DD17); khi ĐD Nhân nghỉ phép hoặc cần thay đổi sẽ có **Điệp (Nguyễn Thị Ngọc Điệp - DD07)** hỗ trợ.
     - **Phòng cấp cứu (P1.7) & Phòng đo ECG (P1.8):** Thường trực mặc nhiên là **Ngọc Hạnh (DD02)**.
     - **Phòng khám CTCH (P1.9), Phòng khám Nội 1 (P.13) & Phòng khám Nội thần kinh (P.13):** Thường trực mặc nhiên là **Nga (Nhữ Thị Phương Nga - DD04)** (do Nội thần kinh dời về cùng phòng khám Nội 1 tại P.13 Trệt cánh P).
     - **Phòng khám Phụ - Sản (P1.12), Phòng khám Ngoại (P1.11) & Phòng khám Nội 2 (P1.10):** Thường trực mặc nhiên là **Vĩnh (Nguyễn Thị Vĩnh - DD05)**.
     - **Thứ tự ưu tiên khi cần người thay thế — Tâm thần kinh - Tâm lý, Mắt (P2.3), Da liễu (P2.6) & TMH (P2.7):**
       - Tâm thần kinh - Tâm lý: **Điệp (DD07) → Thủy (DD11) → Ái Liên (DD12) → Chuyền (DD08)**.
       - Mắt: **Chuyền (DD08) → Thủy (DD11) → Ái Liên (DD12)**.
       - Da liễu & CSD: **Mỹ Nhiên (DD06) → Ái Liên (DD12) → Thủy (DD11)** (đi đồng bộ cả 2 phòng).
       - TMH: **Điệp (DD07) → Ái Liên (DD12) → Thủy (DD11) → Chuyền (DD08)**.
     - **Nhóm phòng ít bệnh (tính 0.5 đơn vị tải kiêm nhiệm):** `Phòng khám Ngoại (P1.11)`, `Phòng khám Chuyên gia`, `Dị ứng - Miễn dịch`, `Nội thần kinh (P.13 dời về cùng phòng Nội 1)`, `Phòng khám Phụ - Sản / Phụ khoa (P1.12)` — ưu tiên ghép kiêm nhiệm cho điều dưỡng lân cận/tải nhẹ thay vì kéo người đang trực phòng đông bệnh.
     - **Phòng khám RHM (KTC):** Bỏ khỏi lịch phân phòng điều dưỡng tự động và email tuần.
  6. **Bảo toàn lịch tuần đã chốt & dự tính mở phòng tuần sau (`schedule-embed`):**
     - Lịch tuần hiện tại đã chốt trên Google Sheets giữ nguyên, tuyệt đối không ghi đè tự động.
     - Khi dự tính lịch tuần sau: nếu `nhansu/schedule-embed` tuần sau có lịch bác sĩ thì áp dụng lịch đó; nếu chưa có lịch bác sĩ thì tự động áp **lịch mở phòng của tuần hiện tại** (`weekStart - 7 ngày`).
- **Phạm vi:** [Schedule Rules | Room Assignment | AI Integration]

---

### [P0-RULES-02] Quy Chuẩn Điều Phối Dự Phòng KHNV & Tích Lũy Kinh Nghiệm Chuyên Môn
- **Ngày ghi nhận:** 2026-11-10
- **Bối cảnh & Nghiệp vụ:**
  1. **Quy chuẩn nhân sự phòng KHNV:**
     - **Thiên Trang** và **ĐD Nghĩa (nghiadn.pk@pnt.edu.vn)** làm việc toàn thời gian tại phòng KHNV.
     - Khi một nhân sự trong ca lâm sàng bị **quá tải (phụ trách $\ge 4$ vị trí trong 1 ca)**: Hệ thống kích hoạt chuỗi điều phối hỗ trợ.
  2. **Chuỗi điều phối hoán chuyển & giải phóng Đo sinh hiệu:**
     - Vị trí **Đo sinh hiệu** theo chuẩn luôn có **2 nhân sự/ca**.
     - **Điều động chi viện từ KHNV:** Ưu tiên **ĐD Nghĩa** (nếu không trùng lịch nghỉ phép hoặc cờ đi học `[DI_HOC]`), trường hợp Nghĩa bận học/phép thì điều động **Thiên Trang**. Nhân sự này sang hỗ trợ trám chỗ tại vị trí Đo sinh hiệu.
     - **Giải phóng nhân sự Đo sinh hiệu:** Trong 2 người đo sinh hiệu, rút người có thâm niên / số giờ làm quen thuộc nhất với vị trí đang quá tải sang phụ trách vị trí quá tải đó.
     - Đảm bảo vị trí Đo sinh hiệu luôn duy trì đủ 2 người và vị trí quá tải được chi viện kịp thời.
  3. **Quy chuẩn tích lũy kinh nghiệm & chuyên môn:**
     - Mỗi ca trực hoàn thành quy đổi thành **4 giờ làm việc chuyên môn**.
     - **Nguyên tắc chia đều khi kiêm nhiệm nhiều vị trí:** Nếu một điều dưỡng phụ trách $n$ vị trí trong cùng 1 ca trực, thì 4 giờ làm việc được chia đều cho $n$ vị trí đó (mỗi vị trí tích lũy $\frac{4}{n}$ giờ kinh nghiệm). Tổng thời gian làm việc thực tế của ca trực luôn bảo toàn đúng 4 giờ.
     - Bảng ma trận tích lũy kinh nghiệm theo lịch sử phân công vị trí (`weeklySchedule`) là cơ sở định lượng để xác định nhân sự "quen thuộc nhất" với từng vị trí công việc khi điều phối chi viện.
- **Phạm vi:** [Schedule Rules | Room Assignment | Workload Reports | AI Integration]

---

### [P0-RULES-03] Phạm Vi & Giới Hạn Của Nội Dung Góp Ý / Điều Chỉnh Lịch Tuần Sau
- **Ngày ghi nhận:** 2026-11-11
- **Bối cảnh & Nghiệp vụ:** Trong email gửi sáng Chủ nhật có nút `[✏️ Góp ý / Điều chỉnh lịch tuần sau →]` trỏ tới `/room-assignment?week=YYYY-MM-DD&openAdjust=1`. Khi người dùng click vào, giao diện sẽ mở cửa sổ đề xuất điều chỉnh thông minh bằng AI.
- **Quy tắc bắt buộc:**
  - **Chỉ phục vụ tham khảo cục bộ:** Nội dung phản hồi/góp ý trong biểu mẫu này CHỈ để AI và người điều phối tham khảo đưa ra các gợi ý hoán đổi ca cho riêng tuần được chỉ định.
  - **Không biến thành kinh nghiệm hay quy tắc chung:** Tuyệt đối KHÔNG đưa nội dung góp ý từ form này vào bảng tính kinh nghiệm giờ làm tích lũy (`calculatePositionExperienceStats` / `experienceLookup`) và KHÔNG tự động biến thành quy tắc bất biến chung (`FIXED_ROOM_STAFF_RULES` / `positionRules`) cho các tuần khác.
- **Phạm vi:** [Schedule Rules | Room Assignment | AI Integration | Email Notification]

---

### [P0-LEAVE-EOFFICE-01] Quy Chuẩn Duyệt Ký Nghỉ Phép Qua E-Office PNT (Không Dùng Bảng Giấy)
- **Ngày ghi nhận:** 2026-11-23
- **Bối cảnh & Nghiệp vụ:** Chuyển đổi số toàn diện quy trình xin nghỉ phép của điều dưỡng/nhân viên tại phòng khám Trường ĐH Y khoa Phạm Ngọc Thạch.
- **Quy tắc bắt buộc:**
  1. **Tuyệt đối không dùng bảng giấy:** Không tiếp nhận và không hướng dẫn nhân sự in/nộp phiếu xin nghỉ bằng giấy.
  2. **Quy trình 2 bước chuẩn hóa:**
     - **Bước 1 (Điều phối tua trực trên NurseFlow):** Nhân sự đăng ký ca nghỉ tại link `/dang-ky-phep` để hệ thống tự động kiểm soát hạn ngạch (≤ 2 người/ca với nghỉ phép thường, ≤ 3 người/ca với đi học), kích hoạt cảnh báo cấp thiết và tự động đề xuất phương án thay thế vị trí.
     - **Bước 2 (Trình ký điện tử trên E-Office PNT):** Sau khi gửi đơn (hoặc sau khi được phê duyệt), người làm đơn bắt buộc phải truy cập hệ thống **E-Office PNT** tại đường dẫn chính thức:
       👉 `https://e-office.pnt.edu.vn/app/create-jobs`
       để tạo phiếu nghỉ theo đúng quy định hành chính của Trường.
  3. **Đồng bộ thông tin toàn hệ thống:** Mọi mẫu email thông báo (`src/lib/email-service.ts`), trang duyệt 1-chạm (`src/app/api/leave/approve/route.ts`), thông báo phản hồi Server Action (`src/app/dang-ky-phep/actions.ts`), banner hướng dẫn form (`flexible-leave-form.tsx`) và quy chế thống kê (`my-leave-stats-view.tsx`) đều phải hiển thị đồng bộ link tạo phiếu E-Office PNT và thông điệp không dùng bảng giấy.
- **Phạm vi:** [Leave Portal | Email Service | Workflow Policy]

---

### [P0-AUTH-01] Phân Quyền Kép (Staff Role & Access Control)
- **Ngày ghi nhận:** 2026-11-25
- **Bối cảnh & Nghiệp vụ:** Hệ thống hỗ trợ đăng nhập qua Google OAuth, lưu quyền trong 2 nguồn: `access_control` và danh sách nhân sự `staff`.
- **Nguyên nhân gốc rễ:**
  - Nếu hàm `resolveRole` trong `src/auth.ts` chỉ kiểm tra `access_control` rồi tự động gán vai trò `viewer`, các tài khoản quản lý được khai báo trong `staff` với `role: "admin"` hoặc `role: "coordinator"` (như `tienmed@gmail.com`) sẽ bị hạ quyền thành `viewer`.
- **Quy tắc bắt buộc:**
  1. Khi phân giải vai trò người dùng trong `src/auth.ts`:
     - Kiểm tra biến môi trường (`AUTHORIZED_ADMIN_EMAILS`, `AUTHORIZED_COORDINATOR_EMAILS`).
     - Kiểm tra bảng `access_control`.
     - Nếu không có trong `access_control`, **BẮT BUỘC** đọc thuộc tính `role` của nhân sự trong bảng `staff` (`staffMember.role || "viewer"`), tuyệt đối không ép cứng về `"viewer"`.
  2. Trong các trang giao diện quản lý (như `dang-ky-phep`): Nhận diện quyền quản lý qua cả `user.role`, `currentStaff.role`, mã chức danh (`BS`, `ADMIN`), và danh sách email đặc quyền (`tienmed@gmail.com`, `nghiadn.pk@pnt.edu.vn`, `bstien@pnt.edu.vn`).
- **Phạm vi:** [Auth | Access Control | Leave Portal]

---

### [P0-LEAVE-APPROVAL-01] Kênh Duyệt Phép Trực Tiếp & Link Token 1-Chạm
- **Ngày ghi nhận:** 2026-11-25
- **Bối cảnh & Nghiệp vụ:** Nhân viên xin nghỉ phép vượt định mức sẽ sinh mã `approveToken` và lưu trạng thái `pending`.
- **Quy tắc bắt buộc:**
  - **Kênh duyệt 1-chạm qua Token (`/api/leave/approve?token=...`):** Luôn là endpoint độc lập, sẵn sàng kích hoạt tức thì mà không phụ thuộc vào giao diện hay trạng thái deploy của trang web. Khi quản lý cần duyệt gấp ca nghỉ pending, có thể sử dụng trực tiếp URL chứa token này.
- **Phạm vi:** [Leave Portal | Approval API | Email Service]

---

### [P0-WEEKLY-SCHEDULE-EMAIL-01] Nút Gửi Email Lịch Tuần Gợi Ý & Dự Phòng Chủ Nhật
- **Ngày ghi nhận:** 2026-11-29
- **Bối cảnh & Nghiệp vụ:** Lịch tuần phân công điều dưỡng được tự động gửi vào sáng Chủ Nhật (08:00) qua Windows Task Scheduler. Tuy nhiên, khi máy trạm tắt/sleep hoặc tác vụ bị gián đoạn, người quản lý không nhận được email tự động.
- **Giải pháp & Quy tắc bắt buộc:**
  1. **Thông tin đầu mối quản lý chuẩn xác:**
     - BS. Tiến: `tienmed@gmail.com`
     - Đặng Nhân Nghĩa: `nghiadn.pk@pnt.edu.vn` (Họ tên chuẩn là Đặng Nhân Nghĩa, không phải Đỗ Nam Nghĩa).
  2. **Quy tắc đọc bảng phân lịch điều dưỡng dạng lưới:**
     - Khi một ô kéo dài qua cả ngày (không có vạch kẻ dọc giữa cột Sáng và Chiều) là ô phân công **CẢ NGÀY** (ví dụ: Chuyên Gia ngày Thứ Tư của Hoa, Siêu âm của Thảo, Da liễu của Nhiên, Ngoại/Sản của Vĩnh...).
     - Phân biệt rõ các vị trí có nhân sự cứng tại quầy (như Lyna & Phúc Anh ở Tiếp nhận) với vị trí tăng cường theo ca.
  3. **Hạ tầng gửi email đa kênh dự phòng:**
     - **Web UI:** Đặt nút `SendWeeklyEmailButton` ngay tại thanh công cụ trang điều phối `/schedule` (kèm xác nhận 1 chạm trước khi gửi).
     - **API Route:** Endpoint `/api/schedule/send-weekly-email` sẵn sàng nhận lệnh từ Web hoặc Script ngoài.
     - **Desktop Shortcut:** File `Gui_Lich_Tuan_Tien_Nghia.bat` ngoài màn hình Desktop để kích hoạt gửi ngay trong 1-click mà không cần mở trình duyệt.
- **Phạm vi:** [Weekly Schedule | Email Service | Desktop Automation | UI Design]

---

### [P0-RULES-03] Cơ Chế 1-Click Thay Thế Vị Trí Phép Đột Xuất & Điều Chỉnh Nhân Sự Tháng 12/2026
- **Ngày ghi nhận:** 2026-11-30
- **Bối cảnh & Nghiệp vụ:**
  1. **Cơ chế 1-Click xác nhận thay thế vị trí:**
     - Khi có đơn nghỉ phép trong tuần (dù tự động duyệt hay quản lý duyệt qua email), hệ thống tự động xác định các vị trí bị khuyết và gán ứng viên thay thế tối ưu nhất (#1, ưu tiên người rảnh ca).
     - Email gửi ĐD Nghĩa hiển thị rõ từng vị trí cùng Người thay thế được chỉ định và nút 1-Click: `⚡ ĐỒNG Ý CÁC VỊ TRÍ THAY THẾ & BÁO NHÂN SỰ` trỏ tới `/api/schedule/substitute-confirm?token=...`.
     - Nhấp link sẽ tự động cập nhật `weeklySchedule` trên Google Sheets (gán nhân sự mới kèm note "Thay thế ĐD [Tên]"), đồng thời gửi email thông báo riêng tới từng nhân sự nhận thêm ca kèm link xem toàn bộ lịch vị trí cá nhân (`/dang-ky-phep?tab=my-schedule`).
  2. **Cơ cấu điều phối nhân sự & tập huấn chuyên môn:**
     - **ĐD Hạnh (Ngọc Hạnh - DD02):** Bắt đầu tập huấn tại khâu Tiếp nhận sảnh.
     - **ĐD Thịnh (Nguyễn Phú Thịnh - DD10):** Dừng làm hồ sơ KSK; rút tên khỏi vị trí Nhập liệu KSK; tạm thời không phân công vị trí cố định trên lịch nền.
     - **ĐD Thủy (Đỗ Thị Thu Thủy - DD11):** Rút khỏi nhóm xoay Tiếp nhận; chuyển sang hoạt động chuyên trách tại toàn bộ khu vực Tầng trệt bên Trái (tùy tình hình mở phòng khám lâm sàng).
     - **ĐD Lyna (Nguyễn Lyna - DD21):** Tiếp tục ở nhóm Tiếp nhận, đồng thời tập huấn thêm tại phòng Siêu âm (P1.6).
     - **ĐD Bích Thảo (Trần Bích Thảo - DD09):** Thường trực phòng Siêu âm (P1.6), đồng thời tập huấn thêm tại Đo sinh hiệu.
     - **Nhóm Tiếp nhận mới:** Xoay chính giữa Lyna (DD21) và Phúc Anh (DD20), bắt đầu kèm ĐD Ngọc Hạnh (DD02) tập huấn.
- **Phạm vi áp dụng:** [Schedule Rules | Room Assignment | Substitution Logic | Email Notification]

---

### [TASK-SCHEDULE-01] Lịch Gửi Email Lịch Dự Kiến Tuần Tới
- **Ngày ghi nhận:** 2026-11-30
- **Bối cảnh & Nghiệp vụ:** Lịch kích hoạt tác vụ Windows Task Scheduler `Nusres_Weekly_Schedule_Email` cho email dự kiến tuần tới.
- **Cấu hình chuẩn:**
  - Thời gian kích hoạt: **09:00 sáng Chủ Nhật hàng tuần** (`SUN /st 09:00`).
  - Script cài đặt: `scripts/install-weekly-schedule-email-task.bat`.
  - Script thực thi: `scripts/run-weekly-schedule-email.bat` -> `scripts/email-weekly-schedule.mjs`.
- **Phạm vi:** [Windows Tasks | Email Notification]

---

### [P0-MAGAZINE-01] Quy Chuẩn Cơ Cấu Nội Dung Tập San Điều Dưỡng Từ Kỳ 2 Trở Đi
- **Ngày ghi nhận:** 2026-12-01
- **Bối cảnh & Nghiệp vụ:** Tập san Chuyên ngành Điều dưỡng Ngoại trú (phát hành định kỳ 2 tuần/lần qua `/magazine` và `scripts/email-magazine-broadcast.mjs`) cần cung cấp song song cả kiến thức chuyên môn và kỹ năng mềm để làm phong phú nội dung, nâng cao trải nghiệm người bệnh và hiệu quả làm việc nhóm tại phòng khám.
- **Quy tắc bắt buộc (áp dụng từ Kỳ 2 trở đi):**
  1. **Giữ nguyên 5 chuyên mục cốt lõi** (`policy`, `clinical`, `evidence`, `casestudy`, `qa_survey`) và bảo toàn nguyên vẹn dữ liệu Kỳ 1 (`issue-01-2026`).
  2. **Bắt buộc lồng ghép 3 nhóm nội dung kỹ năng mềm & thực tế** vào **Mục 4 (`casestudy`)** và **Mục 5 (`qa_survey`)**:
     - *Ứng xử, giao tiếp với khách hàng / người bệnh & thân nhân* (ưu tiên mô hình AIDET, xử lý chờ đợi, thắc mắc chi phí/quy trình).
     - *Giao tiếp giữa các đồng nghiệp và phối hợp với các đơn vị/bộ phận khác trong phòng khám* (Tiếp nhận – Lâm sàng – Cận lâm sàng – Dược/Thu ngân, ưu tiên chuẩn SBAR & xác nhận hai chiều).
     - *Xử lý các tình huống lâm sàng hay gặp hằng ngày* tại phòng khám ngoại trú.
  3. **Trình bày trực quan dễ áp dụng:** Các bài viết kỹ năng mềm / giao tiếp sử dụng nhãn nổi bật (`Kỹ năng mềm / Giao tiếp`, `Phối hợp Liên đơn vị`, `Tình huống hay gặp`) và ưu tiên điền trường `communicationScripts` (bối cảnh, câu nên tránh, mẫu câu/kịch bản gợi ý, lưu ý thực hành) để hiển thị nổi bật trên cả Email HTML và trang Web.
- **Phạm vi áp dụng:** [Nursing Magazine | Editorial Policy | Soft Skills & Clinical Scenarios]

---

### [P0-CVI-PER-QUESTION-01] Chiến Thuật Chấm I-CVI 6 Chuyên Gia Độc Lập Từng Câu, Ghép Cặp Khác GPU & Chấm Nối Tiếp Chống 504
- **Ngày ghi nhận:** 2026-12-11
- **Bối cảnh & Lỗi:** Khi chấm I-CVI 6 chuyên gia cho bộ 25 câu hỏi theo lô lớn (8–14 câu × 6 chuyên gia song song), hệ thống gặp 3 lỗi: (1) `qwen4-35b-a3b` bật thinking mặc định mất ~27.6s/call (gây `0/6` chuyên gia timeout); (2) bắn đồng thời 6 request lên cùng 1 GPU nội viện gây nghẽn hàng đợi liên hoàn (tụt từ 5/6 xuống 1/6 → 0/6 CG); (3) gói cả 25 câu trong 1 HTTP call trên Vercel vượt trần 60 giây (`HTTP 504 FUNCTION_INVOCATION_TIMEOUT`); và nút *"Sinh sẵn"* bỏ qua các bộ đề cũ có `status === "ready"` nhưng thiếu `cviAudit`.
- **Nguyên nhân gốc rễ:** Thiếu `chat_template_kwargs: { enable_thinking: false }` + `/no_think` cho `qwen4-35b-a3b`, bắn quá nhiều request đồng thời lên 1 server GPU nội viện, và không kiểm tra `computeSurveyCviSummary(questions).meetsOfficialThreshold` đối với bộ đề `ready`.
- **Quy tắc phòng ngừa:**
  1. **Tắt thinking ẩn trên `qwen4-35b-a3b`:** Luôn gửi `chat_template_kwargs: { enable_thinking: false }` + `/no_think` trong `src/lib/local-tier1-ai-gateway.ts` (giảm độ trễ 7.7x từ 27.6s xuống ~3.5s).
  2. **Chấm độc lập từng câu + ghép cặp khác server (`concurrency = 1` mỗi GPU):** `evaluateQuestionsWith6ExpertCvi` chấm từng câu một (1 câu × 6 chuyên gia trả 1 JSON Object đơn, bằng chứng `<= 35 từ`), ghép từng cặp `1 qwen3 + 1 gemma4` chạy tuần tự kèm 1 lần retry — đảm bảo 6/6 chuyên gia phản hồi ổn định 100%, không trôi ngữ cảnh.
  3. **Chấm nối tiếp trên Web & Chạy ngầm độc lập cục bộ:** API `/api/competency/pregenerate` hỗ trợ `maxQuestionsPerCall` (Web gọi chặng 3 câu/lần, không chấm lại câu đã `failed`, 0% 504 Vercel); đợt chạy 24 nhân sự chạy ngầm cục bộ qua `scripts/run-cvi-audit-silent.vbs` → `scripts/audit-surveys-cvi-local.mjs` (chuẩn `wscript.exe //B //NoLogo`, log ngoài OneDrive tại `%LOCALAPPDATA%\NurseScheduler\logs\cvi-audit-<weekKey>.log`).
  4. **Lọc đầy đủ bộ đề thiếu CVI:** Nút *"Sinh sẵn"* và API `pregenerate` tự động nhận diện mọi bộ đề chưa `in_progress`/`completed` mà `!meetsOfficialThreshold` (kể cả `status === "ready"` cũ).
- **Phạm vi:** [AI Integration | Competency CVI | Windows Tasks | Vercel Serverless]

### [P0-OPS-35] Ngưỡng Circuit Breaker ShopAIKey quá nhạy & câu `pending_review` bị bỏ qua bởi `--failed-only`
- **Ngày ghi nhận:** 02/01/2027
- **Bối cảnh & Lỗi:** Khi chạy cấp bù CVI tuần `2026-12-28`, chỉ cần 3/6 chuyên gia song song chạm 429/timeout thoáng qua là toàn bộ các câu và nhân sự kế tiếp đều trả `0/0 CG`; đồng thời các câu rơi về `status = "pending_review"` bị cờ `--failed-only` bỏ qua.
- **Nguyên nhân gốc rễ:** `CIRCUIT_FAILURE_THRESHOLD = 3` và `CIRCUIT_OPEN_MS = 120_000` trong `src/lib/shopaikey-expert-gateway.ts` quá thấp so với batch 5–6 request song song/câu, làm mở mạch suốt 2 phút; cờ `--failed-only` chỉ xử lý câu `failed`, không chấm lại `pending_review`.
- **Quy tắc phòng ngừa:** Giữ `CIRCUIT_FAILURE_THRESHOLD = 12` và `CIRCUIT_OPEN_MS = 20_000` trong `shopaikey-expert-gateway.ts`; khi bộ đề có câu `pending_review` (0/0 CG hoặc < 6 CG), chạy `audit-surveys-cvi-local.mjs` không kèm `--failed-only` (hoặc cấp bù từ kho đạt 6/6) trước khi chạy `--failed-only`.
- **Phạm vi:** [AI Integration | Competency CVI | Windows Tasks]

---

## 📝 Mẫu Ghi Nhận Bài Học Mới (Template)

```markdown
### [TAG-ID] <Tiêu đề bài học ngắn gọn>
- **Ngày ghi nhận:** YYYY-MM-DD
- **Bối cảnh & Lỗi:** <Mô tả ngắn gọn vấn đề gặp phải>
- **Nguyên nhân gốc rễ:** <Lý do kỹ thuật cốt lõi>
- **Quy tắc phòng ngừa:** <Chỉ dẫn hành động bắt buộc cho các lần sau>
- **Phạm vi:** [Google Sheets | Date & Time | UI Design | Windows Tasks | AI Integration]
```
