# GLOSSARY.md — Thuật Ngữ Miền Nghiệp Vụ & Kiến Trúc `NurseScheduler`

Tài liệu này định nghĩa các khái niệm cốt lõi và tên gọi chuẩn cho các **deep modules** trong `NurseScheduler` (NurseFlow). Mọi thiết kế, đánh giá kiến trúc và kiểm thử đều dùng thống nhất bộ thuật ngữ này.

## 1. Hạ tầng Lưu trữ & Đóng kín Dữ liệu (Storage & Document Seams)

- **`SheetTransport`**: Deep module hạ tầng vận chuyển dữ liệu bảng tính, chịu trách nhiệm xác thực JWT, tự động khởi tạo tab theo `SHEET_HEADERS`, retry/backoff khi gặp lỗi quota/network (`429`, `5xx`), và kiểm soát giới hạn kích thước ô Google Sheets (`<= 49.000` ký tự/ô). Module này định nghĩa **seam** cho 2+ **adapter** thật: `GoogleSheetsAdapter` (production), `LocalJsonSheetAdapter` (fallback cục bộ) và `MemorySheetAdapter` (in-memory cho kiểm thử).
- **`SheetDocumentStore`**: Deep module ngồi trên `SheetTransport`, chịu trách nhiệm đọc/ghi dữ liệu trên các tab `competency_surveys`, `competency_responses`, `competency_summaries` với ràng buộc giữ nguyên 100% tên tab và `SHEET_HEADERS`. Module này đóng kín hoàn toàn cơ chế mã hóa/giải mã **Marker-Row** và cung cấp nạp **Request-scoped Snapshot** trong 1 lượt `batchGet` duy nhất.
- **`Marker-Row`**: Dòng dữ liệu metadata, cấu hình hoặc báo cáo tổng hợp được lưu vật lý trên tab Google Sheets có sẵn (nhận diện qua `staffId` bắt đầu bằng `__` hoặc tiền tố `id` quy ước) để không thay đổi cấu trúc cột `SHEET_HEADERS`. Chi tiết định dạng của `Marker-Row` được đóng kín hoàn toàn sau **seam** của `SheetDocumentStore`; các caller tuyệt đối không tự lọc tiền tố hay ép kiểu trực tiếp.
- **`CompetencySnapshot`**: Ảnh chụp dữ liệu theo từng request (1 lượt `batchGet` duy nhất), tách bạch rành mạch dữ liệu khảo sát thật (`surveys`, `responses`, `summaries` đã loại bỏ 100% `Marker-Row`) với các tài liệu cấu hình/báo cáo của miền Năng lực (`hotspots`, `crossTrainingTargets`, `expertConsultations`, `projectDirection`, `anonymousFeedbacks`, `weeklyReports`, `expertPanelAuditLogs`).
- **`VtytStore`**: Domain store quản lý báo cáo vật tư y tế tiêu hao và tồn tủ trực hàng tháng theo 23 phòng chuyên khoa; gọi qua **seam** của `SheetDocumentStore` và không phụ thuộc chéo vào `competency-store`.
- **`PushSubscriptionStore`**: Domain store quản lý danh sách đăng ký PWA Web Push trên thiết bị di động cá nhân; gọi qua **seam** của `SheetDocumentStore` và tách biệt khỏi miền Khảo sát Năng lực.

## 2. Nhận diện Actor & Phân quyền Đa kênh (Identity & Access)

- **`ActorResolver`**: Deep module thuần in-process (`src/lib/actor-resolver.ts`) giải quyết trọn gói danh tính người dùng từ 3 kênh xác thực theo thứ tự ưu tiên (`?t=` HMAC token → OTP cookie → Google OAuth session / demo local), đối chiếu nhân sự nội bộ vs ngoài PK và tính tập quyền (`isManager`, `isProjectOwner`, `canViewAllVtyt`, `isExternalOnly`). Tách biệt hoàn toàn khỏi `cookies()`/`auth()` của Next.js để test toàn bộ ma trận quyền in-process.
- **`ResolvedActor`**: Kết quả chuẩn hóa trả về từ `ActorResolver`, bao gồm nguồn xác thực (`source`), `staffId`, `staffName`, `email`, `cohort` (`internal` | `external`), hồ sơ nhân sự gắn kèm và đối tượng `capabilities`.

## 3. Pipeline Khảo sát, AI Nội viện & Vòng đời Nghỉ phép

- **`WeeklySurveyAssembler`**: Deep module (`src/lib/competency-survey-assembler.ts`) hợp nhất quy trình dựng hồ sơ điều dưỡng (Nội bộ / RHM / Ngoài PK), áp 2 trục định hướng + `bhytFocus`/`cskhFocus`, tính bậc Benner hiện tại, chống lặp xuyên tuần và sinh bộ câu hỏi tuần — bảo đảm 100% đồng nhất giữa `pregenerate` và nhánh on-demand `survey`.
- **`LocalTier1AiGateway`**: Deep module (`src/lib/local-tier1-ai-gateway.ts`) thống nhất giao tiếp cụm LLM nội viện Tầng 1 (0đ), xử lý `AbortController`, chuỗi fallback, bắt buộc dọn thẻ `<think>`, bóc tách JSON an toàn và cung cấp **seam** `LocalTier1AiTransport` (HTTP nội viện ↔ Fake adapter cho test).
- **`LeaveLifecycle`**: Deep module thuần in-process (`src/lib/leave-lifecycle.ts`) gom toàn bộ luật nghiệp vụ nghỉ phép (1 nguồn duy nhất `computeEffectiveApprovedLeaves`, kiểm tra hợp lệ 1..30 ca/cấm T7-CN/loại nghỉ, chuyển trạng thái duyệt/từ chối/hủy phiếu chờ duyệt), giúp `dang-ky-phep/actions.ts` trở thành transport **adapter** mỏng.

## 4. Miền Nghiệp vụ Phòng khám Ngoại trú (Domain Concepts)

- **Điều dưỡng Nội bộ (`internal`)**: Nhân sự điều dưỡng thuộc biên chế phân phòng trực tự động của phòng khám trong tab `staff`.
- **Điều dưỡng RHM (`RHM`)**: Điều dưỡng Phòng khám Răng Hàm Mặt lưu trong `externalSubscribers`, làm chuyên môn RHM và dùng chung hệ thống vận hành (HIS, BHYT/BHXH, KSNK, SYT v2.0).
- **Điều dưỡng Tổng quát — Ngoài PK (`external`)**: Người có bằng cấp điều dưỡng trong `externalSubscribers` hiện không làm chuyên môn trực tiếp tại phòng khám.
- **Khảo sát Năng lực Cuối tuần (`CompetencySurvey`)**: Bộ tình huống SJT/MCQ theo khung 5 bậc Patricia Benner & 6 trục Radar (`C1–C3`, `P1–P3`), mở cổng cuối tuần không chấm điểm áp lực.
- **Định hướng Đa vị trí & Chuyên sâu (`StaffOrientationConfig`)**: Cấu hình 2 trục độc lập (`adaptabilityTargets` — tính thích ứng đa vị trí; `sustainabilityTargets` — chiều sâu bền vững tương lai) kèm cờ `cskhFocus` và `bhytFocus`.
