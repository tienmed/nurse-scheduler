---
trigger: always_on
---

# Quy Tắc Hiển Thị Tooltip Giải Thích Từ Viết Tắt (Riêng Dự Án NurseScheduler)

## 1. Phạm Vi & Nguyên Tắc Áp Dụng
- **Phạm vi giới hạn:** Chỉ áp dụng trên **Khảo sát Năng lực** (`/phat-trien` — `mobile-survey-runner.tsx`) và **Tập san Điều dưỡng** (`issue-detail-viewer.tsx` và Email HTML trong `magazine-template.ts`). Không gắn tràn lan sang bảng lịch trực hay các màn hình hành chính khác để giữ giao diện gọn gàng.
- **Trọng tâm — Chủ yếu các từ viết tắt / thuật ngữ nước ngoài:** Tập trung giải thích rõ nghĩa tiếng Việt cho các từ viết tắt tiếng Anh/quốc tế dễ gây bỡ ngỡ cho điều dưỡng ngoại trú (như `HIS`, `EMR`, `ECG`, `CME`, `CBE`, `SJT`, `EBN`, `I-CVI`, `IPSG`, `JCI`, `SBAR`, `AIDET`, `HEART`, `PDCA`, `ICN`, `WHO`, `NLN`, `TeamSTEPPS`, `Teach-Back`, `Preceptor`, `Mentorship`, `Triage`, `MCQ`, `SOP`, `PWA`, `5S`, `AI`, `DOI`).
- **Nguồn chuẩn duy nhất:** Quản lý tập trung tại `src/lib/acronym-glossary.ts` và hiển thị qua component tái sử dụng `src/components/ui/acronym-text.tsx` (`<AcronymText />`) cho Web/Mobile và hàm `annotateAcronymsHtml()` (`<abbr title="...">`) cho Email HTML Tập san.

## 2. Yêu Cầu Trải Nghiệm & Kỹ Thuật UI (Desktop + Mobile)
- **Tương thích cả Desktop lẫn Mobile (Touch-first):**
  - **Desktop:** Hiện tooltip khi di chuột (`hover`) hoặc điều hướng bàn phím (`focus-visible`).
  - **Mobile:** Chạm nhẹ (`tap`) vào từ viết tắt để bật/tắt tooltip gọn gàng (`max-w-[270px]`, không tràn màn hình, không bị cắt bởi `overflow-hidden`).
- **An toàn khi lồng trong nút lựa chọn khảo sát:** Dùng `<span role="button">` kèm `e.stopPropagation()` (tuyệt đối không lồng `<button>` trong `<button>`) để khi điều dưỡng chạm xem nghĩa từ viết tắt trong phương án trả lời sẽ không vô tình chọn nhầm đáp án.
- **Thẩm mỹ đồng bộ NurseFlow:** Gạch chân chấm mảnh tinh tế (`underline decoration-dotted underline-offset-2 cursor-help`) theo tông Teal (`#0d9488`), không làm rối mạch đọc.
