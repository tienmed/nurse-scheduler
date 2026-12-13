import { describe, expect, it } from "vitest";
import { INDEPENDENT_6_EXPERT_PANEL } from "@/lib/independent-expert-panel";
import {
  buildAnonymousParticipantCode,
  buildAnonymousSurveyCode,
  buildCviEvidenceDocumentHtml,
  buildCviEvidenceFileName,
  countQuestionsWithFull6Experts,
  resolveExpertDisplayName,
} from "@/lib/cvi-evidence-export";
import {
  createSheetDocumentStore,
  CVI_AUDIT_MARKER_PREFIX,
  isRealCompetencySurveyRow,
} from "@/lib/sheet-document-store";
import { createMemorySheetTransport } from "@/lib/sheet-transport";
import type { CompetencyQuestion, CompetencySurvey } from "@/lib/types";

function makeLongQuestion(index: number): CompetencyQuestion {
  const longEvidenceBase =
    "Tình huống phản ánh sát thực tế quy trình xử trí phản vệ tại phòng khám ngoại trú theo Thông tư 51/2017/TT-BYT, phân biệt rõ đường tiêm bắp Adrenaline 1mg/ml và quy trình báo động khẩn cấp liên khoa. Các phương án trả lời cân bằng về độ dài, không có dấu hiệu dẫn dắt lộ đáp án và phân tầng rõ năng lực từ Tập sự đến Chuyên gia theo khung Patricia Benner.";
  const longRewriteNotes =
    "[Bác sĩ KHNV]: Phương án (5) ghi tiêm dưới da là sai đường dùng chuẩn, cần sửa thành tiêm bắp mặt trước ngoài đùi theo TT 51/2017/TT-BYT | [Chuyên gia Phản biện Độc lập (Red-Team)]: Phương án 4 và 5 đang dài hơn rõ rệt so với Phương án 1, cần cân chỉnh độ dài tương đồng để tránh lộ manh mối đáp án.";

  return {
    id: `q-long-${index}`,
    index,
    domainCode: "C1",
    positionScope: "primary",
    positionName: "Phòng Cấp cứu",
    scenario: `Tình huống số ${index}: Người bệnh sau tiêm kháng sinh 10 phút xuất hiện nổi mề đay toàn thân, khó thở, khò khè và tụt huyết áp tại khu vực theo dõi sau tiêm của phòng khám ngoại trú.`,
    prompt: "Trong vai trò điều dưỡng phụ trách, bạn sẽ ưu tiên xử trí theo trình tự nào?",
    sourceRef: "Thông tư 51/2017/TT-BYT — Hướng dẫn phòng, chẩn đoán và xử trí phản vệ",
    options: [
      { id: "A", text: "Theo dõi thêm tại chỗ 15 phút xem triệu chứng có tự giảm trước khi báo bác sĩ.", bennerLevel: 1 },
      { id: "B", text: "Mời người bệnh ngồi nghỉ uống nước ấm và nhờ đồng nghiệp đi gọi bác sĩ trực.", bennerLevel: 2 },
      { id: "C", text: "Ngừng ngay tiếp xúc dị nguyên, đặt người bệnh nằm đầu thấp và báo bác sĩ khám ngay.", bennerLevel: 3 },
      { id: "D", text: "Kích hoạt báo động phản vệ, đặt tư thế an toàn, tiêm bắp Adrenaline theo phác đồ và theo dõi sát.", bennerLevel: 4 },
      { id: "E", text: "Xử trí phản vệ theo TT 51/2017/TT-BYT, tiêm bắp Adrenaline kịp thời, phân công ekip và chuẩn bị chuyển tuyến an toàn.", bennerLevel: 5 },
    ],
    redTeamFlag:
      "Lưu ý nhẹ: Phương án 4 và 5 nên giữ giọng văn trung lập tương đồng với Phương án 3 để bảo đảm công bằng đo lường.",
    cviAudit: {
      iCvi: 1,
      passed: true,
      approvedExperts: 6,
      totalResponded: 6,
      coreAllApproved: true,
      status: "passed",
      redTeamSeverity: "advisory",
      rewriteCount: 1,
      rewrittenFromNotes: longRewriteNotes,
      auditedAt: "2026-12-12T07:00:00.000Z",
      expertScores: INDEPENDENT_6_EXPERT_PANEL.map((expert) => ({
        expertId: expert.expertId,
        expertName: expert.expertName,
        isCore: expert.isCore,
        modelUsed: expert.preferredModel,
        score: 4,
        evidence: `[Câu ${index} - ${expert.expertName}] ${longEvidenceBase}`,
      })),
    },
  };
}

describe("CVI Evidence Full Archive Storage & Export", () => {
  it("preserves 100% of long 6-expert CVI feedback across Google Sheets 50k-char cell limit via chunked marker rows", async () => {
    const transport = createMemorySheetTransport();
    const store = createSheetDocumentStore({ transport, localFilePath: null });

    const questions = Array.from({ length: 25 }, (_, i) => makeLongQuestion(i + 1));
    const survey: CompetencySurvey = {
      id: "survey-2026-12-07-staff-01",
      weekKey: "2026-12-07",
      staffId: "staff-01",
      staffName: "Nguyễn Thị Minh",
      primaryPositionId: "pos-cc",
      primaryPositionName: "Phòng Cấp cứu",
      adjacentPositionIds: [],
      accumulatedHours: {},
      focusDomains: ["C1"],
      questions,
      status: "ready",
      generatedBy: "ai-tier1-6expert-cvi",
      createdAt: "2026-12-12T06:00:00.000Z",
      updatedAt: "2026-12-12T07:00:00.000Z",
    };

    const rawPayloadLen = JSON.stringify({
      primaryPositionName: survey.primaryPositionName,
      questions: survey.questions,
    }).length;
    expect(rawPayloadLen).toBeGreaterThan(60000);

    await store.saveSurveyRow(survey);

    // Đảm bảo mọi ô trên Google Sheets thực sự <= 48.000 ký tự (an toàn dưới trần 50.000 ký tự của Google Sheets)
    const [rawSheetRows] = await transport.batchGetRows(["competency_surveys!A2:M"]);
    expect(rawSheetRows.length).toBeGreaterThanOrEqual(2); // 1 dòng chính + >= 1 marker-row cvi-audit-*
    for (const row of rawSheetRows) {
      expect((row[8] || "").length).toBeLessThanOrEqual(48000);
    }

    // Đọc lại và xác minh 100% nội dung nhận xét 6 chuyên gia + tên chuyên gia + rewrittenFromNotes còn nguyên vẹn
    const loaded = await store.loadRawTables();
    const realSurveys = loaded.surveys.filter(isRealCompetencySurveyRow);
    expect(realSurveys).toHaveLength(1);
    expect(
      loaded.surveys.some((s) => s.id.startsWith(CVI_AUDIT_MARKER_PREFIX)),
    ).toBe(true);

    const restored = realSurveys[0];
    expect(restored.questions).toHaveLength(25);
    for (let i = 0; i < 25; i++) {
      const origQ = questions[i];
      const loadedQ = restored.questions[i];
      expect(loadedQ.cviAudit?.rewrittenFromNotes).toBe(origQ.cviAudit?.rewrittenFromNotes);
      expect(loadedQ.redTeamFlag).toBe(origQ.redTeamFlag);
      expect(loadedQ.cviAudit?.expertScores).toHaveLength(6);
      for (let j = 0; j < 6; j++) {
        expect(loadedQ.cviAudit?.expertScores[j].expertName).toBe(
          origQ.cviAudit?.expertScores[j].expertName,
        );
        expect(loadedQ.cviAudit?.expertScores[j].evidence).toBe(
          origQ.cviAudit?.expertScores[j].evidence,
        );
      }
    }
  });

  it("anonymizes participant identity completely (no name, email, or raw staffId/surveyId) and renders full 6-expert table", () => {
    expect(resolveExpertDisplayName(INDEPENDENT_6_EXPERT_PANEL[0].expertId, "")).toBe(
      INDEPENDENT_6_EXPERT_PANEL[0].expertName,
    );

    const q = makeLongQuestion(1);
    const survey: CompetencySurvey = {
      id: "survey-2026-12-07-ext-rhm-tran-van-an",
      weekKey: "2026-12-07",
      staffId: "ext-rhm-tran-van-an",
      staffName: "Trần Văn An",
      primaryPositionId: "pos-cc",
      primaryPositionName: "Phòng Cấp cứu",
      adjacentPositionIds: [],
      accumulatedHours: {},
      focusDomains: ["C1"],
      questions: [q],
      status: "ready",
      generatedBy: "ai-tier1-6expert-cvi",
      createdAt: "2026-12-12T06:00:00.000Z",
      updatedAt: "2026-12-12T07:00:00.000Z",
    };

    const item = {
      staffId: survey.staffId,
      staffName: "Trần Văn An",
      primaryPositionName: "Phòng Cấp cứu",
      survey,
    };
    const expectedCode = buildAnonymousParticipantCode(item, 0);
    const expectedSurveyCode = buildAnonymousSurveyCode(survey);
    const filename = buildCviEvidenceFileName({
      weekKey: "2026-12-07",
      items: [item],
      fileNameSuffix: "Trần Văn An",
      ext: "doc",
    });

    const html = buildCviEvidenceDocumentHtml({
      weekKey: "2026-12-07",
      scopeTitle: "Trần Văn An (tranvanan@gmail.com) - Phòng Cấp cứu",
      items: [item],
      exportedAt: new Date("2026-12-12T07:15:30+07:00"),
      forWord: true,
    });

    expect(countQuestionsWithFull6Experts([q])).toBe(1);
    expect(html).toContain("BIÊN BẢN MINH CHỨNG THẨM ĐỊNH ĐỘC LẬP HỘI ĐỒNG 6 CHUYÊN GIA");
    expect(html).toContain("07/12/2026");
    expect(html).toContain("12/12/2026, 07:15:30");
    expect(html).toContain(expectedCode);
    expect(html).toContain(expectedSurveyCode);
    expect(html).toContain("1/1");
    expect(html).toContain(q.cviAudit!.rewrittenFromNotes!);
    expect(html).toContain(q.cviAudit!.expertScores[0].evidence);
    expect(html).toContain(
      INDEPENDENT_6_EXPERT_PANEL[5].expertName.replace(/'/g, "&#39;"),
    );

    // Tuyệt đối không được rò rỉ họ tên, email hay mã staffId/surveyId gốc
    expect(html).not.toContain("Trần Văn An");
    expect(html).not.toContain("tranvanan@gmail.com");
    expect(html).not.toContain("ext-rhm-tran-van-an");
    expect(html).not.toContain(survey.id);
    expect(filename).not.toContain("Tran_Van_An");
    expect(filename).toContain("NKS_01_");
  });
});
