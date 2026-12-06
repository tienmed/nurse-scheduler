# Quy Tắc Phối Hợp Dự Án Đa Máy Trên OneDrive (Multi-Machine Collaboration)

## 1. Cơ Chế Lưu Trữ Tri Thức & Quy Tắc
- Mọi quy tắc và kỹ năng học được từ lệnh `/learn` PHẢI được ghi vào `.agents/rules/` và `.agents/skills/` của dự án.
- Không ghi cứng đường dẫn tuyệt đối chứa username cụ thể (như `C:\Users\<user>\...`). Luôn dùng đường dẫn tương đối hoặc biến môi trường `$env:USERPROFILE`.
- OneDrive tự động đồng bộ thư mục `.agents/` sang tất cả các máy tính local khác để chia sẻ tức thì.

## 2. Quản Lý Đồ Thị Tri Thức /graphify
- `graphify-out/graph.json`, `graph.html` và `GRAPH_REPORT.md` được đồng bộ qua OneDrive để mọi máy có thể truy vấn (`graphify query`) ngay lập tức mà không cần quét lại từ đầu.
- `graphify-out/cache/` được loại trừ trong `.gitignore` để chống xung đột file và nghẽn đồng bộ hàng ngàn file AST nhỏ.
- Trên máy mới, nếu chưa cài đặt module `graphifyy`, chạy script:
  `powershell -ExecutionPolicy Bypass -File .\.agents\skills\graphify\scripts\bootstrap-graphify.ps1`

## 3. Tiêu Chuẩn SLA & Đóng Task
- Mọi câu trả lời và điều phối tuân thủ nghiêm ngặt SLA < 15s. Chi phí hiển thị 100% bằng đơn vị VNĐ (đ).
- Khi kết thúc công việc, thực hiện đóng task chuẩn hóa:
  1. `/learn` -> Cập nhật bài học vào `.agents/rules/`
  2. `/graphify --update` -> Cập nhật Knowledge Graph
  3. Phát biểu thông báo đóng task: `🏁 [CHÍNH THỨC HOÀN THÀNH VÀ ĐÓNG TASK] — TASK CLOSED`
