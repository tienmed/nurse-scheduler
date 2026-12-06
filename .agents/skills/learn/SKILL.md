---
name: learn
description: >-
  Tự động đúc kết kinh nghiệm, bài học, sửa lỗi và quy tắc ứng xử sau mỗi phiên làm việc.
  Tối ưu hóa đặc biệt cho môi trường đa máy (multi-machine) dùng chung dự án trên OneDrive
  bằng cách lưu trữ tri thức trực tiếp vào `.agents/rules/` và `.agents/skills/` của dự án,
  giúp mọi máy tính local khác tự động kế thừa tức thì thông qua Hierarchical Discovery.
---

# /learn: Kỹ Năng Đúc Kết Tri Thức & Quy Tắc Đa Máy Trên OneDrive

Skill này cung cấp quy trình chuẩn hóa để ghi nhớ, đúc kết và chuyển giao các quy tắc (rules), kỹ năng (skills) và phản xạ hành vi của AI cho toàn bộ đội ngũ hoặc cho chính bạn khi làm việc luân phiên trên nhiều máy tính local khác nhau (Laptop, Desktop công ty, PC ở nhà...) thông qua thư mục chia sẻ **OneDrive**.

---

## 1. Vấn Đề Lớn Khi Dùng /learn Mặc Định Giữa Nhiều Máy Tính

- **Cấu hình toàn cục (Global) bị cô lập**: Khi bạn chạy `/learn` theo cách thông thường, dữ liệu thường được lưu vào `~/.gemini/config/rules/` của máy tính hiện tại (`C:\Users\<UserA>\...`). Khi bạn chuyển sang Máy B (`C:\Users\<UserB>\...`), Máy B hoàn toàn **không có** những bài học này.
- **Lỗi đường dẫn tuyệt đối (Hardcoded Path)**: Quy tắc ghi cứng đường dẫn dạng `C:\Users\Thinkpad X280\...` sẽ lập tức gây lỗi khi sang máy khác có username khác.
- **Giải pháp chuẩn hóa**:
  1. Mọi tri thức sinh ra từ `/learn` khi đang mở dự án **phải được ghi vào thư mục dự án**: `.agents/rules/` và `.agents/skills/`.
  2. OneDrive tự động đồng bộ thư mục `.agents/` sang tất cả các máy khác.
  3. Khi Antigravity trên Máy B mở dự án, cơ chế **Hierarchical Project Discovery** tự động nạp 100% các rules và skills này mà không cần cấu hình thủ công!

---

## 2. Quy Trình Thực Hiện /learn

Mỗi khi người dùng gõ `/learn` hoặc khi hoàn tất tác vụ chuẩn bị đóng task:

```mermaid
flowchart TD
    A["Bắt đầu /learn"] --> B["1. Phân tích ngữ cảnh gần nhất<br/>(Lỗi, sửa đổi, yêu cầu bổ sung)"]
    B --> C{"Có tri thức tái sử dụng không?"}
    C -- Không --> Z["Thông báo không cần cập nhật & Dừng"]
    C -- Có --> D["2. Phân loại đối tượng:<br/>Rule (Quy tắc) hay Skill (Kỹ năng)"]
    D --> E["3. Xác định phạm vi lưu trữ:<br/>Dự án (.agents/) hay Toàn cục (Global)"]
    E --> F["4. Tạo learning_proposal.md<br/>(Chờ người dùng duyệt)"]
    F --> G{"Người dùng đồng ý?"}
    G -- Không --> H["Điều chỉnh theo phản hồi"]
    H --> F
    G -- Có --> I["5. Áp dụng ghi file vào .agents/rules hoặc .agents/skills"]
    I --> K["OneDrive tự động đồng bộ sang các máy local khác!"]
```

### Bước 1: Phân Tích Dữ Liệu Học Tập
- Xem xét các chỉ thị gần nhất của người dùng, đặc biệt là các can thiệp: *"không được làm thế này"*, *"phải làm theo cách này"*, *"chạy lệnh này mới đúng"*, *"lần sau nhớ..."*.
- Tìm ra nguyên nhân gốc rễ (Root Cause) và giải pháp tối ưu thay vì chỉ xử lý phần ngọn.

### Bước 2: Phân Loại Rule vs. Skill
- **Rule (`.agents/rules/*.md`)**: Áp dụng khi đó là **quy tắc ứng xử bất biến, tiêu chuẩn định dạng, ràng buộc bảo mật, giới hạn công nghệ** cần tuân thủ tự động trong mọi câu trả lời.
  - Ví dụ: *"Mọi chi phí phải dùng 100% VNĐ"*, *"Luôn kiểm tra env trước khi build"*, *"Không dùng thư viện X"*.
- **Skill (`.agents/skills/<tên>/SKILL.md`)**: Áp dụng khi đó là **quy trình thực thi nhiều bước, chuỗi câu lệnh phức tạp, runbook xử lý sự cố**.
  - Ví dụ: *"Quy trình deploy staging"*, *"Cách cấp ẩm thư mục OneDrive"*, *"Bộ checklist nghiệm thu"*.

### Bước 3: Xác Định Vị Trí Lưu Trữ Đa Máy
- **Khuyến nghị số 1 (Dự án OneDrive)**: Luôn lưu vào `<ProjectRoot>/.agents/rules/` hoặc `<ProjectRoot>/.agents/skills/`.
  - Tuyệt đối dùng đường dẫn tương đối hoặc biến môi trường `$env:USERPROFILE`, không ghi cứng tên tài khoản Windows.
- **Nếu là quy tắc cá nhân toàn cục**: Lưu vào `~/.gemini/config/rules/` nhưng phải thông báo rõ quy tắc này chỉ có hiệu lực trên máy hiện tại.

### Bước 4: Tạo Bản Đề Xuất (Learning Proposal)
Tạo artifact `learning_proposal.md` với metadata `request_feedback: true`:
- Nêu rõ lý do (Why), phân loại (Rule/Skill), phạm vi (Dự án OneDrive hay Global).
- Trình bày chính xác nội dung dự kiến thêm mới hoặc chỉnh sửa (Diff/Full text).
- Đợi người dùng bấm xác nhận hoặc phản hồi.

### Bước 5: Thực Thi Ghi File
Sau khi người dùng đồng ý:
- Ghi file vào đúng vị trí `.agents/rules/` hoặc `.agents/skills/`.
- Nếu file mới nằm trong dự án OneDrive, kiểm tra đảm bảo file được ghi nhận thành công và sẵn sàng để OneDrive đồng bộ.

---

## 3. Tích Hợp Vào Dự Án Khác

Để dự án bất kỳ trên OneDrive luôn có sẵn skill `/learn`:
```powershell
powershell -ExecutionPolicy Bypass -File "$env:USERPROFILE\.gemini\config\skills\learn\scripts\install-to-project.ps1" -TargetProject "."
```
Sau khi chạy, thư mục `.agents/skills/learn` sẽ xuất hiện trong dự án và đồng bộ sang mọi máy local khác.
