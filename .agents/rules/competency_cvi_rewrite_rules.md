---
trigger: always_on
---

# Quy Chuẩn Tự Viết Lại 3 Vòng, Loại Bỏ & Cấp Bù Câu Hỏi CVI Đủ Định Mức

- **Chu trình viết lại tối đa 3 lần (`maxRewriteAttempts = 3`):** Mọi câu hỏi khảo sát bị đánh `cviAudit.status === "failed"` hoặc bị Chuyên gia #6 chặn mức `blocking` (`#6 <= 2`) được tự động viết lại dựa trên **tình huống gốc** (giữ nguyên bối cảnh lõi) kết hợp **góp ý chưa đạt của 6 chuyên gia**, sau đó **chấm mù CVI độc lập lại** qua Hội đồng 6 chuyên gia sau mỗi vòng (lần 1 → lần 2 → lần 3).
- **Tự động LOẠI BỎ sau 3 lần không đạt & vòng lặp CẤP BÙ đến khi đủ định mức (`maxReplenishRounds = 5`):**
  - Nếu đủ 3 vòng viết lại + chấm CVI độc lập lại mà vẫn không đạt (`!isQuestionCviPassed(q)` hoặc vẫn bị `#6` mức `blocking`), hệ thống **tự động loại bỏ hoàn toàn câu hỏi đó** khỏi bộ đề (lưu `scenario` vào danh sách loại trừ chống sinh lặp, **không giữ ở trạng thái chờ duyệt tay tự động**).
  - Tự động tạo câu hỏi mới cấp bù ưu tiên đúng miền năng lực vừa bị loại theo thứ tự: **(1) Ngân hàng chuẩn vị trí chính nguyên bản chưa dùng** (loại trừ biến thể tái chế `[Tình huống nâng cao ...]`) → **(2) AI Tầng 1 Local (`qwen3`) sinh mới hoàn toàn** → **(3) Vay mượn vị trí liên quan trong cùng cụm phòng khám**; riêng câu chiến lược rớt sau 3 lần sửa thì AI sinh câu chiến lược mới thay thế.
  - Mọi câu hỏi cấp bù bắt buộc đi qua **chấm mù CVI 6 chuyên gia độc lập**; nếu câu cấp bù bị rớt CVI thì tiếp tục được **viết lại tối đa 3 lần** theo góp ý 6 chuyên gia, nếu vẫn rớt thì **loại bỏ tiếp và sang đợt cấp bù kế tiếp** (tối đa `maxReplenishRounds = 5` đợt/người để chống lặp vô hạn; dừng sớm ngay nếu cụm AI nội viện offline) cho đến khi đảm bảo **đủ số lượng câu hỏi đạt CVI theo định mức từng nhân sự (25 câu)**.
- **Thao tác chủ động của Quản lý:** Dashboard Quản lý vẫn giữ các nút can thiệp chủ động (**Chấm lại CVI**, **Duyệt**, **Loại bỏ**, **Tinh chỉnh gỡ thiên kiến #6**) qua `POST /api/competency/admin` và `POST /api/competency/pregenerate` khi cần xử lý thủ công hoặc bảo toàn các câu Quản lý đã chủ động duyệt trước đây (`manualDecision: "accepted"`).
- **Phân tầng 2 mức cho Cảnh báo Thiên kiến từ Chuyên gia #6 (`independent_red_team`):**
  - **Mức Nghiêm trọng (`redTeamSeverity = "blocking"` hoặc `#6` chấm `<= 2`):** Bắt buộc đánh `redTeamBlocked: true`, `passed: false`, `status: "failed"`, tự động đi vào vòng viết lại gỡ thiên kiến tối đa 3 vòng; sau 3 vòng không gỡ được sẽ **tự động loại bỏ và cấp bù câu hỏi mới**.
  - **Mức Lưu ý nhẹ (`redTeamSeverity = "advisory"`, `#6` chấm `>= 3` kèm `redTeamFlag`):** Vẫn tính Đạt CVI (`passed: true`) và **không chặn phát hành**; hiển thị nhãn `Đạt (có lưu ý #6)` cùng 2 nút xử lý nhanh trên Dashboard Quản lý (`rewrite_red_team_question` và `acknowledge_red_team_flag`).
  - **Tương thích ngược dữ liệu cũ trên Google Sheets:** Dùng `resolveQuestionRedTeamSeverity()` và `isQuestionExhaustedFailed()` tự nhận diện dữ liệu cũ (gồm cả câu `manualReviewRequired: true` chưa được duyệt `accepted`) để tự động loại bỏ và cấp bù khi chạy lại CVI.
- **Chạy cục bộ dọn câu rớt & cấp bù đủ 100% CVI:** Dùng `node --import ./scripts/register-alias.mjs scripts/audit-surveys-cvi-local.mjs --week=YYYY-MM-DD --failed-only --max-rewrites=3 --max-replenish-rounds=5` (lưu checkpoint Google Sheets sau từng nhân sự, bảo toàn tuyệt đối các bài `in_progress`/`completed`).
