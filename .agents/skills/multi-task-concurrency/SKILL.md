---
name: multi-task-concurrency
description: >-
  Điều phối và xử lý đa tác vụ đồng thời trên cùng file và codebase. Ngăn chặn triệt để
  race conditions, ghi đè mất dữ liệu (lost updates), lệch dòng hỏng patch (line drift),
  và file locks. Cung cấp kiến trúc lai 3 tầng (Phân tách tĩnh 80% chạy song song +
  Điểm hội tụ tuần tự Write Barrier 20% cho file chung + Trọng tài @verifier xác minh độc lập).
---

# Multi-Task Concurrency: Kỹ Năng Điều Phối & Xử Lý Đa Tác Vụ Đồng Thời

Khi phát triển phần mềm và làm việc với hệ thống Multi-Agent (như Antigravity Swarm, Subagents hoặc nhiều lập trình viên cùng hoạt động song song), việc nhiều tác vụ cùng tác động lên **cùng một file hoặc cùng một codebase** thường gây ra các sự cố nghiêm trọng:

1. **Ghi đè mất dữ liệu (Lost Updates / Dirty Writes)**: Hai task cùng đọc bản $V_0$, task A lưu bản $V_A$, task B lưu bản $V_B$ đè lên, khiến toàn bộ logic của task A bị xóa trắng mà không có cảnh báo.
2. **Lệch dòng làm hỏng Patch (Line Drift & Failed Hunks)**: Task A chèn thêm các dòng ở đầu file khiến số dòng phía dưới bị trôi đi. Task B dùng công cụ chỉnh sửa (`apply_edits`, patch, regex) sẽ báo lỗi không tìm thấy vị trí đích (*Target not found*).
3. **Kẹt khóa file (File Lock / EBUSY / 0x8007016A)**: Hai tiến trình cùng mở handle ghi vào cùng một file trên hệ điều hành (đặc biệt trên Windows hoặc thư mục đồng bộ OneDrive), gây treo tiến trình hoặc sinh file xung đột trùng lặp.

Skill này chuẩn hóa **Mô hình Lai 3 Tầng (3-Tier Hybrid Execution Framework)** để điều phối an toàn, tối đa hóa năng suất song song và loại trừ 100% nguy cơ xung đột file.

---

## 1. Kiến Trúc Lai 3 Tầng Tối Ưu (3-Tier Hybrid Framework)

```mermaid
flowchart TD
    subgraph Phase1["TẦNG 1: PHÂN RÃ QUYỀN SỞ HỮU (Exclusive Ownership - 80%)"]
        TaskAlloc["Phân tích danh sách tác vụ & Files"] --> CheckSplit{"Có tách file riêng được không?"}
        CheckSplit -->|Có| Worker1["Worker 1: Module A (Files A1, A2)"]
        CheckSplit -->|Có| Worker2["Worker 2: Module B (Files B1, B2)"]
        CheckSplit -->|Có| Worker3["Worker 3: Module C (Files C1, C2)"]
    end

    subgraph Phase2["TẦNG 2: ĐIỂM HỘI TỤ TUẦN TỰ (Write Barrier / Mutex - 20%)"]
        CheckSplit -->|File chung bắt buộc| SharedQueue["Hàng đợi Tuần tự (Serial Write Queue)"]
        Worker1 & Worker2 & Worker3 -->|Logic nhánh xong| SharedQueue
        SharedQueue --> Patch1["Áp dụng Patch A vào file chung -> Format"]
        Patch1 --> Patch2["Áp dụng Patch B vào file chung -> Format"]
        Patch2 --> Patch3["Áp dụng Patch C vào file chung -> Format"]
    end

    subgraph Phase3["TẦNG 3: TRỌNG TÀI KIỂM THỬ ĐỘC LẬP (@verifier)"]
        Patch3 --> Verifier["@verifier: Kiểm thử Lint + TypeCheck + Unit Tests"]
        Verifier -->|100% PASS| Done["Chính thức Commit & Land Code"]
        Verifier -->|Fail| Rollback["Atomic Rollback an toàn"]
    end
```

---

## 2. Chi Tiết Thực Thi Từng Tầng

### Tầng 1: Phân Rã Quyền Sở Hữu File (Exclusive Ownership - Tối Ưu 80% Tác Vụ)
* **Nguyên tắc cốt lõi**: Không bao giờ để 2 worker/task cùng có quyền Ghi (`Write`) vào 1 file tại cùng 1 thời điểm.
* **Cách thực hiện**:
  * Chia nhỏ các file lớn ("God files") thành các sub-components, services, handlers hoặc helper riêng biệt (tuân thủ Single Responsibility Principle).
  * Lập bản đồ phân công (Task Assignment Map): Mỗi worker sở hữu danh sách file độc quyền.
  * Các worker có thể đọc chéo file của nhau (Read-only) nhưng tuyệt đối chỉ được sửa file mình phụ trách.
* **Kết quả**: 80% khối lượng tác vụ chạy song song với tốc độ tối đa, 0% nguy cơ xung đột.

---

### Tầng 2: Điểm Hội Tụ & Xếp Hàng Tuần Tự (Write Barrier - Xử Lý 20% File Chung)
Đối với các file cấu hình hoặc định tuyến chung không thể tách rời (ví dụ: `routes.ts`, `index.ts`, `schema.prisma`, `package.json`):

#### Cách 1: Loại bỏ nhu cầu sửa file chung bằng Auto-Discovery (Khuyên dùng)
* Cấu hình dự án tự động quét thư mục (File-system routing / Directory globbing / Dynamic import) thay vì đăng ký thủ công vào một mảng tập trung.
* Khi thêm tính năng mới, task chỉ việc tạo file mới, hệ thống tự nạp mà không cần chạm vào file chung.

#### Cách 2: Hàng đợi ghi tuần tự (Serial Write Queue & Context Anchor Matching)
* Khi các task nhánh hoàn thành phần việc riêng, chúng **không ghi đè trực tiếp** lên file chung mà xuất đoạn patch/diff vào hàng đợi.
* Một tiến trình duy nhất mở file chung ra và áp dụng lần lượt:
  $$\text{Patch}_1 \longrightarrow \text{Format/Lint} \longrightarrow \text{Patch}_2 \longrightarrow \text{Format/Lint} \longrightarrow \text{Patch}_3$$
* **Quy tắc kỹ thuật sống còn**:
  * Luôn tìm kiếm theo đoạn mã mốc độc nhất (**Unique Context Anchor**), ví dụ: tìm đúng hàm hoặc comment đánh dấu `// [REGISTER_NEW_MODULES_HERE]`.
  * **Tuyệt đối không** dùng chỉ số dòng cố định (như `insert at line 45`) vì các dòng phía trên bị thay đổi sẽ làm trôi lệch vị trí.

---

### Tầng 3: Trọng Tài Độc Lập (`@verifier`) & Cơ Chế Atomic Rollback
* Sau khi tất cả các file riêng và file chung đã được cập nhật:
  1. **Kiểm tra cú pháp & kiểu dữ liệu**: Chạy `tsc --noEmit` hoặc linter để phát hiện import thiếu, tên hàm trùng lặp.
  2. **Chạy kiểm thử tích hợp (Integration Tests)**: Chạy test suite của toàn bộ các module vừa thêm mới.
  3. **Cơ chế Rollback**: Nếu bất kỳ patch nào gây lỗi không thể hòa giải, `@verifier` lập tức cô lập và revert riêng patch đó về trạng thái sạch gần nhất.

---

## 3. Ứng Dụng Trong Antigravity Swarm & Subagents

Khi kích hoạt lệnh `/swarm` hoặc điều phối nhiều subagents:

1. **Phân chia Roster theo File Boundary**:
   * Worker `@auth-dev`: Chuyên trách `src/modules/auth/*`
   * Worker `@billing-dev`: Chuyên trách `src/modules/billing/*`
   * Worker `@verifier`: Chuyên trách chạy test suite, kiểm tra diff và merge file chung.
2. **Cấu hình Workspace Mode phù hợp**:
   * `workspace: "inherit"`: Dùng khi các worker hoàn toàn sở hữu các file khác nhau, không có nguy cơ ghi đè.
   * `workspace: "share"`: Dùng khi các worker cần build/test độc lập trên các nhánh git riêng biệt (worktrees).
   * `workspace: "branch"`: Dùng khi cần cách ly hoàn toàn để thử nghiệm giải pháp kiến trúc rủi ro cao.

---

## 4. Bảng Quy Tắc "3 NÊN - 3 TRÁNH"

| Tiêu chuẩn | ✅ NÊN LÀM | ❌ TUYỆT ĐỐI TRÁNH |
| :--- | :--- | :--- |
| **Phân bổ task** | Phân rã theo ranh giới module hoặc danh sách file độc quyền. | Giao nhiều worker cùng sửa chung một hàm hoặc một file. |
| **Sửa file chung** | Gom patch và xếp hàng ghi tuần tự qua một coordinator duy nhất. | Cho các worker ghi đồng thời vào file chung trên đĩa. |
| **Kỹ thuật patch** | Dùng mốc ngữ cảnh (`target context`) độc nhất để chèn/sửa. | Sửa code dựa trên số thứ tự dòng cứng. |

---

## 5. Tự Động Hóa & Triển Khai Vào Dự Án Đa Máy Trên OneDrive

Để nhúng trực tiếp skill này vào bất kỳ dự án nào (tự động đồng bộ sang máy khác qua OneDrive):

```powershell
powershell -ExecutionPolicy Bypass -File "$env:USERPROFILE\.agents\skills\multi-task-concurrency\scripts\install-to-project.ps1" -TargetProject "."
```
Sau khi chạy, thư mục `.agents/skills/multi-task-concurrency` sẽ được tạo trong dự án và tự động nạp trên mọi máy tính local khác nhờ cơ chế **Hierarchical Project Discovery**.
