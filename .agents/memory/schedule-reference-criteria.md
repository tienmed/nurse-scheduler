# Tiêu Chí Tham Chiếu Phân Lịch Tuần (2 Lớp: Cấp Trên vs Tư Duy Nhân Sự Nghĩa)

> **Mục đích:** Làm chuẩn tham chiếu cho tính năng gợi ý phân lịch tuần (`src/lib/schedule.ts`) và phân tích bảng lịch thực tế hằng tuần.
> **Nguyên tắc cốt lõi:** Giữ nguyên **định hướng bố trí mới từ Cấp trên** làm chuẩn đích trong thuật toán `buildSmartWeeklyAssignments` / `suggestStaffForSlot` (tuyệt đối không hạ cấp code về thói quen cũ); đồng thời theo dõi song song **tư duy thực tế của nhân sự Nghĩa** (phụ trách lập lịch tuần) để đo độ chuyển dịch (alignment) và phát hiện điểm còn sức ỳ cũ qua từng tuần.

---

## 1. Ma Trận Đối Chiếu 2 Lớp (Mốc Cập Nhật: Tuần 14/12 – 18/12/2026)

| # | Hạng mục | Chuẩn bố trí mới từ Cấp trên (Mục tiêu trong `src/lib/schedule.ts`) | Tư duy / thói quen cũ của Nghĩa (Thực tế tuần 14/12) | Trạng thái chuyển dịch |
| --- | --- | --- | --- | --- |
| 1 | **Hồ sơ KSK (`position-nhap-lieu-ksk`)** | **Không gợi ý / không bố trí nhân sự** làm Hồ sơ KSK (cả `buildSmartWeeklyAssignments`, `suggestStaffForSlot` lẫn AI điều chỉnh lịch) | Đã gỡ sạch **0/8 ca** (3 tuần liên tiếp không xếp ai vào KSK) | **Đã đạt chuẩn mới (đã khóa trong code)** |
| 2 | **Quân số Tiếp nhận** | Đúng **2 người/ca** (không dư 3 người khi phòng khám thiếu nhân sự) | Đúng **2 người/ca** suốt **10/10 ca** (tuần 07/12 dư 3 người ở 6 ca T3–T5) | **Đã đạt chuẩn mới** |
| 3 | **Vai trò ĐD Lyna** | Rút khỏi Tiếp nhận sang lâm sàng (`Ngoại/Sản/Nội/BSGĐ/SH`), chỉ trám Tiếp nhận khi Phúc Anh vắng (không xếp chung Tiếp nhận với Phúc Anh) | T2 trám Tiếp nhận cả ngày thay Phúc Anh nghỉ phép; T3–T6 sang ghép cặp cùng ĐD Vĩnh ở cụm **Ngoại + Sản** | **Đã đạt chuẩn mới** |
| 4 | **Ngọc Hạnh & Chuyền tại Tiếp nhận** | **Phúc Anh + Ngọc Hạnh** toàn thời gian Tiếp nhận (cả Sáng & Chiều) | Vẫn giữ nhịp cũ: **Chuyền** Sáng Tiếp nhận (Chiều Mắt + Nội Tim Mạch); **Ngọc Hạnh** Sáng `ECG + BSGĐ` (kiêm Cấp cứu khi cần) và chỉ Chiều mới ra Tiếp nhận | **Còn tư duy cũ (cần theo dõi)** |
| 5 | **Cấp cứu & ECG — ĐD Thịnh** | ĐD Thịnh giữ trục chính **Cấp cứu + ECG** (khu lâm sàng Tầng trệt) | Thịnh giữ Cấp cứu (**8/10 ca**), nhưng **ECG** vẫn giao theo nhịp cũ (**Hạnh** Sáng / **Thủy** Chiều); cả 5 buổi chiều Thịnh chỉ giữ 1 vị trí Cấp cứu theo quán tính cũ (trước đây làm KSK chiều) | **Chuyển dịch một phần** |
| 6 | **Mặt bằng 2 tầng & Đo sinh hiệu** | Hạn chế chạy 2 tầng trong 1 ca; ưu tiên Đo sinh hiệu ổn định (không gián đoạn, ghép sát cụm Cấp cứu – Đo SH hoặc bố trí chuyên trách) | Xếp theo "người quen phòng" nên **Hoa** vẫn chạy 2 tầng ở 3 ca (`Sáng T2`, `Chiều T3`: Nội 2 + D.Ứ/MD; `Chiều T4`: Nội 2 + Chuyên Gia); **Đo sinh hiệu** xếp sau cùng (**7/10 ca kiêm phòng khám**, gồm Sản + Đo SH sáng T2, Nội 2 + Đo SH chiều T5) | **Còn tư duy cũ (cần theo dõi)** |

---

## 2. Mô Hình Tư Duy 4 Tầng Của Nhân Sự Nghĩa (Để Theo Dõi & Tham Chiếu)

1. **Khóa khung sở trường (Anchor-First):** Khóa cố định ~50% bảng lịch cho các cụm quen việc (`Nhiên`: Da liễu + CSD; `Điệp`: TMH + TL-TT; `Nhân`: YHCT + Thanh trùng; `Thảo`: Siêu âm; `Nga`: CXK + Nội 1; `Vĩnh`: Ngoại + Sản).
2. **Thế vai theo phạm vi nghỉ:**
   - Nghỉ dài ngày cả cụm (`Nga` T2–T5) → giao trọn gói 1-đổi-1 cho **Ái Liên** (`CXK + Nội 1`), trả ngay khi Nga quay lại (T6).
   - Nghỉ ngắn 1 ngày ở Lầu 2 (`Điệp` T2) → san tải nội bộ Lầu 2 (`Thủy` sáng; `Nhiên` + `Chuyền` chiều), không kéo Tầng trệt lên.
   - Nghỉ chốt Tiếp nhận → chuyển dịch dây chuyền 2 bước (chiều T6 Hạnh nghỉ ốm: `Nga` về CXK → `Liên` qua Nội 2 → `Hoa` ra Tiếp nhận).
3. **Điền Đo sinh hiệu sau cùng (Residual Fill):** Sau khi lấp kín các phòng khám có bác sĩ, mới xoay vòng nhóm cơ động (`Vĩnh, Hoa, Thịnh, Thủy, Liên`) vào Đo sinh hiệu.
4. **Độ nhạy cao với chỉ đạo rõ ràng, nhưng có sức ỳ ở phần không nhắc lại:** Các yêu cầu được chốt rõ (gỡ KSK, Tiếp nhận 2 người, rút Lyna sang lâm sàng) được sửa 100% ngay tuần kế tiếp; các chuyển dịch sâu hơn về cơ cấu ca Sáng/Chiều (`Ngọc Hạnh` toàn thời gian Tiếp nhận, `Thịnh` nhận `ECG` và tải buổi chiều) vẫn giữ theo nếp cũ nếu chưa có nhắc nhở cụ thể.

---

## 3. Nhật Ký Theo Dõi Tiến Độ Chuyển Dịch Qua Các Tuần

- **Tuần 30/11 – 04/12/2026:** Còn KSK buổi chiều cho Thịnh; Tiếp nhận 3 người/ca; giữ nhịp cũ Hạnh (Sáng ECG+BSGĐ / Chiều Tiếp nhận).
- **Tuần 07/12 – 11/12/2026:** Vẫn còn KSK buổi chiều cho Thịnh (5 ca); Tiếp nhận dư 3 người/ca ở 6 ca T3–T5; Hoa chạy 2 tầng (Sáng T2, cả ngày T3); Đo sinh hiệu kiêm nặng 6/10 ca.
- **Tuần 14/12 – 18/12/2026:**
  - **Đạt mới (3/6):** Gỡ sạch KSK cho Thịnh; Tiếp nhận chuẩn 2 người/ca (10/10 ca); rút Lyna sang ghép cặp Ngoại + Sản (T3–T6); 0 lỗi trùng lịch nghỉ phép/ốm.
  - **Còn sức ỳ cũ (3/6):** Hạnh/Chuyền vẫn chia Sáng–Chiều Tiếp nhận & ECG/BSGĐ; Thịnh chưa nhận ECG và còn trống tải 5 buổi chiều; Hoa vẫn chạy 2 tầng ở 3 ca (`Sáng T2`, `Chiều T3`, `Chiều T4`) và Đo sinh hiệu vẫn kiêm 7/10 ca.
- **Tuần 21/12 – 25/12/2026 (Sáng T5 Hội nghị VC-NLĐ cuối năm ở Tân Nhựt: Nghĩa, Phúc Anh, Vĩnh, Chuyền, Thiên Trang):**
  - **Giữ vững chuẩn mới (3/6):** Gỡ sạch KSK cho Thịnh (0/10 ca); Tiếp nhận chuẩn 2 người/ca (10/10 ca); Lyna làm lâm sàng Ngoại + Sản (8/10 ca) và chỉ trám Tiếp nhận đúng 2 ca khi Phúc Anh vắng (`Chiều T3` phép, `Sáng T5` Hội nghị Tân Nhựt); 0 lỗi trùng phép & 0 lỗi trùng lịch Hội nghị sáng T5.
  - **Tiến bộ rõ (2/6):** Hoa giảm chạy 2 tầng từ 3 ca xuống **1 ca duy nhất** (`Sáng T5`: Đo SH + D.Ứ/MD do thiếu 4 người lâm sàng); Đo sinh hiệu tăng lên **5/10 ca chuyên trách** (giảm kiêm từ 7/10 xuống 5/10); Thịnh đã gánh `Cấp cứu + ECG + BSGĐ` ở 3 ca thiếu người (`Chiều T3`, `Sáng/Chiều T5`).
  - **Còn sức ỳ cũ (1–2/6):** Hạnh/Chuyền vẫn chia Sáng–Chiều Tiếp nhận & ECG/BSGĐ; 4 buổi sáng (`T2, T3, T4, T6`) Thịnh vẫn chỉ giữ 1 vị trí (`Nội TK` hoặc `Đo SH`) còn Hạnh gánh 3 chốt; 3 buổi chiều (`T2, T4, T6`) Thịnh vẫn chỉ giữ `Cấp cứu`.
- **Tuần 28/12 – 31/12/2026 (Thứ 6 01/01/2027 nghỉ lễ; quân số căng kỷ lục: nghỉ 2 người T2 → 3 người T3 → 4 người T4 → 5 người T5 chỉ còn 9/14 người):**
  - **Giữ vững chuẩn mới (2/6):** Gỡ sạch KSK cho Thịnh (`0/8 ca`); Tiếp nhận chuẩn đúng 2 người/ca (`8/8 ca`); 0 lỗi trùng lịch nghỉ phép/ốm (`0/164 ca`); san tải Lầu 2 nội bộ gọn gàng khi Chuyền nghỉ cả tuần (`Nhiên` nhận Mắt, `Điệp` nhận Nội Tim Mạch chiều).
  - **Chuyển dịch rõ rệt (2/6):** Lần đầu tiên xếp **Phúc Anh + Ngọc Hạnh toàn thời gian Tiếp nhận cả ngày** ở T4–T5 (`Hạnh` trực Tiếp nhận `6/8 ca`); **ĐD Thịnh** giữ trục **Cấp cứu `8/8 ca` (100%)** (chấm dứt giao Cấp cứu sáng cho Hạnh), nhận thêm `ECG + BSGĐ` sáng T4–T5 và chỉ còn đúng `1/4` buổi chiều (Chiều T2) giữ 1 vị trí.
  - **Áp lực thiếu người / điểm cần lưu ý (2/6):** Lyna có `1/6 ca` ngoại lệ trám Tiếp nhận chung với Phúc Anh (`Sáng T3` do thiếu Chuyền + Thủy và Hạnh vẫn giữ Sáng ECG+BSGĐ); chạy 2 tầng tăng lên **5 lượt người-ca** do thiếu 3–5 người (`Hoa` 4 ca: Chiều T3, Sáng/Chiều T4, Sáng T5; `Nhân` 1 ca: Sáng T5 kiêm YHCT-TT + Đo SH); Đo sinh hiệu chuyên trách `3/8 ca`, kiêm nhiệm `5/8 ca` (điểm sáng: Chiều T4–T5 ghép `Thịnh` Cấp cứu + Đo SH cùng cụm Tầng trệt).

---

## 4. Quy Tắc Sử Dụng Cho Các Phiên Phân Tích & Gợi Ý Lịch Tuần Sau

1. **Khi phân tích ảnh lịch tuần mới của Nghĩa:** Bắt buộc đối chiếu theo 6 hạng mục trong Bảng 1, đánh dấu rõ hạng mục nào **đã chuyển dịch thêm** sang bố trí mới của cấp trên, hạng mục nào **còn giữ tư duy cũ**, và cập nhật thêm 1 dòng vào Mục 3.
2. **Khi chỉnh sửa/nâng cấp thuật toán `src/lib/schedule.ts`:** Luôn giữ **bố trí mới từ Cấp trên** làm chuẩn gợi ý chính; chỉ cập nhật luật trong `schedule.ts` khi có chỉ đạo thay đổi chính thức mới từ Cấp trên.
