import { describe, it, expect } from "vitest";
import { ISSUE_01_LAUNCH, getAllMagazineIssues, getMagazineIssueById, createEmptyIssueTemplate } from "./magazine-data";
import { renderMagazineEmailHtml, isPublicReferenceUrl } from "./magazine-template";

describe("Phân hệ Tạp chí Chuyên ngành Điều dưỡng Ngoại trú", () => {
  it("Số ra mắt Issue #01 phải có đầy đủ 5 chuyên mục cốt lõi chuẩn y khoa", () => {
    expect(ISSUE_01_LAUNCH).toBeDefined();
    expect(ISSUE_01_LAUNCH.issueNumber).toBe(1);
    expect(ISSUE_01_LAUNCH.sections).toHaveLength(5);

    const categories = ISSUE_01_LAUNCH.sections.map((s) => s.category);
    expect(categories).toContain("policy");
    expect(categories).toContain("clinical");
    expect(categories).toContain("evidence");
    expect(categories).toContain("casestudy");
    expect(categories).toContain("qa_survey");
  });

  it("Toàn bộ bài viết trong Số ra mắt phải có trích dẫn chính thống và điểm cốt lõi", () => {
    let totalCitations = 0;
    let totalArticles = 0;

    ISSUE_01_LAUNCH.sections.forEach((sec) => {
      expect(sec.articles.length).toBeGreaterThan(0);
      sec.articles.forEach((art) => {
        totalArticles++;
        expect(art.title).toBeTruthy();
        expect(art.summary).toBeTruthy();
        expect(art.keyTakeaways.length).toBeGreaterThan(0);

        if (art.citations && art.citations.length > 0) {
          totalCitations += art.citations.length;
          art.citations.forEach((c) => {
            expect(c.title).toBeTruthy();
            expect(c.source).toBeTruthy();
            expect(c.docNumberOrDoi).toBeTruthy();
          });
        }
      });
    });

    expect(totalArticles).toBeGreaterThanOrEqual(6);
    expect(totalCitations).toBeGreaterThanOrEqual(7);
  });

  it("Số ra mắt phải trích dẫn chính xác các văn bản Bộ Y tế và DOI PubMed bắt buộc", () => {
    const allCitations = ISSUE_01_LAUNCH.sections.flatMap((s) =>
      s.articles.flatMap((a) => a.citations)
    );

    const docNumbers = allCitations.map((c) => c.docNumberOrDoi);

    // Kiểm tra trích dẫn Thông tư 32/2023/TT-BYT
    expect(docNumbers.some((d) => d.includes("32/2023/TT-BYT"))).toBe(true);

    // Kiểm tra trích dẫn Nghị định 96/2023/NĐ-CP
    expect(docNumbers.some((d) => d.includes("96/2023/NĐ-CP"))).toBe(true);

    // Kiểm tra trích dẫn Thông tư 51/2017/TT-BYT về Phản vệ
    expect(docNumbers.some((d) => d.includes("51/2017/TT-BYT"))).toBe(true);

    // Kiểm tra trích dẫn DOI PubMed
    expect(docNumbers.some((d) => d.includes("10.1097/NCQ.0000000000000720"))).toBe(true);
  });

  it("renderMagazineEmailHtml phải sinh mã HTML hợp lệ và responsive", () => {
    const html = renderMagazineEmailHtml(ISSUE_01_LAUNCH, {
      appBaseUrl: "https://nurseflow.vn",
      preview: false,
    });

    expect(html).toContain("<!DOCTYPE html>");
    expect(html).toContain("Nâng cao An toàn Người bệnh &amp; Chuẩn hóa Thực hành Điều dưỡng Ngoại trú");
    expect(html).toContain("Thông tư số 32/2023/TT-BYT");
    expect(html).toContain("ĐIỂM CỐT LÕI CHO ĐIỀU DƯỠNG NGOẠI TRÚ");
    expect(html).toContain("CĂN CỨ PHÁP LÝ &amp; TRÍCH DẪN KHOA HỌC CHÍNH THỐNG");
    expect(html).toContain("DOI: 10.1097/NCQ.0000000000000720");
    expect(html).toContain("https://nurseflow.vn/magazine/issue-01-2026");

    // Kiểm tra tính tương thích Mobile và Tương tác đánh giá 1-chạm
    expect(html).toContain("ĐÁNH GIÁ NHANH BÀI BÁO (1-CHẠM TRÊN EMAIL)");
    expect(html).toContain("/api/magazine/feedback?issueId=");
    expect(html).toContain("type=helpful");
    expect(html).toContain("type=applied");
    expect(html).toContain("@media screen and (max-width: 620px)");
  });

  it("recordMagazineFeedback và getMagazineAnalytics phải hoạt động chính xác", async () => {
    const { recordMagazineFeedback, getMagazineAnalytics } = await import("./magazine-feedback");

    const testFeedback = {
      id: "fb-test-unit-01",
      timestamp: new Date().toISOString(),
      issueId: "issue-01-2026",
      issueNumber: 1,
      articleId: "art-clinical-01",
      articleTitle: "Chuẩn hóa Quy trình Tiếp đón, Phân loại Người bệnh Ban đầu (Outpatient Triage)",
      rating: 5,
      feedbackType: "applied" as const,
      staffEmail: "test.nurse@pnt.edu.vn",
      staffName: "Điều Dưỡng Test",
      comment: "Đã áp dụng rất tốt cho phân loại bệnh nhân sáng nay!",
    };

    const recordResult = await recordMagazineFeedback(testFeedback);
    expect(recordResult.success).toBe(true);

    const analytics = await getMagazineAnalytics("issue-01-2026");
    expect(analytics).toBeDefined();
    expect(analytics.length).toBeGreaterThan(0);
    expect(analytics[0].totalFeedbackCount).toBeGreaterThan(0);

    const targetArticle = analytics[0].articles.find((a) => a.articleId === "art-clinical-01");
    expect(targetArticle).toBeDefined();
    expect(targetArticle?.appliedCount).toBeGreaterThan(0);
  });

  it("createEmptyIssueTemplate phải khởi tạo khung 5 chuyên mục chuẩn cho số tiếp theo kèm nội dung kỹ năng mềm & giao tiếp", () => {
    const template = createEmptyIssueTemplate(2);
    expect(template.issueNumber).toBe(2);
    expect(template.status).toBe("draft");
    expect(template.sections).toHaveLength(5);
    expect(template.sections[0].category).toBe("policy");
    expect(template.sections[1].category).toBe("clinical");
    expect(template.sections[2].category).toBe("evidence");
    expect(template.sections[3].category).toBe("casestudy");
    expect(template.sections[4].category).toBe("qa_survey");

    // Mục 4 gồm cả tình huống lâm sàng hay gặp & giao tiếp khách hàng
    expect(template.sections[3].articles.length).toBeGreaterThanOrEqual(2);
    const customerCommArticle = template.sections[3].articles.find(
      (a) => a.badge === "Kỹ năng mềm / Giao tiếp"
    );
    expect(customerCommArticle).toBeDefined();
    expect(customerCommArticle?.communicationScripts?.length).toBeGreaterThan(0);

    // Mục 5 lồng ghép phối hợp đồng nghiệp & liên đơn vị kèm kịch bản mẫu
    const teamCommArticle = template.sections[4].articles[0];
    expect(teamCommArticle.badge).toBe("Phối hợp Liên đơn vị");
    expect(teamCommArticle.communicationScripts?.length).toBeGreaterThan(0);
  });

  it("renderMagazineEmailHtml phải hiển thị khối Mẫu câu & Kịch bản ứng xử gợi ý cho bài viết kỹ năng mềm", () => {
    const template = createEmptyIssueTemplate(2);
    const html = renderMagazineEmailHtml(template, {
      appBaseUrl: "https://nurseflow.vn",
      preview: true,
    });

    expect(html).toContain("MẪU CÂU &amp; KỊCH BẢN ỨNG XỬ GỢI Ý");
    expect(html).toContain("Kỹ năng mềm / Giao tiếp");
    expect(html).toContain("Phối hợp Liên đơn vị");
    expect(html).toContain("Nên tránh:");
    expect(html).toContain("Mẫu câu / Cách xử lý gợi ý:");

    // Kỳ 1 không có communicationScripts thì không render khối này
    const issue1Html = renderMagazineEmailHtml(ISSUE_01_LAUNCH, {
      appBaseUrl: "https://nurseflow.vn",
      preview: false,
    });
    expect(issue1Html).not.toContain("MẪU CÂU &amp; KỊCH BẢN ỨNG XỬ GỢI Ý");
  });

  it("getMagazineIssueById phải trả về đúng số khi tìm thấy và null khi không tìm thấy", () => {
    const found = getMagazineIssueById("issue-01-2026");
    expect(found).not.toBeNull();
    expect(found?.issueNumber).toBe(1);

    const notFound = getMagazineIssueById("issue-non-existent");
    expect(notFound).toBeNull();
  });

  it("không được chứa URL nội bộ/giả (.internal, localhost, example.com) trong các nguồn trích dẫn", () => {
    const allCitations = ISSUE_01_LAUNCH.sections.flatMap((s) =>
      s.articles.flatMap((a) => a.citations)
    );
    allCitations.forEach((c) => {
      if (c.url) {
        expect(isPublicReferenceUrl(c.url)).toBe(true);
      }
    });
    expect(isPublicReferenceUrl("https://nurseflow.internal/survey/issue-01")).toBe(false);
    expect(isPublicReferenceUrl("http://localhost:3000/test")).toBe(false);
    expect(isPublicReferenceUrl("https://moh.gov.vn")).toBe(true);
  });
});
