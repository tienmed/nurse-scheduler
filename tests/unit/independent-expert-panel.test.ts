import { afterEach, describe, expect, it, vi } from "vitest";
import {
  assertBlindingClean,
  buildPeriodicExpertGovernanceReport,
  createBlindSubjectCode,
  dedupeLatestExpertLogs,
  extractJsonObjectSafe,
  INDEPENDENT_6_EXPERT_PANEL,
  NEUTRAL_OUTPATIENT_FACILITY_FACT_SHEET,
  PHASE1_EXPERTS,
  PHASE2_RED_TEAM_EXPERT,
  runTwoPhaseIndependentPanel,
  sanitizeBlindedText,
} from "@/lib/independent-expert-panel";
import {
  appendExpertPanelActivityLog,
  loadCompetencySnapshot,
} from "@/lib/competency-store";
import { createMemorySheetTransport } from "@/lib/sheet-transport";
import { createSheetDocumentStore } from "@/lib/sheet-document-store";
import {
  buildWeeklyEvaluationReportsData,
  reviewWeeklyReportsWith6ExpertPanel,
} from "@/lib/competency-weekly-report";
import type {
  CompetencySummary,
  CompetencySurvey,
  ExpertPanelActivityLogEntry,
  Position,
  StaffMember,
} from "@/lib/types";

const MOCK_POSITIONS: Position[] = [
  { id: "pos-sh", name: "Đo sinh hiệu", area: "Khu A" },
  { id: "pos-tn", name: "Tiếp nhận", area: "Khu A" },
];

const MOCK_STAFF: StaffMember[] = [
  {
    id: "st-lan",
    code: "DD01",
    name: "Nguyễn Thị Lan Anh",
    email: "lananh@pnt.edu.vn",
    role: "viewer",
    active: true,
    prefersOvertime: false,
    positionIds: ["pos-sh"],
  },
  {
    id: "st-minh",
    code: "DD02",
    name: "Trần Quốc Minh",
    email: "quocminh@pnt.edu.vn",
    role: "viewer",
    active: true,
    prefersOvertime: false,
    positionIds: ["pos-tn"],
  },
];

const MOCK_SUMMARIES: CompetencySummary[] = [
  {
    id: "sm-1",
    weekKey: "2026-11-30",
    staffId: "st-lan",
    staffName: "Nguyễn Thị Lan Anh",
    radar: { C1: 3.6, C2: 3.4, C3: 3.5, P1: 3.5, P2: 3.2, P3: 3.4 },
    prevRadar: { C1: 3.0, C2: 3.0, C3: 3.0, P1: 3.0, P2: 3.0, P3: 3.0 },
    weakDomains: ["P2"],
    aiNarrativeNurse: "Tiến bộ đều qua các tình huống ngoại trú",
    aiInsightManager: "Đồng thuận: 88%",
    completedAt: "2026-12-06T09:00:00.000Z",
  },
  {
    id: "sm-2",
    weekKey: "2026-11-30",
    staffId: "st-minh",
    staffName: "Trần Quốc Minh",
    radar: { C1: 3.2, C2: 3.1, C3: 2.8, P1: 3.0, P2: 2.7, P3: 3.0 },
    prevRadar: null,
    weakDomains: ["P2", "C3"],
    aiNarrativeNurse: "Cần củng cố tình huống BHYT và giao tiếp",
    aiInsightManager: "Đồng thuận: 50% - Cần quan sát trực tiếp",
    completedAt: "2026-12-06T11:00:00.000Z",
  },
];

const MOCK_SURVEYS: CompetencySurvey[] = [];

function buildSampleWeeklyReports() {
  return buildWeeklyEvaluationReportsData({
    targetWeekKey: "2026-11-30",
    staff: MOCK_STAFF,
    externalSubscribers: [],
    positions: MOCK_POSITIONS,
    weeklySchedule: [],
    surveys: MOCK_SURVEYS,
    responses: [],
    summaries: MOCK_SUMMARIES,
    projectDirection: {
      endGoal: "Xây dựng đội ngũ điều dưỡng vững chuyên môn",
      phaseFocus: "Phát triển CSKH trước và trong khám",
    },
    crossTrainingTargets: {},
    anonymousFeedbacks: [],
    now: new Date("2026-12-07T04:30:00.000Z"),
  });
}

function createJsonFetchResponse(payload: unknown, ok = true): Response {
  return {
    ok,
    status: ok ? 200 : 503,
    json: async () => payload,
  } as Response;
}

describe("[QWEN3] Hội đồng 6 Chuyên gia Độc lập Ngoại viện (Zero-Bias Blind Expert Panel)", () => {
  const originalAiToken = process.env.AI_API_TOKEN;

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    if (originalAiToken === undefined) {
      delete process.env.AI_API_TOKEN;
    } else {
      process.env.AI_API_TOKEN = originalAiToken;
    }
  });

  // =========================================================================
  // NHÓM 1 — CẤU TRÚC 6 CHUYÊN GIA & ĐA MÔ HÌNH LOCAL
  // =========================================================================
  describe("Nhóm 1 — Cấu trúc 6 Chuyên gia & Đa mô hình Local", () => {
    it("có đúng 6 chuyên gia độc lập: 5 chuyên gia Pha 1 (3 lõi + 2 liên ngành) và 1 chuyên gia #6 Red-Team Pha 2", () => {
      expect(INDEPENDENT_6_EXPERT_PANEL).toHaveLength(6);

      const uniqueIds = new Set(INDEPENDENT_6_EXPERT_PANEL.map((e) => e.expertId));
      expect(uniqueIds.size).toBe(6);

      expect(PHASE1_EXPERTS).toHaveLength(5);
      expect(PHASE1_EXPERTS.every((e) => e.phase === 1)).toBe(true);
      expect(PHASE1_EXPERTS.filter((e) => e.isCore)).toHaveLength(3);
      expect(PHASE1_EXPERTS.filter((e) => !e.isCore)).toHaveLength(2);

      expect(PHASE2_RED_TEAM_EXPERT).toBeDefined();
      expect(PHASE2_RED_TEAM_EXPERT.expertId).toBe("independent_red_team");
      expect(PHASE2_RED_TEAM_EXPERT.phase).toBe(2);
      expect(PHASE2_RED_TEAM_EXPERT.isCore).toBe(false);
    });

    it("phân bổ đa mô hình Local thực sự (có cả qwen3 và gemma4) với nhiệt độ riêng theo vai trò", () => {
      const qwenExperts = INDEPENDENT_6_EXPERT_PANEL.filter(
        (e) => e.preferredModel === "qwen3",
      );
      const gemmaExperts = INDEPENDENT_6_EXPERT_PANEL.filter(
        (e) => e.preferredModel === "gemma4",
      );

      expect(qwenExperts.length).toBeGreaterThanOrEqual(2);
      expect(gemmaExperts.length).toBeGreaterThanOrEqual(2);
      expect(qwenExperts.length + gemmaExperts.length).toBe(6);

      // Pha 1 cũng phải có đủ cả 2 dòng model Local
      expect(PHASE1_EXPERTS.some((e) => e.preferredModel === "qwen3")).toBe(true);
      expect(PHASE1_EXPERTS.some((e) => e.preferredModel === "gemma4")).toBe(true);

      // Nhiệt độ hợp lệ và Red-Team có nhiệt độ phản biện cao nhất
      for (const expert of INDEPENDENT_6_EXPERT_PANEL) {
        expect(expert.temperature).toBeGreaterThan(0);
        expect(expert.temperature).toBeLessThanOrEqual(1);
      }
      const maxPhase1Temp = Math.max(...PHASE1_EXPERTS.map((e) => e.temperature));
      expect(PHASE2_RED_TEAM_EXPERT.temperature).toBeGreaterThan(maxPhase1Temp);
    });

    it("không chứa vai trò nội bộ thiên vị như 'Tiến độ Dự án' hay khóa định hướng chủ dự án", () => {
      const serializedRoster = JSON.stringify(INDEPENDENT_6_EXPERT_PANEL);
      expect(serializedRoster).not.toMatch(/tiến độ dự án/i);
      expect(serializedRoster).not.toMatch(/chủ dự án/i);
      expect(serializedRoster).not.toMatch(/\b(endGoal|phaseFocus|cskhFocus|bhytFocus)\b/i);

      // Fact sheet mặt bằng vật lý phải trung tính 100%
      const factSheetCheck = assertBlindingClean(NEUTRAL_OUTPATIENT_FACILITY_FACT_SHEET);
      expect(factSheetCheck.clean).toBe(true);
      expect(factSheetCheck.violations).toHaveLength(0);
    });
  });

  // =========================================================================
  // NHÓM 2 — KIỂM THỬ BLINDING
  // =========================================================================
  describe("Nhóm 2 — Kiểm thử Blinding (createBlindSubjectCode, sanitizeBlindedText, assertBlindingClean)", () => {
    it("tạo mã ẩn danh ổn định dạng HS-01..HS-99 và hỗ trợ prefix tùy chỉnh", () => {
      const code1 = createBlindSubjectCode("st-lan-001");
      const code2 = createBlindSubjectCode("st-lan-001");
      expect(code1).toBe(code2);
      expect(code1).toMatch(/^HS-(0[1-9]|[1-9][0-9])$/);

      const customCode = createBlindSubjectCode("survey-2026-11-30", "KS");
      expect(customCode).toMatch(/^KS-(0[1-9]|[1-9][0-9])$/);

      // Xử lý an toàn khi seed rỗng
      expect(createBlindSubjectCode("")).toMatch(/^HS-(0[1-9]|[1-9][0-9])$/);
    });

    it("loại bỏ chính xác tên nhân sự, email, endGoal, phaseFocus, cskhFocus, bhytFocus và chuỗi neo điểm [4, 4, 4]", () => {
      const dirtyPrompt = [
        "Hồ sơ nhân sự: Nguyễn Thị Lan Anh (email: lananh@pnt.edu.vn, phụ: backup.nurse@hospital.org).",
        "Định hướng nội bộ: endGoal=Xây dựng chuẩn, phaseFocus=CSKH, cskhFocus=true, bhytFocus=false.",
        "Chấm điểm mẫu ví dụ: [4, 4, 4] hoặc [4, 4, 4, 4] để duyệt nhanh.",
      ].join("\n");

      const forbiddenTerms = ["Nguyễn Thị Lan Anh", "Lan Anh", "lananh@pnt.edu.vn"];

      // Trước khi làm sạch: assertBlindingClean phải phát hiện đầy đủ vi phạm
      const beforeCheck = assertBlindingClean(dirtyPrompt, forbiddenTerms);
      expect(beforeCheck.clean).toBe(false);
      expect(beforeCheck.violations.some((v) => v.includes("Nguyễn Thị Lan Anh"))).toBe(true);
      expect(beforeCheck.violations.some((v) => v.includes("endGoal"))).toBe(true);
      expect(beforeCheck.violations.some((v) => v.includes("phaseFocus"))).toBe(true);
      expect(beforeCheck.violations.some((v) => v.includes("cskhFocus"))).toBe(true);
      expect(beforeCheck.violations.some((v) => v.includes("bhytFocus"))).toBe(true);
      expect(beforeCheck.violations.some((v) => v.includes("[4, 4, 4]"))).toBe(true);
      expect(beforeCheck.violations.some((v) => v.includes("email"))).toBe(true);

      // Sau khi sanitize: sạch 100%
      const sanitized = sanitizeBlindedText(dirtyPrompt, forbiddenTerms);
      expect(sanitized).not.toContain("Nguyễn Thị Lan Anh");
      expect(sanitized).not.toContain("Lan Anh");
      expect(sanitized).not.toContain("lananh@pnt.edu.vn");
      expect(sanitized).not.toContain("backup.nurse@hospital.org");
      expect(sanitized).not.toMatch(/\b(endGoal|phaseFocus|cskhFocus|bhytFocus)\b/i);
      expect(sanitized).not.toMatch(/\[\s*4\s*,\s*4\s*,\s*4/);

      const afterCheck = assertBlindingClean(sanitized, forbiddenTerms);
      expect(afterCheck.clean).toBe(true);
      expect(afterCheck.violations).toHaveLength(0);
    });

    it("bỏ qua định danh quá ngắn (< 3 ký tự) để tránh báo động giả", () => {
      const cleanText = "Hồ sơ ẩn danh HS-12 đạt 3.4/4.0 ở khu vực ngoại trú.";
      const check = assertBlindingClean(cleanText, ["", "  ", "HS", "A"]);
      expect(check.clean).toBe(true);
      expect(check.violations).toHaveLength(0);
    });
  });

  // =========================================================================
  // NHÓM 3 — CẤM FALLBACK TỰ CHẤM ĐẠT
  // =========================================================================
  describe("Nhóm 3 — Cấm Fallback Tự Chấm Đạt (Anti-Fake-Approval)", () => {
    it("trả pending_independent_review khi skipAI: true và tuyệt đối không tự bịa 6 ý kiến score: 4 / approved", async () => {
      const { ownerReport, teamReport, protectedIdentifiers } = buildSampleWeeklyReports();

      const review = await reviewWeeklyReportsWith6ExpertPanel(
        ownerReport,
        teamReport,
        protectedIdentifiers,
        { skipAI: true, dryRun: true },
      );

      expect(review.overallStatus).toBe("pending_independent_review");
      expect(review.reviewedBy).toBe("pending-independent-review");
      expect(review.totalExperts).toBe(6);
      expect(review.opinions).toEqual([]);
      expect(review.approvedCount).toBe(0);
      expect(review.coreApprovedCount).toBe(0);
      expect(review.cviScore).toBe(0);
      expect(review.modelsUsed).toEqual({ qwen3: 0, gemma4: 0 });
      expect(review.blindingVerified).toBe(true);
      expect(review.privacyAuditPassed).toBe(true);
    });

    it("trả pending_independent_review khi skipAI: true và vẫn kiểm toán ẩn danh trung thực nếu có rò rỉ", async () => {
      const { ownerReport, teamReport, protectedIdentifiers } = buildSampleWeeklyReports();
      const leakedTeamReport = {
        ...teamReport,
        teamNarrative: "Tuần này Nguyễn Thị Lan Anh thực hiện tốt quy trình.",
      };

      const fetchSpy = vi.fn();
      vi.stubGlobal("fetch", fetchSpy);

      const review = await reviewWeeklyReportsWith6ExpertPanel(
        ownerReport,
        leakedTeamReport,
        protectedIdentifiers,
        { skipAI: true, dryRun: true },
      );

      expect(fetchSpy).not.toHaveBeenCalled();
      expect(review.overallStatus).toBe("pending_independent_review");
      expect(review.reviewedBy).toBe("pending-independent-review");
      expect(review.opinions).toHaveLength(0);
      expect(review.privacyAuditPassed).toBe(false);
      expect(review.panelSummary).toContain("Cảnh báo ẩn danh");
    });

    it("khi KHÔNG đặt AI_API_TOKEN nhưng cụm AI nội viện phản hồi đủ -> vẫn thẩm định độc lập bình thường (không bị chặn bởi thiếu token)", async () => {
      delete process.env.AI_API_TOKEN;
      const { ownerReport, teamReport, protectedIdentifiers } = buildSampleWeeklyReports();

      const authHeadersSeen: Array<string | undefined> = [];
      const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
        const headers = (init?.headers || {}) as Record<string, string>;
        authHeadersSeen.push(headers.Authorization);
        const body = JSON.parse(String(init?.body || "{}")) as {
          messages?: Array<{ role: string; content: string }>;
        };
        const sys = body.messages?.[0]?.content || "";

        if (sys.includes("NHIỆM VỤ PHA 2")) {
          return createJsonFetchResponse({
            response: JSON.stringify({
              biasFlags: [],
              severity: "none",
              groupthinkDetected: false,
              dissentSummary: "Báo cáo đã nêu rõ cỡ mẫu và dữ liệu khách quan.",
              counterArguments: [],
            }),
          });
        }

        return createJsonFetchResponse({
          response: JSON.stringify({
            observedEvidence: "2/2 nhân sự hoàn thành khảo sát tuần, 1 hồ sơ cần quan sát trực tiếp.",
            identifiedRisk: "Cỡ mẫu tuần còn nhỏ, cần theo dõi thêm ở tuần tiếp theo.",
            score: 4,
            verdict: "approved",
            comment: "Báo cáo tuần khách quan, minh bạch và đảm bảo ẩn danh tập thể.",
            suggestedEdit: "",
          }),
        });
      });

      vi.stubGlobal("fetch", fetchMock);

      const review = await reviewWeeklyReportsWith6ExpertPanel(
        ownerReport,
        teamReport,
        protectedIdentifiers,
        { dryRun: true },
      );

      expect(fetchMock).toHaveBeenCalled();
      expect(authHeadersSeen.every((h) => h === undefined)).toBe(true);
      expect(review.reviewedBy).toBe("ai-local-multi-model");
      expect(review.overallStatus).toBe("approved");
      expect(review.opinions).toHaveLength(6);
      expect(review.cviScore).toBeGreaterThanOrEqual(0.83);
      expect(review.privacyAuditPassed).toBe(true);
    });

    it("khi KHÔNG đặt AI_API_TOKEN và cụm AI nội viện lỗi/không phản hồi (0/6) -> trả pending_independent_review (không tự chấm đạt ảo) và vẫn báo lỗi ẩn danh trung thực", async () => {
      delete process.env.AI_API_TOKEN;
      const { ownerReport, teamReport, protectedIdentifiers } = buildSampleWeeklyReports();
      const leakedTeamReport = {
        ...teamReport,
        teamNarrative: "Tuần này Nguyễn Thị Lan Anh thực hiện tốt quy trình.",
      };

      const fetchMock = vi.fn(async () => createJsonFetchResponse({ error: "local AI offline" }, false));
      vi.stubGlobal("fetch", fetchMock);

      const review = await reviewWeeklyReportsWith6ExpertPanel(
        ownerReport,
        leakedTeamReport,
        protectedIdentifiers,
        { dryRun: true },
      );

      expect(fetchMock).toHaveBeenCalled();
      expect(review.overallStatus).toBe("pending_independent_review");
      expect(review.reviewedBy).toBe("pending-independent-review");
      expect(review.opinions).toHaveLength(0);
      expect(review.approvedCount).toBe(0);
      expect(review.cviScore).toBe(0);
      expect(review.privacyAuditPassed).toBe(false);
      expect(review.panelSummary).toContain("0/6");
    });
  });

  // =========================================================================
  // NHÓM 4 — LUỒNG 2 PHA & QUYỀN GẮN CỜ RED-TEAM
  // =========================================================================
  describe("Nhóm 4 — Luồng 2 Pha & Quyền Gắn Cờ Red-Team", () => {
    it("runTwoPhaseIndependentPanel chạy đủ Pha 1 (5 chuyên gia đa mô hình) -> Pha 2 (Red-Team nhận bằng chứng thô + tóm tắt Pha 1)", async () => {
      process.env.AI_API_TOKEN = "test-local-token";

      let redTeamPromptReceived = "";
      const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        const body = JSON.parse(String(init?.body || "{}")) as {
          messages?: Array<{ role: string; content: string }>;
        };
        const sys = body.messages?.[0]?.content || "";
        const usr = body.messages?.[1]?.content || "";

        if (sys.includes("NHIỆM VỤ PHA 2")) {
          redTeamPromptReceived = usr;
          return createJsonFetchResponse({
            response: JSON.stringify({
              biasFlags: ["Đồng thuận lạc quan quá mức", "Cỡ mẫu n=2 quá nhỏ"],
              severity: "high",
              groupthinkDetected: true,
              dissentSummary: "5 chuyên gia Pha 1 đồng loạt chấm tối đa dù cỡ mẫu rất mỏng.",
              counterArguments: [
                "Cỡ mẫu chỉ có 2 hồ sơ, không đủ kết luận xu hướng toàn khoa.",
              ],
            }),
          });
        }

        const isGemma = url.includes("gemma4");
        return createJsonFetchResponse({
          response: `<think>Phân tích bằng chứng nội bộ...</think>{"score":4,"note":"Đạt chuẩn (${isGemma ? "gemma4" : "qwen3"})"}`,
        });
      });

      vi.stubGlobal("fetch", fetchMock);

      const result = await runTwoPhaseIndependentPanel<{ score: number; note: string }>({
        stageName: "Kiểm thử 2 Pha",
        phase1UserPrompt: "Dữ liệu mù đôi HS-01 (n=2).",
        buildPhase1SystemPrompt: (expert) => `Chuyên gia ${expert.expertId}`,
        parsePhase1Response: (rawText) => {
          const obj = extractJsonObjectSafe(rawText);
          if (!obj) return null;
          return { score: Number(obj.score), note: String(obj.note || "") };
        },
        summarizePhase1ForRedTeam: (items) =>
          items.map((it) => `${it.expert.expertId}: score=${it.data.score}`).join("\n"),
        rawEvidenceForRedTeam: "Bằng chứng thô HS-01: n=2.",
        minPhase1ToTriggerRedTeam: 3,
      });

      expect(result.phase1Responded).toBe(5);
      expect(result.phase2Responded).toBe(1);
      expect(result.respondedExperts).toBe(6);
      expect(result.modelsUsed.qwen3).toBe(3);
      expect(result.modelsUsed.gemma4).toBe(3);

      expect(redTeamPromptReceived).toContain("Bằng chứng thô HS-01: n=2.");
      expect(redTeamPromptReceived).toContain("clinical_outpatient_auditor: score=4");
      expect(result.redTeamAudit).not.toBeNull();
      expect(result.redTeamAudit?.severity).toBe("high");
      expect(result.redTeamAudit?.groupthinkDetected).toBe(true);
      expect(result.redTeamAudit?.biasFlags).toHaveLength(2);
    });

    it("chặn trạng thái 'approved' -> 'needs_revision' khi Pha 1 đủ >=3/5 nhưng Pha 2 Red-Team trả severity: 'high'", async () => {
      process.env.AI_API_TOKEN = "test-local-token";
      const { ownerReport, teamReport, protectedIdentifiers } = buildSampleWeeklyReports();

      const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body || "{}")) as {
          messages?: Array<{ role: string; content: string }>;
        };
        const sys = body.messages?.[0]?.content || "";

        if (sys.includes("NHIỆM VỤ PHA 2")) {
          return createJsonFetchResponse({
            response: JSON.stringify({
              biasFlags: ["Thiên kiến xác nhận", "Thiếu cảnh báo cỡ mẫu nhỏ"],
              severity: "high",
              groupthinkDetected: true,
              dissentSummary: "Phát hiện đồng thuận giả mức độ cao ở Pha 1.",
              counterArguments: ["Cần bổ sung giới hạn cỡ mẫu trước khi phát hành."],
            }),
          });
        }

        // Tất cả 5 chuyên gia Pha 1 đều chấm điểm tối đa 4 / approved
        return createJsonFetchResponse({
          response: JSON.stringify({
            observedEvidence: "Tỷ lệ tham gia 100% (2/2 nhân sự hoàn thành).",
            identifiedRisk: "",
            score: 4,
            verdict: "approved",
            comment: "Báo cáo tuần rõ ràng, số liệu nhất quán và ẩn danh tốt.",
            suggestedEdit: "",
          }),
        });
      });

      vi.stubGlobal("fetch", fetchMock);

      const review = await reviewWeeklyReportsWith6ExpertPanel(
        ownerReport,
        teamReport,
        protectedIdentifiers,
        { dryRun: true },
      );

      expect(review.reviewedBy).toBe("ai-local-multi-model");
      expect(review.overallStatus).not.toBe("approved");
      expect(review.overallStatus).toBe("needs_revision");
      expect(review.redTeamAudit?.severity).toBe("high");
      expect(review.redTeamAudit?.biasFlags.length).toBeGreaterThan(0);
      expect(review.opinions).toHaveLength(6);
      expect(review.dissentNotes?.length).toBeGreaterThan(0);
    });

    it("chặn trạng thái 'approved' -> 'approved_with_dissent' khi Pha 2 Red-Team gắn biasFlags mức medium", async () => {
      process.env.AI_API_TOKEN = "test-local-token";
      const { ownerReport, teamReport, protectedIdentifiers } = buildSampleWeeklyReports();

      const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body || "{}")) as {
          messages?: Array<{ role: string; content: string }>;
        };
        const sys = body.messages?.[0]?.content || "";

        if (sys.includes("NHIỆM VỤ PHA 2")) {
          return createJsonFetchResponse({
            response: JSON.stringify({
              biasFlags: ["Halo effect nhẹ ở nhận định tập thể"],
              severity: "medium",
              groupthinkDetected: false,
              dissentSummary: "Nhận định hơi lạc quan so với nhóm cần quan sát trực tiếp.",
              counterArguments: ["Nên nhấn mạnh thêm nhóm có đồng thuận 50%."],
            }),
          });
        }

        return createJsonFetchResponse({
          response: JSON.stringify({
            observedEvidence: "2/2 hồ sơ hoàn thành, 1 hồ sơ cần quan sát trực tiếp.",
            identifiedRisk: "Cỡ mẫu nhỏ.",
            score: 4,
            verdict: "approved",
            comment: "Cấu trúc báo cáo minh bạch và bảo đảm ẩn danh.",
            suggestedEdit: "",
          }),
        });
      });

      vi.stubGlobal("fetch", fetchMock);

      const review = await reviewWeeklyReportsWith6ExpertPanel(
        ownerReport,
        teamReport,
        protectedIdentifiers,
        { dryRun: true },
      );

      expect(review.overallStatus).not.toBe("approved");
      expect(review.overallStatus).toBe("approved_with_dissent");
      expect(review.redTeamAudit?.severity).toBe("medium");
      expect(review.modelsUsed?.qwen3).toBeGreaterThan(0);
      expect(review.modelsUsed?.gemma4).toBeGreaterThan(0);
    });

    it("trả pending_independent_review khi Pha 1 phản hồi < 3/5 chuyên gia (ví dụ chỉ 2/5 phản hồi hợp lệ)", async () => {
      process.env.AI_API_TOKEN = "test-local-token";
      const { ownerReport, teamReport, protectedIdentifiers } = buildSampleWeeklyReports();

      const allowedPhase1Experts = new Set([
        "Kiểm định viên Thực hành Điều dưỡng Ngoại trú",
        "Chuyên gia Pháp lý Y tế & Phạm vi Hành nghề",
      ]);

      const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body || "{}")) as {
          messages?: Array<{ role: string; content: string }>;
        };
        const sys = body.messages?.[0]?.content || "";

        if (sys.includes("NHIỆM VỤ PHA 2")) {
          return createJsonFetchResponse({
            response: JSON.stringify({
              biasFlags: [],
              severity: "none",
              groupthinkDetected: false,
              dissentSummary: "Pha 1 chỉ có 2 phản hồi, chưa đủ đại diện hội đồng.",
              counterArguments: [],
            }),
          });
        }

        const isAllowed = Array.from(allowedPhase1Experts).some((name) =>
          sys.includes(name),
        );
        if (!isAllowed) {
          return createJsonFetchResponse({ error: "local timeout" }, false);
        }

        return createJsonFetchResponse({
          response: JSON.stringify({
            observedEvidence: "Dữ liệu tuần có 2/2 hồ sơ hoàn thành.",
            identifiedRisk: "",
            score: 4,
            verdict: "approved",
            comment: "Đạt yêu cầu theo tiêu chí chuyên môn.",
            suggestedEdit: "",
          }),
        });
      });

      vi.stubGlobal("fetch", fetchMock);

      const review = await reviewWeeklyReportsWith6ExpertPanel(
        ownerReport,
        teamReport,
        protectedIdentifiers,
        { dryRun: true },
      );

      expect(review.overallStatus).toBe("pending_independent_review");
      expect(review.reviewedBy).toBe("pending-independent-review");
      // Chỉ chứa đúng phản hồi thực tế (2 Pha 1 + 1 Pha 2 = 3), tuyệt đối không tự bịa thêm 3 ý kiến
      expect(review.opinions.length).toBeLessThan(4);
    });

    it("không gọi Pha 2 Red-Team khi Pha 1 không đạt ngưỡng minPhase1ToTriggerRedTeam", async () => {
      process.env.AI_API_TOKEN = "test-local-token";
      const fetchMock = vi.fn(async () => createJsonFetchResponse({ error: "offline" }, false));
      vi.stubGlobal("fetch", fetchMock);

      const result = await runTwoPhaseIndependentPanel<{ ok: boolean }>({
        stageName: "Offline Test",
        phase1UserPrompt: "Dữ liệu ẩn danh HS-09",
        buildPhase1SystemPrompt: (e) => e.expertName,
        parsePhase1Response: () => ({ ok: true }),
        summarizePhase1ForRedTeam: () => "",
        rawEvidenceForRedTeam: "HS-09",
        minPhase1ToTriggerRedTeam: 2,
      });

      expect(result.phase1Responded).toBe(0);
      expect(result.phase2Responded).toBe(0);
      expect(result.respondedExperts).toBe(0);
      expect(result.redTeamAudit).toBeNull();
    });
  });

  // =========================================================================
  // NHÓM 5 — BÁO CÁO HOẠT ĐỘNG ĐỊNH KỲ / HỒ SƠ MINH CHỨNG NGHIỆM THU
  // =========================================================================
  describe("Nhóm 5 — Báo cáo Hoạt động Định kỳ (buildPeriodicExpertGovernanceReport)", () => {
    it("tổng hợp chính xác phân bổ Qwen3/Gemma 4, thống kê câu hỏi, Blinding, pending_independent_review và Dissent Log", () => {
      const sampleLogs: ExpertPanelActivityLogEntry[] = [
        {
          id: "log-1",
          weekKey: "2026-11-30",
          stage: "question_audit",
          timestamp: "2026-12-04T09:45:00.000Z",
          timestampVn: "04/12/2026, 16:45:00",
          subjectCode: "BANK-2026-11-30",
          status: "approved_with_dissent",
          respondedExperts: 6,
          totalExperts: 6,
          phase1Responded: 5,
          phase2Responded: 1,
          modelsUsed: { qwen3: 3, gemma4: 3 },
          blindingVerified: true,
          questionsEvaluated: 20,
          questionsApproved: 15,
          questionsRejected: 5,
          questionsRedTeamFlagged: 3,
          redTeamSeverity: "medium",
          groupthinkDetected: true,
          biasFlags: ["Cueing nhẹ ở 2 câu SJT"],
          dissentExcerpt: "Đề nghị chỉnh lại phương án nhiễu quá ngắn ở 2 câu.",
        },
        {
          id: "log-2",
          weekKey: "2026-11-30",
          stage: "individual_eval",
          timestamp: "2026-12-06T10:00:00.000Z",
          timestampVn: "06/12/2026, 17:00:00",
          subjectCode: "HS-14",
          status: "approved",
          respondedExperts: 6,
          totalExperts: 6,
          phase1Responded: 5,
          phase2Responded: 1,
          modelsUsed: { qwen3: 4, gemma4: 2 },
          blindingVerified: true,
          consensusPercent: 88,
          redTeamSeverity: "none",
          groupthinkDetected: false,
          biasFlags: [],
        },
        {
          id: "log-3",
          weekKey: "2026-11-30",
          stage: "orientation_consult",
          timestamp: "2026-12-06T11:30:00.000Z",
          timestampVn: "06/12/2026, 18:30:00",
          subjectCode: "HS-27",
          status: "pending_independent_review",
          respondedExperts: 0,
          totalExperts: 6,
          phase1Responded: 0,
          phase2Responded: 0,
          modelsUsed: { qwen3: 0, gemma4: 0 },
          blindingVerified: true,
          dissentExcerpt: "Cụm AI Local tạm bảo trì.",
        },
        {
          id: "log-4",
          weekKey: "2026-11-23",
          stage: "weekly_report_review",
          timestamp: "2026-11-30T04:30:00.000Z",
          timestampVn: "30/11/2026, 11:30:00",
          subjectCode: "WEEKLY-2026-11-23",
          status: "needs_revision",
          respondedExperts: 6,
          totalExperts: 6,
          phase1Responded: 5,
          phase2Responded: 1,
          modelsUsed: { qwen3: 3, gemma4: 3 },
          blindingVerified: false,
          cviScore: 0.67,
          redTeamSeverity: "high",
          groupthinkDetected: false,
          biasFlags: ["Chưa cảnh báo cỡ mẫu nhỏ"],
          dissentExcerpt: "Bắt buộc bổ sung lưu ý cỡ mẫu trước khi công bố.",
        },
      ];

      const report = buildPeriodicExpertGovernanceReport(sampleLogs, {
        scope: "phase",
        fromWeekKey: "2026-11-23",
        toWeekKey: "2026-11-30",
        allAvailableWeeks: ["2026-11-16", "2026-11-23", "2026-11-30"],
      });

      expect(report.scope).toBe("phase");
      expect(report.fromWeekKey).toBe("2026-11-23");
      expect(report.toWeekKey).toBe("2026-11-30");
      expect(report.availableWeeks).toEqual(["2026-11-30", "2026-11-23", "2026-11-16"]);
      expect(report.panelRoster).toHaveLength(6);

      // Tổng phiên & phân bổ 4 khâu
      expect(report.summary.totalSessions).toBe(4);
      expect(report.summary.byStage).toEqual({
        question_audit: 1,
        individual_eval: 1,
        orientation_consult: 1,
        weekly_report_review: 1,
      });

      // Tỷ lệ phản hồi thực tế: (6 + 6 + 0 + 6) / (6 * 4) = 18 / 24 = 75%
      expect(report.summary.actualResponseRate).toBe(75);

      // Phân bổ Qwen3 vs Gemma 4: qwen3=10, gemma4=8 (tổng 18) -> 55.6% / 44.4%
      expect(report.summary.modelDistribution).toEqual({
        qwen3: 10,
        gemma4: 8,
        qwen3Percent: 55.6,
        gemma4Percent: 44.4,
      });

      // Thống kê câu hỏi Khâu 1
      expect(report.summary.questionAuditStats).toEqual({
        totalEvaluated: 20,
        totalApproved: 15,
        totalRejected: 5,
        totalRedTeamFlagged: 3,
        rejectionRate: 25,
      });

      // Đồng thuận sạch vs Bất đồng/Gắn cờ (loại trừ phiên pending_independent_review)
      // Đã thẩm định: 3 phiên -> 1 sạch (log-2), 2 bất đồng/cờ (log-1, log-4)
      expect(report.summary.consensusVsDissent).toEqual({
        cleanConsensusSessions: 1,
        dissentOrFlaggedSessions: 2,
        dissentRate: 66.7,
        groupthinkDetectedCount: 1,
      });

      // Phiên pending_independent_review: 1/4 = 25%
      expect(report.summary.pendingIndependentReviewCount).toBe(1);
      expect(report.summary.pendingIndependentReviewRate).toBe(25);

      // Tỷ lệ Blinding: 3/4 = 75% -> chưa đạt chứng nhận 100%
      expect(report.summary.blindingComplianceRate).toBe(75);
      expect(report.summary.blindingCertified).toBe(false);

      // Trích yếu Dissent Log: log-3, log-1, log-4 (sắp xếp theo timestamp mới nhất trước)
      expect(report.redTeamDissentLog).toHaveLength(3);
      expect(report.redTeamDissentLog.map((d) => d.id)).toEqual(["log-3", "log-1", "log-4"]);
      expect(report.redTeamDissentLog[1].groupthinkDetected).toBe(true);
      expect(report.redTeamDissentLog[2].severity).toBe("high");
    });

    it("xử lý an toàn danh sách log rỗng (không chia cho 0 / NaN) và chứng nhận Blinding 100% khi toàn bộ phiên sạch", () => {
      const emptyReport = buildPeriodicExpertGovernanceReport([]);
      expect(emptyReport.summary.totalSessions).toBe(0);
      expect(emptyReport.summary.actualResponseRate).toBe(0);
      expect(emptyReport.summary.modelDistribution).toEqual({
        qwen3: 0,
        gemma4: 0,
        qwen3Percent: 0,
        gemma4Percent: 0,
      });
      expect(emptyReport.summary.questionAuditStats.rejectionRate).toBe(0);
      expect(emptyReport.summary.consensusVsDissent.dissentRate).toBe(0);
      expect(emptyReport.summary.pendingIndependentReviewRate).toBe(0);
      expect(emptyReport.summary.blindingComplianceRate).toBe(100);
      expect(emptyReport.summary.blindingCertified).toBe(true);
      expect(emptyReport.redTeamDissentLog).toEqual([]);
    });

    it("appendExpertPanelActivityLog ghi đè phiên cũ khi trùng (stage, weekKey, subjectCode) nhưng vẫn giữ riêng các (stage, subjectCode) khác nhau trong cùng tuần", async () => {
      const transport = createMemorySheetTransport();
      const docStore = createSheetDocumentStore({ transport, localFilePath: null });

      // Lần 1: phiên 0/6 pending_independent_review
      await appendExpertPanelActivityLog(
        {
          id: "wkrev-old-1",
          weekKey: "2026-11-30",
          stage: "weekly_report_review",
          timestamp: "2026-12-11T08:40:00.000Z",
          timestampVn: "11/12/2026, 15:40:00",
          subjectCode: "weekly-2026-11-30",
          status: "pending_independent_review",
          respondedExperts: 0,
          totalExperts: 6,
          phase1Responded: 0,
          phase2Responded: 0,
          modelsUsed: { qwen3: 0, gemma4: 0 },
          blindingVerified: true,
          dissentExcerpt: "Phiên thử cũ 0/6 cần bị ghi đè.",
        },
        docStore,
      );

      // Lần 2: cùng (stage, weekKey, subjectCode) khác id & khoảng trắng/chữ hoa -> phải ghi đè lần 1
      await appendExpertPanelActivityLog(
        {
          id: "wkrev-latest-2",
          weekKey: " 2026-11-30 ",
          stage: "weekly_report_review",
          timestamp: "2026-12-11T08:55:53.000Z",
          timestampVn: "11/12/2026, 15:55:53",
          subjectCode: " WEEKLY-2026-11-30 ",
          status: "needs_revision",
          respondedExperts: 6,
          totalExperts: 6,
          phase1Responded: 5,
          phase2Responded: 1,
          modelsUsed: { qwen3: 3, gemma4: 3 },
          blindingVerified: true,
          redTeamSeverity: "high",
          dissentExcerpt: "Phiên sau cùng 6/6 đã thẩm định đầy đủ.",
        },
        docStore,
      );

      // Lần 3: khác stage trong cùng tuần -> phải giữ riêng
      await appendExpertPanelActivityLog(
        {
          id: "qaudit-1",
          weekKey: "2026-11-30",
          stage: "question_audit",
          timestamp: "2026-12-11T08:50:00.000Z",
          timestampVn: "11/12/2026, 15:50:00",
          subjectCode: "WEEKLY-2026-11-30",
          status: "approved",
          respondedExperts: 6,
          totalExperts: 6,
          phase1Responded: 5,
          phase2Responded: 1,
          modelsUsed: { qwen3: 3, gemma4: 3 },
          blindingVerified: true,
        },
        docStore,
      );

      // Lần 4: cùng stage weekly_report_review nhưng khác subjectCode trong cùng tuần -> phải giữ riêng
      await appendExpertPanelActivityLog(
        {
          id: "wkrev-other-subject",
          weekKey: "2026-11-30",
          stage: "weekly_report_review",
          timestamp: "2026-12-11T08:52:00.000Z",
          timestampVn: "11/12/2026, 15:52:00",
          subjectCode: "WEEKLY-EXTERNAL-2026-11-30",
          status: "approved",
          respondedExperts: 6,
          totalExperts: 6,
          phase1Responded: 5,
          phase2Responded: 1,
          modelsUsed: { qwen3: 3, gemma4: 3 },
          blindingVerified: true,
        },
        docStore,
      );

      const snapshot = await loadCompetencySnapshot(docStore);
      expect(snapshot.expertPanelAuditLogs).toHaveLength(3);

      const ids = snapshot.expertPanelAuditLogs.map((e) => e.id);
      expect(ids).not.toContain("wkrev-old-1");
      expect(ids).toContain("wkrev-latest-2");
      expect(ids).toContain("qaudit-1");
      expect(ids).toContain("wkrev-other-subject");

      const keptWeekly = snapshot.expertPanelAuditLogs.find((e) => e.id === "wkrev-latest-2");
      expect(keptWeekly?.respondedExperts).toBe(6);
      expect(keptWeekly?.status).toBe("needs_revision");
    });

    it("dedupeLatestExpertLogs và buildPeriodicExpertGovernanceReport tự động khử trùng lặp theo (stage, weekKey, subjectCode) và chỉ giữ phiên sau cùng ở cả recentSessions lẫn redTeamDissentLog", () => {
      const duplicatedLogs: ExpertPanelActivityLogEntry[] = [
        {
          id: "old-pending-1",
          weekKey: "2026-11-30",
          stage: "weekly_report_review",
          timestamp: "2026-12-11T08:30:00.000Z",
          timestampVn: "11/12/2026, 15:30:00",
          subjectCode: "WEEKLY-2026-11-30",
          status: "pending_independent_review",
          respondedExperts: 0,
          totalExperts: 6,
          phase1Responded: 0,
          phase2Responded: 0,
          modelsUsed: { qwen3: 0, gemma4: 0 },
          blindingVerified: true,
          dissentExcerpt: "Lỗi AI Local lần 1 (0/6).",
        },
        {
          id: "old-pending-2",
          weekKey: "2026-11-30",
          stage: "weekly_report_review",
          timestamp: "2026-12-11T08:42:08.000Z",
          timestampVn: "11/12/2026, 15:42:08",
          subjectCode: "weekly-2026-11-30 ",
          status: "pending_independent_review",
          respondedExperts: 0,
          totalExperts: 6,
          phase1Responded: 0,
          phase2Responded: 0,
          modelsUsed: { qwen3: 0, gemma4: 0 },
          blindingVerified: true,
          dissentExcerpt: "Lỗi AI Local lần 2 (0/6).",
        },
        {
          id: "latest-final-same-ts-a",
          weekKey: "2026-11-30",
          stage: "weekly_report_review",
          timestamp: "2026-12-11T08:55:53.000Z",
          timestampVn: "11/12/2026, 15:55:53",
          subjectCode: "WEEKLY-2026-11-30",
          status: "approved_with_dissent",
          respondedExperts: 6,
          totalExperts: 6,
          phase1Responded: 5,
          phase2Responded: 1,
          modelsUsed: { qwen3: 3, gemma4: 3 },
          blindingVerified: true,
          redTeamSeverity: "medium",
          biasFlags: ["Cờ cũ cùng timestamp"],
          dissentExcerpt: "Bản ghi trước cùng timestamp.",
        },
        {
          id: "latest-final-same-ts-b",
          weekKey: "2026-11-30",
          stage: "weekly_report_review",
          timestamp: "2026-12-11T08:55:53.000Z",
          timestampVn: "11/12/2026, 15:55:53",
          subjectCode: "WEEKLY-2026-11-30",
          status: "needs_revision",
          respondedExperts: 6,
          totalExperts: 6,
          phase1Responded: 5,
          phase2Responded: 1,
          modelsUsed: { qwen3: 3, gemma4: 3 },
          blindingVerified: true,
          redTeamSeverity: "high",
          biasFlags: ["Cỡ mẫu n=2 còn mỏng"],
          dissentExcerpt: "Phiên sau cùng 6/6 cần giữ lại duy nhất.",
        },
        // Khác stage trong cùng tuần -> phải giữ riêng
        {
          id: "individual-old",
          weekKey: "2026-11-30",
          stage: "individual_eval",
          timestamp: "2026-12-11T07:00:00.000Z",
          timestampVn: "11/12/2026, 14:00:00",
          subjectCode: "HS-09",
          status: "pending_independent_review",
          respondedExperts: 0,
          totalExperts: 6,
          phase1Responded: 0,
          phase2Responded: 0,
          modelsUsed: { qwen3: 0, gemma4: 0 },
          blindingVerified: true,
          dissentExcerpt: "Phiên cũ HS-09 cần bị loại khỏi dissentLog.",
        },
        {
          id: "individual-latest-clean",
          weekKey: "2026-11-30",
          stage: "individual_eval",
          timestamp: "2026-12-11T07:30:00.000Z",
          timestampVn: "11/12/2026, 14:30:00",
          subjectCode: "HS-09",
          status: "approved",
          respondedExperts: 6,
          totalExperts: 6,
          phase1Responded: 5,
          phase2Responded: 1,
          modelsUsed: { qwen3: 3, gemma4: 3 },
          blindingVerified: true,
          redTeamSeverity: "none",
          groupthinkDetected: false,
          biasFlags: [],
        },
      ];

      // Kiểm tra trực tiếp hàm dedupeLatestExpertLogs
      const deduped = dedupeLatestExpertLogs(duplicatedLogs);
      expect(deduped).toHaveLength(2);
      expect(deduped.map((e) => e.id).sort()).toEqual([
        "individual-latest-clean",
        "latest-final-same-ts-b",
      ]);

      // Kiểm tra toàn bộ báo cáo định kỳ: KPI, Mục 4 (redTeamDissentLog) và Mục 5 (recentSessions)
      const report = buildPeriodicExpertGovernanceReport(duplicatedLogs, {
        scope: "week",
        fromWeekKey: "2026-11-30",
        toWeekKey: "2026-11-30",
      });

      expect(report.summary.totalSessions).toBe(2);
      expect(report.summary.pendingIndependentReviewCount).toBe(0);
      expect(report.summary.actualResponseRate).toBe(100);
      expect(report.summary.byStage.weekly_report_review).toBe(1);
      expect(report.summary.byStage.individual_eval).toBe(1);

      // Mục 5 — recentSessions chỉ giữ đúng 2 phiên sau cùng
      expect(report.recentSessions).toHaveLength(2);
      expect(report.recentSessions.map((s) => s.id)).toEqual([
        "latest-final-same-ts-b",
        "individual-latest-clean",
      ]);

      // Mục 4 — redTeamDissentLog chỉ còn duy nhất phiên sau cùng của weekly_report_review
      // (tất cả phiên 0/6 cũ và individual-old đã bị khử sạch)
      expect(report.redTeamDissentLog).toHaveLength(1);
      expect(report.redTeamDissentLog[0].id).toBe("latest-final-same-ts-b");
      expect(report.redTeamDissentLog[0].severity).toBe("high");
      expect(report.redTeamDissentLog[0].dissentExcerpt).toContain("Phiên sau cùng 6/6");
    });
  });
});
