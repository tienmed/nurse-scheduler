---
trigger: always_on
---

# Quy Chuẩn Tự Viết Lại Câu Hỏi CVI 3 Vòng & Quyết Định Thủ Công

- **Chu trình viết lại tối đa 3 lần (`maxRewriteAttempts = 3`):** Mọi câu hỏi khảo sát bị đánh `cviAudit.status === "failed"` được tự động viết lại dựa trên **tình huống gốc** (giữ nguyên bối cảnh lõi) kết hợp **góp ý chưa đạt của 6 chuyên gia** (`score <= 2` và cờ Red-Team #6), sau đó **chấm mù CVI độc lập lại** qua Hội đồng 6 chuyên gia sau mỗi vòng (tối đa lần 1 → lần 2 → lần 3).
- **Ghi nhận chờ quyết định thủ công sau 3 lần không qua:** Nếu đủ 3 vòng viết lại + chấm CVI độc lập lại mà vẫn không đạt (`passed !== true`), bắt buộc lưu `manualReviewRequired: true`, `manualDecision: "pending"`, `rewriteCount: 3` và tóm tắt góp ý chuyên gia (`rewrittenFromNotes`) lên Google Sheets (bảo toàn qua `serializeSurveyQuestionsPayload`, không để nhánh vay mượn đẩy mất).
- **Quyết định thủ công của Quản lý:** Qua `POST /api/competency/admin` (`accept_failed_cvi_question` / `reject_failed_cvi_question`) và Dashboard Quản lý để chấp nhận giữ lại (`manualDecision: "accepted"`, tính vào `passedCount` & `manualAcceptedCount`) hoặc loại bỏ câu hỏi khỏi bộ đề.
- **Phân tầng 2 mức cho Cảnh báo Thiên kiến từ Chuyên gia #6 (`independent_red_team`):**
  - **Mức Nghiêm trọng (`redTeamSeverity = "blocking"` hoặc `#6` chấm `<= 2`):** Bắt buộc đánh `redTeamBlocked: true`, `passed: false`, `status: "failed"` (dù 5 chuyên gia Pha 1 đều đạt `I-CVI = 0.83`), tự động đi vào vòng viết lại gỡ thiên kiến (tối đa 3 vòng, giữ nguyên tình huống gốc); sau 3 vòng không gỡ được sẽ chuyển chờ Quản lý quyết định thủ công (**Tinh chỉnh gỡ thiên kiến (#6)** / **Duyệt giữ lại** / **Loại bỏ**).
  - **Mức Lưu ý nhẹ (`redTeamSeverity = "advisory"`, `#6` chấm `>= 3` kèm `redTeamFlag`):** Vẫn tính Đạt CVI (`passed: true`) và **không chặn phát hành**; hiển thị nhãn `Đạt (có lưu ý #6)` cùng 2 nút xử lý nhanh trên Dashboard Quản lý (`rewrite_red_team_question` — Tinh chỉnh theo #6 + chấm lại 6 CG, và `acknowledge_red_team_flag` — Chấp nhận giữ nguyên, lưu `redTeamResolution: "acknowledged"`).
  - **Tương thích ngược dữ liệu cũ trên Google Sheets:** Dùng `resolveQuestionRedTeamSeverity()` tự suy ra mức `blocking` (`#6 <= 2`) hoặc `advisory` (`#6 >= 3` kèm `redTeamFlag`) khi trường `redTeamSeverity` chưa tồn tại, và bảo toàn đầy đủ qua cả 3 mức nén của `serializeSurveyQuestionsPayload`.
- **Chạy cục bộ chế độ chỉ xử lý câu chưa đạt:** Dùng `node --import ./scripts/register-alias.mjs scripts/audit-surveys-cvi-local.mjs --week=YYYY-MM-DD --failed-only --max-rewrites=3` (lưu checkpoint Google Sheets sau từng nhân sự, tự động xử lý cả câu bị #6 chặn `blocking`, bỏ qua các câu đã đạt hoặc đã ghi nhận chờ duyệt tay đủ 3 lần).
