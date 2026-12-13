# Quy Chuẩn Nghiệp Vụ & Kỹ Thuật Cho Luồng Cá Nhân Tự Hủy Phép Đã Duyệt

1. **Phân loại phạm vi theo giờ Việt Nam (`Asia/Ho_Chi_Minh` — `classifyLeaveCancelScope`):**
   - **Những tuần sau (`>= Thứ 2 tuần kế tiếp`):** Cho phép cá nhân **tự động hủy ngay** cho mọi loại nghỉ đã duyệt (`phep`, `om`, `dihoc`), hỗ trợ hủy cả ngày hoặc nửa buổi (`morning`/`afternoon`) nếu ca gốc là `full-day`. Chỉ gửi email xác nhận riêng tới **cá nhân** (`sendFutureLeaveSelfCancelledEmail`), **tuyệt đối không gửi/BCC cho Tiến (`tienmed@gmail.com`) và Nghĩa (`nghiadn.pk@pnt.edu.vn`)**.
   - **Trong tuần hiện tại (`T2–T6`, từ hôm nay trở đi):** Chưa xóa ca nghỉ gốc; tạo yêu cầu chờ duyệt kèm bảng gợi ý vị trí quay lại làm việc (`generateReturnToWorkPlan`: ưu tiên vị trí đúng chuyên môn đang thiếu định mức hoặc giảm tải cho người đang trực thay) và gửi email duyệt 1 chạm tới **ĐD Nghĩa (`nghiadn.pk@pnt.edu.vn`)** (chưa báo Tiến ở bước này).
   - **Khi ĐD Nghĩa duyệt** (qua Email 1 chạm `/api/leave/cancel-approve` có chữ ký HMAC + idempotent hoặc trên Web `/dang-ky-phep?tab=approvals`): chính thức xóa/tách nửa buổi ca nghỉ, ghi `leave_cancellations`, cập nhật `weeklySchedule` (nếu chọn vị trí) và gửi email thông báo tới **cá nhân + Quản lý Tiến (`tienmed@gmail.com`)**.

2. **Bẫy kỹ thuật Google Sheets bắt buộc tránh (Giữ nguyên 100% `SHEET_HEADERS`):**
   - Marker yêu cầu hủy chờ duyệt trên tab `leave_requests` **bắt buộc dùng `staffId = "__cancel_req__:<realStaffId>"`** (có gắn `:<realStaffId>`) và `status = "cancel_pending"`.
   - Tuyệt đối không dùng chung một `staffId` cố định như `"__cancel_req__"` vì hàm đọc `leaveRequests` trong `src/lib/google-sheets.ts` khử trùng lặp theo khóa `${row.staffId}|${row.date}|${shift}` — dùng chung sẽ làm mất yêu cầu của nhân sự thứ 2 nếu 2 người cùng xin hủy phép chung ngày/ca.
