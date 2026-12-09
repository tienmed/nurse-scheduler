---
trigger: always_on
---

# Quy Tắc Hiển Thị Tooltip Giải Thích Từ Viết Tắt (Riêng Dự Án NurseScheduler)

## 1. Nguyên Tắc Bắt Buộc
- **Mọi từ viết tắt** xuất hiện trên giao diện người dùng (UI web/mobile, bảng lịch trực, khảo sát năng lực `/phat-trien`, Dashboard quản lý, tập san điều dưỡng, báo cáo tuần, biểu đồ/nhãn/badge) **bắt buộc phải có Tooltip giải thích rõ nghĩa đầy đủ bằng tiếng Việt** (tránh để người đọc — đặc biệt điều dưỡng mới hoặc thành viên ngoài phòng khám — hiểu nhầm hoặc phải tự đoán nghĩa).
- Đối với **Email HTML** (nơi tooltip tương tác không hoạt động ổn định trên mọi trình duyệt email): lần xuất hiện đầu tiên trong bài/email phải viết đầy đủ kèm viết tắt trong ngoặc, ví dụ: *Phòng Kế hoạch Nghiệp vụ (KHNV)*, *Kiểm soát nhiễm khuẩn (KSNK)*; hoặc dùng thẻ `<abbr title="...">` bổ trợ.

## 2. Yêu Cầu Trải Nghiệm & Kỹ Thuật UI (Desktop + Mobile)
- **Tương thích cả Desktop lẫn Mobile (Touch-first):** Không chỉ dựa vào thuộc tính `title` mặc định của trình duyệt (vốn không hoạt động trên cảm ứng điện thoại). Tooltip cần hỗ trợ:
  - **Desktop:** Hiện khi di chuột (`hover`) hoặc điều hướng bàn phím (`focus-visible`).
  - **Mobile:** Cho phép chạm nhẹ (`tap/click`) để bật/tắt popover/tooltip gọn gàng, không tràn màn hình (`max-w-[260px]`, tự căn chỉnh không bị cắt bởi `overflow-hidden`).
- **Ngữ nghĩa & Khả năng tiếp cận (Accessibility):** Dùng `<abbr>` / `aria-label` hoặc `role="tooltip"` với gạch chân chấm mảnh tinh tế (`underline decoration-dotted underline-offset-2 cursor-help`) đồng bộ bảng màu Teal (`#14b8a6` / `#0d9488`) của NurseFlow.
- **Từ điển chuẩn tập trung:** Khi triển khai/mở rộng UI, gom các từ viết tắt dùng chung vào một từ điển chuẩn (ví dụ `src/lib/acronym-glossary.ts`) kết hợp component tái sử dụng (ví dụ `<AcronymTooltip />`) để tránh giải thích lệch nghĩa giữa các màn hình.

## 3. Các Nhóm Từ Viết Tắt Cần Giải Thích Rõ Nghĩa Trong Dự Án
- **Chuyên môn & Vị trí phòng khám:** `KHNV` (Phòng Kế hoạch Nghiệp vụ), `KSK` (Khám sức khỏe định kỳ), `CLS` (Cận lâm sàng), `RHM` (Răng Hàm Mặt), `TMH` (Tai Mũi Họng), `YHCT` (Y học cổ truyền), `CTCH` (Chấn thương chỉnh hình), `ECG` (Điện tâm đồ), `CSKH` (Chăm sóc khách hàng), `PK` (Phòng khám), `OT` (Làm thêm giờ / Trực tăng cường).
- **Pháp lý, Bảo hiểm & Hệ thống:** `BHYT` (Bảo hiểm y tế), `BHXH` (Bảo hiểm xã hội), `HIS` (Hệ thống thông tin quản lý bệnh viện/phòng khám), `EMR` (Hồ sơ bệnh án điện tử), `GPHN` (Giấy phép hành nghề), `CME` (Cập nhật kiến thức y khoa liên tục), `SYT` (Sở Y tế), `QLCL` (Quản lý chất lượng), `KSNK` (Kiểm soát nhiễm khuẩn).
- **Khung Năng lực, Giao tiếp & Y học Chứng cứ:** `CBE` (Đào tạo dựa trên năng lực), `SJT` (Trắc nghiệm xử lý tình huống), `EBN` (Điều dưỡng dựa trên chứng cứ), `I-CVI` (Chỉ số giá trị nội dung theo từng câu hỏi), `IPSG` (6 Mục tiêu An toàn Người bệnh Quốc tế), `SBAR` (Tình huống – Bối cảnh – Đánh giá – Đề xuất), `AIDET` (Chào hỏi – Giới thiệu – Thời gian – Giải thích – Cảm ơn), `HEART` (Lắng nghe – Đồng cảm – Xin lỗi – Giải quyết – Cảm ơn), `PDCA` (Lập kế hoạch – Thực hiện – Kiểm tra – Cải tiến), `ICN` (Hội đồng Điều dưỡng Quốc tế), `PWA` (Ứng dụng web cài trên điện thoại).
