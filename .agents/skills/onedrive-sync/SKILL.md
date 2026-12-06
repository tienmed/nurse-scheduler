---
name: onedrive-sync
description: >-
  Quản lý, kiểm tra và tối ưu hóa hoạt động đồng bộ OneDrive khi mở dự án phần mềm
  nằm trên thư mục OneDrive trên các máy tính local khác nhau. Tự động phát hiện lỗi
  Files On-Demand (cloud-only), cấp ẩm (hydration/pinning) chống lỗi 0x8007016A, rà soát
  xung đột file giữa các máy (conflict files), dọn dẹp lock files .git/index.lock và cách
  ly thư mục nặng (node_modules, .venv) để đảm bảo an toàn dự án.
---

# OneDrive Project Sync: Kỹ Năng Đồng Bộ & Quản Lý Dự Án Trên Nhiều Máy Local

Khi phát triển phần mềm và lưu trữ thư mục dự án trong **OneDrive** để làm việc luân phiên giữa nhiều máy tính (ví dụ: máy tính bàn cơ quan, laptop cá nhân, máy ở nhà), bạn sẽ thường xuyên đối mặt với các vấn đề đặc thù:
1. **Lỗi Files On-Demand / Chưa cấp ẩm (0x8007016A)**: Các file ở trạng thái "Cloud-only" (chỉ lưu trên đám mây) khiến trình biên dịch (compiler), linter, runtime hoặc Antigravity đọc file bị timeout hoặc báo lỗi `The cloud file provider is not running`.
2. **Xung đột phiên bản (Conflict Files)**: Hai máy cùng chỉnh sửa hoặc OneDrive đồng bộ trễ tạo ra các file rác như `main-DESKTOP-XYZ.py`, `package - Copy.json`.
3. **Kẹt khóa Git (.git/index.lock)**: OneDrive đồng bộ cả file lock nội bộ của Git khiến `git commit` hay `git status` bị treo hoặc báo hỏng index.
4. **Nghẽn mạng vì thư mục nặng**: Thư mục `node_modules/`, `.venv/`, `target/` chứa hàng chục ngàn file nhỏ bị đồng bộ liên tục, làm nghẽn OneDrive và gây xung đột binary giữa các kiến trúc máy khác nhau.

Skill này cung cấp quy trình chuẩn hóa, bộ script tự động hóa và cơ chế phân phối để mọi máy local khi mở dự án đều vận hành ổn định, trơn tru.

---

## 1. Cơ Chế Áp Dụng Tự Động Lên Các Máy Local Khác

Để một dự án trên OneDrive có thể tự động áp dụng skill này trên bất kỳ máy tính local nào khác:

### Cách 1: Tích hợp trực tiếp vào dự án (Khuyến nghị số 1)
Chạy lệnh sau tại thư mục dự án để nhúng skill vào `.agents/skills/onedrive-sync`:
```powershell
powershell -ExecutionPolicy Bypass -File "$env:USERPROFILE\.gemini\config\skills\onedrive-sync\scripts\install-to-project.ps1" -TargetProject "."
```
> **Cơ chế hoạt động**: Khi thư mục `.agents/skills/onedrive-sync` được OneDrive đồng bộ sang Máy B, Máy C... mỗi khi Antigravity mở dự án trên các máy đó, hệ thống **Hierarchical Project Discovery** của Antigravity sẽ tự động nhận diện và nạp skill này ngay lập tức mà bạn không cần phải cấu hình hay cài đặt gì thêm trên máy mới!

### Cách 2: Cài đặt toàn cục (Global) trên máy mới
Trên bất kỳ máy local nào đã có Antigravity, bạn chỉ cần mở PowerShell và chạy script cài đặt:
```powershell
powershell -ExecutionPolicy Bypass -File "<đường-dẫn-dự-án>\.agents\skills\onedrive-sync\scripts\install-global.ps1"
```
Thao tác này sẽ sao chép skill vào `~/.gemini/config/skills/onedrive-sync` của máy đó.

---

## 2. Quy Trình 5 Bước Khi Mở Dự Án Nằm Trên OneDrive

Mỗi khi agent hoặc lập trình viên mở một dự án nằm trong OneDrive, hãy kích hoạt hoặc thực hiện tuần tự 5 bước sau:

```mermaid
flowchart TD
    A["Mở Dự Án"] --> B{"Nằm trong OneDrive?"}
    B -- Không --> Z["Hoạt động bình thường"]
    B -- Có --> C["Bước 1: Chẩn đoán nhanh<br/>check-onedrive-project.ps1"]
    C --> D{"Có file Cloud-only?"}
    D -- Có --> E["Bước 2: Cấp ẩm (Hydrate)<br/>hydrate-project.ps1"]
    D -- Không --> F{"Có file Conflict?"}
    E --> F
    F -- Có --> G["Bước 3: Giải quyết Conflict<br/>resolve-conflicts.ps1"]
    F -- Không --> H{"Git bị kẹt lock?"}
    G --> H
    H -- Có --> I["Bước 4: Dọn .git/*.lock"]
    H -- Không --> K["Bước 5: Kiểm tra Thư mục Nặng<br/>node_modules / .venv"]
    I --> K
    K --> OK["Dự án An toàn & Sẵn sàng code/build!"]
```

---

### Bước 1: Chẩn đoán Nhanh Tình Trạng Dự Án (Pre-flight Diagnostic)

Chạy script chẩn đoán có sẵn trong skill (đã được tối ưu tốc độ, quét bằng Queue, đảm bảo SLA < 5s):
```powershell
powershell -ExecutionPolicy Bypass -File "$env:USERPROFILE\.gemini\config\skills\onedrive-sync\scripts\check-onedrive-project.ps1"
```
*Lưu ý: Nếu đang ở dự án đã nhúng skill, bạn có thể gọi thẳng: `.\.agents\skills\onedrive-sync\scripts\check-onedrive-project.ps1`*

Script tự động phân tích:
- Xác định tài khoản OneDrive liên kết (Personal hay Business / School).
- Kiểm tra tiến trình `OneDrive.exe` có đang chạy nền hay không.
- Đếm số lượng file đang ở trạng thái Cloud-Only (chưa tải về đĩa).
- Quét danh sách các file bị xung đột đồng bộ giữa các máy local.
- Kiểm tra các lock file trong `.git/`.
- Cảnh báo nếu thư mục `node_modules` hoặc `.venv` đang bị đẩy lên OneDrive.

---

### Bước 2: Cấp Ẩm Toàn Bộ File Dự Án (Hydration & Pinning)

Nếu phát hiện có file Cloud-Only, bạn **phải cấp ẩm** trước khi chạy lệnh build, test, lint hoặc để agent đọc mã nguồn:
```powershell
powershell -ExecutionPolicy Bypass -File "$env:USERPROFILE\.gemini\config\skills\onedrive-sync\scripts\hydrate-project.ps1"
```

**Nguyên lý kỹ thuật:**
- Sử dụng lệnh chuẩn của Windows NTFS/OneDrive: `attrib.exe -U +P "<thư-mục>\*"`:
  - `-U` (Unpinned): Xóa trạng thái chỉ lưu trên đám mây.
  - `+P` (Pinned): Đặt trạng thái "Always keep on this device" (Luôn lưu trên thiết bị này).
- Đọc kích hoạt (touch) byte đầu tiên của file để ép trình điều khiển Windows Cloud Filter tải ngay toàn bộ nội dung về đĩa mà không chờ truy cập tuần tự.
- **Mặc định bỏ qua các thư mục nặng** (`node_modules`, `.venv`, `target`, `dist`, `.git/objects`) để không làm lãng phí ổ cứng và thời gian tải.

---

### Bước 3: Rà Soát & Xử Lý Xung Đột Đồng Bộ (Sync Conflict Resolution)

Khi cùng một file bị sửa đổi trên 2 máy khác nhau trước khi OneDrive kịp đồng bộ, OneDrive sẽ tự động sinh ra file bản sao có tên dạng:
- `<filename>-<TênMáy>.ext` (Ví dụ: `app-DESKTOP-K41L.js`)
- `<filename> - Copy.ext`
- `<filename>.conflict`

**1. Liệt kê các file xung đột và so sánh ngày giờ:**
```powershell
powershell -ExecutionPolicy Bypass -File "$env:USERPROFILE\.gemini\config\skills\onedrive-sync\scripts\resolve-conflicts.ps1" -Action List
```

**2. Tự động chọn file mới nhất (Khuyến nghị an toàn):**
```powershell
powershell -ExecutionPolicy Bypass -File "$env:USERPROFILE\.gemini\config\skills\onedrive-sync\scripts\resolve-conflicts.ps1" -Action KeepNewer
```
> Script sẽ giữ lại bản có thời gian sửa đổi gần nhất làm file chính thức, đồng thời **tự động di chuyển bản cũ vào thư mục `.onedrive_conflict_backup/`** để bạn có thể xem lại hoặc đối chiếu bất cứ lúc nào, tuyệt đối không làm mất dữ liệu!

---

### Bước 4: Bảo Vệ An Toàn Cho Git (.git Repository Safety)

OneDrive không hiểu cấu trúc cơ sở dữ liệu nội bộ của Git (`.git/objects/`, `refs`, `index`). Nếu cả hai máy cùng mở dự án:
1. **Hiện tượng `index.lock` kẹt cứng**:
   - Khi chạy `git status` hoặc `git commit` gặp lỗi: `fatal: Unable to create '.../.git/index.lock': File exists`.
   - **Cách xử lý**:
     ```powershell
     # Kiểm tra xem có tiến trình git nào đang chạy không
     Get-Process git -ErrorAction SilentlyContinue
     # Nếu không có git chạy, xóa an toàn file lock do OneDrive đồng bộ sang:
     Remove-Item -Path ".git\index.lock", ".git\HEAD.lock" -Force -ErrorAction SilentlyContinue
     ```
2. **Cấu hình Git tối ưu cho môi trường OneDrive**:
   Chạy các lệnh cấu hình sau trong thư mục dự án:
   ```bash
   git config core.filemode false
   git config core.autocrlf true
   ```
   *Giúp tránh việc hai máy Windows khác nhau (hoặc Windows và WSL/macOS) đổi permission file hoặc ký tự kết thúc dòng `CRLF / LF` làm bẩn git diff.*

---

### Bước 5: Cách Ly & Tối Ưu Hóa Thư Mục Nặng (Dependency Isolation)

> [!WARNING]
> **Tuyệt đối không để OneDrive đồng bộ `node_modules` hoặc `.venv` giữa các máy!**
> Việc đồng bộ hàng chục ngàn file nhỏ trong `node_modules` sẽ:
> 1. Làm tê liệt tiến trình đồng bộ của OneDrive.
> 2. Gây lỗi crash khi chạy code vì binary native (node-gyp, C-extension của Python) được biên dịch trên kiến trúc máy này không thể chạy trên máy khác.

#### Giải pháp 1: Thiết lập `.gitignore` chuẩn
Đảm bảo file `.gitignore` trong root dự án luôn có:
```gitignore
node_modules/
.venv/
venv/
target/
dist/
build/
.next/
.turbo/
*.lock
.onedrive_conflict_backup/
```

#### Giải pháp 2: Di chuyển Dependency ra ngoài OneDrive bằng Directory Junction (Kỹ thuật nâng cao)
Nếu bạn bắt buộc phải để dự án trong OneDrive nhưng muốn build với tốc độ ổ cứng local tối đa:
1. Tạo thư mục cache trên ổ cục bộ (ngoài OneDrive), ví dụ: `C:\DevCache\<TênDựÁn>\node_modules`.
2. Tạo symbolic junction trong thư mục dự án trỏ tới thư mục ngoài:
   ```cmd
   mklink /J "node_modules" "C:\DevCache\<TênDựÁn>\node_modules"
   ```
   *OneDrive sẽ xem junction là một liên kết ngắn và không tải hàng chục ngàn file trong node_modules lên đám mây.*

---

## 3. Bảng Tra Cứu Nhanh Lệnh & Script (Cheat Sheet)

| Tác vụ | Lệnh thực thi PowerShell |
| :--- | :--- |
| **Kiểm tra sức khỏe dự án** | `powershell -ExecutionPolicy Bypass -File "$env:USERPROFILE\.gemini\config\skills\onedrive-sync\scripts\check-onedrive-project.ps1"` |
| **Tải toàn bộ file về máy (Hydrate)** | `powershell -ExecutionPolicy Bypass -File "$env:USERPROFILE\.gemini\config\skills\onedrive-sync\scripts\hydrate-project.ps1"` |
| **Xem danh sách file xung đột** | `powershell -ExecutionPolicy Bypass -File "$env:USERPROFILE\.gemini\config\skills\onedrive-sync\scripts\resolve-conflicts.ps1" -Action List` |
| **Giải quyết xung đột (giữ bản mới)** | `powershell -ExecutionPolicy Bypass -File "$env:USERPROFILE\.gemini\config\skills\onedrive-sync\scripts\resolve-conflicts.ps1" -Action KeepNewer` |
| **Cài skill vào dự án cho máy khác dùng** | `powershell -ExecutionPolicy Bypass -File "$env:USERPROFILE\.gemini\config\skills\onedrive-sync\scripts\install-to-project.ps1"` |
| **Cài skill vào máy mới (Global)** | `powershell -ExecutionPolicy Bypass -File "<đường-dẫn-skill>\scripts\install-global.ps1"` |
| **Xóa kẹt Git Lock do OneDrive** | `Remove-Item -Path ".git\index.lock" -Force -ErrorAction SilentlyContinue` |
| **Khởi động lại OneDrive nếu bị tắt** | `Start-Process "$env:LOCALAPPDATA\Microsoft\OneDrive\OneDrive.exe" -ArgumentList "/background"` |

---

## 4. Hướng Dẫn Cho Agent Khi Tương Tác Với Người Dùng

1. **Khi người dùng mở một workspace hoặc nhắc đến file nằm trong OneDrive**:
   - Chủ động kiểm tra xem đường dẫn có chứa `OneDrive` không.
   - Nếu có, gọi script `check-onedrive-project.ps1` với cờ `-Json` để nắm bắt tình trạng file (có bị cloud-only không, có conflict không).
2. **Nếu gặp lỗi `0x8007016A` hoặc không mở được file**:
   - Nhắc người dùng hoặc tự động thực hiện chạy `hydrate-project.ps1` để tải file về ổ cứng.
3. **Khi người dùng hỏi cách áp dụng cho máy khác**:
   - Hướng dẫn ngay lệnh `install-to-project.ps1` để skill tự đồng bộ qua OneDrive và có mặt tức thì trên các máy còn lại mà không cần cài đặt phức tạp.
