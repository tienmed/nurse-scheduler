---
trigger: model_decision
description: Bắt buộc áp dụng skill /preferences (Zero-Hallucination + Subagent kiểm định độc lập) khi biên soạn và phát hành Tập san Điều dưỡng (Magazine Broadcast).
---

# Quy tắc Tích hợp `/preferences` cho Tập san Điều dưỡng (NurseScheduler)

Áp dụng cho toàn bộ quy trình biên soạn nội dung, cập nhật dữ liệu (`src/lib/magazine-data.ts`) và phát hành Tập san Điều dưỡng (`src/app/api/cron/magazine-broadcast/route.ts`).

## Quy trình bắt buộc trước khi chuyển trạng thái `published`
1. **Thu thập tài liệu chuyên ngành Điều dưỡng qua `/preferences`**:
   - Sử dụng cấu hình chuyên ngành `medical` (ưu tiên PubMed, Europe PMC, Cochrane, WHO, CDC, ICN — International Council of Nurses, Bộ Y tế VN, Crossref, OpenAlex, sách chuyên khảo có ISBN).
   - Cấm tuyệt đối tự nhớ hoặc bịa DOI/PMID/URL tài liệu tham khảo khi viết bài cho số tập san mới.
2. **Kiểm định Độc lập bằng Subagent (`Independent Citation Verifier`)**:
   - Trước khi gọi `magazine-broadcast` (hoặc trước khi lưu số mới vào `magazine-data.ts`), bắt buộc chạy `verify_references.py` kiểm chứng 100% link/DOI/PMID/ISBN có trong số tập san.
   - Loại bỏ **100%** mọi tài liệu `DEAD_LINK`, `MISMATCH`, `RETRACTED`, `UNVERIFIED`.
3. **Đầu ra chuẩn hóa kèm mỗi số Tập san**:
   - Trích dẫn cuối bài theo chuẩn **APA 7** (hoặc Vancouver nếu số chuyên đề yêu cầu).
   - Lưu kèm `references.bib` và `verification_report.md` (giờ VN `dd/mm/yyyy, hh:mm:ss` GMT+7) để Ban biên tập đối chiếu.
