---
trigger: always_on
---

# Quy Chuẩn Tự Viết Lại Câu Hỏi CVI 3 Vòng & Quyết Định Thủ Công

- **Chu trình viết lại tối đa 3 lần (`maxRewriteAttempts = 3`):** Mọi câu hỏi khảo sát bị đánh `cviAudit.status === "failed"` được tự động viết lại dựa trên **tình huống gốc** (giữ nguyên bối cảnh lõi) kết hợp **góp ý chưa đạt của 6 chuyên gia** (`score <= 2` và cờ Red-Team #6), sau đó **chấm mù CVI độc lập lại** qua Hội đồng 6 chuyên gia sau mỗi vòng (tối đa lần 1 → lần 2 → lần 3).
- **Ghi nhận chờ quyết định thủ công sau 3 lần không qua:** Nếu đủ 3 vòng viết lại + chấm CVI độc lập lại mà vẫn không đạt (`passed !== true`), bắt buộc lưu `manualReviewRequired: true`, `manualDecision: "pending"`, `rewriteCount: 3` và tóm tắt góp ý chuyên gia (`rewrittenFromNotes`) lên Google Sheets (bảo toàn qua `serializeSurveyQuestionsPayload`, không để nhánh vay mượn đẩy mất).
- **Quyết định thủ công của Quản lý:** Qua `POST /api/competency/admin` (`accept_failed_cvi_question` / `reject_failed_cvi_question`) và Dashboard Quản lý để chấp nhận giữ lại (`manualDecision: "accepted"`, tính vào `passedCount` & `manualAcceptedCount`) hoặc loại bỏ câu hỏi khỏi bộ đề.
- **Chạy cục bộ chế độ chỉ xử lý câu chưa đạt:** Dùng `node --import ./scripts/register-alias.mjs scripts/audit-surveys-cvi-local.mjs --week=YYYY-MM-DD --failed-only --max-rewrites=3` (lưu checkpoint Google Sheets sau từng nhân sự, tự động bỏ qua các câu đã đạt hoặc đã ghi nhận chờ duyệt tay đủ 3 lần).
