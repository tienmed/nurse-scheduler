---
trigger: always_on
---

# Quy Chuẩn Nghiệp Vụ Ngoại Trú (Khảo Sát Năng Lực) & Vận Hành Cron

## 1. Ranh Giới Vị Trí & Nghiệp Vụ Thực Tế Phòng Khám Ngoại Trú
Khi xây dựng, biên tập hoặc sinh câu hỏi khảo sát năng lực (`competency-fallback-bank.ts`, `competency-ai.ts`, `competency-framework.ts`), bắt buộc tuân thủ:

1. **Phòng KHNV (`khnv`):**
   - Không can thiệp trực tiếp với người bệnh hằng ngày; **tuyệt đối không** gán tình huống tư vấn thuốc/kê đơn, đo sinh hiệu, tiêm/thủ thuật, bệnh nhân chờ khám, vãn khách hay *"khu vực chờ quanh KHNV"*.
   - Nghiệp vụ trọng tâm: quản trị hồ sơ/xuất toán BHYT, cải tiến quy trình lập **giấy chứng nhận nghỉ việc hưởng BHXH** (giảm sai sót phải nhập và in lại), điều phối lịch & đoàn **Khám sức khỏe định kỳ (áp dụng mới theo Thông tư 25/2026/TT-BYT thay cho TT 32)**, giám sát chuyên môn/chứng chỉ hành nghề BHXH, giải quyết phản ánh/khiếu nại, báo cáo Ban Giám đốc.
2. **Khu vực Tiếp nhận (`tiep_nhan`) & Đo sinh hiệu (`sinh_hieu`):**
   - **Tiếp nhận (`tiep_nhan`):** Chỉ làm thủ tục hành chính, đăng ký khám, trả lời điện thoại, tiếp nhận chỉ định từ bác sĩ đối tác bên ngoài gửi tới và tư vấn đặt lịch hẹn Âm ngữ trị liệu — không gán tình huống tư vấn thuốc sau khám, đo sinh hiệu hay thủ thuật lâm sàng. Lưu ý mặt bằng: **Tiếp nhận và Đo sinh hiệu ở cách xa nhau** (không nhìn hay nói trực tiếp sang nhau được, phối hợp qua điện thoại nội bộ/tin nhắn/hỗ trợ di chuyển).
   - **Đo sinh hiệu (`sinh_hieu`):** Chỉ lấy dấu hiệu sinh tồn và hướng dẫn điều phối người bệnh tới khu vực khám hoặc xét nghiệm.
   - **Tuyệt đối không** ghép *"Đo sinh hiệu"* với *"làm thủ thuật/lấy máu"* (không dùng `{adjacent}` trong các mẫu tình huống thủ thuật/lấy máu).
   - Khi ghép phối hợp lân cận cho **Đo sinh hiệu**, chỉ ưu tiên ghép với **Phòng cấp cứu** hoặc **Đo ECG** (không ghép với **Phòng khám Dị ứng - Miễn dịch**, do phòng này ở lầu 2, ít phòng khám và thường hoạt động độc lập).
   - **Phòng cấp cứu (`cap_cuu`):** Xử lý tình huống cấp cứu bất ngờ, phản ứng nhanh, quy tắc báo động và gọi hỗ trợ bác sĩ/điều dưỡng khu vực lân cận — **tuyệt đối không** ghép Phòng cấp cứu làm điểm dồn hàng chờ khám thường quy cho Tiếp nhận hay KSK.
3. **Phòng khám chuyên khoa (`phong_kham`, `thu_thuat`):**
   - Đảm nhận: tư vấn thuốc sau khám, rà soát liều thuốc/chỉ định & tiền sử dị ứng, xử lý bệnh nhân chờ khám lâu, bàn giao giữa điều dưỡng ca sáng và ca chiều (khi 2 ca là 2 người khác nhau), hỗ trợ quá tải và điều chuyển tăng cường giữa các phòng khám chuyên khoa lân cận cùng khu vực.
4. **Khu vực chờ & Luồng chuyển ngoại trú:**
   - Khu vực chờ thực tế: sảnh khu Đo sinh hiệu, trước khu Tiếp nhận, khu Thu ngân, khu Siêu âm và các Phòng khám chuyên khoa.
   - Luồng chuyển thực tế: chuyển người bệnh sang khu cận lâm sàng (**lấy máu, chờ gọi X-quang hoặc siêu âm**); không bịa tình huống *"bàn giao hồ sơ giữa 2 phòng khám"* không tồn tại ở ngoại trú.
5. **Ghi chép thời gian thực các kỹ thuật điều dưỡng:**
   - Áp dụng đúng cho **Đo sinh hiệu**, **Đo ECG**, hoặc **thực hiện thủ thuật điều dưỡng** (tiêm thuốc, thay băng).
6. **Chuẩn gọi tên phòng khám & ghép 2 phòng cùng khu vực:**
   - Mọi phòng khám chuyên khoa (VD: `Dị ứng - Miễn dịch`) khi hiển thị trong ngữ cảnh tình huống phải gọi là **"Phòng khám Dị ứng - Miễn dịch"**, không gọi *"khu vực Dị ứng - Miễn dịch"*, không lặp từ (*"phòng Phòng khám"*), và không gọi *"Phòng khám Đo sinh hiệu"* (luôn chuẩn hóa chữ `đ → d` khi lọc tiền tố tiếng Việt).
   - Khi ghép 2 phòng trong tình huống hỗ trợ kế bên/quá tải (`adjacentPositionNames`), bắt buộc **ưu tiên ghép 2 phòng cùng khu vực/cụm (`area` / `inferClinicCluster`)**: cụm **Da liễu – Mắt – YHCT – TMH – Tâm lý - Tâm thần** ghép với nhau; cụm **Nội – Ngoại – Sản - Phụ – Nội thần kinh – Nhi (và CTCH)** ghép với nhau; cụm **Đo sinh hiệu – Phòng cấp cứu – Đo ECG** ghép với nhau; tách riêng **Dị ứng - Miễn dịch** hoạt động độc lập.
7. **Tự kiểm toán toàn diện & làm mới dữ liệu sau mỗi lần cập nhật `/learn`:**
   - Ngay khi tiếp nhận bất kỳ chỉnh sửa nghiệp vụ nào về vị trí, đầu việc hay ghép khu vực, Agent **bắt buộc chủ động quét kiểm toán 100% ngân hàng câu hỏi** (`competency-fallback-bank.ts`), bảng nhóm lân cận (`ADJACENT_GROUPS` & `inferClinicCluster` trong `competency-framework.ts`) và prompt AI (`competency-ai.ts`) cho **tất cả các nhóm vị trí** — không chỉ vá riêng 1 câu vừa bị chỉ ra.
   - Đảm bảo **11/11 nhóm vị trí** sau khi lọc `onlyGroups` / `excludeGroups` đều có **`>= 24` tình huống duy nhất** (`usedKeys` chống lặp tuyệt đối trong `buildFallbackQuestions`) để không rơi vào nhánh lặp `[Tình huống nâng cao ...]`.
   - Sau khi deploy bản sửa lên Production, phải chủ động nhắc/thực hiện sinh lại bộ câu hỏi tuần hiện tại (`force: true` qua nút *"Sinh lại toàn bộ (ghi đè đề cũ)"* hoặc *"Sinh lại bộ câu hỏi người này"*) để xóa sạch các câu cũ đã lưu trước đó trên Google Sheets.

## 2. Cơ Chế Kiểm Duyệt Câu Hỏi Khảo Sát
- Không dùng nút *Gắn cờ* hình thức; mỗi câu hỏi khi quản lý review phải có **ô nhập ghi chú điều chỉnh** để truyền thẳng `note` kèm nội dung câu hỏi cũ vào AI Tầng 1 Local (`qwen3`) khi bấm **Sinh lại theo ghi chú**.

## 3. Vận Hành Lịch Tự Động (Cron)
- Các tác vụ định kỳ chạy trên **`cron-job.org`** (múi giờ `Asia/Ho_Chi_Minh`, `POST`, header `Authorization: Bearer <CRON_SECRET>` hoặc `x-cron-secret`).
- Không bật song song khối `schedule:` trong `.github/workflows/scheduled-tasks.yml` (chỉ giữ `workflow_dispatch:` để chạy thủ công khi cần), tránh tình trạng GitHub Actions bỏ lượt hoặc chạy bù gây gửi trùng email.
