---
trigger: always_on
---

# Quy Chuẩn Nghiệp Vụ Ngoại Trú & Khảo Sát Năng Lực

> Quy chuẩn vận hành lịch tự động tách tại `.agents/rules/local_cron_and_ops_rules.md`; Mục 5–7 (Lộ trình dài hạn, Trải nghiệm khảo sát, CSKH/BHYT, OTP & Hội đồng 6 CG ngoại viện) tách tại `.agents/rules/competency_roadmap_and_governance_rules.md`.

## 1. Ranh Giới Vị Trí & Nghiệp Vụ Thực Tế Phòng Khám Ngoại Trú
Khi xây dựng, biên tập hoặc sinh câu hỏi khảo sát năng lực (`competency-fallback-bank.ts`, `competency-ai.ts`, `competency-framework.ts`), bắt buộc tuân thủ:

1. **Phòng KHNV (`khnv`):**
   - Không can thiệp trực tiếp với người bệnh hằng ngày; **tuyệt đối không** gán tình huống tư vấn thuốc/kê đơn, đo sinh hiệu, tiêm/thủ thuật, bệnh nhân chờ khám, vãn khách hay *"khu vực chờ quanh KHNV"*.
   - Nghiệp vụ trọng tâm: nắm vững **vai trò, quy tắc, phân cấp thẩm quyền và trách nhiệm của Phòng KHNV trong quản lý chuyên môn & vận hành phòng khám**; quản trị hồ sơ/xuất toán BHYT; cải tiến quy trình lập **giấy chứng nhận nghỉ việc hưởng BHXH** (giảm sai sót phải nhập và in lại); điều phối lịch & đoàn **Khám sức khỏe định kỳ (áp dụng mới theo Thông tư 25/2026/TT-BYT thay cho TT 32)**; giám sát chuyên môn/chứng chỉ hành nghề BHXH; tự đánh giá 23 tiêu chí chất lượng SYT v2.0; giải quyết phản ánh/khiếu nại; báo cáo tham mưu Ban Giám đốc.
2. **Khu vực Tiếp nhận (`tiep_nhan`) & Đo sinh hiệu (`sinh_hieu`):**
   - **Tiếp nhận (`tiep_nhan`):** Chỉ làm thủ tục hành chính, đăng ký khám, trả lời điện thoại, tiếp nhận chỉ định từ bác sĩ đối tác bên ngoài gửi tới và tư vấn đặt lịch hẹn Âm ngữ trị liệu — không gán tình huống tư vấn thuốc sau khám, đo sinh hiệu hay thủ thuật lâm sàng. Lưu ý mặt bằng: **Tiếp nhận và Đo sinh hiệu ở cách xa nhau** (không nhìn hay nói trực tiếp sang nhau được, phối hợp qua điện thoại nội bộ/tin nhắn/hỗ trợ di chuyển).
   - **Đo sinh hiệu (`sinh_hieu`):** Chỉ lấy dấu hiệu sinh tồn và hướng dẫn điều phối người bệnh tới khu vực khám hoặc xét nghiệm.
   - **Tuyệt đối không** ghép *"Đo sinh hiệu"* với *"làm thủ thuật/lấy máu"* (không dùng `{adjacent}` trong các mẫu tình huống thủ thuật/lấy máu).
   - Khi ghép phối hợp lân cận cho **Đo sinh hiệu**, chỉ ưu tiên ghép với **Phòng cấp cứu** hoặc **Đo ECG** (không ghép với **Phòng khám Dị ứng - Miễn dịch**, do phòng này ở lầu 2, ít phòng khám và thường hoạt động độc lập).
   - **Phòng cấp cứu (`cap_cuu`):** Xử lý tình huống cấp cứu bất ngờ, phản ứng nhanh, quy tắc báo động và gọi hỗ trợ bác sĩ/điều dưỡng khu vực lân cận — **tuyệt đối không** ghép Phòng cấp cứu làm điểm dồn hàng chờ khám thường quy cho Tiếp nhận hay KSK.
3. **Phòng khám chuyên khoa (`phong_kham`, `thu_thuat`) & Phòng Siêu âm (`sieu_am`):**
   - **Phòng khám chuyên khoa:** Đảm nhận tư vấn thuốc sau khám, rà soát liều thuốc/chỉ định & tiền sử dị ứng, xử lý bệnh nhân chờ khám lâu, bàn giao giữa điều dưỡng ca sáng và ca chiều (khi 2 ca là 2 người khác nhau), hỗ trợ quá tải và điều chuyển tăng cường giữa các phòng khám chuyên khoa lân cận cùng khu vực.
   - **Phòng Siêu âm (`sieu_am`):** Ngoài chuẩn bị tiền siêu âm, bảo mật, KSNK đầu dò, cần tập trung các tình huống thực chiến đặc thù: máy siêu âm hư đột xuất phải ngưng/chuyển phòng siêu âm khác; bác sĩ phòng khám chỉ định kỹ thuật siêu âm mà bác sĩ siêu âm trực hôm đó không thực hiện được (KHNV & điều dưỡng siêu âm đã nắm trước); và bác sĩ siêu âm hôm đó không thực hiện được các ca BHYT. Không dùng câu *"chuyển phiếu thủ công sang ECG"* (không thực tế).
   - **Điều dưỡng Phòng khám Răng Hàm Mặt — RHM (`Hân`, `Hiền`, `Yến` hoặc đơn vị RHM trong `externalSubscribers`):** Tuy không thuộc biên chế phân phòng tự động của phòng khám nhưng **đang làm chuyên môn RHM, chịu trách nhiệm chuyên môn với phòng khám và dùng chung hệ thống vận hành (HIS, BHYT/BHXH, KSNK, tiệt khuẩn dụng cụ, SYT v2.0)** — gán nhóm `thu_thuat` (`Phòng khám Răng Hàm Mặt (RHM)`), không gộp vào nhóm không làm chuyên môn.
   - **Điều dưỡng Tổng quát — Ngoài PK (`dieu_duong_tong_quat`):** Là những người có bằng cấp điều dưỡng nhưng hiện tại **không làm chuyên môn điều dưỡng trong phòng khám**. Mục đích khảo sát là **tìm lại nơi họ tình yêu nghề điều dưỡng và khả năng quay lại đúng lĩnh vực đã được đào tạo trong tương lai** — tuyệt đối không hỏi quy trình nội bộ HIS/BHYT hay đánh đố gây áp lực quên tay nghề; dùng tông giọng ấm áp, nhân văn, truyền cảm hứng.
   - **Nữ hộ sinh / Điều dưỡng Sản - Phụ khoa Ngoại trú (`san_phu` — `Nguyễn Thị Kiều Trang` hoặc ghi chú Nữ hộ sinh/Sản - Phụ trong `externalSubscribers`):** Xuất thân là Nữ hộ sinh và có trải nghiệm thực tế hằng ngày trong môi trường Sản - Phụ khoa; vẫn thuộc **Tập thể Ngoài PK (`isExternal: true`)** và **tắt BHYT/HIS nội bộ phòng khám (`bhytFocus: false`)**, toàn bộ bộ câu hỏi chuyên môn (`src/lib/competency-banks/san_phu.json` — 30 tình huống) và prompt AI xoay quanh thực hành ngoại trú Sản - Phụ khoa (quản lý thai kỳ, PARA/LMP, dấu hiệu nguy hiểm thai kỳ, phụ khám phụ khoa kín đáo, Pap smear/HPV, OGTT 75g, NST, hậu sản – nuôi con bằng sữa mẹ, KSNK mỏ vịt, cấp cứu sản phụ ban đầu & phản vệ TT 51/2017).
   - **Phòng Thanh trùng / Đơn vị xử lý dụng cụ tập trung (`thanh_trung` — nhóm thứ 13):** Bám sát **Quyết định 4079/QĐ-BYT ngày 28/12/2026** (thay thế QĐ 3671/QĐ-BYT) về khử khuẩn, tiệt khuẩn dụng cụ, thiết bị y tế (hấp ướt, ngâm khử khuẩn mức độ cao KKMĐC, luồng một chiều bẩn → sạch → vô khuẩn, giám sát 3 tầng cơ học/hóa học/sinh học/PCD, bảo quản kho vô khuẩn `22–26°C` / độ ẩm `≤ 60%`, chính sách cô lập và thu hồi mẻ lỗi); **tuyệt đối không** gán tình huống can thiệp khám bệnh trực tiếp, kê đơn/tư vấn thuốc hay tiếp đón hành chính ngoài phạm vi xử lý dụng cụ. [QWEN3]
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
   - Đảm bảo **13/13 nhóm vị trí** (gồm cả `san_phu` và `thanh_trung`) sau khi lọc `onlyGroups` / `excludeGroups` đều có **`>= 24` tình huống duy nhất** (`usedKeys` chống lặp tuyệt đối trong `buildFallbackQuestions`) để không rơi vào nhánh lặp `[Tình huống nâng cao ...]`.
   - Sau khi deploy bản sửa lên Production, phải chủ động nhắc/thực hiện sinh lại bộ câu hỏi tuần hiện tại (`force: true` qua nút *"Sinh lại toàn bộ (ghi đè đề cũ)"* hoặc *"Sinh lại bộ câu hỏi người này"*) để xóa sạch các câu cũ đã lưu trước đó trên Google Sheets.

## 2. Cơ Chế Kiểm Duyệt Câu Hỏi Khảo Sát
- Không dùng nút *Gắn cờ* hình thức; mỗi câu hỏi khi quản lý review phải có **ô nhập ghi chú điều chỉnh** để truyền thẳng `note` kèm nội dung câu hỏi cũ vào AI Tầng 1 Local (`qwen3`) khi bấm **Sinh lại theo ghi chú**.

## 3. Hội Đồng Kiểm Duyệt 6 Chuyên Gia Độc Lập (Chuẩn I-CVI >= 0.83) Trước Khi Trình Duyệt
Mọi tình huống khảo sát năng lực (dù biên tập trong `competency-fallback-bank.ts` hay sinh mới qua `competency-ai.ts`) **BẮT BUỘC** đi qua vòng thẩm định độc lập của **Hội đồng 6 Chuyên gia** (chấm điểm thang 1–4 chuẩn CVI — Lynn 1986 / Polit & Beck 2006) trước khi trình người quản lý duyệt:

1. **Chuyên gia 1 (Lõi) — Điều dưỡng trưởng lâu năm, kinh nghiệm thực chiến vận hành phòng khám:**
   - Soi tính thực tế, tính khả thi và mặt bằng phòng khám ngoại trú: Tiếp nhận ở xa Đo sinh hiệu (không nhìn/nói trực tiếp); Dị ứng - Miễn dịch ở lầu 2 hoạt động độc lập; ghép phòng lân cận đúng cụm khu vực (`inferClinicCluster`); luồng chuyển thực tế sang CLS (lấy máu, X-quang, siêu âm).
   - Loại bỏ tình huống giả định không tồn tại ở ngoại trú; ưu tiên tình huống thực chiến hay gặp (máy siêu âm/HIS trục trặc, chỉ định lệch phạm vi BS trực, BS không làm ca BHYT, sai sót sau in phiếu đóng tiền, quá tải/báo động cấp cứu...).
2. **Chuyên gia 2 (Lõi) — Bác sĩ Phòng Kế hoạch Nghiệp vụ (KHNV):**
   - Thẩm định **nội dung chuyên môn, pháp lý y tế và đúng chức năng nhiệm vụ của điều dưỡng** theo từng vị trí (không vượt thẩm quyền bác sĩ; KHNV không can thiệp lâm sàng trực tiếp hằng ngày; Tiếp nhận không tư vấn thuốc/đo sinh hiệu; Đo sinh hiệu không lấy máu/thủ thuật).
   - Đối chiếu chuẩn văn bản pháp lý & tiêu chí chất lượng hiện hành: **Quyết định 4079/QĐ-BYT** (`28/12/2026`, Hướng dẫn khử khuẩn, tiệt khuẩn dụng cụ, thiết bị y tế trong các cơ sở KBCB, thay thế QĐ 3671/QĐ-BYT), **Thông tư 46/2026/TT-BYT** (hiệu lực `01/01/2027`, 4 nhóm / 25 tiêu chuẩn chất lượng cơ bản phòng khám & cơ sở KCB không phải bệnh viện), **Kế hoạch 2009/KH-BYT** (`28/10/2026`, triển khai QĐ 1189/QĐ-TTg về văn hóa ứng xử, y đức & chuyển đổi số nhân văn, song hành TT 07/2014/TT-BYT), **Bộ tiêu chí chất lượng Phòng khám đa khoa SYT TP.HCM Phiên bản 2.0** (CV 3120/SYT-NVY, 23 tiêu chí / 297 tiểu mục), **Nghị định 96/2023/NĐ-CP** (GPHN, kiểm định/hiệu chuẩn thiết bị), **TT 16/2018/TT-BYT** (KSNK, vô khuẩn, xử trí phơi nhiễm), **TT 20/2021/TT-BYT** (phân loại chất thải y tế tại nguồn), **Thông tư 25/2026/TT-BYT** cho KSK định kỳ, QĐ 130/QĐ-BYT BHYT & điều kiện nhân lực BHYT, TT 18/2022/TT-BYT giấy nghỉ hưởng BHXH, TT 32/2023/TT-BYT phạm vi hành nghề, TT 51/2017/TT-BYT phản vệ, TT 43/2018/TT-BYT sự cố y khoa.
3. **Chuyên gia 3 (Lõi) — Chuyên gia Đo lường & Đánh giá Giáo dục Y khoa (Chuẩn MCQ / SJT):**
   - Thẩm định kỹ thuật đặt câu hỏi MCQ/SJT: thân câu rõ ràng không nhập nhằng, 5 phương án cân bằng độ dài (~20–32 từ), không lộ manh mối (*cueing*), không có đáp án đúng nhất lộ liễu hay đáp án khác biệt/tiêu cực thô thiển.
4. **Chuyên gia 4 — Chuyên gia Quản lý Chất lượng & An toàn Người bệnh (QLCL / IPSG):**
   - Thẩm định 6 mục tiêu An toàn người bệnh (IPSG), kiểm soát nhiễm khuẩn, văn hóa báo cáo sự cố không đổ lỗi (`TT 43/2018/TT-BYT`) và tư duy cải tiến PDCA.
5. **Chuyên gia 5 — Chuyên gia Tâm lý Giao tiếp Y khoa & Trải nghiệm Người bệnh:**
   - Thẩm định tính nhân văn, thấu cảm (HEART/AIDET/Teach-Back), bảo mật thông tin nhạy cảm, hạ nhiệt bức xúc người bệnh/người nhà, TeamSTEPPS và giọng điệu trung lập không giáo điều.
6. **Chuyên gia 6 — Giảng viên Điều dưỡng Đại học chuyên khung năng lực Patricia Benner:**
   - Thẩm định sự phân tầng tự nhiên từ Bậc 1 (Tập sự) đến Bậc 5 (Chuyên gia) theo đúng học thuyết Patricia Benner (*From Novice to Expert*), không viết kiểu đúng/sai nhị nguyên hay gãy bậc.
7. **Ngưỡng Thông Qua CVI & Cổng Chống Lặp:**
   - Câu hỏi AI sinh ra chỉ được giữ lại khi đạt **`I-CVI >= 0.83`** (tối thiểu **5/6 chuyên gia** chấm mức 3–4/4) **VÀ** bắt buộc **cả 3 chuyên gia lõi (#1 Điều dưỡng trưởng + #2 Bác sĩ KHNV + #3 Chuyên gia MCQ/SJT) đều chấm >= 3** (`auditAndFilterRealisticQuestions`, chạy song song AI Tầng 1 Local `0đ`).
   - Bắt buộc xác nhận **13/13 nhóm vị trí** (gồm cả `san_phu` và `thanh_trung`) đều đạt `>= 24` tình huống duy nhất (`0%` lặp câu), chuẩn gọi tên *"Phòng khám ..."* (chuẩn hóa `đ → d`, không lặp từ).

## 4. Nguyên Tắc Thiết Kế 5 Phương Án Chống Bẫy Đáp Án (SJT Balance)
- **Xáo trộn thứ tự & ẩn bậc Benner:** Luôn xáo trộn vị trí 5 đáp án (`shuffleOptionsDeterministic`) và loại bỏ `bennerLevel` (`stripBennerLevels`) trước khi hiển thị cho điều dưỡng làm bài.
- **Cân bằng độ dài 5 phương án:** Cả 5 lựa chọn phải có độ dài tương đương nhau (~20–32 từ/lựa chọn), tránh tình trạng B4/B5 luôn dài gấp 2–3 lần B1/B2.
- **Không lộ đáp án "đúng nhất" hay "khác biệt nhất":** Cả 5 lựa chọn đều viết bằng giọng điệu trung lập, chuyên nghiệp và có lý do thực tế riêng trong bối cảnh phòng khám (không viết B1/B2 theo kiểu vô trách nhiệm/cộc lốc và không viết B5 theo kiểu khẩu hiệu hoàn hảo lộ liễu).
