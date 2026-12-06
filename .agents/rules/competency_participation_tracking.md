# Quy Tắc Theo Dõi Tiến Độ Tham Gia Đánh Giá Năng Lực

1. **Đủ 4 trạng thái tham gia tuần hiện tại:** Mọi API và giao diện quản lý năng lực của Chủ dự án (`/api/competency/admin`, `ManagerCompetencyDashboard`) bắt buộc phân tách rõ 4 trạng thái qua `src/lib/competency-participation.ts`:
   - `completed`: Đã hoàn tất tuần hiện tại (`summary` tuần hiện tại hoặc `status === "completed"`).
   - `in_progress`: Đang làm dở (`answeredCount > 0` tính theo `questionIndex` duy nhất hoặc `status === "in_progress"`).
   - `not_started`: Đã có `currentSurvey` tuần hiện tại nhưng `0` câu trả lời (`lastActivityAt = null`).
   - `no_survey`: Chưa sinh bộ câu hỏi tuần hiện tại.
2. **Phạm vi & hiển thị:** Tính đủ cả điều dưỡng nội bộ lẫn thành viên ngoài PK bật kênh `competency`; hiển thị bộ lọc trạng thái, tiến độ `số câu / tổng câu (%)`, số kỳ làm dở lịch sử và giờ tương tác gần nhất theo chuẩn VN `dd/mm/yyyy, hh:mm:ss`.
3. **Bảo toàn dữ liệu & môi trường:** Không đổi `SHEET_HEADERS`; khi chạy `graphify` trên Windows, ưu tiên `"$env:USERPROFILE\.local\bin\graphify.exe"` với `$env:GRAPHIFY_BACKEND='none'`.
