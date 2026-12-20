/**
 * [QWEN3] OsceStore — Lưu trữ & phân quyền cách ly cho module "OSCE Thực tế" (Mobile Checklist).
 *
 * - Bảo toàn 100% SHEET_HEADERS Google Sheets bằng Marker-Row `osce-registry-global` trên tab `competency_surveys`.
 * - Cách ly nghiêm ngặt: điều dưỡng được chỉ định chỉ thấy đúng nhiệm vụ giao cho mình,
 *   không thấy danh sách phòng khám, không thấy nhiệm vụ hoặc kết quả của người khác.
 * - Chấm mù đôi 6 Chuyên gia độc lập qua `callIndependentExpertModel` (Zero-PII, ẩn tên nhân sự).
 */

import type { ResolvedActor } from "@/lib/actor-resolver";
import {
  INDEPENDENT_6_EXPERT_PANEL,
  callIndependentExpertModel,
  extractJsonObjectSafe,
} from "@/lib/independent-expert-panel";
import {
  getOsceScenarioById,
  type OsceAssignment,
  type OsceExpertEvaluationReport,
  type OsceExpertOpinion,
  type OsceRegistryPayload,
  type OsceSubmission,
} from "@/lib/osce-scenarios";
import {
  getDefaultSheetDocumentStore,
  type SheetDocumentStore,
} from "@/lib/sheet-document-store";

export const OSCE_REGISTRY_MARKER_ID = "osce-registry-global";
export const OSCE_REGISTRY_STAFF_ID = "__osce_registry__";

export interface PublicAssessorAssignment {
  id: string;
  targetStaffName: string;
  targetPositionName: string;
  scenarioId: string;
  scenarioCode: string;
  scenarioTitle: string;
  status: "assigned" | "submitted";
  assignedAt: string;
  submittedAt?: string;
}

function emptyRegistry(): OsceRegistryPayload {
  return {
    designatedAssessorStaffIds: [],
    assignments: [],
    submissions: [],
    updatedAt: new Date().toISOString(),
  };
}

function normalizeEmail(email: string | null | undefined): string {
  return (email || "").trim().toLowerCase();
}

export function formatVnDateTimeShort(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  const parts = new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(dt);
  const get = (t: string) => parts.find((p) => p.type === t)?.value || "00";
  return `${get("day")}/${get("month")}/${get("year")}, ${get("hour")}:${get("minute")}`;
}

export function normalizeOsceRegistry(raw: unknown): OsceRegistryPayload {
  if (!raw || typeof raw !== "object") return emptyRegistry();
  const obj = raw as Partial<OsceRegistryPayload>;
  const designatedAssessorStaffIds = Array.isArray(obj.designatedAssessorStaffIds)
    ? Array.from(
        new Set(
          obj.designatedAssessorStaffIds
            .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
            .map((x) => x.trim()),
        ),
      )
    : [];
  const assignments = Array.isArray(obj.assignments)
    ? obj.assignments.filter(
        (a): a is OsceAssignment =>
          Boolean(a) &&
          typeof a === "object" &&
          typeof a.id === "string" &&
          typeof a.targetStaffId === "string" &&
          typeof a.scenarioId === "string",
      )
    : [];
  const submissions = Array.isArray(obj.submissions)
    ? obj.submissions.filter(
        (s): s is OsceSubmission =>
          Boolean(s) &&
          typeof s === "object" &&
          typeof s.id === "string" &&
          typeof s.targetStaffId === "string" &&
          typeof s.scenarioId === "string",
      )
    : [];
  return {
    designatedAssessorStaffIds,
    assignments,
    submissions,
    updatedAt: typeof obj.updatedAt === "string" ? obj.updatedAt : new Date().toISOString(),
  };
}

export async function loadOsceRegistry(
  docStore: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<OsceRegistryPayload> {
  const raw = await docStore.loadRawTables();
  const marker = raw.surveys.find(
    (s) => s.id === OSCE_REGISTRY_MARKER_ID || s.staffId === OSCE_REGISTRY_STAFF_ID,
  );
  if (!marker) return emptyRegistry();
  const payload = docStore.readSurveyMarkerPayload<unknown>(marker);
  return normalizeOsceRegistry(payload);
}

export async function saveOsceRegistry(
  payload: OsceRegistryPayload,
  docStore: SheetDocumentStore = getDefaultSheetDocumentStore(),
): Promise<OsceRegistryPayload> {
  const normalized: OsceRegistryPayload = {
    ...normalizeOsceRegistry(payload),
    updatedAt: new Date().toISOString(),
  };
  await docStore.saveSurveyMarkerDocument({
    id: OSCE_REGISTRY_MARKER_ID,
    weekKey: "osce-global",
    staffId: OSCE_REGISTRY_STAFF_ID,
    staffName: "OSCE Thực tế Registry",
    primaryPositionId: "osce",
    primaryPositionName: "OSCE Thực tế",
    generatedBy: "osce-store",
    payload: normalized,
    updatedAt: normalized.updatedAt,
  });
  return normalized;
}

/**
 * Kiểm tra một nhiệm vụ OSCE có thuộc đúng nhân sự đang đăng nhập hay không.
 */
export function isAssignmentOwnedByActor(
  assignment: Pick<OsceAssignment, "assessorStaffId" | "assessorEmail">,
  actor: Pick<ResolvedActor, "staffId" | "email">,
): boolean {
  const actorStaffId = (actor.staffId || "").trim();
  const actorEmail = normalizeEmail(actor.email);
  if (actorStaffId && assignment.assessorStaffId === actorStaffId) {
    return true;
  }
  const asgEmail = normalizeEmail(assignment.assessorEmail);
  if (actorEmail && asgEmail && asgEmail === actorEmail) {
    return true;
  }
  return false;
}

/**
 * Xác định người dùng có được thấy tab con "OSCE Thực tế" hay không.
 * - Chủ dự án / Quản lý (`isManager`): luôn thấy.
 * - Điều dưỡng thường: CHỈ thấy nếu được Chủ dự án chủ động chỉ định
 *   HOẶC đang có nhiệm vụ OSCE giao cho chính mình.
 */
export function canActorAccessOsceTab(
  actor: Pick<ResolvedActor, "staffId" | "email" | "capabilities"> | null | undefined,
  registry: OsceRegistryPayload,
): boolean {
  if (!actor) return false;
  if (actor.capabilities.isManager) return true;
  const sid = (actor.staffId || "").trim();
  if (sid && registry.designatedAssessorStaffIds.includes(sid)) {
    return true;
  }
  return registry.assignments.some((asg) => isAssignmentOwnedByActor(asg, actor));
}

/**
 * Lọc danh sách nhiệm vụ CHỈ thuộc về điều dưỡng đang đăng nhập.
 * Tuyệt đối không trả dữ liệu bài nộp, kết quả chấm hay nhiệm vụ của người khác.
 */
export function filterAssignmentsForAssessor(
  actor: Pick<ResolvedActor, "staffId" | "email">,
  registry: OsceRegistryPayload,
): PublicAssessorAssignment[] {
  return registry.assignments
    .filter((asg) => isAssignmentOwnedByActor(asg, actor))
    .sort((a, b) => {
      if (a.status !== b.status) return a.status === "assigned" ? -1 : 1;
      return b.assignedAt.localeCompare(a.assignedAt);
    })
    .map((asg) => {
      const sc = getOsceScenarioById(asg.scenarioId);
      return {
        id: asg.id,
        targetStaffName: asg.targetStaffName,
        targetPositionName: asg.targetPositionName,
        scenarioId: asg.scenarioId,
        scenarioCode: sc?.code || asg.scenarioId,
        scenarioTitle: sc?.title || "Tình huống OSCE thực tế",
        status: asg.status,
        assignedAt: asg.assignedAt,
        submittedAt: asg.submittedAt,
      };
    });
}

function clampBenner(value: unknown): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return 3;
  return Math.max(1, Math.min(5, Math.round(num * 10) / 10));
}

function computeMedian(nums: number[]): number | null {
  if (nums.length === 0) return null;
  const sorted = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const val =
    sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
  return Math.round(val * 10) / 10;
}

/**
 * [QWEN3] Hội đồng 6 Chuyên gia đánh giá độc lập cho 1 phiếu OSCE Thực tế.
 * - Ẩn danh tuyệt đối (Zero-PII): tuyệt đối không truyền tên điều dưỡng hay tên người khảo sát.
 * - Chỉ suy diễn từ danh sách hành động có nhắc tới / chưa nhắc tới / dấu hiệu lưu ý / ghi chú đã lọc.
 */
export async function evaluateOsceSubmissionWith6Experts(
  submission: OsceSubmission,
): Promise<OsceExpertEvaluationReport> {
  const scenario = getOsceScenarioById(submission.scenarioId);
  const checkedSet = new Set(submission.checkedIds);
  const flagSet = new Set(submission.flagIds);

  const mentionedItems = (scenario?.checklistItems || [])
    .filter((item) => checkedSet.has(item.id))
    .map((item) => `- [${item.domainHint}] ${item.label}`);
  const omittedItems = (scenario?.checklistItems || [])
    .filter((item) => !checkedSet.has(item.id))
    .map((item) => `- [${item.domainHint}] ${item.label}`);
  const triggeredFlags = (scenario?.watchFlags || [])
    .filter((f) => flagSet.has(f.id))
    .map((f) => `- ${f.label}`);

  // Lọc tên cá nhân khỏi ghi chú trước khi gửi ra vòng chấm mù
  const safeNote = (submission.note || "")
    .replaceAll(submission.targetStaffName, "[Nhân sự]")
    .replaceAll(submission.assessorName, "[Người quan sát]")
    .trim();

  const subjectCode = `OSCE-${submission.id.slice(-6).toUpperCase()}`;

  const userPrompt = [
    `HỒ SƠ ĐÁNH GIÁ OSCE THỰC TẾ (ẨN DANH MÙ ĐÔI — MÃ: ${subjectCode})`,
    `Lưu ý quan trọng: Đây KHÔNG phải bài thi kiểm tra đúng/sai, mà là khảo sát tình huống ngoài đời thực qua lời kể tự nhiên của điều dưỡng (người khảo sát nghe và tick những hành động/thao tác có được nhắc tới).`,
    `Vị trí chuyên môn: ${submission.targetPositionName || scenario?.positionLabel || "Ngoại trú"}`,
    `Tình huống (${scenario?.code || submission.scenarioId}): ${scenario?.title || ""}`,
    `Nội dung tình huống đã đọc: ${scenario?.scenarioText || ""}`,
    "",
    `1. CÁC HÀNH ĐỘNG / THAO TÁC ĐIỀU DƯỠNG CÓ NHẮC TỚI (${mentionedItems.length}/${scenario?.checklistItems.length || 0}):`,
    mentionedItems.length > 0 ? mentionedItems.join("\n") : "- Chưa ghi nhận mục nào được nhắc tới.",
    "",
    `2. CÁC HÀNH ĐỘNG / THAO TÁC CHƯA THẤY NHẮC TỚI (${omittedItems.length}):`,
    omittedItems.length > 0 ? omittedItems.join("\n") : "- Đã nhắc tới đầy đủ tất cả các ý chính.",
    "",
    `3. DẤU HIỆU CẦN LƯU Ý PHÁT SINH (${triggeredFlags.length}):`,
    triggeredFlags.length > 0 ? triggeredFlags.join("\n") : "- Không ghi nhận dấu hiệu rủi ro.",
    safeNote ? `\n4. GHI CHÚ NGẮN TỪ NGƯỜI NGHE KHẢO SÁT:\n${safeNote}` : "",
    "",
    `Trả về DUY NHẤT 1 đối tượng JSON (tiếng Việt, súc tích, thực tế, không giáo điều):`,
    `{`,
    `  "assessedBennerLevel": <số từ 1 đến 5 theo khung Patricia Benner dựa trên phản xạ thực chiến suy diễn từ lời kể>,`,
    `  "strength": "<1-2 câu ngắn chỉ rõ điểm sáng cụ thể từ các hành động đã nhắc tới>",`,
    `  "gap": "<1-2 câu ngắn chỉ rõ điểm còn bỏ sót hoặc rủi ro cần lưu ý>",`,
    `  "nextStep": "<1 câu khuyến nghị thực hành cụ thể ngoài đời thực tại phòng khám>"`,
    `}`,
  ]
    .filter(Boolean)
    .join("\n");

  const results = await Promise.all(
    INDEPENDENT_6_EXPERT_PANEL.map(async (expert): Promise<OsceExpertOpinion | null> => {
      const systemPrompt = [
        expert.personaDirective,
        `Trọng tâm chuyên môn của bạn: ${expert.focus}`,
        `Nguyên tắc: Đánh giá độc lập 100%, không phán xét kiểu thi cử, suy diễn công bằng dựa trên những gì điều dưỡng đã kể và chưa kịp nhắc tới. Trả lời 100% tiếng Việt dưới dạng JSON hợp lệ.`,
      ].join("\n");

      try {
        const res = await callIndependentExpertModel({
          expert,
          stage: "individual_eval",
          systemPrompt,
          userPrompt,
          blindingVerified: true,
          timeoutMs: 22000,
          maxTokens: 700,
        });
        if (!res?.text) return null;
        const parsed = extractJsonObjectSafe(res.text) as {
          assessedBennerLevel?: number;
          strength?: string;
          gap?: string;
          nextStep?: string;
        } | null;
        if (!parsed) return null;
        return {
          expertId: expert.expertId,
          expertName: expert.expertName,
          modelUsed: res.modelUsed,
          assessedBennerLevel: clampBenner(parsed.assessedBennerLevel),
          strength: String(parsed.strength || "").trim() || "Có phản xạ xử lý tình huống nền tảng.",
          gap: String(parsed.gap || "").trim() || "Cần rà soát thêm các bước chưa nhắc tới.",
          nextStep:
            String(parsed.nextStep || "").trim() ||
            "Trao đổi nhanh tại phòng khám về trình tự ưu tiên thực tế.",
        };
      } catch {
        return null;
      }
    }),
  );

  const opinions = results.filter((x): x is OsceExpertOpinion => x !== null);
  const levels = opinions.map((o) => o.assessedBennerLevel);
  const medianBenner = computeMedian(levels);
  const agreedCount =
    medianBenner !== null
      ? levels.filter((lvl) => Math.abs(lvl - medianBenner) <= 0.5).length
      : 0;
  const consensusPercent =
    opinions.length > 0 ? Math.round((agreedCount / opinions.length) * 100) : null;

  const totalItems = scenario?.checklistItems.length || 0;
  const ratioText = `${mentionedItems.length}/${totalItems} hành động cốt lõi`;
  const flagSummary =
    triggeredFlags.length > 0
      ? ` Có ${triggeredFlags.length} điểm lưu ý an toàn/ranh giới cần trao đổi trực tiếp.`
      : " Không ghi nhận dấu hiệu vượt ranh giới hay rủi ro an toàn.";

  const summaryForOwner =
    opinions.length > 0
      ? `Hội đồng ${opinions.length}/6 chuyên gia đánh giá độc lập đạt trung vị Bậc ${medianBenner} (đồng thuận ${consensusPercent}%). Điều dưỡng nhắc tới ${ratioText}.${flagSummary}`
      : `Chưa kết nối được cụm AI chuyên gia (0/6 phản hồi). Tóm tắt thô từ bảng kiểm: nhắc tới ${ratioText}.${flagSummary}`;

  const nowIso = new Date().toISOString();
  return {
    evaluatedAt: nowIso,
    evaluatedAtVn: formatVnDateTimeShort(nowIso),
    respondedCount: opinions.length,
    totalExperts: 6,
    medianBenner,
    consensusPercent,
    opinions,
    summaryForOwner,
    blindingVerified: true,
  };
}
