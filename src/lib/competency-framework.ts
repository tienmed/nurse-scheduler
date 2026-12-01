import type {
  BennerLevel,
  CompetencyDomainCode,
  CompetencyOption,
  CompetencyQuestion,
  CompetencyRadarScores,
  CompetencyResponse,
  CompetencySummary,
  Position,
  PublicCompetencyQuestion,
  StaffMember,
  WeeklyAssignment,
} from "@/lib/types";
import { calculatePositionExperienceStats } from "@/lib/schedule";

/**
 * [QWEN3] Khung Năng Lực Điều Dưỡng Phòng Khám Ngoại Trú (6 miền x 5 bậc Benner)
 */
export interface CompetencyDomainMeta {
  code: CompetencyDomainCode;
  group: "communication" | "clinical";
  shortLabel: string;
  fullLabel: string;
  description: string;
}

export const COMPETENCY_DOMAIN_CODES: CompetencyDomainCode[] = [
  "C1",
  "C2",
  "C3",
  "P1",
  "P2",
  "P3",
];

export const COMPETENCY_DOMAINS: Record<CompetencyDomainCode, CompetencyDomainMeta> = {
  C1: {
    code: "C1",
    group: "communication",
    shortLabel: "Giao tiếp KH",
    fullLabel: "Giao tiếp với Khách hàng & Người bệnh",
    description:
      "Lắng nghe thấu cảm, giải thích quy trình rõ ràng, xoa dịu lo âu khi chờ đợi và giáo dục sức khỏe ngắn.",
  },
  C2: {
    code: "C2",
    group: "communication",
    shortLabel: "Đồng nghiệp",
    fullLabel: "Giao tiếp & Phối hợp Đồng nghiệp",
    description:
      "Bàn giao chính xác giữa các khâu, chủ động hỗ trợ chéo khi quá tải và góp ý xây dựng vì an toàn người bệnh.",
  },
  C3: {
    code: "C3",
    group: "communication",
    shortLabel: "Cấp trên/BS",
    fullLabel: "Giao tiếp với Cấp trên & Bác sĩ",
    description:
      "Báo cáo súc tích theo chuẩn SBAR, xác nhận an toàn y lệnh và đề xuất cải tiến quy trình phòng khám.",
  },
  P1: {
    code: "P1",
    group: "clinical",
    shortLabel: "Vị trí chính",
    fullLabel: "Chuyên môn Vị trí đang làm chính",
    description:
      "Thành thạo quy trình kỹ thuật tại vị trí thường trực, nhận diện Red Flags và tuân thủ hồ sơ/pháp lý BHYT.",
  },
  P2: {
    code: "P2",
    group: "clinical",
    shortLabel: "Vị trí lân cận",
    fullLabel: "Năng lực Các vị trí Lân cận",
    description:
      "Hiểu yêu cầu đầu vào – đầu ra khâu liền trước/sau để bàn giao mượt, giảm chờ đợi và sẵn sàng tiếp ứng.",
  },
  P3: {
    code: "P3",
    group: "clinical",
    shortLabel: "An toàn & Hỗ trợ",
    fullLabel: "Lĩnh vực Có liên quan & Hỗ trợ",
    description:
      "An toàn người bệnh, kiểm soát nhiễm khuẩn, xử trí cấp cứu/phản vệ ban đầu (TT 51/2017) và hỗ trợ liên khu vực.",
  },
};

export interface BennerLevelMeta {
  level: BennerLevel;
  viName: string;
  enName: string;
  minHoursRef: number;
  description: string;
}

export const BENNER_LEVELS: Record<BennerLevel, BennerLevelMeta> = {
  1: {
    level: 1,
    viName: "Tập sự",
    enName: "Novice",
    minHoursRef: 0,
    description: "Dựa vào quy tắc từng bước, cần hướng dẫn trực tiếp khi ngoại cảnh thay đổi.",
  },
  2: {
    level: 2,
    viName: "Mới vào nghề",
    enName: "Advanced Beginner",
    minHoursRef: 40,
    description: "Xử lý được tình huống thường quy nhưng chưa phân biệt rõ thứ tự ưu tiên khi dồn việc.",
  },
  3: {
    level: 3,
    viName: "Thành thạo",
    enName: "Competent",
    minHoursRef: 120,
    description: "Chủ động lập kế hoạch ca trực, ưu tiên có ý thức và phối hợp nhịp nhàng liên vị trí.",
  },
  4: {
    level: 4,
    viName: "Tinh thông",
    enName: "Proficient",
    minHoursRef: 300,
    description: "Nhìn nhận toàn diện, phát hiện sớm bất thường/nguy cơ nghẽn luồng và linh hoạt điều chỉnh.",
  },
  5: {
    level: 5,
    viName: "Chuyên gia",
    enName: "Expert",
    minHoursRef: 600,
    description: "Tư duy hệ thống, điềm tĩnh trước ca phức tạp, phòng ngừa rủi ro cấp phòng khám và dẫn dắt đồng nghiệp.",
  },
};

export interface StaffPositionMatrix {
  staffId: string;
  staffName: string;
  primaryPositionId: string;
  primaryPositionName: string;
  primaryGroup: PositionGroupKey;
  primaryHours: number;
  anchorBennerLevel: BennerLevel;
  adjacentPositionIds: string[];
  adjacentPositionNames: string[];
  supportPositionNames: string[];
  accumulatedHours: Record<string, number>;
  totalHours: number;
}

export type PositionGroupKey =
  | "tiep_nhan"
  | "sinh_hieu"
  | "phong_kham"
  | "thu_thuat"
  | "ksk"
  | "khnv";

export function classifyPositionGroup(position?: Position | null): PositionGroupKey {
  const raw = `${position?.name ?? ""} ${position?.area ?? ""} ${position?.id ?? ""}`
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  if (raw.includes("khnv") || raw.includes("ke hoach") || raw.includes("dieu phoi")) {
    return "khnv";
  }
  if (raw.includes("ksk") || raw.includes("suc khoe")) {
    return "ksk";
  }
  if (raw.includes("tiep nhan") || raw.includes("tiep don") || raw.includes("phan luong")) {
    return "tiep_nhan";
  }
  if (raw.includes("sinh hieu") || raw.includes("vitals") || raw.includes("triage")) {
    return "sinh_hieu";
  }
  if (
    raw.includes("thu thuat") ||
    raw.includes("tiem") ||
    raw.includes("truyen") ||
    raw.includes("dien tim") ||
    raw.includes("can lam sang") ||
    raw.includes("lay mau")
  ) {
    return "thu_thuat";
  }
  return "phong_kham";
}

const ADJACENT_GROUPS: Record<PositionGroupKey, PositionGroupKey[]> = {
  tiep_nhan: ["sinh_hieu", "ksk", "khnv"],
  sinh_hieu: ["tiep_nhan", "phong_kham", "thu_thuat"],
  phong_kham: ["sinh_hieu", "thu_thuat", "tiep_nhan"],
  thu_thuat: ["phong_kham", "sinh_hieu", "khnv"],
  ksk: ["tiep_nhan", "sinh_hieu", "phong_kham"],
  khnv: ["tiep_nhan", "sinh_hieu", "phong_kham"],
};

const SUPPORT_TOPICS_BY_GROUP: Record<PositionGroupKey, string[]> = {
  tiep_nhan: ["Phân loại cảnh báo đỏ (Outpatient Triage)", "Quy định BHYT ngoại trú", "Hỗ trợ điều phối luồng chờ"],
  sinh_hieu: ["Xử trí cấp cứu & phản vệ ban đầu (TT 51/2017)", "Báo cáo SBAR cho Bác sĩ", "Hỗ trợ Tiếp nhận giờ cao điểm"],
  phong_kham: ["Kiểm soát nhiễm khuẩn ngoại trú", "Đối soát y lệnh & thời gian BHYT (QĐ 130)", "Hỗ trợ Đo sinh hiệu khi ùn ứ"],
  thu_thuat: ["Phác đồ xử trí phản vệ TT 51/2017", "An toàn tiêm truyền & quản lý vật tư BHYT", "Phối hợp phòng lưu theo dõi"],
  ksk: ["Chuẩn hồ sơ KSK TT 32/TT 25", "Bảo mật thông tin y tế", "Hỗ trợ phân luồng khách đoàn KSK"],
  khnv: ["Điều phối nhân lực khi có phép đột xuất", "Giám sát tuân thủ & Quản lý chất lượng", "Hỗ trợ Đo sinh hiệu khi quá tải"],
};

export function inferAnchorBennerFromHours(hours: number): BennerLevel {
  if (hours >= 600) return 5;
  if (hours >= 300) return 4;
  if (hours >= 120) return 3;
  if (hours >= 40) return 2;
  return 1;
}

/**
 * Xác định ma trận vị trí (Chính - Lân cận - Hỗ trợ) và giờ tích lũy từ dữ liệu NurseFlow.
 */
export function resolveStaffPositionMatrix(
  member: StaffMember,
  positions: Position[],
  weeklySchedule: WeeklyAssignment[],
): StaffPositionMatrix {
  const statsList = calculatePositionExperienceStats(weeklySchedule, [member], positions);
  const stat = statsList[0];
  const posMap = new Map(positions.map((p) => [p.id, p]));

  const accumulatedHours: Record<string, number> = {};
  if (stat) {
    for (const [posId, exp] of Object.entries(stat.positions)) {
      accumulatedHours[posId] = Math.round(exp.hours * 10) / 10;
    }
  }

  let primaryPositionId = stat?.topPosition?.id || member.positionIds[0] || positions[0]?.id || "general";
  let primaryPos: Position | null = posMap.get(primaryPositionId) || positions[0] || null;
  if (!primaryPos && member.positionIds.length > 0) {
    primaryPos = posMap.get(member.positionIds[0]) || null;
    if (primaryPos) primaryPositionId = primaryPos.id;
  }

  const primaryPositionName = primaryPos?.name || "Phòng khám ngoại trú";
  const primaryGroup = classifyPositionGroup(primaryPos);
  const primaryHours = accumulatedHours[primaryPositionId] ?? 0;

  const targetAdjacentGroups = new Set(ADJACENT_GROUPS[primaryGroup]);
  const adjacentCandidates = positions.filter(
    (p) =>
      p.id !== primaryPositionId &&
      (member.positionIds.includes(p.id) || targetAdjacentGroups.has(classifyPositionGroup(p))),
  );

  const adjacentSelected = adjacentCandidates.slice(0, 3);

  return {
    staffId: member.id,
    staffName: member.name,
    primaryPositionId,
    primaryPositionName,
    primaryGroup,
    primaryHours,
    anchorBennerLevel: inferAnchorBennerFromHours(primaryHours),
    adjacentPositionIds: adjacentSelected.map((p) => p.id),
    adjacentPositionNames:
      adjacentSelected.length > 0
        ? adjacentSelected.map((p) => p.name)
        : ["Đo sinh hiệu", "Phòng khám chuyên khoa"],
    supportPositionNames: SUPPORT_TOPICS_BY_GROUP[primaryGroup],
    accumulatedHours,
    totalHours: stat?.totalHours ?? 0,
  };
}

export interface AdaptiveSurveyPlan {
  totalQuestions: number;
  weakDomains: CompetencyDomainCode[];
  countsByDomain: Record<CompetencyDomainCode, number>;
  focusReason: string;
}

/**
 * Thuật toán thích ứng: nhận diện 1-2 miền năng lực còn yếu/chậm phát triển
 * để tăng tỷ trọng (~40%) ở bài khảo sát tuần sau.
 */
export function computeAdaptivePlan(
  historySummaries: CompetencySummary[],
  totalQuestions = 24,
): AdaptiveSurveyPlan {
  const safeTotal = Math.max(20, Math.min(30, totalQuestions));

  if (historySummaries.length === 0) {
    // Khởi điểm tuần đầu: phân bổ đều 6 miền (mỗi miền 4 câu với tổng 24)
    const base = Math.floor(safeTotal / 6);
    const rem = safeTotal % 6;
    const counts: Record<CompetencyDomainCode, number> = {
      C1: base,
      C2: base,
      C3: base,
      P1: base + (rem > 0 ? 1 : 0),
      P2: base + (rem > 1 ? 1 : 0),
      P3: base + (rem > 2 ? 1 : 0),
    };
    return {
      totalQuestions: safeTotal,
      weakDomains: ["P1", "C1"],
      countsByDomain: counts,
      focusReason: "Kỳ khảo sát nền tảng đầu tiên: phân bổ cân bằng 6 miền năng lực ngoại trú.",
    };
  }

  // Lấy tối đa 4 kỳ gần nhất tính trung bình trượt
  const recent = [...historySummaries]
    .sort((a, b) => (b.completedAt || "").localeCompare(a.completedAt || ""))
    .slice(0, 4);

  const avgByDomain: Record<CompetencyDomainCode, number> = {
    C1: 0,
    C2: 0,
    C3: 0,
    P1: 0,
    P2: 0,
    P3: 0,
  };

  for (const code of COMPETENCY_DOMAIN_CODES) {
    const vals = recent.map((s) => Number(s.radar?.[code] ?? 2.5)).filter((v) => v > 0);
    avgByDomain[code] = vals.length > 0 ? vals.reduce((a, b) => a + b, 0) / vals.length : 2.5;
  }

  const ranked = [...COMPETENCY_DOMAIN_CODES].sort((a, b) => avgByDomain[a] - avgByDomain[b]);
  const weakDomains: CompetencyDomainCode[] = [ranked[0], ranked[1]];

  // ~40% cho 2 miền yếu (mỗi miền 5 câu với tổng 24 = 10 câu), phần còn lại chia cho 4 miền kia
  const focusBudget = Math.round(safeTotal * 0.42);
  const weak1Count = Math.ceil(focusBudget / 2);
  const weak2Count = focusBudget - weak1Count;
  const remaining = safeTotal - focusBudget;

  const otherDomains = ranked.slice(2);
  const counts: Record<CompetencyDomainCode, number> = {
    C1: 0,
    C2: 0,
    C3: 0,
    P1: 0,
    P2: 0,
    P3: 0,
  };
  counts[weakDomains[0]] = weak1Count;
  counts[weakDomains[1]] = weak2Count;

  // Ưu tiên nhẹ cho P1 (vị trí chính) trong phần còn lại nếu không thuộc weakDomains
  const orderedOthers = [...otherDomains].sort((a, b) => (a === "P1" ? -1 : b === "P1" ? 1 : 0));
  const otherBase = Math.floor(remaining / orderedOthers.length);
  let otherRem = remaining % orderedOthers.length;
  for (const code of orderedOthers) {
    counts[code] = otherBase + (otherRem > 0 ? 1 : 0);
    if (otherRem > 0) otherRem--;
  }

  return {
    totalQuestions: safeTotal,
    weakDomains,
    countsByDomain: counts,
    focusReason: `Tăng cường thúc đẩy 2 miền ${COMPETENCY_DOMAINS[weakDomains[0]].shortLabel} & ${COMPETENCY_DOMAINS[weakDomains[1]].shortLabel} gắn với vị trí đang làm và vị trí lân cận.`,
  };
}

export interface WeekendWindowStatus {
  isOpen: boolean;
  weekKey: string;
  windowLabel: string;
  nextOpenLabel: string;
  vnDateIso: string;
  vnTimeLabel: string;
}

/**
 * Lấy thời gian hiện tại theo múi giờ Việt Nam (UTC+7) an toàn trên cả server UTC (Vercel) và máy local.
 */
export function getVietnamDateParts(now: Date = new Date()) {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    weekday: "short",
  });
  const parts = Object.fromEntries(
    formatter.formatToParts(now).map((p) => [p.type, p.value]),
  );
  const weekdayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  const year = Number(parts.year);
  const month = Number(parts.month);
  const day = Number(parts.day);
  const hour = Number(parts.hour === "24" ? 0 : parts.hour);
  const minute = Number(parts.minute);
  const dayOfWeek = weekdayMap[parts.weekday] ?? 0;

  // Tính ngày Thứ 2 của tuần hiện tại để làm weekKey nhất quán (yyyy-MM-dd)
  const utcDate = new Date(Date.UTC(year, month - 1, day));
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  utcDate.setUTCDate(utcDate.getUTCDate() + diffToMonday);
  const mondayIso = utcDate.toISOString().slice(0, 10);

  return {
    year,
    month,
    day,
    hour,
    minute,
    dayOfWeek,
    vnDateIso: `${parts.year}-${parts.month}-${parts.day}`,
    vnTimeLabel: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
    weekKey: mondayIso,
  };
}

/**
 * Cổng khảo sát cuối tuần mở chính xác từ 07:00 Thứ 7 đến 23:59 Chủ nhật (giờ Việt Nam).
 */
export function isWeekendSurveyWindowOpen(now: Date = new Date()): WeekendWindowStatus {
  const vn = getVietnamDateParts(now);
  const isSaturdayOpen = vn.dayOfWeek === 6 && vn.hour >= 7;
  const isSundayOpen = vn.dayOfWeek === 0;
  const isOpen = isSaturdayOpen || isSundayOpen;

  return {
    isOpen,
    weekKey: vn.weekKey,
    windowLabel: "07:00 Thứ 7 – 23:59 Chủ nhật (giờ VN)",
    nextOpenLabel:
      vn.dayOfWeek === 6 && vn.hour < 7
        ? "Mở cổng lúc 07:00 sáng nay"
        : "Mở cổng vào 07:00 sáng Thứ 7 tuần này",
    vnDateIso: vn.vnDateIso,
    vnTimeLabel: vn.vnTimeLabel,
  };
}

/**
 * Xáo trộn cố định 5 nút khối theo seed để không lộ thứ tự bậc Benner,
 * đồng thời giữ nguyên thứ tự khi điều dưỡng mở lại bản nháp.
 */
export function shuffleOptionsDeterministic(
  options: CompetencyOption[],
  seed: string,
): CompetencyOption[] {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const arr = [...options];
  for (let i = arr.length - 1; i > 0; i--) {
    hash ^= hash << 13;
    hash ^= hash >>> 17;
    hash ^= hash << 5;
    const j = Math.abs(hash) % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Loại bỏ hoàn toàn `bennerLevel` trước khi gửi câu hỏi xuống giao diện điều dưỡng.
 */
export function stripBennerLevels(
  questions: CompetencyQuestion[],
): PublicCompetencyQuestion[] {
  return questions.map((q) => ({
    id: q.id,
    index: q.index,
    domainCode: q.domainCode,
    positionScope: q.positionScope,
    positionName: q.positionName,
    scenario: q.scenario,
    prompt: q.prompt,
    sourceRef: q.sourceRef,
    options: q.options.map((opt) => ({
      id: opt.id,
      text: opt.text,
    })),
  }));
}

/**
 * Tính giá trị trung bình 6 trục Radar (1.0 .. 5.0) từ danh sách câu trả lời.
 */
export function computeRadarFromResponses(
  responses: CompetencyResponse[],
): CompetencyRadarScores {
  const buckets: Record<CompetencyDomainCode, number[]> = {
    C1: [],
    C2: [],
    C3: [],
    P1: [],
    P2: [],
    P3: [],
  };

  for (const r of responses) {
    if (buckets[r.domainCode] && r.bennerLevel >= 1 && r.bennerLevel <= 5) {
      buckets[r.domainCode].push(r.bennerLevel);
    }
  }

  const radar: CompetencyRadarScores = {
    C1: 2.5,
    C2: 2.5,
    C3: 2.5,
    P1: 2.5,
    P2: 2.5,
    P3: 2.5,
  };

  for (const code of COMPETENCY_DOMAIN_CODES) {
    const arr = buckets[code];
    if (arr.length > 0) {
      const avg = arr.reduce((sum, v) => sum + v, 0) / arr.length;
      radar[code] = Math.round(avg * 10) / 10;
    }
  }

  return radar;
}
