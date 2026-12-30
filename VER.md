# NurseFlow Versioning

## v1.15.1 (30/12/2026, 14:36:00)
### Tích Hợp Quyết Định 4079/QĐ-BYT (28/12/2026) & Nhóm Vị Trí Thứ 13 Phòng Thanh Trùng (`thanh_trung`) Vào Hệ Thống Đánh Giá Năng Lực [QWEN3]
- **Ngân hàng Chống nhiễm khuẩn – Khử khuẩn, Tiệt khuẩn (`src/lib/competency-qd4079-bank.ts`):** Tích hợp chuẩn **Quyết định 4079/QĐ-BYT ngày 28/12/2026** (thay thế QĐ 3671/QĐ-BYT) vào hệ thống khảo sát năng lực điều dưỡng ngoại trú.
- **Tách mới nhóm vị trí thứ 13 (`thanh_trung` — Phòng Thanh trùng / Đơn vị xử lý dụng cụ tập trung):** Bổ sung **26 tình huống thực chiến** bám sát quy trình hấp ướt, ngâm KKMĐC, luồng một chiều bẩn → sạch → vô khuẩn, giám sát 3 tầng (cơ học/hóa học/sinh học/PCD), bảo quản kho vô khuẩn (`22–26°C`, độ ẩm `≤ 60%`) và chính sách thu hồi mẻ lỗi, nâng tổng độ phủ lên **13/13 nhóm vị trí** với ranh giới không can thiệp khám bệnh trực tiếp.
- **Đồng bộ Hội đồng 6 Chuyên gia, Tập san Số 3 & Từ điển thuật ngữ:** Cập nhật căn cứ **QĐ 4079/QĐ-BYT** cho Hội đồng thẩm định 6 Chuyên gia (chấm mù CVI `I-CVI >= 0.83`), cập nhật Tập san Số 3 (`data/magazine-issues.json`, `src/lib/magazine-issues-2026-2027.ts`), bổ sung thuật ngữ viết tắt KSNK/TKTT vào `src/lib/acronym-glossary.ts` và cập nhật quy chuẩn `.agents/rules/outpatient_competency_and_cron_rules.md`.

## v1.15.0 (28/12/2026, 16:03:00)
### Áp Dụng Thí Điểm QĐ 4036/QĐ-BYT (25/12/2026) Vào Khảo Sát Năng Lực 4 Tuần (28/12/2026–18/01/2027) [QWEN3]
- **Ngân hàng 26 tình huống thực chiến ngoại trú (`src/lib/competency-qd4036-bank.ts`):** Phủ đủ **12/12 nhóm vị trí** (tôn trọng tuyệt đối ranh giới KHNV, Tiếp nhận và nhóm Ngoài PK), chia 4 chặng tuần: (1) Nhận định & An toàn trước, (2) Chuyển đổi Nguy cơ `NC` ↔ Vấn đề hiện tại `HT`, (3) Phân tích chuyên biệt không rập khuôn tên bệnh, (4) Ranh giới chuyên môn `[ĐT]` & Tăng cường sức khỏe `TC`. Không hỏi lý thuyết hay nêu mã `DD001–DD178` trong thân câu hỏi/phương án (chỉ ghi dẫn chiếu thí điểm ở `sourceRef`).
- **Ưu tiên 2–3 câu/người/tuần & Cổng chống lý thuyết (`src/lib/competency-ai.ts`, `src/lib/cvi-audit-cache.ts`, `src/lib/competency-fallback-bank.ts`, `src/lib/competency-store.ts`):** Rút ưu tiên câu QĐ 4036 từ kho CVI 6/6 (qua `sourceRefPattern`) và bổ sung ứng viên chấm mù 6 chuyên gia CVI đúng định mức `QD4036_WEEKLY_QUOTA = 3`, tự động tắt sau tuần `2027-01-18`; chặn mã `DD\d{3}` trong `THEORETICAL_CITING_REGEX`.
- **CLI nạp nhanh & Kiểm thử (`scripts/ingest-verified-question-bank.mjs`, `src/lib/__tests__/competency-qd4036.test.ts`):** Bổ sung `--from-qd4036` và 4 unit tests xác minh 0 vi phạm lý thuyết/ảo, đủ 12/12 nhóm, chống lặp xuyên tuần và lọc `sourceRefPattern`.

## v1.14.0 (28/12/2026, 10:10:00)
### Tích Hợp Luật BHXH Mảng BHYT/Y Tế (`19/VBHN-VPQH`) Vào Khảo Sát Năng Lực Điều Dưỡng [QWEN3]
- **Ngân hàng tình huống SJT Luật BHXH mảng BHYT/Y tế (`src/lib/competency-luat-bhxh-bhyt-bank.ts`, `src/lib/competency-fallback-bank.ts`):** Bổ sung `12` tình huống SJT 5 bậc Patricia Benner (`29–34` từ/phương án, loại trừ hoàn toàn Ngoài PK `dieu_duong_tong_quat` & `san_phu`) bám sát **Luật BHXH số `41/2024/QH15` (VBHN `19/VBHN-VPQH`, xác thực `12/02/2026`)**, gồm kiểm tra hợp đồng KCB BHYT, chứng từ nghỉ việc hưởng BHXH/ốm đau/thai sản, bệnh nặng, Hội đồng GĐYK và phơi nhiễm HIV nghề nghiệp.
- **Tích hợp AI sinh đề, Hội đồng 6 Chuyên gia & Kho CVI `6/6` (`src/lib/competency-ai.ts`, `src/lib/independent-expert-panel.ts`, `src/lib/cvi-verified-bank.ts`, `scripts/ingest-verified-question-bank.mjs`, `data/cvi-verified-question-bank.json`):** Cập nhật căn cứ `19/VBHN-VPQH` vào khối `bhytFocusBlock` và Chuyên gia `#2`; thêm cờ CLI `--from-luat-bhxh` và chấm mù CVI 6 Chuyên gia (`0đ`) nạp thành công **`7/12` câu đạt `6/6`** vào kho Verified Bank (tổng **`85` câu**).

## v1.13.0 (28/12/2026, 08:34:00)
### Tích Hợp Luật Khám Bệnh, Chữa Bệnh (`214/2026/VBHN-LQ-VPQH`) Vào Khảo Sát Năng Lực Điều Dưỡng [QWEN3]
- **Ngân hàng tình huống SJT Luật KBCB (`src/lib/competency-luat-kbcb-bank.ts`, `src/lib/competency-fallback-bank.ts`):** Bổ sung 14 tình huống SJT 5 bậc Patricia Benner phủ 6 miền năng lực và 12 nhóm vị trí ngoại trú, trích dẫn chính xác từng điều khoản Luật Khám bệnh, chữa bệnh số `15/2023/QH15` (VBHN `214/2026/VBHN-LQ-VPQH`, xác thực `23/12/2026`), có kiểm soát mốc hiệu lực Luật Dân số `113/2025/QH15` (`01/07/2026`) và Luật `54/2026/QH16` (`01/03/2027`).
- **Tích hợp AI sinh đề, Hội đồng 6 Chuyên gia & Kho CVI `6/6` (`src/lib/competency-ai.ts`, `src/lib/independent-expert-panel.ts`, `src/lib/cvi-verified-bank.ts`, `scripts/ingest-verified-question-bank.mjs`, `data/cvi-verified-question-bank.json`):** Bổ sung căn cứ VBHN `214/2026` cho bộ sinh đề và Chuyên gia #2 Pháp lý Y tế; thêm cờ CLI `--from-luat-kbcb` và chạy thẩm định mù CVI 6 Chuyên gia (`0đ`) nạp thành công **`11/14` câu đạt `6/6`** vào kho Verified Bank (tổng **`78` câu**).

## v1.12.15 (26/12/2026, 07:47:00)
### Vận Hành Máy Chính `SERVERLAPTOP`: Nâng Cấp ShopAIKey Router `v2.5.0` & Đăng Ký Đủ 15 Tác Vụ Strict Free 0đ [QWEN3]
- **ShopAIKey Smart Router (`127.0.0.1:8787`):** Cập nhật từ `v2.3.0` lên **`v2.5.0`** (giữ nguyên `data/` và `config.json`), xác minh trực tiếp `/health` và luồng `X-Strict-Free-Only: 1` qua `freellmapi` đạt `HTTP 200`, chi phí `0đ`.
- **Lịch Tự Động Local (`scripts/install-all-local-tasks.ps1`, `scripts/cron-host-owner.json`):** Đồng bộ repo về `origin/main` (`815883b`), xác minh cú pháp `scripts/local-task-runner.mjs` & `scripts/pregenerate-weekend-surveys.mjs` (`SYNTAX_OK`), và đăng ký đủ **15 tác vụ `NurseFlow_*`** (`Priority = 4`) chạy từ tối Thứ Năm `18:00` (100% Strict Free 0đ).

## Cập nhật Bảo mật & Tối ưu DRY (22/12/2026)
### Củng Cố Bảo Mật Toàn Bộ 50 API Routes & Tối Ưu DRY Kiến Trúc [QWEN3]
- **Khóa xác thực & cách ly Ngoài PK trên toàn bộ 50 API Routes (`4b61515`, `894c081`):**
  - Khóa các endpoint ghi dữ liệu công khai, chặn fallback secret trên Production và đồng bộ kiểm tra quyền quản lý (`checkCompetencyManagerAccess` / `verifyCronRequest`) xuyên suốt toàn bộ API routes.
  - Siết xác thực và cách ly tuyệt đối dữ liệu nội bộ khỏi nhóm Điều dưỡng Ngoài PK trên 11 API routes còn sót; bổ sung header `Authorization: Bearer ${CRON_SECRET}` cho các script gọi nội bộ (`scripts/auto-generate-week.mjs`, `scripts/email-leaves.mjs`, `scripts/notify-leaves.mjs`).
- **Tối ưu DRY & chuẩn hóa mã nguồn (`08d9c40`, `f25faa1`, `1943bd0`):**
  - Gom helper ký/xác thực HMAC, thống nhất kiểm tra quyền cron (`src/lib/cron-auth.ts`) và tách tệp rule dưới trần 24 KB.
  - Gom helper duyệt/hủy phép, loại bỏ boilerplate Google Sheets trên 3 store và hợp nhất 5 script nạp lịch tuần về 1 runner chung.
  - Tái sử dụng `DEFAULT_COMPETENCY_MANAGER_EMAILS` từ `src/lib/actor-resolver.ts` trong `smart-adjust-trigger-button.tsx` thay cho danh sách email cứng riêng lẻ.

## v1.12.14 (19/12/2026, 20:48:00)
### Nâng Cấp Nhận Xét Thực Chiến 6 Mentor (`/phat-trien`) Chuẩn `authentic-voice-writer` & Sắp Xếp Danh Sách Hoàn Tất Theo Thời Gian Mới Nhất [QWEN3]
- **Nhận xét 6 Mentor đi sát thực tế ca làm & GAP cá nhân (`src/lib/competency-mentor-guidance.ts`, `src/lib/competency-ai.ts`, `src/app/api/competency/survey/route.ts`, `src/components/competency/personal-mentor-panel.tsx`, `tests/unit/competency-mentor-guidance.test.ts`):**
  - Truyền trực tiếp `questions` + `responses` vào `buildSixExpertMentorGuidance` để 6 Mentor neo vào tình huống bài làm thật (ẩn tuyệt đối điểm số, bậc Benner, mã `HS-*` và tên vị trí).
  - Tận dụng đầy đủ `strength`/`observedEvidence` và `gap`/`identifiedRisk` từ Hội đồng 6 Chuyên gia AI; thu gọn mỗi thẻ Mentor còn 2 khối sắc nét (**Điểm đang làm chắc tay** và **Điểm nên soi lại** kèm thao tác thực chiến cá nhân tự chỉnh ngay trong ca), bỏ hẳn dòng khẩu hiệu `projectLink` và khối `Thử ngay tuần này` mang tính vẽ quy trình.
  - Siết prompt `evaluateCompetencyWith6ExpertPanel` theo chuẩn WP:AISIGNS: cấm nêu tên mô hình lý thuyết sách vở (`ABCDE`, `IPE`, `SBAR`, `PDCA`, `Stop Work`...), cấm khẩu hiệu quản trị vĩ mô và cấm đề xuất điều dưỡng đi xây dựng quy trình toàn phòng khám.
- **Dashboard Quản lý (`src/components/competency/manager-competency-dashboard.tsx`):**
  - Sắp xếp danh sách `Thành viên đã hoàn tất` và `Thành viên đang làm dở` theo thời gian hoạt động khảo sát mới nhất lên đầu (`compareByLatestActivityDesc`) giúp dễ nhận diện người vừa làm bài.
- **Chấm lại dữ liệu tuần `2026-12-14`:** Chạy lại `evaluate-completed-surveys-local.mjs --week=2026-12-14 --fresh` cập nhật trực tiếp 6/6 chuyên gia theo prompt thực chiến mới cho toàn bộ bài đã hoàn tất trong tuần.

## v1.12.13 (2026-12-19)
### Mini-Game "Vườn Năng Lực — Góc Giải Lao" Trên `/phat-trien` (2 Chế Độ Theo Tâm Trạng, Nhiệm Vụ Tra Cứu & Vườn Chung Tập Thể Ẩn Danh) [QWEN3]
- **Lõi Mini-Game 0đ & Kho Tra Cứu Nhanh (`src/lib/relax-garden.ts`, `src/lib/relax-garden-store.ts`, `src/lib/sheet-document-store.ts`):**
  - Xây dựng Cây Năng Lực 6 Nhánh tương ứng 6 miền (`C1..P3`) tách bạch hoàn toàn khỏi điểm Radar và dữ liệu nghiên cứu khảo sát cuối tuần; tổng hợp **Vườn Chung Tập Thể** ẩn danh 100% (không bảng xếp hạng cá nhân, không điểm số/bậc Benner).
  - Tái sử dụng 100% kho tri thức sẵn có (`acronym-glossary.ts`, Tập san Điều dưỡng, quy chuẩn ngoại trú `TT 51/2017`, `TT 43/2018`, `TT 16/2018`, `TT 20/2021`, `TT 32/2023`, `TT 46/2026`, `TT 25/2026`, `QĐ 130/QĐ-BYT`) với **0đ AI runtime**; tự động lọc sạch nội dung HIS/BHYT nội bộ đối với nhóm Điều dưỡng Ngoài PK (`isExternalOnly`).
  - Lưu trữ đồng bộ đa thiết bị bằng 1 Marker-Row duy nhất (`id: "relax-garden-state"`, `staffId: "__relax_garden__"`) qua `SheetDocumentStore`, bảo toàn 100% `SHEET_HEADERS` trên Google Sheets.
- **API & Giao Diện Mobile-First (`src/app/api/competency/garden/route.ts`, `src/components/competency/relax-garden-panel.tsx`, `src/app/phat-trien/page.tsx`, `src/components/competency/mobile-survey-runner.tsx`, `src/components/competency/owner-participant-view-bar.tsx`):**
  - Thêm tab riêng **Góc Giải Lao** trên `/phat-trien` (hỗ trợ đầy đủ Google OAuth, Email OTP, link mã hóa `?t=` và chế độ xem thử chỉ đọc của Chủ dự án `?as=`) kèm banner mời nhẹ vào ngày thường (Thứ 2–Thứ 6) khi cổng khảo sát cuối tuần đóng.
  - Hỗ trợ 2 chế độ chơi theo tâm trạng: **Thư giãn 1 phút** (quẹt thẻ nhanh 1 tay) và **Động não 2 phút** (ghép 4 cặp thuật ngữ/quy chuẩn), kết hợp nhiệm vụ **Tra cứu có thưởng nhẹ** (+2 giọt/ngày theo giờ VN `Asia/Ho_Chi_Minh`) và đồng bộ gom nhịp (debounce 1.5s) chống quá tải Google Sheets API.
- **Kiểm Thử (`src/lib/__tests__/relax-garden.test.ts`):** Bổ sung bộ test xác minh lọc Ngoài PK, tưới nhánh cây, giới hạn 1 lần/ngày giờ VN, tính ẩn danh Vườn Chung và cách ly Marker-Row.

## v1.12.12 (2026-12-18)
### Kho Tình Huống Chuyên Môn Thực Tế Tại Phòng Khám: Bảng Tra Nhanh Đo Sinh Hiệu KSK (`HD-KSK-SH02 v1.1`) & 22 Tình Huống 11 Chuyên Khoa (IPE) [QWEN3]
- **Khởi tạo Kho Tình huống Thực tế tại Phòng khám (`src/lib/competency-clinic-practice-bank.ts`, `src/lib/competency-clinic-specialty-bank.ts`, `src/lib/competency-fallback-bank.ts`):**
  - Tích hợp **9 tình huống SJT chuẩn 5 bậc Patricia Benner** bám sát **HD-KSK-SH02 (v1.1 — 18/12/2026)** cho nhóm `sinh_hieu`, `ksk`, mở rộng sang `phong_kham` (phối hợp luân chuyển) và `khnv` (giám sát hồ sơ HMEDIC): đủ 4 chỉ số, chốt ô Thể lực theo cột BMI khớp HMEDIC, ghi trung thực HA/Mạch khoanh đỏ chuyển BS Nội, kỹ thuật đo chuẩn & mức Loại IV, Cờ đỏ Loại V, quy tắc lấy mức nặng nhất, ngưỡng khám tuyển `QĐ 1613/BYT-QĐ` và bảng tra nhanh 5 giây.
  - Tích hợp trọn bộ **22 tình huống chuyên môn thực tế tại 11 chuyên khoa ngoại trú** (BSGĐ, Sản – Phụ khoa, Ngoại khoa, Nội khoa, Da liễu, Mắt, TMH, RHM, Độc chất, Dị ứng – Miễn dịch lâm sàng, YHCT) gắn năng lực nhận diện cờ đỏ, ứng đáp an toàn và phối hợp liên chuyên khoa (IPE), tuân thủ 100% `[P0-OPS-26]` (không lọt mã văn bản/mô hình lý thuyết vào thân câu và 5 phương án).
- **Đồng bộ Fact Sheet Hội đồng 6 Chuyên gia & Ghim ưu tiên kỳ khảo sát tới (`src/lib/independent-expert-panel.ts`, `docs/quy-trinh-thuc-te/`, `src/lib/__tests__/competency-clinic-practice-bank.test.ts`):**
  - Cập nhật `NEUTRAL_OUTPATIENT_FACILITY_FACT_SHEET` với quy chuẩn `HD-KSK-SH02 (v1.1)` và phối hợp liên chuyên khoa (IPE) 11 chuyên khoa để Hội đồng 6/6 Chuyên gia chấm CVI chính xác, không chấm rớt nhầm quy định nội bộ mới ban hành.
  - Nạp 5 mục bài học thực tế trạng thái `pinned` vào `practicalLessonsRegistry` trên Google Sheets (tầng `position_group`: `sinh_hieu`, `ksk`, `phong_kham`, `thu_thuat`) để ưu tiên đưa ngay vào kỳ khảo sát cuối tuần gần nhất; lưu tư liệu chuẩn vào `docs/quy-trinh-thuc-te/`.

## v1.12.11 (2026-12-16)
### Tối Ưu ShopAIKey 100% `economy` + Local Auto `0đ`, Vá Lỗi Khớp `staffId` Ngoài PK & Nâng Cấp Văn Phong Thành Quả Tập Thể [QWEN3]
- **Tối ưu chi phí Hội đồng 6 Chuyên gia & định tuyến Local 0đ (`src/lib/independent-expert-panel.ts`, `src/lib/competency-ai.ts`, `src/lib/shopaikey-expert-gateway.ts`, `tests/unit/shopaikey-expert-gateway.test.ts`):**
  - Hạ toàn bộ 2 vị trí model `standard` đắt/chậm về 100% nhóm `economy` (Chuyên gia #6 Red-Team: `gpt-4.1-mini` / fallback `claude-haiku-5-5`; sinh & viết lại câu hỏi: `claude-haiku-5-5` → `gpt-4.1-mini` → `gemini-3.1-flash-lite`), giữ nguyên đủ 4 họ model độc lập cùng `local_qwen3`.
  - Bật mặc định header `X-Force-Free-Upstream: 1` (ưu tiên FreeLLMAPI `127.0.0.1:8788`, 0đ) riêng cho nhánh Local Router (`!VERCEL`), tắt hoàn toàn trên Vercel Production (`VERCEL=1`).
- **Vá lỗi lệch tỷ lệ tham gia nhóm Ngoài PK (`src/lib/competency-weekly-report.ts`, `tests/competency-weekly-report.test.ts`):**
  - Sửa `staffId: ext.id` (bỏ tiền tố `ext:` thừa) giúp khớp đủ 7 nhân sự Ngoài PK (khôi phục tỷ lệ Tuần 50 từ `11/24 = 46%` về đúng `13/24 = 54%`, ghi nhận đủ Vũ Thanh Hiền và Nguyễn Hữu Nhân).
- **Nâng cấp trải nghiệm & nội dung Thành quả Tập thể (`src/components/competency/weekly-team-report-view.tsx`, `src/lib/competency-weekly-report.ts`):**
  - Bỏ hiển thị dòng cảnh báo nội bộ của Hội đồng 6 chuyên gia khỏi màn hình Tập thể; bật ngắt đoạn (`whitespace-pre-line`) trên Web và Email.
  - Viết lại toàn bộ `teamNarrative`, `projectValueHighlights`, `collectiveStrengths`, `upcomingSupportFocus` và insight 6 miền `C1..P3` theo giọng chân thành, bám diễn tiến nhiều tuần, loại trừ miền `focus` khỏi mục *Điểm sáng* và xóa bỏ văn phong lặp khuôn/sáo rỗng.

## v1.12.10 (2026-12-13)
### Cá Nhân Tự Hủy Phép Đã Duyệt (Tuần Sau Tự Động, Trong Tuần Gợi Ý Vị Trí & ĐD Nghĩa Duyệt) [QWEN3]
- **Logic Thuần & Lưu Trữ Không Đổi `SHEET_HEADERS` (`src/lib/leave-cancel-logic.ts`, `src/lib/types.ts`, `src/lib/constants.ts`, `src/lib/leave-logic.ts`):**
  - Phân loại phạm vi theo múi giờ Việt Nam (`Asia/Ho_Chi_Minh`): ngày từ **Thứ 2 tuần sau** trở đi là `future_week` (tự động hủy ngay), ngày rơi vào **tuần hiện tại (T2–T6)** là `intra_week` (chờ ĐD Nghĩa duyệt).
  - Lưu yêu cầu hủy phép trong tuần bằng marker row sạch (`staffId: "__cancel_req__:<staffId>"`, `status: "cancel_pending"`) trên tab `leave_requests`, bảo toàn 100% `SHEET_HEADERS` và không ảnh hưởng thống kê/quota/lịch.
  - Bổ sung thuật toán `generateReturnToWorkPlan` gợi ý vị trí bố trí khi quay lại làm việc (ưu tiên vị trí đúng chuyên môn đang thiếu định mức hoặc giảm tải cho người đang trực thay) và hỗ trợ hủy cả ngày hoặc nửa buổi Sáng/Chiều cho mọi loại nghỉ đã duyệt (`Phép`, `Ốm`, `Đi học`).
- **Luồng Email, Server Actions & Duyệt 1 Chạm (`src/lib/email-service.ts`, `src/app/dang-ky-phep/actions.ts`, `src/app/api/leave/cancel-approve/route.ts`):**
  - **Tuần sau:** Tự hủy ngay và chỉ gửi email xác nhận riêng tới cá nhân (không thông báo Tiến & Nghĩa).
  - **Trong tuần:** Gửi email duyệt 1 chạm (chữ ký HMAC, chống duyệt trùng idempotent) kèm bảng gợi ý vị trí tới ĐD Nghĩa (`nghiadn.pk@pnt.edu.vn`); khi Nghĩa duyệt (qua Email hoặc Web) mới chính thức hủy phép, cập nhật phân công (nếu chọn) và gửi email thông báo tới cá nhân cùng Quản lý Tiến (`tienmed@gmail.com`).
- **Giao Diện Cổng Nhân Sự Cá Nhân & Kiểm Thử (`src/components/leave-portal/cancel-approved-leave-modal.tsx`, `my-upcoming-leaves-card.tsx`, `my-leave-stats-view.tsx`, `manager-pending-approvals.tsx`, `src/app/dang-ky-phep/page.tsx`, `tests/unit/leave-self-cancel.test.ts`):**
  - Bổ sung thẻ **Lịch nghỉ đã duyệt sắp tới** trên tab *Đăng ký phép*, nút **Hủy phép** trên bảng *Thống kê phép* và khu vực **Yêu cầu hủy phép trong tuần chờ ĐD Nghĩa duyệt** kèm chọn vị trí bố trí trên tab *Duyệt phép*.

## v1.12.9 (2026-12-13)
### Vòng Lặp Động Lực & Giá Trị 2 Chiều Cho Cá Nhân Người Làm Khảo Sát Hàng Tuần (`/phat-trien`) [QWEN3]
- **Module Giá Trị Cá Nhân 2 Chiều (`src/lib/competency-participant-value.ts`, `src/lib/__tests__/competency-participant-value.test.ts`):**
  - Trả lời trực diện 4 câu hỏi cốt lõi của cá nhân điều dưỡng với **ngữ điệu phân hóa tự động cho 3 nhóm** (`Nội bộ PK / RHM`, `Nữ hộ sinh / Sản-Phụ`, `Điều dưỡng Tổng quát ngoài PK`) và bộ lọc `sanitizeNurseFacingCopy` khóa tuyệt đối điểm số, bậc Benner 1–5, Hội đồng 6 chuyên gia và 2 mảng định hướng quản lý.
  - **Điểm chạm 1 (Trước khi làm — `buildWeeklyMissionBrief`):** Thẻ *"Tuần này làm để làm gì?"* cá nhân hóa gọn 3 dòng (Chủ đề mới 100% tuần này • Tiếp nối kỳ trước • Nhận lại ngay sau khi làm).
  - **Điểm chạm 2 (Ngay sau hoàn tất — Lai 2 tầng `0đ` chi phí thêm):** `buildPracticalTakeaways` cung cấp ngay 2–3 **Góc nhìn & Mẹo thực hành đời thực mang về áp dụng tuần tới** (tức thời `< 5ms` + làm sâu từ khóa `takeaways` của AI nội viện trong `generateLongitudinalNarrativeWithAI`) kèm `buildImmediateContributionSummary` ghi nhận đóng góp tức thì (số tình huống, phản hồi lý do bỏ qua 1-chạm, góp ý ẩn danh).
  - **Điểm chạm 3 (Trong tuần & Giữ nhịp tuần sau):** `buildCollectiveImpactBridge` nối tự động Báo cáo Thành quả Tập thể thứ Hai lên ngay tab *Khảo sát của tôi* (*"Từ tiếng nói của bạn & đồng nghiệp → Dự án đã làm gì?"*); `buildCompanionJourneySummary` thay khối 4 giai đoạn hành chính bằng **Nhịp đồng hành tự nhiên** (4 mốc `1 / 4 / 8 / 12` kỳ, không phạt khi lỡ tuần) kèm 1 dòng **"Hẹn gặp bạn cuối tuần tới"** cá nhân hóa.
- **API & Giao Diện Mobile 3 Trạng Thái (`src/app/api/competency/survey/route.ts`, `src/lib/competency-ai.ts`, `src/components/competency/participant-value-cards.tsx`, `src/components/competency/mobile-survey-runner.tsx`):**
  - Tích hợp trọn vẹn `participantValue` (GET) và `participantValuePatch` (POST submit cập nhật tức thời không cần tải lại trang), giữ nguyên 100% `SHEET_HEADERS`.
  - Tối ưu mật độ hiển thị trên điện thoại theo đúng 3 trạng thái (*Trước khi làm* → *Vừa hoàn tất* → *Trong tuần*), mỗi trạng thái nổi bật 1 thẻ trọng tâm và thu gọn nhật ký các kỳ cũ trong `<details>`.

## v1.12.8 (2026-12-13)
### Hệ Thống Nhật Ký Đề Án Theo Tuần (Phi Kỹ Thuật, 100% Ẩn Danh) Làm Minh Chứng Phát Triển Dự Án [QWEN3]
- **Lõi Tổng Hợp & Cổng Kiểm Toán Ẩn Danh (`src/lib/project-journal.ts`, `src/lib/project-journal-service.ts`, `src/lib/types.ts`):**
  - Thiết kế chuẩn 6 mục PDCA & Quản trị Đề án Y tế hoàn toàn phi kỹ thuật (Mục tiêu tuần → Hoạt động Đề án đã triển khai → Kết quả & Minh chứng định lượng 100% ẩn danh → Khó khăn & Điều chỉnh nghiệp vụ PDCA → Bài học & Kế hoạch tuần tới → Ghi nhận thực tế của Chủ dự án).
  - Tích hợp cổng kiểm toán ẩn danh tuyệt đối (`auditProjectJournalPrivacy` & `sanitizeProjectJournalForPrivacy`) chặn 100% họ tên, email, mã nhân sự để dùng trực tiếp làm minh chứng nộp Ban Giám đốc / Hội đồng Đề án / Sở Y tế.
  - Lưu trữ dạng Marker-Row `project-journal-${weekKey}` (`__project_journal__`) trên tab `competency_surveys`, bảo toàn 100% `SHEET_HEADERS` và ẩn tuyệt đối khỏi giao diện Điều dưỡng.
- **Tự Động Hóa Sáng Thứ Hai 00:15 & Truy Hồi Lịch Sử (`src/lib/competency-weekly-report.ts`, `scripts/sync-project-journals.mjs`):**
  - Tự động tổng hợp bản nháp Nhật ký tuần vào mỗi sáng Thứ Hai `00:15` ngay trong luồng `generateAndSaveWeeklyEvaluationReports`, bảo toàn tuyệt đối Ghi nhận thực tế của Chủ dự án và không ghi đè các tuần đã chốt (`finalized`).
  - Truy hồi đầy đủ Tuần 1 (Tuần 49: `30/11/2026 – 06/12/2026`) và Tuần 2 (Tuần 50: `07/12/2026 – 13/12/2026`) lên Google Sheets và xuất đồng bộ bộ hồ sơ minh chứng vào `docs/detai-dieuduong-2027/nhat-ky-tuan/` (từng tuần + Sổ Tổng hợp `.md` & `.doc` khổ A4).
- **API & Giao Diện Tab "Nhật ký Đề án" Trên Dashboard Quản Lý (`src/app/api/competency/project-journal/route.ts`, `src/lib/project-journal-export.ts`, `src/components/competency/project-journal-panel.tsx`, `manager-competency-dashboard.tsx`):**
  - Bổ sung tab thứ 6 **Nhật ký Đề án** cho Chủ dự án xem chuỗi tuần, tổng hợp lại số liệu, chỉnh sửa/bổ sung Ghi nhận thực tế, chốt minh chứng (`draft` ↔ `finalized`) và xuất 1 chạm sang **Word (`.doc` A4)**, **In / Lưu PDF**, **Markdown (`.md`)** cho từng tuần hoặc **Sổ Nhật ký Tổng hợp nhiều tuần**.

## v1.12.7 (2026-12-12)
### Khảo Sát 100% Xoay Quanh Vị Trí Đã Chọn, Tổ Thẩm Định 3 Chuyên Gia Hỗ Trợ Chủ Dự Án & Mã Màu Xanh/Cam/Đỏ/Tím Tự Focus [QWEN3]
- **Tổ Thẩm Định Chuyên Môn Hỗ Trợ Chủ Dự Án (`src/lib/competency-owner-advisory-panel.ts`):**
  - Tách biệt hoàn toàn khỏi Hội đồng 6 Chuyên gia đánh giá độc lập bản khảo sát (CVI), gồm 3 chuyên gia chiến lược nhân sự y tế (Quản trị Nhân lực & Quy hoạch Điều dưỡng, Cố vấn Tố chất & Thích ứng Nghề nghiệp, Giám đốc Điều hành & Chiến lược Phòng khám), chạy 100% AI Tầng 1 Local (`0đ`).
  - Tự động chạy sau mỗi kỳ khảo sát (sáng Thứ Hai `11:30` trong `generateAndSaveWeeklyEvaluationReports`) và hỗ trợ chạy lại thủ công trên Dashboard Quản lý.
- **Hệ Thống Mã Màu Trạng Thái & Cơ Chế Tự Focus Dần Theo Thời Gian (`src/lib/competency-orientation.ts`, `competency-survey-assembler.ts`, `competency-fallback-bank.ts`, `competency-ai.ts`):**
  - Phân loại khách quan qua chuỗi nhiều đợt khảo sát: **Xanh** (Phù hợp: TB `>= 3.5` hoặc tăng trưởng rõ qua `>= 2` đợt), **Cam** (Chưa cải thiện sau `>= 2` đợt), **Đỏ** (Không phù hợp sau `>= 3` đợt liên tiếp — gợi ý bỏ chọn), **Tím** (Vị trí mới Tổ Thẩm định gợi ý tự động thêm, tối đa 1–2 vị trí/người).
  - Khi nhân sự đã được chọn `>= 1` vị trí, **100% câu hỏi khảo sát tuần** xoay quanh đúng danh sách vị trí đã chọn (tạm fallback vị trí chính khi chưa chọn vị trí nào); tự động tăng tỉ trọng & độ sâu chuyên sâu cho vị trí Xanh/Mục tiêu lâu dài, giữ mức gọn `2–3` câu/kỳ cho vị trí Đỏ nếu Chủ dự án vẫn giữ chọn để phân tích tiếp.
- **API & Giao Diện Chủ Dự Án (`src/app/api/competency/admin/route.ts`, `pregenerate/route.ts`, `manager-competency-dashboard.tsx`):**
  - Gắn trực tiếp màu Xanh/Cam/Đỏ/Tím + điểm TB & số đợt trên từng nút chọn vị trí; bổ sung nút 1 chạm **Chọn làm mục tiêu lâu dài**, bỏ chọn vị trí gợi ý Tím (`×`), và hộp cảnh báo **Cam → Đỏ** kèm 2 nút **Bỏ chọn vị trí này** / **Vẫn giữ để phân tích tiếp** (ẩn tuyệt đối phía giao diện Điều dưỡng `/phat-trien`, không đổi `SHEET_HEADERS`).

## v1.12.6 (2026-12-12)
### Vòng Phản Hồi Kinh Nghiệm Thực Tiễn Chuyên Gia 3 Tầng (Closed-Loop PDCA) Điều Chỉnh Câu Hỏi Tuần Tiếp Theo [QWEN3]
- **Mô-đun Lõi & Lưu Trữ Marker-Row An Toàn (`src/lib/competency-practical-lessons.ts`, `src/lib/competency-store.ts`, `src/lib/types.ts`):**
  - Tự động chuyển hóa đánh giá độc lập 6/6 chuyên gia từng bài trả lời (`gap`, `identifiedRisk`, `nextWeekAction`), điểm bất đồng chuyên gia (vùng xám thực chiến) và phản biện 6 chuyên gia ở Báo cáo tuần thành **Kho Kinh nghiệm Thực tiễn 3 tầng** (`Toàn Đề án` / `Nhóm vị trí` / `Cá nhân hóa`).
  - Lưu trữ bằng Marker-Row `practical-lessons-registry` (`staffId = "__practical_lessons__"`) trên tab `competency_surveys`, bảo toàn 100% `SHEET_HEADERS` và tự tinh gọn dưới 44KB.
  - Vòng đời PDCA chống loãng prompt (chỉ nạp mục hiệu lực trong cửa sổ 4 tuần gần nhất hoặc đang `pinned`), tự động đề xuất khép vòng **"Đã cải thiện"** khi nhân sự/nhóm đạt trung vị Benner `>= 3.2` đồng thuận và không còn bị nhắc lại khoảng trống, hỗ trợ xuất **Nhật ký Kinh nghiệm Thực tiễn Đề án (PDCA Markdown)**.
- **Tích Hợp Toàn Diện 3 Điểm Chạm (`src/lib/competency-ai.ts`, `src/lib/competency-survey-assembler.ts`, `src/lib/competency-weekly-report.ts`, `pregenerate/route.ts`, `survey/route.ts`):**
  - Tự động tổng hợp kinh nghiệm ngay sau Báo cáo tuần Thứ Hai `11:30` (`generateAndSaveWeeklyEvaluationReports`) ở trạng thái tự kích hoạt có kiểm soát cho đợt sinh đề Thứ Sáu `16:45`.
  - (1) Dành 4–6 câu/bộ chuyển hóa thành tình huống thực chiến kiểm chứng khoảng trống & vùng xám tuần trước (cách ly bài học nội bộ khỏi Điều dưỡng ngoài PK); (2) Bổ sung tiêu chí thực chiến vào Hội đồng 6 chuyên gia chấm CVI; (3) Gắn nhãn truy vết nội bộ (`practicalLessonIds`, `practicalLessonNote`) chỉ hiển thị cho Quản lý và xóa sạch qua `stripBennerLevels` phía Điều dưỡng.
- **API & Giao Diện Quản Trị Chủ Dự Án (`src/app/api/competency/admin/route.ts`, `src/components/competency/practical-lessons-panel.tsx`, `manager-competency-dashboard.tsx`):**
  - Bổ sung bảng quản trị **Kinh nghiệm Thực tiễn từ 6 Chuyên gia (PDCA)** cho phép Chủ dự án lọc 3 tầng/trạng thái, chạy rút kinh nghiệm thủ công, ghim ưu tiên, chỉnh sửa, xác nhận Đã cải thiện, tắt/bật lại, thêm bài học từ quan sát thực tế và tải Nhật ký PDCA (`.md`).

## v1.12.5 (2026-12-10)
### Theo Dõi VTYT Tiêu Hao Cá Nhân Theo Phòng Chuyên Khoa (Phương Án 2) Đồng Bộ Tự Động Từ HIS [QWEN3]
- **Phân Công Chuẩn 23 Phòng ↔ 14 Điều Dưỡng & Logic Cảnh Báo Sớm (`src/lib/vtyt-assignments.ts`, `src/lib/vtyt-store.ts`):**
  - Chuẩn hóa bảng phân công Phương án 2 (bản hiệu chỉnh: Phúc Anh phụ trách chính Tiếp nhận; Thịnh phụ trách Đo sinh hiệu & Nội soi tạm ngưng; Lyna phụ trách Nội Thần kinh giảm tải cho Liên; Nhiên phụ trách Da liễu & Chăm sóc da), ánh xạ 1-1 với `TM_PHONGBAN` và `TM_KHODUOC` (Tủ trực) trên HIS `PKPNT_HIS_PRO`.
  - Lưu snapshot theo từng phòng/tháng dưới dạng marker row (`vtyt-room-${monthKey}-${roomCode}`, `staffId = "__vtyt_monthly__"`) trên tab `competency_surveys`, giữ nguyên 100% `SHEET_HEADERS` và không lưu họ tên bệnh nhân (chỉ lưu Mã Y tế `MAYTE` để bảo mật PII).
  - Tích hợp 3 lớp **Cảnh báo sớm**: quá hạn dùng (`expired`), cận hạn dùng `<= 60` ngày (`near_expiry` từ `TT_DUOC_CHUNGTU_SOLONHAP.HANDUNG`) và sắp hết hàng (`low_stock`: tồn còn `<= 25%` đầu kỳ hoặc đủ dùng `< 5` ngày làm việc).
- **Cầu Nối Đồng Bộ HIS Chỉ Đọc & Lịch Chạy Ngầm (`scripts/sync-vtyt-from-his.mjs`, `scripts/local-task-runner.mjs`, `scripts/install-all-local-tasks.ps1`):**
  - Truy vấn 100% chỉ đọc (`SELECT`) vào `PKPNT_HIS_PRO` (`TT_DUOC_TONKHO`, `TT_DUOC_CHUNGTU_SOLONHAP`, `TT_DUOC_CHUNGTU`/`CHITIET`, `TT_PHAUTHUAT_VTYT`), tính cân đối Tồn đầu kỳ, Nhập bù trong tháng, Đã nhập trong tháng và Tồn còn lại.
  - Bổ sung 2 tác vụ chạy ngầm chuẩn `[P0-NO-CONSOLE-FLASH]` (`NurseFlow_VTYT_HIS_Sync_1130` & `NurseFlow_VTYT_HIS_Sync_1630` — T2–T6).
- **API & Giao Diện Di Động App Cá Nhân (`src/app/api/vtyt/{monthly,sync}/route.ts`, `src/app/vtyt/page.tsx`, `src/components/vtyt/personal-vtyt-dashboard.tsx`, `src/app/ca-nhan/page.tsx`, `src/components/mobile-portal/mobile-bottom-nav.tsx`):**
  - Gắn lối tắt **VTYT phòng tôi** ngay trên `/ca-nhan` và thanh điều hướng đáy `MobileBottomNav`.
  - Hiển thị thống kê theo tháng (`mm/yyyy`) từng loại VTYT (Tồn đầu kỳ, Đã nhập tháng, Tồn còn lại, Cảnh báo sớm); ấn vào từng mặt hàng để mở chi tiết **Ngày nhập (`dd/mm/yyyy`) | Mã Y tế | Số lượng** cùng thông tin **Số lô & Hạn dùng (FIFO)**; Quản trị/KHNV được lọc xem toàn bộ 14 điều dưỡng / 23 phòng.

## v1.12.4 (2026-12-08)
### Tách Biệt Tuyệt Đối Thành Quả Tập Thể Nội Bộ & Tập Thể Ngoài Phòng Khám, Sửa Lỗi Lệch ID `ext:` & `timelineTrend` [QWEN3]
- **Sửa Lỗi Lệch Số Liệu & Tách 2 Cụm Độc Lập (`src/lib/types.ts`, `src/lib/competency-store.ts`, `src/lib/competency-weekly-report.ts`):**
  - Sửa lỗi gắn thừa tiền tố `ext:` cho thành viên ngoài phòng khám (dùng đúng `staffId` gốc `ext-...`, đồng bộ 100% với `competency-participation.ts` và tương thích ngược `crossTrainingTargets`).
  - Chuẩn hóa `timelineTrend` lọc đúng theo tập nhân sự mục tiêu (loại trừ `role=admin` và marker hệ thống `__...__`), chấm dứt lệch số giữa KPI tổng quan và bảng diễn tiến tuần.
  - Bổ sung marker row `weekly-eval-team-external-${weekKey}` (`__eval_team_external__`) trên tab `competency_surveys` (giữ nguyên `SHEET_HEADERS`) và tách biệt hoàn toàn `teamReport` (chỉ tính Tập thể Nội bộ) với `teamExternalReport` (chỉ tính Tập thể Ngoài PK); nâng cấp `auditTeamReportPrivacy` kiểm tra thêm rò rỉ chéo nhóm.
- **Cách Ly Tuyệt Đối Ở Tầng API & Giao Diện (`src/app/api/competency/weekly-reports/route.ts`, `weekly-team-report-view.tsx`, `weekly-owner-report-view.tsx`, `scripts/run-survey-weekly-eval.mjs`):**
  - `GET /api/competency/weekly-reports?scope=team` tự nhận diện nhóm người gọi ở tầng server (từ token `?t=...`, OTP cookie hoặc phiên Google): ĐD nội bộ chỉ nhận bản Tập thể Nội bộ và hoàn toàn không biết nhóm ngoài đang đồng chạy dự án; thành viên ngoài PK chỉ nhận bản Tập thể Ngoài PK.
  - Dashboard Quản lý bổ sung `cohortBreakdown` (tách nhanh Nội bộ / Ngoài PK), bộ lọc theo cụm, 2 tab xem trước độc lập (`Bảng 2A: Tập thể Nội bộ` | `Bảng 2B: Tập thể Ngoài PK`) và 3 nút gửi email thủ công tách riêng danh sách người nhận (`owner`, `team_internal`, `team_external`).
- **Kiểm Thử & Cập Nhật Tuần 49 (`tests/competency-weekly-report.test.ts`):**
  - Bổ sung unit test xác minh khớp ID `ext-...`, loại `admin` khỏi `timelineTrend` và chặn rò rỉ chéo nhóm; tổng hợp lại Tuần 49 (`2026-11-30`) trực tiếp lên Google Sheets (`Chủ dự án: 10+1/24 — 46%`, `Tập thể Nội bộ: 9+1/17 — 59%`, `Tập thể Ngoài PK: 1+0/7 — 14%`).

## v1.12.3 (2026-12-06)
### Tách 2 Mảng Định Hướng Độc Lập: Đánh Giá Đa Vị Trí (Tính Thích Ứng) & Chuyên Sâu (Khả Năng Bền Vững Tương Lai) [QWEN3]
- **Mô-đun Thuần & Kho Lưu Trữ Tương Thích Ngược (`src/lib/competency-orientation.ts`, `src/lib/competency-store.ts`, `src/lib/competency-framework.ts`, `src/lib/types.ts`):**
  - Tách 2 mảng vị trí hoàn toàn độc lập trong `StaffOrientationConfig` (cho phép chọn nhiều vị trí ở từng mảng, bật riêng hoặc bật song song cả 2, không đổi `SHEET_HEADERS`):
    1. `adaptabilityTargets` — **Đánh giá đa vị trí**: đánh giá **tính thích ứng** với những vị trí được chọn.
    2. `sustainabilityTargets` — **Chuyên sâu**: đánh giá **khả năng bền vững** với những vị trí này trong tương lai (bao gồm cả vị trí chính hiện tại).
  - Tự động migrate dữ liệu `crosstrain-targets` cũ (`explore` → `adaptabilityTargets`, `specialize` → `sustainabilityTargets`) qua `normalizeOrientationEntry`.
- **Phân Hóa Sinh Câu Hỏi & Tham Vấn Chuyên Gia AI Nội Viện 0đ (`src/lib/competency-ai.ts`, `src/lib/competency-fallback-bank.ts`):**
  - Phân hóa rõ bản chất tình huống trong cùng bộ câu hỏi tuần (`computeOrientationQuestionBudgets` tự cân đối tỉ lệ khi bật cả 2 mảng): mảng Đa vị trí tập trung xoay xở/kiêm nhiệm/phối hợp liên phòng (`C2`, `P3`); mảng Chuyên sâu tập trung chiều sâu làm chủ chuyên môn, chịu tải dài hạn, chuẩn hóa/PDCA và gắn bó lâu dài (`P1`, `P2`, `C3`, tier ≥ 3, không loại trừ `primaryGroup`).
  - `consultStaffOrientationWithExpertPanel` trả về 2 nhận định độc lập `adaptabilityAssessment` và `sustainabilityAssessment` (giữ `readinessToSpecialize` tương thích ngược cho bản ghi cũ).
- **API, Báo Cáo Tuần & Giao Diện Quản Lý / Điều Dưỡng (`admin/route.ts`, `pregenerate/route.ts`, `survey/route.ts`, `competency-weekly-report.ts`, `manager-competency-dashboard.tsx`, `mobile-survey-runner.tsx`):**
  - Dashboard Quản lý tách 2 khối chọn nhiều vị trí độc lập (tông Teal cho Đa vị trí và tông Indigo cho Chuyên sâu có nhãn `(Hiện tại)` tại vị trí chính) + 2 ô nhận định độc lập trong khung Tham vấn Hội đồng Chuyên gia.
  - Ẩn hoàn toàn 2 mảng này ở cả giao diện (`/phat-trien`) lẫn JSON payload trả về trình duyệt Điều dưỡng để giữ trải nghiệm nhẹ nhàng, không áp lực.
  - Bổ sung bộ kiểm thử đơn vị `tests/unit/competency-orientation.test.ts` (14/14 tests PASS cùng `competency-weekly-report.test.ts`, `tsc --noEmit` 0 lỗi).

## v1.12.2 (2026-12-06)
### Thông Báo Đẩy PWA Web Push Trên Điện Thoại Cá Nhân Nhắc Khảo Sát Lúc 20:00 Chủ Nhật (Không Gửi Email) [QWEN3]
- **Hạ Tầng PWA & Service Worker (`public/sw.js`, `public/icons/icon-192.png`, `public/icons/icon-512.png`, `src/app/manifest.ts`, `src/proxy.ts`):**
  - Tạo Service Worker `public/sw.js` xử lý sự kiện `push` (hiển thị thông báo tiếng Việt) và `notificationclick` (mở thẳng link bài khảo sát cá nhân hóa `/phat-trien?t=...`).
  - Bổ sung bộ icon PNG chuẩn NurseFlow (`192×192`, `512×512`) và loại trừ `sw.js`, `icons/` khỏi `matcher` trong `src/proxy.ts`.
- **Tầng Lưu Trữ & API Web Push VAPID (`src/lib/types.ts`, `src/lib/competency-store.ts`, `src/lib/push-logic.ts`, `src/lib/push-service.ts`, `src/app/api/push/{subscribe,test}/route.ts`, `src/app/api/cron/survey-sunday-push/route.ts`):**
  - Lưu danh sách `PushSubscription` theo từng thiết bị dưới dạng marker row `push-subscriptions-global` trên tab `competency_surveys` (giữ nguyên 100% `SHEET_HEADERS`).
  - Hỗ trợ xác thực cả phiên đăng nhập Google lẫn link mã hóa `?t=<HMAC-SHA256>`, tự động dọn thiết bị hết hạn (`HTTP 404/410`), và **chỉ gửi PWA Web Push — tuyệt đối không gửi email**.
- **Giao Diện Di Động Cho Điều Dưỡng (`src/components/competency/mobile-push-reminder-card.tsx`, `src/components/competency/mobile-survey-runner.tsx`):**
  - Thêm thẻ bật/tắt thông báo nhắc 20:00 Chủ Nhật kèm nút **Gửi thử thông báo ngay** và hướng dẫn 2 bước tự nhận diện iPhone/iOS (Safari → *Thêm vào Màn hình chính*).
- **Tác Vụ Tự Động Thứ 11 Trên Windows Task Scheduler (`NurseFlow_Survey_Sunday_Reminder_2000`):**
  - Tự động chạy lúc **`20:00` Chủ Nhật hằng tuần** (`scripts/send-survey-sunday-push.mjs`, `scripts/local-task-runner.mjs`, `scripts/install-all-local-tasks.ps1`, chạy ngầm chuẩn `wscript.exe //B //NoLogo`, `Priority = 4`).

## v1.12.1 (2026-12-06)
### Bổ Sung Mảng Trọng Tâm BHYT (Chuyên Môn & Phối Hợp Phòng Ngừa/Xử Lý Xuất Toán) Trong Phát Triển Điều Dưỡng [QWEN3]
- **Bật Mặc Định Cho Điều Dưỡng Nội Bộ (`src/lib/competency-store.ts`, `src/lib/competency-framework.ts`, `src/lib/types.ts`):**
  - Bổ sung cờ `bhytFocus: boolean` (mặc định `true` cho toàn bộ điều dưỡng nội bộ và RHM dùng chung hệ thống BHYT/BHXH; tắt riêng cho nhóm Điều dưỡng Tổng quát ngoài PK theo quy chuẩn) trong `StaffOrientationConfig` và `StaffCompetencyProfile`, không thay đổi `SHEET_HEADERS` và tương thích ngược 100%.
  - Cho phép Chủ dự án tắt/bật linh hoạt theo từng nhân sự mà không bị ghi đè lại mặc định.
- **Ngân Hàng 7 Tình Huống Thực Chiến BHYT Chuẩn SJT (`src/lib/competency-fallback-bank.ts`):**
  - Bổ sung 7 tình huống tiền tố `bhyt-*` phân tách đúng ranh giới nghiệp vụ (`tiep_nhan`, `sinh_hieu`/`ecg`, `phong_kham`, `thu_thuat`, `sieu_am`, `khnv` và phối hợp liên vị trí) tập trung 2 trục: nắm vững hoạt động BHYT từ góc nhìn chuyên môn (`QĐ 130/QĐ-BYT`, `TT 32/2023/TT-BYT`, `NĐ 96/2023/NĐ-CP`, `TT 18/2022/TT-BYT`) và liên kết phối hợp với tổ BHYT/KHNV khi có cảnh báo xuất toán hoặc ghi nhận sai sót liên quan đến điều dưỡng (`TT 43/2018/TT-BYT`).
  - Lồng ghép tự động tối đa 2 tình huống BHYT/tuần khi bật `bhytFocus` kèm chống lặp xuyên tuần; sẵn sàng mở rộng thêm tình huống thực tế của phòng khám.
- **Tích Hợp AI Sinh Đề, Tham Vấn Chuyên Gia, Báo Cáo Tuần & Giao Diện Quản Lý (`competency-ai.ts`, `admin/route.ts`, `pregenerate/route.ts`, `competency-weekly-report.ts`, `manager-competency-dashboard.tsx`, `weekly-owner-report-view.tsx`):**
  - Nạp khối `bhytFocusBlock` vào prompt AI Tầng 1 Local (`0đ`) và đưa `bhytFocus` vào Hội đồng Chuyên gia tham vấn lộ trình nhân sự.
  - Bổ sung nút bật/tắt nhanh **BHYT (Chuyên môn & Xuất toán)** ngay cạnh nút CSKH trên Dashboard Quản lý (chọn gộp, lưu 1 lần không tải lại trang) và hiển thị nhãn `BHYT` trong Bảng Đánh Giá Tuần Chủ dự án.

## v1.12.0 (2026-12-06)
### Hệ Thống 2 Bảng Đánh Giá Tuần Sau Khảo Sát Năng Lực Qua Tổ Thẩm Định 6 Chuyên Gia (Tự Động 11:30 Thứ Hai) [QWEN3]
- **2 Bảng Đánh Giá Độc Lập (`src/lib/competency-weekly-report.ts`, `src/lib/competency-store.ts`, `src/lib/types.ts`):**
  - **Bảng 1 — Chủ dự án (`WeeklyOwnerEvaluationReport`):** Theo dõi tiến độ từng giai đoạn dự án (`ProjectOwnerDirection`), chuỗi phát triển theo thời gian qua nhiều tuần, tổng hợp theo nhóm vị trí, chi tiết từng đối tượng (Benner hiện tại, `Δ` tuần trước/tuần đầu, đồng thuận 6 chuyên gia, cờ cần quan sát 1-1, mục tiêu đa vị trí/CSKH) và góp ý ẩn danh.
  - **Bảng 2 — Tập thể (`WeeklyTeamEvaluationReport`):** Tổng quát cho toàn thể điều dưỡng thấy rõ dự án đang giúp tập thể những gì; áp dụng cổng kiểm toán ẩn danh `auditTeamReportPrivacy` bảo đảm **0% tên, email, mã nhân sự hay điểm cá nhân**.
- **Tổ Thẩm Định 6 Chuyên Gia Độc Lập (`reviewWeeklyReportsWith6ExpertPanel`, chuẩn `I-CVI >= 0.83`):**
  - 3 chuyên gia lõi (*Điều dưỡng trưởng lâu năm*, *Bác sĩ Phòng KHNV*, *Chuyên gia Đo lường Benner*) + 3 chuyên gia liên ngành (*QLCL & IPSG*, *Tâm lý Giao tiếp & An toàn tâm lý*, *Quản trị Dự án & Nhân sự Y tế*) chạy 100% AI Tầng 1 Local (`0đ`) kèm fallback deterministic.
- **Giao Diện Web & Nút Gửi Email Thủ Công (`weekly-owner-report-view.tsx`, `weekly-team-report-view.tsx`, `/phat-trien`):**
  - Tab **2 Bảng Đánh Giá Tuần** trên Dashboard Quản lý (kèm nút *Tổng hợp & Thẩm định lại* và nút *Gửi Email tay* cho từng đối tượng).
  - Tab **Thành quả Tập thể** trên `/phat-trien?tab=tap-the` cho mọi điều dưỡng tự xem bất kỳ lúc nào (dữ liệu chỉ đọc từ API `scope=team` đã tách biệt hoàn toàn ở tầng server).
- **Tác Vụ Tự Động Thứ 10 Trên Windows Task Scheduler (`NurseFlow_Survey_Weekly_Eval_Mon1130`):**
  - Tự động chạy lúc **`11:30` Thứ Hai hằng tuần** (`scripts/run-survey-weekly-eval.mjs`, `scripts/local-task-runner.mjs`, `scripts/install-all-local-tasks.ps1`, chạy ngầm không chớp cửa sổ qua `wscript.exe //B //NoLogo`), chỉ lưu lên Web (không gửi email tự động).

## v1.11.3 (2026-12-04)
### Vá Lỗi Quota Google Sheets API (Batch Write) Cho `project_consents` & Tối Ưu Lịch Phút Lẻ GitHub Actions Cron [QWEN3]
- **Chống Vượt Hạn Mức 60 Write Requests/Phút & Chống Mất Dữ Liệu (`src/lib/project-consent-store.ts`):**
  - Bỏ hoàn toàn lệnh `values.clear` toàn bảng trước `values.update` trong `saveAllProjectConsents` (loại bỏ triệt để rủi ro xóa trắng tab `project_consents` khi chạm quota giữa 2 lệnh ghi); chỉ xóa phần đuôi thừa khi số dòng thực sự giảm.
  - Sửa lỗi gán nhầm `invitedAt` khi cập nhật bản ghi chưa gửi (`markInvitedNow: false`).
  - Bổ sung `bulkUpsertProjectConsentInvites` và `markProjectConsentsInvitedBatch` gộp toàn bộ thao tác đồng bộ/cập nhật vào **1 lệnh ghi Google Sheets duy nhất**.
- **Gửi Thư Mời Theo Lô & Bảo Vệ Timeout 60s Vercel (`src/app/api/cron/project-invite/route.ts`, `src/app/api/project-consent/admin/route.ts`):**
  - Chuyển pha đồng bộ danh sách sang `bulkUpsertProjectConsentInvites` (1 lệnh ghi thay vì 2N lệnh ghi).
  - Ghi nhận mốc `invitedAt` theo lô mỗi 10 email kèm khối `finally` đảm bảo không gửi trùng, đồng thời tự dừng an toàn trước mốc 45 giây để trả về `remainingCount` khi danh sách lớn.
- **Tránh Nghẽn Đầu Giờ GitHub Actions (`.github/workflows/scheduled-tasks.yml`):**
  - Chuyển toàn bộ 9 lịch cron từ phút `:00` / `:45` sang phút lẻ (`:03`, `:07`, `:47`) để hạn chế tình trạng trễ hoặc bỏ lượt (drop) trên hàng đợi miễn phí của GitHub Actions.

## v1.11.2 (2026-12-03)
### Mở Rộng Hệ Thống Tự Động Hóa Cloud Lên Đủ 9 Tác Vụ (Tập San 2 Tuần/Lần, Khảo Sát Năng Lực Thứ 6–Thứ 7 & Thư Mời Dự Án 2027) [QWEN3]
- **Bổ Sung 5 Tác Vụ Tự Động Hóa Trên Vercel & GitHub Actions (`.github/workflows/scheduled-tasks.yml`):**
  - **11:00 Ngày 1 & Ngày 15 hằng tháng (`/api/cron/magazine-broadcast`):** Phát hành tự động Tập san Điều dưỡng Ngoại trú tới toàn bộ điều dưỡng phòng khám và danh sách ngoài đơn vị đăng ký kênh `magazine` (hỗ trợ `dryRun` và chọn `issueId`).
  - **16:45 Thứ Sáu hằng tuần (`/api/competency/pregenerate`):** Tự động sinh sẵn bộ 25 câu khảo sát năng lực cá nhân hóa cho cuối tuần.
  - **17:00 Thứ Sáu hằng tuần (`/api/cron/survey-review-email`):** Đồng bộ kiểm tra bộ đề và gửi email nhắc duyệt (`sendSurveyReviewReminderEmail`) tới BS. Tiến.
  - **07:00 sáng Thứ Bảy hằng tuần (`/api/cron/survey-saturday-invite`):** Gửi email mời làm Khảo sát Phát triển Năng lực cuối tuần (`sendWeekendSurveyInviteEmail`) tới toàn bộ điều dưỡng tham gia (bỏ qua người đã hoàn thành tuần này hoặc đã rút `withdrawn`).
  - **12:00 trưa Thứ Sáu 04/12/2026 (`/api/cron/project-invite`):** Đồng bộ tab `project_consents` và gửi thư mời xác thực Dự án Điều dưỡng 2027 (chống gửi trùng qua `invitedAt` và tự bỏ qua từ năm 2027).

## v1.11.1 (2026-12-03)
### Chuyển Đổi 4 Tác Vụ Lập Lịch Tự Động Lên Vercel API & GitHub Actions Cron (Tương Thích Gói Vercel Hobby) [QWEN3]
- **Kiến Trúc Tự Động Hóa Cloud Thay Thế Windows Task Scheduler:**
  - Triển khai 4 API Route bảo mật bằng `CRON_SECRET` (`src/lib/cron-auth.ts`) trên Vercel với `maxDuration = 60`:
    - `/api/cron/weekly-schedule-email`: Gửi email lịch tuần gợi ý (09:00 Chủ nhật VN).
    - `/api/cron/generate-week`: Tự động sinh/chốt lịch tuần mới nếu chưa có (18:00 Chủ nhật VN).
    - `/api/cron/daily-leave-email`: Gửi email báo cáo nhân sự nghỉ phép ngày mai (19:00 hằng ngày trừ tối T6/T7).
    - `/api/cron/monthly-timesheet`: Xuất file Excel và gửi email bảng chấm công tháng trước (08:00 ngày 1 hằng tháng VN).
  - Tích hợp workflow `.github/workflows/scheduled-tasks.yml` kích hoạt tự động đúng 4 khung giờ Việt Nam (quy đổi UTC) cùng chế độ `workflow_dispatch` chạy thử/chạy bù thủ công, vượt qua giới hạn 2 cron job của gói Vercel Hobby miễn phí.
- **Chuẩn Hóa Múi Giờ Việt Nam (`src/lib/date.ts`) & Dịch Vụ Email (`src/lib/email-service.ts`):**
  - Bổ sung `getVietnamDateParts`, `getAutoScheduleWeekStart`, `getVietnamTomorrowInfo` dùng `Intl.DateTimeFormat` (`Asia/Ho_Chi_Minh`) chống lệch ngày trên máy chủ UTC.
  - Bổ sung `sendDailyLeaveEmail` và `sendMonthlyTimesheetEmail` vào `src/lib/email-service.ts`, nâng cấp SMTP transporter với `family: 4` và timeout ổn định.
- **Kiểm Thử & Bảo Đảm Chất Lượng:**
  - Bổ sung `tests/unit/cron-tasks.test.ts` kiểm thử xác thực `CRON_SECRET`, quy đổi múi giờ VN và quy tắc bỏ qua cuối tuần.

## v1.11.0 (2026-12-02)
### Lồng Ghép Câu Hỏi Định Hướng Phát Triển Nghề Nghiệp & Mức Độ Sẵn Sàng Tham Gia Bệnh Viện Trong Khảo Sát Hàng Tuần [QWEN3]
- **Cơ Chế Luân Phiên Tuần Chẵn – Tuần Lẻ (25 Câu Hỏi Tự Nhiên):**
  - Cộng thêm **1 câu hỏi chiến lược duy nhất mỗi tuần** chèn xen kẽ tự nhiên vào bộ 24 câu năng lực (vị trí 14–21, tổng **25 câu**), gắn liền với vị trí việc làm hiện tại của từng điều dưỡng (áp dụng cho cả điều dưỡng nội bộ Phòng khám và nhân sự ngoài PK như RHM).
  - **Tuần chẵn (ISO):** Định hướng phát triển nghề nghiệp với 5 phương án xáo trộn (ẩn nhãn) ánh xạ về 5 lộ trình chuẩn (*Chuyên sâu lâm sàng*, *Quản lý – Điều phối*, *Đào tạo – QLCL*, *Đa năng – Luân chuyển*, *Ổn định ngoại trú*).
  - **Tuần lẻ (ISO):** Đo mức độ sẵn sàng tham gia khi hình thành Bệnh viện (thang 1–5) thông qua các tình huống mở rộng dịch vụ gián tiếp (khu lưu bệnh ngắn ngày, kỹ thuật mới, nhóm nòng cốt quy trình, mở rộng khung giờ).
- **Tách Điểm Radar & Bảo Mật Phía Nhân Viên (`src/lib/competency-framework.ts`, `src/app/api/competency/survey/route.ts`):**
  - Lưu trữ tương thích ngược 100% trên Google Sheets (`sourceRef` chuẩn hóa `STRATEGIC_CAREER::*` / `STRATEGIC_READINESS::*`), giữ nguyên toàn bộ `SHEET_HEADERS`.
  - Tách biệt hoàn toàn khỏi điểm Radar 6 trục Benner (`computeRadarFromResponses`) và làm sạch toàn bộ nhãn phân loại khỏi payload điều dưỡng (`stripBennerLevels`).
- **Tổng Hợp Tích Lũy Trên Dashboard Quản Trị (`src/app/api/competency/admin/route.ts`, `src/components/competency/manager-competency-dashboard.tsx`):**
  - Bổ sung 2 thẻ tóm tắt nhanh ở đầu trang (*Định hướng nghề nghiệp nổi bật* & *Mức độ sẵn sàng Bệnh viện 1–5* kèm đếm nhóm sẵn sàng cao 4–5/5).
  - Hiển thị gọn 2 chỉ số tích lũy (*Định hướng nổi bật* và *Sẵn sàng BV 1–5*) cho từng điều dưỡng và gắn nhãn nhận diện riêng trong chế độ *Xem trước & Gắn cờ câu hỏi* của Quản lý.

## v1.10.0 (2026-12-01)
### Mở Rộng Điều Dưỡng Ngoài Phòng Khám (Tổng Quát), Cận Lâm Sàng (Siêu Âm/ECG/Nội Soi TMH), Đào Tạo Chéo & Góp Ý Ẩn Danh [QWEN3]
- **Mở Rộng Chương Trình Cho Điều Dưỡng Ngoài Phòng Khám (`dieu_duong_tong_quat`):**
  - Bổ sung ĐD **Nguyễn Hữu Nhân** (`huu_nhan@pnt.edu.vn`) vào danh sách `external_subscribers` với đủ 3 kênh `magazine, cme, competency` (nhận Tập san + tham gia Chương trình Phát triển bản thân theo định hướng **Điều dưỡng Tổng quát**, tách biệt hoàn toàn với quy trình nội bộ phòng khám).
  - Bổ sung khối **Quản lý Điều dưỡng ngoài phòng khám** ngay trên Dashboard Quản lý (`/phat-trien`) cho phép Admin thêm mới hoặc bật/tắt kênh Phát triển tổng quát cho nhiều điều dưỡng ngoài phòng khám cùng tham gia.
  - Bổ sung 4 tình huống thực tế chuẩn hóa chuyên môn điều dưỡng tổng quát (5 đúng dùng thuốc LASA, KSNK & xử trí phơi nhiễm kim tiêm, nhận định trở nặng & SBAR, giáo dục sức khỏe AIDET/Teach-Back) và tách biệt prompt AI nội viện riêng cho nhóm ngoài phòng khám.
- **Chuyên Sâu Nhóm Cận Lâm Sàng (`sieu_am`, `ecg`, `noi_soi_tmh`):** Bổ sung khung trọng tâm nghiệp vụ và bộ tình huống riêng cho vị trí Siêu âm, Đo điện tim (ECG) và Nội soi Tai Mũi Họng.
- **Chỉ Định Vị Trí Mục Tiêu Đào Tạo Chéo 1-1:** Quản lý chọn trực tiếp vị trí mục tiêu đào tạo chéo cho từng điều dưỡng nội bộ phòng khám ngay trên Dashboard để AI nội viện lồng ghép ít nhất 2 tình huống thực chiến khi sinh bộ câu hỏi cuối tuần.
- **Hộp Thư Góp Ý Ẩn Danh 100%:** Bổ sung ô góp ý tùy chọn hoàn toàn ẩn danh (không lưu `staffId`/`staffName`) ở câu cuối bài khảo sát và hiển thị trong Hộp thư Góp ý trên Dashboard Quản lý kèm nút 1 chạm đưa vào Kho tư liệu tuần này.

## v1.9.0 (2026-12-01)
### Kho Tư Liệu Trường Hợp Thực Tế Cho AI Nội Viện & Trọng Tâm 3 Tháng (Giao Tiếp Tiếp Nhận, Thủ Thuật Chuyên Khoa, Đào Tạo Chéo) [QWEN3]
- **Kho Tư Liệu Thực Tế Cho Admin/KHNV (`src/components/competency/manager-competency-dashboard.tsx`, `src/lib/competency-store.ts`, `src/app/api/competency/admin/route.ts`):** Cho phép Admin luôn chủ động thêm/xóa các trường hợp thực tế phát sinh (tối đa 15 mục/tuần) để AI nội viện tự động chuyển hóa thành tình huống ẩn danh vào tối Thứ 6 (`/api/competency/pregenerate`).
- **Trọng Tâm 3 Tháng Tới (`src/lib/competency-fallback-bank.ts`, `src/lib/competency-ai.ts`):** Bổ sung tình huống chuyên sâu về xử lý than phiền giao tiếp tại Tiếp nhận (chuẩn LAST), thủ thuật phòng khám chuyên khoa (TMH, RHM, Ngoại/Thay băng, Phụ khoa, Da liễu) và đào tạo chéo sẵn sàng thay thế khi có phép đột xuất.

## v1.8.3 (2026-12-01)
### Bổ Sung Trọng Tâm Tuân Thủ Quy Định BHXH (Phòng Khám Thủ Thuật), Kiêm Nhiều Vị Trí & Vị Trí Cấp Cứu [QWEN3]
- **Khung Năng Lực Phòng Khám & Thủ Thuật (`phong_kham`, `thu_thuat`):** Bổ sung trọng tâm bắt buộc tuân thủ quy định BHXH/BHYT khi thực hiện thủ thuật (đúng danh mục kỹ thuật phê duyệt, khớp chẩn đoán ICD-10, không trùng khung giờ QĐ 130/QĐ-BYT, đúng chứng chỉ hành nghề & không ký thay/ký khống, đối soát vật tư tiêu hao thanh toán BHXH) kèm 3 tình huống chuyên biệt.
- **Tình Huống Kiêm Nhiều Vị Trí Trong Cùng 1 Buổi (`hasMultiPositionShifts`):** Tự động nhận diện từ `weeklySchedule` những điều dưỡng kiêm $\ge 2$ vị trí trong cùng 1 buổi; bổ sung 3 tình huống thực chiến (phân bổ ưu tiên giữa 2 vị trí, chống trùng khung giờ kỹ thuật BHXH khi chạy nhiều máy/phòng, chủ động kích hoạt hỗ trợ chéo khi quá tải kiêm nhiệm) và ràng buộc trực tiếp vào prompt AI nội viện.
- **Vị Trí Cấp Cứu (`cap_cuu`):** Bổ sung nhóm chuyên biệt tập trung vào **độ sẵn sàng toàn diện** (tinh thần bình tĩnh/phản ứng nhanh, kiểm tra 100% cơ số xe cấp cứu/thuốc/vật tư/oxy/monitor đầu ca, thuần thục phác đồ phản vệ TT 51/2017 & CPR, và chuẩn bị phối hợp nhanh cùng đồng nghiệp lân cận) kèm 3 tình huống chuyên biệt.
- **Hỗ Trợ Liên Phòng Khi Quá Tải & Xử Lý Sự Cố Y Khoa (TT 43/2018/TT-BYT):** Bổ sung tình huống hỗ trợ nhau giữa các phòng khi một phòng quá tải và 2 tình huống phát hiện/xử lý sự cố liên quan đến người bệnh, chuyên môn và sự cố suýt xảy ra (`Near-Miss`).

## v1.8.2 (2026-12-01)
### Chuẩn Hóa Phạm Vi Thực Tế Vị Trí Tiếp Nhận & Đo Sinh Hiệu Trong Khung Khảo Sát Năng Lực [QWEN3]
- **Vị Trí Tiếp Nhận (`tiep_nhan`):** Cập nhật trọng tâm nghiệp vụ và bộ 4 tình huống chuyên biệt xoay quanh: nghe điện thoại, tư vấn lịch hẹn, đăng ký khám lượt, đăng ký Khám sức khỏe, đăng ký **Âm ngữ trị liệu**, và đăng ký **xét nghiệm do bác sĩ ngoài chỉ định**.
- **Vị Trí Đo Sinh Hiệu (`sinh_hieu`):** Khóa chặt phạm vi chỉ thực hiện **lấy dấu hiệu sinh tồn** và **điều hướng, hướng dẫn khách hàng** lên **khu vực khám lầu 1** và **khu vực cận lâm sàng** (**tuyệt đối không thực hiện lấy máu**). Bổ sung 3 tình huống chuyên biệt và tách câu hỏi thủ thuật/lấy máu chỉ áp dụng cho phòng khám/thủ thuật.

## v1.8.1 (2026-12-01)
### Chuyên Biệt Hóa Khung Năng Lực & Bộ Tình Huống Cho Vị Trí Kế Hoạch Nghiệp Vụ (KHNV) [QWEN3]
- **5 Mảng Trọng Tâm Bắt Buộc Cho KHNV (`src/lib/competency-framework.ts`, `src/lib/competency-ai.ts`):**
  1. Kiểm soát & rà soát **Hồ sơ BHYT ngoại trú** (phòng ngừa xuất toán QĐ 130/QĐ-BYT).
  2. Tổ chức & **Triển khai Khám sức khỏe** (đoàn doanh nghiệp, tách luồng, chuẩn hồ sơ TT 32/2023 & TT 25).
  3. **Giám sát hoạt động chuyên môn** của điều dưỡng tại các vị trí (định danh, vệ sinh tay, tuân thủ quy trình, phản hồi xây dựng).
  4. **Sắp lịch vận hành cho điều dưỡng** (cân bằng tải, giờ tích lũy `4/n`, xử lý phép đột xuất & đào tạo chéo).
  5. **Giám sát toàn diện hoạt động điều dưỡng** phòng khám & tham mưu Ban Giám đốc theo SBAR/PDCA.
- **Bộ 7 Tình Huống Chuyên Biệt KHNV (`src/lib/competency-fallback-bank.ts`):** Phủ đủ 6 miền (`C1–C3`, `P1–P3`), ưu tiên xuất hiện trước trong bộ 24 câu của nhân sự KHNV và không ảnh hưởng tới các vị trí lâm sàng khác.

## v1.8.0 (2026-12-01)
### Ra Mắt Hệ Thống Phát Triển Năng Lực Điều Dưỡng Cuối Tuần (Khung 5 Bậc Benner & Biểu Đồ Radar 6 Trục) Tích Hợp App Cá Nhân Hóa Mobile [QWEN3]
- **Khung Năng Lực Ngoại Trú & Thích Ứng Liên Tục (`src/lib/competency-framework.ts`, `src/lib/competency-fallback-bank.ts`):**
  - 6 miền năng lực (`C1` Giao tiếp Khách hàng, `C2` Phối hợp Đồng nghiệp, `C3` Giao tiếp Cấp trên/Bác sĩ, `P1` Chuyên môn Vị trí chính, `P2` Năng lực Vị trí lân cận, `P3` An toàn & Lĩnh vực hỗ trợ) theo **Khung 5 bậc Patricia Benner** (*Tập sự → Mới vào nghề → Thành thạo → Tinh thông → Chuyên gia*).
  - Tự động nhận diện 1–2 miền chưa phát triển từ lịch sử để tăng tỷ trọng (~40% trong bộ 24 câu) ở tuần sau, thực tế hóa vào vị trí đang làm, vị trí lân cận và lĩnh vực hỗ trợ dựa trên giờ tích lũy (`calculatePositionExperienceStats`).
  - Xáo trộn ngẫu nhiên 5 lựa chọn nút khối và ẩn hoàn toàn `bennerLevel` khỏi payload điều dưỡng (không chấm điểm đúng/sai).
- **100% AI Nội Viện Tầng 1 + Tập San Điều Dưỡng & Lưu Trữ Google Sheets (`src/lib/competency-ai.ts`, `src/lib/competency-store.ts`):**
  - Bổ sung 3 tab Google Sheets mới độc lập (`competency_surveys`, `competency_responses`, `competency_summaries`), bảo toàn 100% 12 tab cũ.
  - Kết hợp AI nội viện (`qwen3` / `qwen2.5` / `gemma4`) với tri thức chính thống từ Tập san Điều dưỡng (`magazine-data.ts`), kèm bộ 24 tình huống dự phòng chuẩn hóa an toàn.
  - Sinh sẵn tự động lúc **21:00 tối Thứ 6** (`/api/competency/pregenerate`, `scripts/pregenerate-weekend-surveys.mjs`, `run-pregenerate-surveys.bat`) để sáng Thứ 7 mở điện thoại làm ngay `< 1 giây`. Cổng mở đúng khung **07:00 Thứ 7 – 23:59 Chủ nhật (`UTC+7`)**.
- **Biểu Đồ Radar 6 Trục, Dashboard Quản Lý & App Cá Nhân Hóa Mobile 4 Tab:**
  - Biểu đồ Radar SVG thuần (`src/components/competency/radar-chart.tsx`): Chế độ điều dưỡng ẩn điểm số (chồng 2 lớp trước/hiện tại kèm nhận xét diễn tiến AI); chế độ quản lý hiện đủ 5 vòng Benner kèm cặp 1-1 + chế độ **"Tổng quan toàn đội ngũ (Ẩn tên họp giao ban)"** + màn hình **"Xem trước & Gắn cờ / Sinh lại câu hỏi"**.
  - Hợp nhất App Cá nhân hóa Mobile 4 tab (`/ca-nhan`, `/dang-ky-phep`, `/phat-trien`, `/magazine`) với thanh điều hướng đáy `MobileBottomNav`.

## v1.7.1 (2026-12-01)
### Bổ Sung Tab Riêng `external_subscribers` Cho Điều Dưỡng Đơn Vị RHM (Tạp Chí & CME) & Gửi Bù Tập San Số 01
- **Tách Biệt Dữ Liệu Nhận Tạp Chí & CME Ngoài Đơn Vị (`external_subscribers`):**
  - Bổ sung tab Google Sheets độc lập `external_subscribers` (8 cột: `id, name, email, unit, title, channels, active, notes`) trong `src/lib/constants.ts`, `src/lib/types.ts`, `src/lib/google-sheets.ts` và `src/lib/repository.ts`.
  - Đồng bộ danh sách 03 điều dưỡng đơn vị Răng Hàm Mặt (RHM) từ hệ thống nhân sự phòng khám: **ĐD. Lương Thị Ngọc Hân** (`hdk_luongthingochan@pnt.edu.vn`), **ĐD. Vũ Thanh Hiền** (`hienvt@pnt.edu.vn`), **ĐD. Nguyễn Thị Kim Yến** (`yenntk@pnt.edu.vn`).
  - Bảo toàn tuyệt đối tab `staff` (18 điều dưỡng phòng khám), không ảnh hưởng lịch trực, cổng đăng ký nghỉ phép hay định mức nghỉ phép.
- **Tích Hợp Phát Hành Tạp Chí, Phân Quyền `viewer` & Gửi Bù Tập San Số 01:**
  - Cập nhật `src/app/api/magazine/recipients/route.ts`, `src/app/api/magazine/send/route.ts` và modal phát hành tại `src/components/magazine/issue-detail-viewer.tsx` để tự động gộp và hiển thị rõ nhóm đơn vị liên kết (RHM) có kênh `magazine`, đồng thời cộng dồn `recipientCount` khi gửi bù.
  - Cập nhật `src/auth.ts` (`resolveRole`) cấp quyền `viewer` cho email hợp lệ trong `external_subscribers` để xem và đánh giá Tạp chí/CME.
  - Hoàn tất gửi bù Tập san Số 01 (`issue-01-2026`) thành công **3/3 email** tới nhóm điều dưỡng RHM (nâng tổng số người nhận Số 01 từ 18 lên 21).

## v1.7.0 (2026-11-30)
### Ra Mắt Phân Hệ Tạp Chí Chuyên Ngành Điều Dưỡng Ngoại Trú (Bi-Weekly E-Bulletin) & Tương Tác 1-Chạm Lưu Trữ Google Sheets
- **Ấn Phẩm Tạp Chí Điều Dưỡng Ngoại Trú Số Ra Mắt (Issue #01):**
  - Phát hành định kỳ **2 tuần/lần (ngày 1 và ngày 15 hàng tháng lúc 11h00 sáng)**.
  - Chủ đề trọng tâm: *Nâng cao An toàn Người bệnh & Chuẩn hóa Thực hành Điều dưỡng Ngoại trú theo Luật Khám bệnh, chữa bệnh 2023*.
  - **Đầy đủ 5 chuyên mục cốt lõi chuẩn y khoa**:
    1. *Tiêu điểm Chính sách & Pháp lý:* Thông tư 32/2023/TT-BYT, Nghị định 96/2023/NĐ-CP & Quyết định 130/QĐ-BYT về giám định BHYT.
    2. *Thực hành Lâm sàng & Kỹ thuật Ngoại trú:* Quy chuẩn Tiếp đón - Phân loại ban đầu (Triage), 6 Dấu hiệu Cảnh báo đỏ (Red Flags) & Kiểm soát nhiễm khuẩn phòng thủ thuật (Thông tư 20/2021/TT-BYT).
    3. *Điểm tin Nghiên cứu & Y học chứng cứ (EBN):* Nghiên cứu can thiệp giảm 65% tai biến tiêm truyền ngoại trú trên PubMed (**DOI: 10.1097/NCQ.0000000000000720**) & Tổng quan hệ thống American Journal of Nursing (**DOI: 10.1097/01.NAJ.0000920400.74121.3f**).
    4. *Tình huống Lâm sàng & Bài học Thực tế:* Phân tích ca lâm sàng xử trí phản vệ Độ II sau tiêm Meloxicam, phản xạ tiêm bắp Adrenaline trong 30 giây theo Thông tư 51/2017/TT-BYT.
    5. *Góc Hỏi - Đáp & Khảo sát Nhanh:* Q&A về quyền hạn xử lý y lệnh miệng & Khảo sát trải nghiệm bàn giao ca trực NurseFlow.
- **Tối Ưu Mobile-First Cho Email & Tương Tác Đánh Giá 1-Chạm:**
  - Layout Email HTML responsive co giãn tự nhiên 100% trên thiết bị di động (Apple Mail, Gmail Android, Outlook).
  - Khối đánh giá bài báo 1-chạm (*👍 Rất hữu ích, 💡 Đã áp dụng lâm sàng, 📝 Cần thêm ý, Thang điểm 5 sao*) với kích thước nút chuẩn Touch Target $\ge 38\text{px} - 44\text{px}$.
  - Cá nhân hóa link phản hồi: Tự động nhận diện email người đọc mà không bắt buộc gõ lại thông tin.
- **Đồng Bộ Dữ Liệu Hai Chiều Lên Google Sheets (`magazine_feedback`):**
  - Khai báo tab mới `magazine_feedback` trong `src/lib/constants.ts` với 11 cột tiêu đề chuẩn (`id, timestamp, issueId, issueNumber, articleId, articleTitle, rating, feedbackType, staffEmail, staffName, comment`).
  - Tự động tạo tab trên Google Sheets và lưu trữ fallback cục bộ tại `data/magazine-feedbacks.json`.
- **Trang Quản Trị & Báo Cáo Phân Tích Chuyên Sâu:**
  - Dashboard Tạp chí `/magazine`: Quản lý danh mục ấn phẩm (Archive), xem trước Live Preview (Desktop/Mobile), gửi email test và phát hành chính thức.
  - Trình biên tập số mới `/magazine/new`: Form trực quan nạp khung 5 chuyên mục chuẩn và quản lý danh mục trích dẫn DOI.
  - Trang Báo cáo Phân tích `/magazine/analytics`: Biểu đồ điểm chất lượng trung bình, số lượt xác nhận đã áp dụng lâm sàng, và hộp thư đóng góp ý kiến của điều dưỡng.
- **Tự Động Hóa Phát Hành Qua Windows Task Scheduler:**
  - Đăng ký 2 tác vụ tự động kích hoạt lúc 11:00 AM ngày 01 và ngày 15 hàng tháng (`NurseFlow_Magazine_Broadcast_Day01`, `NurseFlow_Magazine_Broadcast_Day15`).
  - Tự động quét 18 điều dưỡng viên đang quản lý từ Google Sheets và gửi email cá nhân hóa.
- **Kiểm Thử & Đảm Bảo Chất Lượng:**
  - Toàn bộ **109 passed / 109 tests (7 test files)** trên Vitest.
  - TypeScript Typecheck: **0 lỗi** (`tsc --noEmit`).
  - Graphify Knowledge Graph: **Đồng bộ 1037 nodes, 3170 edges, 61 communities**.

## v1.6.0 (2026-11-30)
### Tối Ưu Toàn Diện UI/UX Đa Nền Tảng Thiết Bị, Tốc Độ Hiển Thị & Tinh Gọn Codebase
- **Tối Ưu UI/UX Mobile-First & Chuẩn Hóa Điều Hướng (`src/components/mobile-nav.tsx`, `src/components/app-shell.tsx`):**
  - **Bottom Navigation 5 Tab Chuẩn Mobile App:** Thay thế thanh điều hướng 9 nút bị chèn ép cũ bằng thanh 5 tab rộng rãi, chuẩn kích thước ngón tay (Touch Target $\ge 44\text{px}$): *Tổng quan (`/`), Lịch tuần (`/schedule`), Phân phòng (`/room-assignment`), Cổng ĐK (`/dang-ky-phep`)* và nút *Thêm...*.
  - **Menu Quản Trị Mở Rộng (Bottom Sheet):** Khi bấm "Thêm...", mở khay trượt mềm mại chứa các trang quản lý chuyên sâu (*Báo cáo & Thống kê, Lịch nền chuẩn, Khu vực & Vị trí, Danh sách nhân sự, Đăng xuất*).
  - **Tích Hợp Đồng Bộ Đa Trang:** Bổ sung thanh điều hướng `MobileNav` vào cả Cổng Nhân Sự Cá Nhân (`/dang-ky-phep`) và Cổng Phân Phòng (`/room-assignment`) để người dùng không bị cô lập khi xem trên điện thoại.
- **Hợp Nhất Tính Năng Nghỉ Phép & Loại Bỏ Trang Thừa:**
  - Hợp nhất hoàn toàn trang Nghỉ Phép cũ (`/leave`) vào Cổng Nhân Sự Cá Nhân (`/dang-ky-phep`), thiết lập chuyển hướng sạch sẽ 100% query parameters.
  - Xóa bỏ component lịch cũ không dùng `src/components/leave-calendar.tsx`.
- **Dọn Dẹp Triệt Để Mã Mồ Côi & Dữ Liệu Giả Lập (Mock Data):**
  - Xóa bỏ trang thử nghiệm mồ côi `src/app/board/page.tsx` (481 dòng) cùng 2 component phụ trợ `src/components/board-tabs.tsx` và `src/components/collapsible-grid.tsx`.
  - Dọn dẹp toàn bộ 4 lệnh `revalidatePath("/board")` chết trong `src/app/actions.ts`.
  - Cập nhật nút liên kết Lịch Public trên `/schedule` trỏ về Cổng Lịch Phòng Khám trực quan `/dang-ky-phep?tab=calendar`.
  - Xóa bỏ tệp dữ liệu giả lập `src/lib/mock-data.ts`; chuẩn hóa fallback an toàn bằng `EMPTY_APP_DATA` trong `src/lib/repository.ts`.
- **Tinh Gọn Dashboard Tổng Quan (`src/app/page.tsx`, `src/components/dashboard-deep-analysis.tsx`):**
  - Đưa các KPI cốt lõi và cảnh báo khẩn cấp (Lõm nhân sự, Trùng lịch nghỉ & trực) lên vị trí đầu trang.
  - Gom các khối phân tích dài (Luân chuyển vị trí >6 tháng, Nhân sự trống việc 7 ngày, Tra cứu lịch làm việc 14 ngày) vào component mới `DashboardDeepAnalysis` dạng Tab / Accordion đóng mở linh hoạt, triệt tiêu tình trạng cuộn trang hơn 10 màn hình trên điện thoại.
- **Cải Thiện Trải Nghiệm Lịch Tuần (`src/app/schedule/page.tsx`):**
  - Thanh chọn ca/ngày trong tuần hỗ trợ cuộn ngang mượt mà (Chip selector dạng Horizontal Scroll), chống vỡ dòng trên điện thoại.
- **Kiểm Thử & Đảm Bảo Chất Lượng:**
  - Vitest Unit Tests: **102 passed / 102 tests (6 test files)**.
  - TypeScript Typecheck: **0 lỗi** (`tsc --noEmit`).
  - Next.js Production Build: Đạt chuẩn 100%.

## v1.5.6 (2026-11-30)
### Cơ Chế 1-Click Xác Nhận Phân Công Thay Thế Vị Trí & Cập Nhật Nghiệp Vụ Nhân Sự Tháng 12/2026
- **Cơ Chế 1-Click Xác Nhận Thay Thế Vị Trí Phép Đột Xuất (`src/lib/substitution-logic.ts`, `src/app/api/schedule/substitute-confirm/route.ts`):**
  - **Tự động chọn ứng viên tối ưu (#1):** Khi có đơn nghỉ phép trong tuần (dù tự động duyệt hay quản lý duyệt), hệ thống tự động gán ứng viên điểm cao nhất (ưu tiên người đang rảnh ca) làm người thay thế mặc định cho từng vị trí bị khuyết.
  - **Token xác thực bảo mật HMAC:** Hàm `createSubstituteConfirmToken` và `verifySubstituteConfirmToken` mã hóa danh sách gán vị trí an toàn, thời hạn 14 ngày, chống giả mạo.
  - **Nút 1-Click trong Email gửi ĐD Nghĩa:** Hiển thị rõ ràng bảng đối chiếu (Vị trí - Người nghỉ - Người thay thế #1 kèm trạng thái Rảnh ca/Kiêm nhiệm) và nút bấm `⚡ 1-CLICK: ĐỒNG Ý CÁC VỊ TRÍ THAY THẾ & BÁO NHÂN SỰ` trỏ về API route.
  - **Cập nhật Lịch Tuần & Chống Trùng Lặp (Idempotent):** API route tiếp nhận token, cập nhật trạng thái `adjusted` vào `weeklySchedule` trên Google Sheets kèm ghi chú "Thay thế ĐD [Tên] (phép đột xuất)"; nếu bấm lại lần 2 sẽ thông báo an toàn và không gửi trùng email.
- **Email Thông Báo Kèm Link Lịch Vị Trí Cá Nhân (`src/lib/email-service.ts`):**
  - Tự động gửi email riêng tới từng nhân sự nhận thêm ca hỗ trợ (`sendSubstituteAssignedNotificationEmail`).
  - Tích hợp nút kêu gọi hành động trực tiếp: `📅 XEM TOÀN BỘ LỊCH VỊ TRÍ CỦA BẠN →` dẫn tới `/dang-ky-phep?tab=my-schedule`.
- **Cập Nhật Quy Chuẩn Nghiệp Vụ Nhân Sự Tháng 12/2026 (`src/app/api/schedule/adjust/route.ts`, `.agents/memory/learnings.md`):**
  - **ĐD Hạnh (DD02):** Bắt đầu tập huấn tại khâu Tiếp nhận sảnh.
  - **ĐD Thịnh (DD10):** Dừng làm hồ sơ KSK; rút tên khỏi vị trí Nhập liệu KSK; tạm thời không phân công vị trí cố định trên lịch nền.
  - **ĐD Thủy (DD11):** Rút khỏi nhóm Tiếp nhận, chuyển sang hoạt động chuyên trách tại toàn bộ khu vực Tầng trệt bên Trái.
  - **ĐD Lyna (DD21):** Giữ vị trí nhóm Tiếp nhận, bổ sung tập huấn thêm tại phòng Siêu âm (P1.6).
  - **ĐD Bích Thảo (DD09):** Thường trực phòng Siêu âm (P1.6), bổ sung tập huấn thêm tại Đo sinh hiệu.
  - **Nhóm Tiếp nhận mới:** Xoay chính giữa Lyna (DD21), Phúc Anh (DD20) và kèm ĐD Ngọc Hạnh (DD02) tập huấn.
- **Kiểm Thử & Đảm Bảo Chất Lượng:**
  - Vitest Unit Tests: **102 passed / 102 tests (6 test files)**.
  - TypeScript Typecheck: **0 lỗi** (`tsc --noEmit`).
  - Graphify Knowledge Graph: **Đồng bộ toàn bộ 982 nodes, 2981 edges, 57 communities**.

## v1.5.5 (2026-11-26)
### Tái Cấu Trúc Bảng Thống Kê Quỹ Phép & Ngày Vắng Mặt Thực Tế, Tự Động Tính Ca Pending Quá Khứ
- **Tự Động Công Nhận Ca Nghỉ Quá Khứ (`src/lib/leave-logic.ts`, `src/lib/repository.ts`):**
  - Bổ sung hàm tiện ích `isEffectiveApprovedLeave`: Các ca có trạng thái `pending` (Chờ duyệt) nhưng ngày nghỉ thuộc **quá khứ** (`date < hôm nay` theo giờ Việt Nam) được mặc nhiên xem như đã duyệt trên thực tế, triệt tiêu việc bỏ sót các ca nghỉ thực tế của nhân sự khi tính công/quỹ phép.
- **Tái Cấu Trúc Bảng Thống Kê Toàn Đơn Vị (`src/components/leave-portal/all-staff-leave-stats-view.tsx`):**
  - **Bổ sung cột "Tổng vắng" thực tế:** Tính tổng hợp toàn bộ các ngày không đi làm = Phép năm + Đi học + Nghỉ không lương/Khác + Nghỉ ốm. Giúp người quản lý nắm bắt chính xác ngày đi làm thực tế và giải quyết triệt để sự hiểu lầm khi nhân sự đi học (DD17) hay nghỉ không lương (DD04) bị hiển thị là 0 ngày.
  - Phân tách rõ ràng các cột: **Mã NV | Họ và tên | Tổng vắng | Phép năm | Đi học | Ốm / Không lương | Chờ duyệt | Chi tiết**.
  - Cập nhật 5 thẻ Metrics tổng quan toàn đơn vị: bổ sung thẻ **Tổng vắng thực tế** nổi bật.
  - Tách biệt ca chờ duyệt: chỉ cảnh báo các ca chờ duyệt trong **tương lai** (`date >= hôm nay`).
- **Đồng Bộ Bảng Thống Kê Cá Nhân (`src/components/leave-portal/my-leave-stats-view.tsx`):**
  - Áp dụng `isEffectiveApprovedLeave` vào danh sách ca nghỉ của cá nhân, hiển thị huy hiệu `Đã nghỉ (Quá khứ)` đối với các ca chờ duyệt đã diễn ra.
- **Kiểm Thử & Đảm Bảo Chất Lượng:**
  - TypeScript Typecheck: **0 lỗi** (`tsc --noEmit`).

## v1.5.4 (2026-11-26)
### Triển Khai Hoàn Thiện Thống Kê Phép Toàn Bộ Nhân Sự & Kích Hoạt Vercel Build Sau Khi Dọn Dẹp Integration
- **Kích Hoạt Tự Động Bản Build Vercel:**
  - Đẩy phiên bản v1.5.4 lên kho lưu trữ sau khi gỡ bỏ integration Prisma Postgres bị hỏng khỏi Vercel Dashboard.
  - Kích hoạt lại toàn bộ các tính năng: Thống kê phép cả năm cho Ban Giám Đốc/Quản lý (`tienmed@gmail.com`), duyệt phép trực tiếp, và hiển thị responsive linh hoạt.

## v1.5.3 (2026-11-26)
### Miễn Trừ Cơ Số Tính Toán Giới Hạn Nghỉ Phép Cho BS. Trịnh Trung Tiến & Bác Sĩ
- **Tách Biệt Bác Sĩ / Ban Giám Đốc Khỏi Cơ Số Điều Dưỡng (`src/lib/leave-logic.ts`):**
  - Bổ sung hàm tiện ích `isQuotaExemptStaff`: Nhận diện BS. Trịnh Trung Tiến (`tienmed@gmail.com`, `bstien@pnt.edu.vn`, tên chứa "Trịnh Trung Tiến"), nhân sự có mã Bác sĩ (`code === "BS"`), hoặc ghi chú có tag `[MIEN_QUOTA]`/`[EXEMPT_QUOTA]`.
  - Cập nhật module đánh giá định mức `evaluateSlotQuota`:
    - Khi tính số lượng người đã nghỉ trong buổi (`morningCount`, `afternoonCount`), hệ thống tự động **bỏ qua các ca nghỉ của nhân sự được miễn quota** (trong đó có BS. Trịnh Trung Tiến), đảm bảo không chiếm dụng định mức 2 người/buổi của điều dưỡng trực.
    - Khi chính BS. Trịnh Trung Tiến / Bác sĩ đăng ký nghỉ phép: Luôn tự động duyệt chính thức ngay lập tức (`isQuotaExceeded: false`, `status: "approved"`), không bao giờ bị báo vượt định mức hay chặn gửi đơn.
- **Đồng Bộ Kiểm Tra Giới Hạn Quản Trị & Lịch Nghỉ (`src/app/actions.ts`, `src/components/leave-portal/portal-leave-calendar.tsx`):**
  - Cập nhật `saveLeaveAction` trong `actions.ts`: Khi kiểm tra định mức 2 người/ca, bỏ qua đơn của BS. Trịnh Trung Tiến và Bác sĩ.
  - Cập nhật hàm `checkDayOverload` trong `portal-leave-calendar.tsx`: Không tính ca nghỉ của BS. Tiến vào cảnh báo quá tải đỏ trên lịch nghỉ phép.
- **Kiểm Thử & Đảm Bảo Chất Lượng:**
  - Bổ sung test suite chi tiết trong `tests/unit/leave-approval.test.ts` (4 unit test kiểm thử toàn diện: nhận diện, tự động duyệt, không chiếm cơ số điều dưỡng, phát hiện đúng người thứ 3).
  - Vitest test suite: **99 passed (6 test files)**.

## v1.5.2 (2026-11-26)
### Gom Ca S+C Thành Ca Cả Ngày (CN), Khử Trùng Lặp & Triệt Tiêu Cảnh Báo Quá Tải Ảo
- **Gom Ca Thông Minh & Đếm Đúng Số Người (`src/components/leave-portal/portal-leave-calendar.tsx`):**
  - Tự động gộp 2 ca đăng ký Sáng (`morning`) và Chiều (`afternoon`) của cùng 1 nhân sự trong 1 ngày thành 1 thẻ duy nhất hiển thị ký hiệu ca **`CN` (Cả ngày)** màu tím nổi bật.
  - Chuẩn hóa số lượng người nghỉ ở tiêu đề mỗi ngày theo `uniqueStaffCount` (số nhân sự thực tế duy nhất), giải quyết dứt điểm trường hợp 1 người bị đếm thành 2 người.
  - Bảo toàn truyền dữ liệu thô `rawLeavesForOverload` vào `checkDayOverload` để giữ vững tính chính xác của cảnh báo quá tải định mức (>2 người/ca).
- **Làm Sạch Dữ Liệu Google Sheets (`leave_requests`):**
  - Xóa 3 bản ghi trùng lặp tồn đọng (trong đó có DD02 ngày 27/11/2026) và dọn sạch các hàng rỗng trong tab `leave_requests`.
- **Bảo Vệ Đa Tầng Adapter & UI (`src/lib/google-sheets.ts`, `src/components/leave-portal/portal-leave-calendar.tsx`):**
  - Bổ sung cơ chế Deduplicate tự động theo khóa `staffId + date + shift` ngay khi nạp dữ liệu từ Google Sheets.
  - Tích hợp bộ lọc chống trùng trên giao diện `PortalLeaveCalendar`, ngăn chặn lỗi nhân đôi thẻ nghỉ và triệt tiêu triệt để cảnh báo quá tải ảo (>2 người/ca).
- **Dọn Sạch ESLint & Chuẩn Hóa Codebase:**
  - Dọn sạch cảnh báo biến thừa và thay thế `let` thành `const` trong `actions.ts`, `page.tsx`, `all-staff-leave-stats-view.tsx`, `manager-pending-approvals.tsx`.
- **Kiểm Thử & Đồng Bộ Tri Thức:**
  - `npm run typecheck`: **0 lỗi** TypeScript.
  - `npm run lint`: **0 lỗi, 0 cảnh báo**.
  - `graphify update .`: Cập nhật đồng bộ 955 nodes, 2896 edges, 56 communities.

## v1.5.1 (2026-11-26)
### Bổ Sung Xem Thống Kê Phép Toàn Bộ Nhân Sự Theo Năm Cho Quản Lý
- **Giao diện Thống kê phép đa năng (`src/components/leave-portal/leave-stats-tab-container.tsx`):**
  - Tích hợp thanh chuyển đổi linh hoạt giữa **Toàn bộ nhân sự** và **Cá nhân tôi** dành cho Quản lý (`isManager`).
  - Mặc định Quản lý được xem bảng tổng hợp phép của toàn bộ nhân sự năm hiện tại.
  - Hỗ trợ bộ lọc chọn năm tài khóa (2026, 2025,...) linh hoạt.
- **Bảng Tổng Hợp Thống Kê Phép Toàn Đơn Vị (`src/components/leave-portal/all-staff-leave-stats-view.tsx`):**
  - Hiển thị bảng tổng hợp toàn bộ nhân viên: Mã, Tên, Chức danh, Số ca/ngày phép đã duyệt, Số buổi đi học đào tạo, Số buổi nghỉ ốm/BHXH.
  - Tích hợp tìm kiếm nhanh theo tên hoặc mã nhân sự.
  - Bổ sung modal xem chi tiết từng đơn nghỉ phép của từng nhân viên theo năm được chọn.
- **Tối ưu Tải Dữ Liệu Theo Năm (`src/app/dang-ky-phep/page.tsx`, `src/lib/repository.ts`):**
  - Bổ sung tùy chọn `ignoreHorizon: activeTab === 'stats'` khi gọi `getAppData` để tải đầy đủ dữ liệu phép xuyên suốt cả năm thay vì bị giới hạn bởi bộ lọc 180 ngày gần nhất.

## v1.5.0 (2026-11-25)
### Bổ Sung Giao Diện Duyệt Phép Chờ Xử Lý Trực Tiếp Trên Mobile Cho Quản Lý
- **Tính năng Duyệt phép Mobile-First (`src/components/leave-portal/manager-pending-approvals.tsx`):**
  - Bổ sung tab **"Duyệt phép"** trên cổng `/dang-ky-phep` hiển thị riêng cho Quản lý (`role === 'admin' | 'coordinator'`, `tienmed@gmail.com`, `nghiadn.pk@pnt.edu.vn`).
  - Hiển thị huy hiệu đỏ đếm số lượng ca nghỉ đang chờ duyệt (`pending`) ngay trên thanh điều hướng tabs.
  - Thiết kế dạng thẻ bo tròn tối ưu 100% cảm ứng trên điện thoại (Touch-friendly), hiển thị đầy đủ thông tin nhân sự, ngày, ca, lý do và thời gian nộp đơn.
  - Cho phép Quản lý duyệt 1 chạm hoặc từ chối đơn trực tiếp trên web khi bị trôi/sót email, đồng thời tự động cập nhật Google Sheets và gửi email thông báo kết quả cho nhân sự.
- **Server Actions Quản trị (`src/app/dang-ky-phep/actions.ts`):**
  - Cung cấp `approveLeaveFromWebAction` và `rejectLeaveFromWebAction` bảo mật với cơ chế phân quyền Quản lý nghiêm ngặt.
- **Trang Cổng Nhân Sự (`src/app/dang-ky-phep/page.tsx`):**
  - Tích hợp điều hướng 5 tabs linh hoạt cho Quản lý, tự động phân phối dữ liệu ca chờ duyệt.
- **Kiểm thử & Chất lượng:**
  - `npx tsc --noEmit`: **0 lỗi** kiểu dữ liệu.

## v1.4.9 (2026-11-23)
### Chuyển Đổi Số Duyệt Ký Nghỉ Phép Qua E-Office PNT (Chấm Dứt Bảng Giấy)
- **Chuẩn hóa Quy trình Duyệt ký Nghỉ phép qua E-Office PNT:**
  - Chấm dứt hoàn toàn việc lập và nộp phiếu xin nghỉ phép bằng bảng giấy.
  - Sau khi đăng ký ca nghỉ trên link `/dang-ky-phep` của NurseFlow để hệ thống kiểm soát hạn ngạch (≤ 2 người/ca phép thường, ≤ 3 người/ca đi học) và điều phối tua trực, người làm đơn bắt buộc phải lên hệ thống **E-Office PNT** (`https://e-office.pnt.edu.vn/app/create-jobs`) để lập phiếu xin nghỉ điện tử theo đúng quy định hành chính của Trường ĐH Y khoa Phạm Ngọc Thạch.
- **Cập nhật Toàn Diện Hệ Thống:**
  - **Hằng số hệ thống (`src/lib/constants.ts`):** Khai báo `EOFFICE_PNT_CREATE_JOB_URL = "https://e-office.pnt.edu.vn/app/create-jobs"`.
  - **Dịch vụ Email (`src/lib/email-service.ts`):** Thay thế toàn bộ nội dung hướng dẫn làm phiếu giấy bằng khối hướng dẫn quy định E-Office PNT kèm nút liên kết ngoài mở trực tiếp trang tạo phiếu nghỉ trên E-Office; cập nhật ghi chú email gửi Ban Quản lý.
  - **Cổng Đăng Ký Nghỉ Phép (`src/components/leave-portal/flexible-leave-form.tsx`):** Bổ sung khối thông báo hướng dẫn quy trình duyệt ký E-Office PNT nổi bật kèm nút bấm liên kết; cập nhật chú thích dưới nút gửi đơn.
  - **Server Actions (`src/app/dang-ky-phep/actions.ts`):** Cập nhật thông điệp phản hồi sau khi nộp đơn, nhắc nhở nhân sự hoàn tất thủ tục tạo phiếu trên E-Office PNT.
  - **Trang Duyệt 1-Chạm (`src/app/api/leave/approve/route.ts`):** Cập nhật nội dung thông báo xác nhận duyệt của Quản lý.
  - **Tab Thống Kê Phép (`src/components/leave-portal/my-leave-stats-view.tsx`):** Bổ sung quy định duyệt ký qua E-Office PNT trong danh mục quy chế đơn vị.
  - **Bộ nhớ dự án (`.agents/memory/learnings.md`):** Ghi nhận bài học nguyên tử nghiệp vụ `[P0-LEAVE-EOFFICE-01]`.

## v1.4.8 (2026-11-22)
### Đồng Bộ Lịch Tuần Sau (23/11 - 27/11/2026) & Dời Phòng Khám Nội Thần Kinh Về Cùng Phòng Khám Nội 1 (P.13)
- **Đồng Bộ Lịch Tuần Sau Lên Hệ Thống (`weekly_schedule`):**
  - Đồng bộ chuẩn xác 169 ca trực từ ảnh phân công tuần 23/11/2026 – 27/11/2026 lên Google Sheets.
  - Tích hợp ngày nghỉ lễ Thứ Ba (24/11/2026) không bố trí ca trực.
  - Phân bổ chính xác các ca nghỉ phép / ốm của nhân sự: T2 (Liên, Thủy, Chuyền nghỉ phép; Lyna nghỉ ốm), T4 (Phúc Anh nghỉ phép, Lyna nghỉ ốm), T5 (Phúc Anh nghỉ phép), T6 (Phúc Anh nghỉ cả ngày, Ngọc Hạnh nghỉ ca chiều).
  - Tự động thay thế 183 ca nháp sinh tự động bằng 169 ca trực thực tế (`source: "manual"`, `status: "published"`).
- **Điều Chỉnh Hệ Thống: Phòng Khám Nội Thần Kinh Dời Về Cùng Phòng Khám Nội 1:**
  - **Cơ sở dữ liệu Google Sheets (`positions`):** Cập nhật `position-noi-than-kinh` từ `Nội thần kinh (P2.2)` - `Tầng 1 (cánh T)` thành `Nội thần kinh (P.13)` - `Trệt (cánh P)`, mô tả `Phòng khám Nội thần kinh (dời về ghép chung phòng Nội 1 P.13)`.
  - **Ánh xạ Lịch Bác sĩ (`src/lib/clinic-schedule-api.ts`):** Bổ sung ánh xạ tên chuẩn hóa `nội thần kinh (p.13)` và `nội thần kinh` về `Phòng khám Nội thần kinh` trên Cổng thông tin PNT.
  - **Khu vực và Kiêm nhiệm (`src/lib/schedule.ts`, `src/app/api/schedule/adjust/route.ts`):** Chuyển khu vực phân phòng của Nội thần kinh về Trệt cánh P cùng phòng P.13; cập nhật logic kiểm tra nhân sự Nga (`isNgaStaff`) tránh nhầm lẫn mã DD04 của ĐD Nghĩa.
  - **Bộ nhớ dự án (`.agents/memory/learnings.md`):** Ghi nhận bài học nguyên tử nghiệp vụ `[P0-RULES-01]` cập nhật quy chuẩn phòng Nội thần kinh tại P.13 Trệt cánh P.
- **Dọn dẹp mã nguồn & Xác thực chất lượng toàn diện:**
  - Loại bỏ các biến cảnh báo unused trong `scripts/email-monthly-timesheet.mjs`, `src/app/api/export/monthly/route.ts`, `src/app/reports/page.tsx`, `src/components/room-assignment/smart-export-adjust-modal.tsx`, `src/lib/monthly-email-html.ts`.
  - `npm run typecheck`: **0 lỗi**.
  - `npm run lint`: **0 lỗi, 0 cảnh báo**.
  - `npm test`: **95/95 test cases passed (100%)**.
  - `graphify update .`: Tái cấu trúc thành công đồ thị tri thức mã nguồn (**927 nodes, 2813 edges, 51 communities**).
### Tự Động Duyệt Nghỉ Phép (Người Thứ 1 & 2 Trong Buổi) & Kế Hoạch Gợi Ý Thay Thế Vị Trí Phép Đột Xuất
- **Quy tắc Tự động Duyệt Nghỉ Phép (`src/lib/leave-logic.ts`, `src/app/dang-ky-phep/actions.ts`):**
  - Trích xuất module lõi chuẩn hóa `evaluateSlotQuota` (`src/lib/leave-logic.ts`) dùng chung cho cả Server Action, Form Client và bộ kiểm thử đơn vị.
  - Khi điều dưỡng nộp phiếu xin nghỉ phép (`phep`), nếu buổi đó (Sáng hoặc Chiều) của ngày đó hiện có `< 2` người đã đăng ký/duyệt (tức người đăng ký mới là người đầu tiên hoặc người thứ 2 trong buổi):
    - Hệ thống **tự động phê duyệt chính thức ngay lập tức** (`status: "approved"`).
    - Tự động đính kèm ghi chú hệ thống `[Tự động duyệt nghỉ phép - Định mức ≤ 2 người/buổi]`.
  - Trường hợp buổi đó đã có $\ge 2$ người đăng ký (người mới là người thứ 3 trở đi):
    - Đơn vượt định mức, yêu cầu người gửi đánh dấu "Nghỉ cấp thiết" và điền giải trình.
    - Lưu trạng thái tạm `status: "pending"`, gửi email yêu cầu duyệt 1 chạm tới Quản lý `tienmed@gmail.com`.
  - Hỗ trợ xử lý thông minh đơn nộp nhiều ca hỗn hợp (mixed batch): Các ca người thứ 1-2 được tự động duyệt và gửi email xác nhận ngay lập tức, các ca vượt định mức được chuyển email duyệt tới Quản lý.
  - Khắc phục lỗi tính gộp định mức ca cả ngày (`full-day`) trong bảng tóm tắt gửi Quản lý.
- **Kế Hoạch Gợi Ý Thay Thế Vị Trí Phép Đột Xuất Trong Tuần (`src/lib/substitution-logic.ts`, `src/lib/email-service.ts`):**
  - Tự động phát hiện các ca xin nghỉ phép rơi vào **tuần hiện tại đang trực** (phép đột xuất trong tuần).
  - Truy xuất các vị trí chuyên môn nhân sự đang đảm nhiệm từ `weekly_schedule` (hoặc lịch nền `template_schedule` nếu chưa gán tuần).
  - Tích hợp thuật toán xếp hạng ứng viên thông minh `generateLeaveSubstitutionPlan`:
    - Loại trừ các nhân sự bận nghỉ phép hoặc đi học trong cùng ca.
    - Áp dụng các quy chuẩn vàng theo phòng (`FIXED_ROOM_STAFF_RULES` & `SPECIALTY_POOL_RULES`): Siêu âm (Bích Thảo/Lyna), Tiếp nhận (nhóm xoay Lyna, Phúc Anh, Thủy), Cặp Da liễu & CSD (Mỹ Nhiên, Ái Liên, Thủy), Tâm thần kinh (Điệp, Thủy, Ái Liên, Chuyền), Mắt (Chuyền, Thủy, Ái Liên), TMH (Điệp, Ái Liên, Thủy, Chuyền), Thanh trùng & YHCT (Điệp hỗ trợ ĐD Nhân), Chuyên gia (Kim Hoa).
    - Ưu tiên nhân sự rảnh ca hoàn toàn (`Rảnh chưa có ca`), nhân sự kiêm nhiệm phòng ít bệnh ($\le 0.5$ tải) hoặc điều động dự phòng KHNV (ĐD Nghĩa / Thiên Trang trám Đo sinh hiệu).
    - Cung cấp số giờ kinh nghiệm tích lũy tại vị trí đó làm cơ sở tham khảo thuyết phục.
  - **Giao diện Email Gửi Riêng Cho ĐD Nghĩa & Quản lý Tiến:**
    - Gắn khối giao diện nổi bật `🔄 Kế hoạch gợi ý thay thế vị trí phép đột xuất (Tuần này)` vào email gửi riêng tới **ĐD Nghĩa** (`nghiadn.pk@pnt.edu.vn`) và **Quản lý Tiến** (`tienmed@gmail.com`).
    - Email gửi cho cá nhân điều dưỡng xin nghỉ được bảo mật, chỉ chứa xác nhận lịch nghỉ cá nhân mà không hiển thị khối gợi ý điều hành nội bộ này.
    - Cung cấp liên kết trực tiếp 1-chạm mở bảng Phân phòng tuần (`/room-assignment?week=...&openAdjust=1`) để Ban Quản lý thuận tiện điều chỉnh ngay trên hệ thống.
- **Thông Báo Đã Duyệt Kèm Cho tienmed & ĐD Nghĩa (`src/lib/email-service.ts`, `src/app/api/leave/approve/route.ts`):**
  - Mở rộng hàm `sendLeaveApprovedNotificationEmail`: khi gửi thông báo duyệt thành công (cả tự động duyệt lẫn quản lý duyệt 1 chạm), danh sách BCC được đồng gửi tới **cả Quản lý tienmed (`tienmed@gmail.com`) bên cạnh ĐD Nghĩa (`nghiadn.pk@pnt.edu.vn`)**.
  - Thiết kế tiêu đề email riêng `[TỰ ĐỘNG PHÊ DUYỆT]` hoặc `[ĐIỀU PHỐI PHÉP ĐỘT XUẤT]` khi có ca nghỉ trong tuần.
  - Tự động lọc trùng lặp nếu người nhận chính (`to`) là chính Quản lý hoặc ĐD Nghĩa.
  - Chuẩn hóa màu sắc y tế (bỏ hoàn toàn mã màu tím `purple` trong thẻ ca).
- **Cập nhật Giao diện Cổng Đăng Ký (`src/components/leave-portal/flexible-leave-form.tsx`):**
  - Tích hợp trực tiếp module chuẩn `evaluateSlotQuota`, đảm bảo đồng bộ 100% giữa giao diện và server.
  - Nhãn hiển thị định mức từng ca thông báo trực quan: `Định mức ca: X/2 người đã nghỉ (Người thứ X+1 - Tự động duyệt ngay)`.
  - Nút bấm và thông tin trợ giúp phân biệt rõ ràng giữa ca được tự động duyệt ngay và ca vượt định mức cần quản lý phê duyệt.
- **Kiểm thử Đơn vị (`tests/unit/leave-approval.test.ts`, `tests/unit/leave-substitution.test.ts`):**
  - Bổ sung 11 ca kiểm thử mới trong `tests/unit/leave-substitution.test.ts`: kiểm tra nhận diện ngày trong tuần vs ngoài tuần, đối chiếu vị trí từ `weekly_schedule`, fallback sang `template_schedule`, loại trừ nhân sự bận nghỉ/học, ca cả ngày `full-day`, render bảng HTML Teal chuẩn y tế không màu tím, và xác thực email người nhận.
  - Toàn bộ **95/95 unit tests** vượt qua (6/6 test files), **0 lỗi TypeScript**.

## v1.4.6 (2026-11-15)
### Tự Động Xuất & Gửi Email Bảng Chấm Công Tháng Cũ Vào Ngày Đầu Tháng Mới
- **Kịch bản tự động xuất Excel & gửi Email (`scripts/email-monthly-timesheet.mjs`):**
  - Tự động xác định tháng vừa qua theo múi giờ Việt Nam (`Asia/Ho_Chi_Minh` / `UTC+7`) khi chạy vào ngày đầu tháng, hoặc tùy biến tháng qua đối số CLI `--month=YYYY-MM` / `--month YYYY-MM`.
  - Kết nối trực tiếp Google Sheets API, tải dữ liệu bảng `weekly_schedule`, `leave_requests`, `leave_cancellations`, `staff`, `positions`, `schedule_rules`, `holidays`.
  - Tích hợp module tạo file Excel chuẩn [monthly-timesheet-excel.ts](file:///E:/App%20Nurses/src/lib/monthly-timesheet-excel.ts) (`ExcelJS`): chia 2 ca Sáng/Chiều từng ngày, đánh dấu ký hiệu trực (`✔`, `T`, `P`, `H`, `O`), viền ô và tô màu phân loại.
  - Tự động tính toán loại trừ phép đã hủy (`leave_cancellations`) đồng bộ tuyệt đối với logic hệ thống.
  - Soạn nội dung email HTML trang trọng mang phong cách thương hiệu NurseFlow (bảng màu Teal & responsive card) tóm tắt nhanh số ngày công, số phép và thông báo đính kèm file Excel chi tiết: `Bao_Cao_Cham_Cong_Thang_MM_YYYY.xlsx`.
- **Danh sách người nhận mặc định:**
  - ĐD Đặng Lê Tú Trang: `trangdlt@pnt.edu.vn` (DD01)
  - ĐD Đặng Nhân Nghĩa: `nghiadn.pk@pnt.edu.vn` (DD17)
  - BS. Trịnh Trung Tiến: `tienmed@gmail.com`
  - Hỗ trợ ghi đè linh hoạt qua cờ dòng lệnh `--to=email1,email2` hoặc biến môi trường `MONTHLY_TIMESHEET_RECIPIENTS`.
- **Tập lệnh thực thi & Tác vụ Windows Task Scheduler:**
  - [scripts/run-monthly-timesheet.bat](file:///E:/App%20Nurses/scripts/run-monthly-timesheet.bat): Điều hướng về thư mục gốc dự án, ép cổng SMTP SSL 465 và nạp `.env.local` cùng `email.env`.
  - [scripts/install-monthly-timesheet-task.bat](file:///E:/App%20Nurses/scripts/install-monthly-timesheet-task.bat): Đăng ký tác vụ **`Nusres_Monthly_Timesheet_Email`** trên Windows Task Scheduler kích hoạt vào lúc **08:00** sáng ngày 1 hàng tháng (`/sc monthly /d 1 /st 08:00 /f`), xử lý an toàn đường dẫn chứa khoảng trắng.
- **Kiểm thử & Độ tin cậy:**
  - Mở rộng bộ kiểm thử đơn vị với 17 test cases mới trong [tests/unit/monthly-timesheet.test.ts](file:///E:/App%20Nurses/tests/unit/monthly-timesheet.test.ts).
  - Toàn bộ 63/63 unit tests vượt qua, 0 lỗi TypeScript, 0 tệp tạm phát sinh.

## v1.4.5 (2026-11-11)
### Phân Bổ Lịch Tuần Tự Động Theo Kinh Nghiệm & Thói Quen + Email Sáng Chủ Nhật
- **Thuật toán sinh lịch thông minh (`src/lib/schedule.ts`, `src/lib/repository.ts`):**
  - Tự động chấm điểm và phân bố nhân sự tuần mới dựa trên **kinh nghiệm tích lũy** ($4/n$ giờ từ `calculatePositionExperienceStats`) kết hợp **thói quen phân công 1–2 tuần gần đây** (`buildRecentHabitStats`, trọng số tuần $t-1$ cao hơn $t-2$) và lịch nền.
  - Giữ nguyên các quy tắc vàng: Tiếp nhận đúng 2 người/ca **xoay đều giữa Lyna, Phúc Anh, Thủy**, Thịnh cố định KSK, Tú Trang cố định KHNV, tự động giải phóng quá tải ($\ge 4$ vị trí/ca) qua Đo sinh hiệu và KHNV (ưu tiên Nghĩa nếu không bận phép/học, sau đó Thiên Trang).
  - Bổ sung bảng quy tắc điều dưỡng thường trực cố định theo phòng (`FIXED_ROOM_STAFF_RULES`):
    - `Phòng Chăm sóc da (P2.4)` & `Phòng khám Da liễu (P2.6)`: mặc nhiên Mỹ Nhiên, luôn đi đồng bộ cùng 1 điều dưỡng kể cả khi thay thế Nhiên.
    - `Phòng Siêu âm (P1.6)`: thường trực Bích Thảo (hỗ trợ Lyna khi cần).
    - `Phòng khám Chuyên gia`: thường trực Kim Hoa.
    - `Thanh Trùng` & `Phòng khám YHCT (P2.5)`: mặc nhiên ĐD Nhân (`Lê Thị Nhân` - `DD16`), khi nghỉ/thay đổi có Điệp (`DD07`) hỗ trợ.
    - `Phòng cấp cứu (P1.7)` & `Phòng đo ECG (P1.8)`: mặc nhiên Ngọc Hạnh (`DD02`).
    - `Phòng khám CTCH (P1.9)` & `Phòng khám Nội 1 (P.13)`: mặc nhiên Nga (`DD04`).
    - `Phòng khám Phụ - Sản (P1.12)`, `Phòng khám Ngoại (P1.11)` & `Phòng khám Nội 2 (P1.10)`: mặc nhiên Vĩnh (`DD05`).
    - Thứ tự ưu tiên mặc nhiên & khi cần người thay thế: **Tâm thần kinh - Tâm lý** (Điệp → Thủy → Ái Liên → Chuyền); **Mắt (P2.3)** (Chuyền → Thủy → Ái Liên); **Da liễu / CSD** (Nhiên → Ái Liên → Thủy); **TMH (P2.7)** (Điệp → Ái Liên → Thủy → Chuyền).
    - **Nhóm phòng ít bệnh** (`Ngoại P1.11`, `Chuyên gia`, `Dị ứng - Miễn dịch`, `Nội thần kinh P2.2`, `Phụ khoa / Phụ - Sản P1.12`): tính 0.5 đơn vị tải khi kiêm nhiệm để ưu tiên ghép chung nhẹ nhàng thay vì dồn sang phòng đông bệnh.
    - `Siêu âm (P1.6)`, `Phòng cấp cứu (P1.7)`, `Phòng đo ECG (P1.8)` luôn mở ở mọi ngày/buổi phòng khám làm việc; **bỏ `Phòng khám RHM (KTC)`** khỏi lịch phân phòng và email.
  - Cập nhật `suggestStaffForSlot` và `/api/schedule/adjust` dùng cùng số liệu kinh nghiệm tích lũy và thói quen 14 ngày gần nhất.
- **Đối chiếu phòng khám hoạt động từ `nhansu/schedule-embed` (`src/lib/clinic-schedule-api.ts`):**
  - Tự động đọc lịch bác sĩ tuần mới từ `schedule-embed?week_start=YYYY-MM-DD` cho 17 vị trí phòng khám (gồm `Phòng Chăm sóc da (P2.4)` đi theo `Da Liễu`, `Phòng khám CTCH (P1.9)` theo `Cơ xương khớp - Y học thể dục thể thao`, và không gộp `BHYT Nội`/`BHYT Ngoại`, không tính `Phòng khám RHM (KTC)`, giữ `Siêu âm`/`Cấp cứu`/`ECG` thường trực).
  - Không thay đổi/ghi đè lịch tuần hiện tại đã chốt; khi dự tính tuần sau mà `schedule-embed` tuần sau chưa có lịch bác sĩ, tự động áp lịch mở phòng của tuần hiện tại (`weekStart - 7 ngày`) trước khi fallback về lịch nền.
- **Email dự thảo lịch tuần sau sáng Chủ nhật (`scripts/email-weekly-schedule.mjs`, `src/lib/weekly-email-html.ts`):**
  - Dựng HTML 2 bảng nửa tuần (`Thứ 2 – Thứ 4` và `Thứ 5 – Thứ 7`) giữ màu theo khu vực và dòng `Phép`, tối ưu hiển thị Gmail di động & máy tính.
  - Gửi trực tiếp tới Nghĩa và Tiến vào `08:00` sáng Chủ nhật qua script độc lập Google Sheets (không phụ thuộc `localhost:3000`) và **không ghi tên/email người nhận trong nội dung email**.
  - Tích hợp nút **Xác nhận chốt lịch chính thức** (`/api/schedule/confirm` xác thực HMAC-SHA256 chuyển `status: "published"`) và link **Góp ý / Điều chỉnh** (`/room-assignment?week=...&openAdjust=1`).
  - **Giới hạn phạm vi Góp ý / Điều chỉnh:** Nội dung góp ý từ link email này chỉ mang tính tham khảo để AI đề xuất hoán đổi ca cho riêng tuần đó, tuyệt đối không đưa vào dữ liệu kinh nghiệm tích lũy lâu dài hay quy tắc chung.

## v1.4.4 (2026-11-10)
### Thống Kê Tích Lũy Kinh Nghiệm Chuyên Môn & Điều Phối Dự Phòng KHNV - Đo Sinh Hiệu [QWEN3]
- **Thống kê tích lũy kinh nghiệm, chuyên môn theo vị trí việc làm (`src/lib/schedule.ts`, `/reports`):**
  - Định lượng hóa năng lực chuyên môn: Mỗi ca trực hoàn thành quy đổi thành 4 giờ làm việc chuyên môn.
  - **Nguyên tắc chia đều khi kiêm nhiệm n vị trí:** Nếu 1 điều dưỡng làm $n$ vị trí trong cùng 1 ca thì 4 giờ được chia đều (mỗi vị trí nhận $\frac{4}{n}$ giờ kinh nghiệm), bảo toàn tổng thời lượng thực tế của ca trực.
  - Xây dựng hàm `calculatePositionExperienceStats` gom nhóm theo từng ca (`date + shift`) để phân bổ chính xác số giờ kinh nghiệm theo công thức $\frac{4}{n}$ và xác định vị trí nòng cốt/sở trường.
  - Thiết kế bảng ma trận trực quan phong cách Teal Glassmorphism tại trang Báo cáo (`/reports`) với 2 chế độ xem: Toàn bộ lịch sử hoặc Theo tháng đang chọn.
  - Phủ màu nhiệt (heatmap) nhận diện cấp bậc kinh nghiệm: `< 20h` (làm quen), `20h - 80h` (thuần thục), `> 80h` (nòng cốt / chuyên gia vị trí).
- **Xuất Excel ma trận tích lũy chuyên môn độc lập (`/api/export/experience`):**
  - Tích hợp endpoint xuất file `.xlsx` đầy đủ tiêu chuẩn và định dạng chuyên nghiệp với các cột chi tiết từng vị trí, tổng số ca, tổng số giờ quy đổi và vị trí sở trường.
- **Nghiệp vụ điều phối dự phòng KHNV & Giải phóng Đo sinh hiệu khi quá tải (`/api/schedule/adjust`):**
  - Quy định nhân sự phòng KHNV: Thiên Trang và ĐD Nghĩa (`nghiadn.pk@pnt.edu.vn`) làm việc toàn thời gian tại KHNV.
  - Phát hiện quá tải: Khi 1 nhân sự phụ trách $\ge 4$ vị trí trong 1 ca trực.
  - Cơ chế hoán chuyển:
    - Rút 1 nhân sự từ vị trí Đo sinh hiệu (chuẩn 2 người/ca) có số giờ làm / chuyên môn quen thuộc nhất với vị trí bị quá tải để chi viện cho vị trí đó.
    - Điều động nhân sự từ KHNV vào trám chỗ tại Đo sinh hiệu: Ưu tiên ĐD Nghĩa (nếu không có lịch nghỉ phép hoặc đi học `[DI_HOC]`), trường hợp Nghĩa bận học/phép thì điều động Thiên Trang.
    - Đảm bảo vị trí Đo sinh hiệu luôn duy trì đủ 2 người và vị trí quá tải được san sẻ tức thì.
- **Cảnh báo quá tải trực quan trên ma trận phân phòng (`matrix-cell.tsx`):**
  - Tự động hiển thị nhãn cảnh báo đỏ "Quá tải (X phòng)" khi 1 điều dưỡng được gán $\ge 4$ vị trí trong cùng 1 ca.
- **Chất lượng mã nguồn:**
  - 100% Next.js 16 production build pass, 19/19 routes compiled successfully.

## v1.4.3 (2026-11-10)
### Điều chỉnh lịch thông minh (AI) & Xuất Excel Ma trận theo khu vực theo phân quyền [QWEN3]
- **Tích hợp nút điều chỉnh đa cổng theo phân quyền (`SmartAdjustTriggerButton`):**
  - Tích hợp tại Cổng Nhân Sự Cá Nhân (`/dang-ky-phep`), Cổng Lịch Tuần (`/schedule`) và Cổng Phân Phòng (`/room-assignment`).
  - Kiểm soát phân quyền: Chỉ hiển thị cho `tienmed@gmail.com`, `nghiadn.pk@pnt.edu.vn`, `bstien@pnt.edu.vn` và các vai trò `admin`/`coordinator`. Nhân sự thông thường tự động ẩn nút.
- **Hệ thống phản hồi ngôn ngữ tự nhiên & Tính toán tối ưu (`/api/schedule/adjust`):**
  - Cho phép người dùng nhập góp ý bằng văn bản tự nhiên kèm 2 tùy chọn phạm vi: Tuần hiện tại (chỉ điều chỉnh ca/ngày chưa diễn ra trong tương lai theo múi giờ Việt Nam UTC+7) hoặc Tuần tiếp theo.
  - Tự động áp dụng các ràng buộc nghiệp vụ: Vị trí Tiếp nhận đúng 2 nhân sự/ca, cảnh báo đỏ khi cả Phúc Anh và Lyna cùng vắng mặt, Thủy hỗ trợ tiếp nhận tạm, Thịnh làm hồ sơ KSK thời vụ, Tú Trang cố định hành chính KHNV.
  - Trả về bảng Diff so sánh các điểm thay đổi trực quan và danh sách khuyến nghị điều phối.
- **Xuất Excel ma trận theo khu vực & dòng nghỉ phép (`/api/export/room-matrix`):**
  - Hỗ trợ xuất file Excel `.xlsx` trực tiếp theo Phương án A để người dùng tải về máy tính rà soát ngoại tuyến trước khi lưu vào hệ thống.
  - Tự động gom nhóm theo Khu vực màu sắc (Tiếp nhận, Khám chuyên khoa, Thủ thuật,...) và tổng hợp danh sách nghỉ phép theo ca.
- **Chất lượng mã nguồn:**
  - 100% TypeScript compile pass (`tsc --noEmit`), 18/18 Next.js routes optimized production build.

## v1.4.2 (2026-11-10)
### Tự động phê duyệt lịch nghỉ đi học & Quản lý nhân sự diện đào tạo [QWEN3]
- **Nhận diện nhân sự diện đi học (`src/lib/study-staff.ts`):**
  - Tự động nhận diện nhân sự thuộc diện đào tạo/đi học thông qua cờ `[DI_HOC]` trong ghi chú nhân sự (`notes`) hoặc cấu hình mặc định (bao gồm ĐD Nghĩa `nghiadn.pk@pnt.edu.vn`).
- **Giao diện Cổng Portal (`/dang-ky-phep`):**
  - Mở quyền đăng ký lý do "Đi học" (`dihoc`) trên Form đăng ký linh hoạt cho nhân sự thuộc diện đào tạo.
  - Cập nhật hiển thị định mức theo buổi: hiển thị rõ trạng thái tự động duyệt (định mức $\le 3$ người/buổi) hoặc cảnh báo chuyển Quản lý duyệt nếu buổi đó đã có $\ge 3$ người nghỉ trước đó.
- **Cơ chế Tự động duyệt & Phân luồng gửi email:**
  - Logic đếm số người nghỉ theo từng buổi (Sáng / Chiều): Nếu đăng ký đi học vào buổi có $\le 3$ người nghỉ $\rightarrow$ Tự động duyệt ngay (`status: approved`), chỉ gửi email xác nhận thành công riêng cho cá nhân người đăng ký (không gửi Quản lý, không gửi BCC).
  - Nếu đăng ký đi học vào buổi có $> 3$ người nghỉ (từ người thứ 4 trở lên) $\rightarrow$ Chuyển trạng thái chờ duyệt (`status: pending`) và gửi email duyệt 1 chạm tới Quản lý (`tienmed@gmail.com`).
- **Chất lượng mã nguồn:**
  - Đạt 100% TypeScript type check (`tsc --noEmit`).

## v1.4.1 (2026-11-07)
### Vá khẩn cấp: Khôi phục bảng mã UTF-8 chuẩn cho toàn bộ 12 tệp giao diện [QWEN3]
- Khắc phục hoàn toàn lỗi font chữ (Mojibake Double-UTF8) trên trang Đăng ký phép (`flexible-leave-form.tsx`), Bảng phân ca (`schedule-board.tsx`), Phân phòng (`room-assignment/`), và các hàm tính toán (`schedule.ts`).
- Bảo đảm 100% tệp tin nguồn hiển thị tiếng Việt có dấu chuẩn xác trên tất cả thiết bị di động và máy tính.
- Đạt chuẩn kiểm thử 33/33 unit tests passed, 0 ESLint warnings, 0 TypeScript errors.

## v1.4.0 (2026-11-07)
### Cổng Nhân Sự Cá Nhân PWA, Lịch Vị Trí Buổi/Ngày & Tăng Cường Kháng Lỗi [QWEN3]
- **Tính năng mới - Cổng Nhân Sự Cá Nhân Mobile PWA:**
  - Xây dựng component `MyPersonalScheduleView` hiển thị lịch phân công vị trí theo buổi (sáng/chiều) và theo ngày (Thứ 2 đến Thứ 7) tối ưu cho điện thoại di động.
  - Thẻ nổi bật "Ca trực hôm nay": tra cứu tức thì vị trí phòng trực, khu vực, ghi chú và ca tăng ca Thứ 7.
  - Tích hợp nút hành động 1 chạm "Xin nghỉ ca này" liên kết trực tiếp vào Form đăng ký phép.
  - Nâng cấp cổng `/dang-ky-phep` thành Cổng Nhân Sự Đa Năng 4 tabs (`tab=my-schedule` làm mặc định).
  - Tích hợp Web App Shortcuts trong `src/app/manifest.ts` cho phép truy cập nhanh từ màn hình chính Android & iOS.
- **Kháng lỗi & Điều hướng (Resiliency & Error Boundary):**
  - Xây dựng `src/app/error.tsx` phong cách Teal Glassmorphism với nút "Thử tải lại trang" (`reset()`).
  - Xây dựng `src/app/not-found.tsx` hỗ trợ điều hướng thông minh khi truy cập sai URL.
  - Cập nhật `revalidateWorkspace()` trong `src/app/actions.ts` hỗ trợ revalidate `/room-assignment` và `/dang-ky-phep`.
- **Bảo mật hạ tầng & Tối ưu mạng:**
  - Cấu hình OWASP Security Headers trong `next.config.ts`: `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`.
  - Vô hiệu hóa `poweredByHeader` và kích hoạt nén `compress: true`.
- **Mở rộng kiểm thử tự động (Unit Tests):**
  - Mở rộng bộ kiểm thử lên **33 tests** bao phủ toàn diện: Bảng chấm công tháng (`buildMonthlyTimesheet`), thống kê ngày nghỉ (`calculateMonthlyLeaves`) và trích xuất lịch cá nhân di động.

## v1.3.0 (2026-11-07)
### Antigravity Agent Harness, Kiểm thử tự động & Tối ưu hóa Codebase [QWEN3]
- **Agent Harness & Bộ nhớ dài hạn:**
  - Thiết lập bộ nhớ dự án `.agents/memory/learnings.md` và `.agents/memory/workspace-quirks.md`.
  - Bổ sung cấu hình vai trò chuyên gia `.agents/agents/scheduler-architect.md`.
  - Tích hợp chốt chặn tự động `.agents/hooks.json` (bảo vệ Google Sheets `setup:sheet`, ngăn chặn chỉnh sửa tệp `.env`, chặn lệnh xóa Task Scheduler và tự động dọn tệp nháp).
  - Tích hợp Skill `vercel-react-best-practices` và các workflows tiện ích `/verify`, `/audit-schedule`.
- **Vá bảo mật (Security Patch):**
  - Đưa `AI_API_TOKEN` vào schema Zod `src/lib/env.ts` và `.env.local`, xóa bỏ hoàn toàn token gắn cứng trong mã nguồn.
- **Dọn dẹp & Chất lượng mã nguồn:**
  - Dọn sạch 28 cảnh báo ESLint đưa về trạng thái hoàn hảo 0 errors, 0 warnings.
  - Sửa lỗi font UTF-8 cho ký tự biểu tượng tick `"✔"` trong báo cáo chấm công.
  - Sửa lỗi tương thích TypeScript `tsc --noEmit` đạt 0 errors.
- **Bộ kiểm thử tự động (Testing Suite):**
  - Cài đặt và cấu hình `vitest` cùng cấu hình alias `@/*`.
  - Xây dựng 28 unit tests cho các hàm cốt lõi thời gian (`src/lib/date.ts`) và logic phân ca (`src/lib/schedule.ts`).
  - Tích hợp tự động bước `npm test` vào GitHub Actions CI (`.github/workflows/ci.yml`).

## v1.2.0 (2026-05-12)
### Tối ưu hóa & UI/UX Premium
- **Performance:** Loại bỏ `require` trong loop, memoize các phép tính phức tạp.
- **UI/UX:** Tích hợp Framer Motion cho animation mượt mà.
- **Tính năng:** Thêm thanh tìm kiếm thông minh trên bảng lịch tuần.
- **Design:** Nâng cấp giao diện Glassmorphism, thiết kế lại Sidebar và Mobile Nav.

## v1.1.0 (2026-05-11)
- Thiết lập Google Sheets API và Auth.js.
- Xây dựng thuật toán gợi ý nhân sự cơ bản.
- Triển khai giao diện bảng điều phối (Schedule Board).

## v1.0.0 (2026-05-10)
- Khởi tạo dự án NurseFlow.
- Cấu trúc thư mục Next.js App Router.
