/**
 * [QWEN3] Vườn Năng Lực — Lõi dữ liệu & logic 0đ cho Góc Giải Lao trên /phat-trien.
 *
 * Nguyên tắc thiết kế:
 * - Tách bạch 100% khỏi điểm Radar 6 trục và dữ liệu nghiên cứu khảo sát cuối tuần.
 * - Không hiển thị điểm số, bậc Benner hay bảng xếp hạng cá nhân.
 * - Tái sử dụng 100% kho tri thức sẵn có (acronym-glossary, Tập san, quy chuẩn ngoại trú) với 0đ AI runtime.
 * - Tự động lọc sạch thẻ HIS/BHYT nội bộ đối với nhóm Điều dưỡng Ngoài PK (`isExternalOnly = true`).
 */

import { FOREIGN_ACRONYM_GLOSSARY } from "@/lib/acronym-glossary";
import { ISSUE_01_LAUNCH } from "@/lib/magazine-data";
import { PLANNED_ISSUES_02_TO_07 } from "@/lib/magazine-issues-2026-2027";
import type { CompetencyDomainCode } from "@/lib/types";

export const GARDEN_DOMAIN_ORDER: readonly CompetencyDomainCode[] = [
  "C1",
  "C2",
  "C3",
  "P1",
  "P2",
  "P3",
] as const;

export interface GardenBranchMeta {
  code: CompetencyDomainCode;
  shortLabel: string;
  warmLabel: string;
  colorHex: string;
}

export const GARDEN_BRANCH_META: Record<CompetencyDomainCode, GardenBranchMeta> = {
  C1: {
    code: "C1",
    shortLabel: "Giao tiếp NB",
    warmLabel: "Giao tiếp Khách hàng",
    colorHex: "#0d9488",
  },
  C2: {
    code: "C2",
    shortLabel: "Đồng nghiệp",
    warmLabel: "Phối hợp Đồng nghiệp",
    colorHex: "#14b8a6",
  },
  C3: {
    code: "C3",
    shortLabel: "Bác sĩ & QL",
    warmLabel: "Giao tiếp Cấp trên & BS",
    colorHex: "#0284c7",
  },
  P1: {
    code: "P1",
    shortLabel: "Chuyên môn",
    warmLabel: "Chuyên môn Cốt lõi",
    colorHex: "#059669",
  },
  P2: {
    code: "P2",
    shortLabel: "Linh hoạt",
    warmLabel: "Phối hợp Liên phòng",
    colorHex: "#10b981",
  },
  P3: {
    code: "P3",
    shortLabel: "An toàn",
    warmLabel: "An toàn & Chất lượng",
    colorHex: "#0f766e",
  },
};

export interface PersonalGardenState {
  staffId: string;
  dropsByDomain: Record<CompetencyDomainCode, number>;
  totalDrops: number;
  swipePlayed: number;
  matchPlayed: number;
  lookupCount: number;
  claimedDailyLookupDates: string[];
  updatedAt: string;
}

export interface CollectiveGardenStage {
  key: "seed" | "sprout" | "nursery" | "bloom" | "forest";
  title: string;
  description: string;
  currentFloor: number;
  nextMilestone: number;
  progressPercent: number;
}

export interface CollectiveGardenSummary {
  totalDrops: number;
  activeGardeners: number;
  dropsByDomain: Record<CompetencyDomainCode, number>;
  stage: CollectiveGardenStage;
  updatedAt: string;
}

export interface RelaxSwipeCard {
  id: string;
  domainCode: CompetencyDomainCode;
  statement: string;
  isRecommendedPractice: boolean;
  gentleExplain: string;
  lookupKeyword: string;
  sourceRef: string;
  internalOnly?: boolean;
}

export interface RelaxMatchPair {
  id: string;
  domainCode: CompetencyDomainCode;
  left: string;
  right: string;
  sourceRef: string;
  internalOnly?: boolean;
}

export interface RelaxLookupItem {
  id: string;
  kind: "acronym" | "regulation" | "practice" | "magazine";
  title: string;
  subtitle: string;
  summary: string;
  domainCode: CompetencyDomainCode;
  keywords: string[];
  href?: string;
  internalOnly?: boolean;
}

export type GardenActionInput =
  | {
      kind: "swipe";
      domainCode: CompetencyDomainCode;
      cardId?: string;
    }
  | {
      kind: "match";
      domainCodes: CompetencyDomainCode[];
    }
  | {
      kind: "daily_lookup";
      domainCode: CompetencyDomainCode;
      lookupId?: string;
      vnDateIso?: string;
    };

export function createEmptyDropsRecord(): Record<CompetencyDomainCode, number> {
  return { C1: 0, C2: 0, C3: 0, P1: 0, P2: 0, P3: 0 };
}

export function createEmptyPersonalGarden(staffId: string, nowIso?: string): PersonalGardenState {
  return {
    staffId,
    dropsByDomain: createEmptyDropsRecord(),
    totalDrops: 0,
    swipePlayed: 0,
    matchPlayed: 0,
    lookupCount: 0,
    claimedDailyLookupDates: [],
    updatedAt: nowIso || new Date().toISOString(),
  };
}

export function getVnDateIso(now: Date = new Date()): string {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return fmt.format(now); // YYYY-MM-DD
}

export function formatVnDateShort(vnDateIso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(vnDateIso);
  if (!m) return vnDateIso;
  return `${m[3]}/${m[2]}/${m[1]}`;
}

export function normalizeSearchKey(input: string): string {
  return (input || "")
    .toLowerCase()
    .replace(/đ/g, "d")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function isValidGardenDomain(code: unknown): code is CompetencyDomainCode {
  return typeof code === "string" && (GARDEN_DOMAIN_ORDER as readonly string[]).includes(code);
}

/**
 * Mức độ sinh trưởng trực quan của từng nhánh cây (0..4) — thuần hình ảnh, không hiển thị điểm số.
 */
export function computeBranchGrowthStage(drops: number): {
  level: 0 | 1 | 2 | 3 | 4;
  label: string;
} {
  if (drops >= 15) return { level: 4, label: "Nở hoa" };
  if (drops >= 8) return { level: 3, label: "Xanh tốt" };
  if (drops >= 3) return { level: 2, label: "Ra lá" };
  if (drops >= 1) return { level: 1, label: "Nhú chồi" };
  return { level: 0, label: "Hạt mầm" };
}

export function computeCollectiveGardenStage(totalDrops: number): CollectiveGardenStage {
  const tiers: Array<{
    key: CollectiveGardenStage["key"];
    title: string;
    description: string;
    floor: number;
    next: number;
  }> = [
    {
      key: "seed",
      title: "Gieo Hạt Mầm Chung",
      description: "Những giọt nước đầu tiên từ giờ giải lao đang đánh thức khu vườn tập thể.",
      floor: 0,
      next: 30,
    },
    {
      key: "sprout",
      title: "Chồi Xanh Ngoại Trú",
      description: "Thói quen thư giãn và tra cứu nhẹ hằng ngày đang nảy mầm khắp phòng khám.",
      floor: 30,
      next: 100,
    },
    {
      key: "nursery",
      title: "Vườn Ươm Vững Vàng",
      description: "Cả tập thể cùng tích lũy từng chút bình an và kiến thức thực hành bền bỉ.",
      floor: 100,
      next: 250,
    },
    {
      key: "bloom",
      title: "Vườn Hoa Sức Khỏe",
      description: "Nhiều nhánh chuyên môn và giao tiếp cùng khoe sắc từ sự chăm chút mỗi ngày.",
      floor: 250,
      next: 500,
    },
    {
      key: "forest",
      title: "Khu Vườn An Yên",
      description: "Khu vườn tập thể đã xanh mát bền vững — điểm tựa tinh thần nhẹ nhàng mỗi ca trực.",
      floor: 500,
      next: 1000,
    },
  ];

  let active = tiers[0];
  for (const tier of tiers) {
    if (totalDrops >= tier.floor) active = tier;
  }
  const span = Math.max(1, active.next - active.floor);
  const pct = Math.min(100, Math.max(0, Math.round(((totalDrops - active.floor) / span) * 100)));
  return {
    key: active.key,
    title: active.title,
    description: active.description,
    currentFloor: active.floor,
    nextMilestone: active.next,
    progressPercent: pct,
  };
}

/**
 * Áp dụng 1 hành động từ mini-game lên trạng thái cá nhân (tinh khiết, bất biến).
 * - Thư giãn 1 phút (`swipe`): +1 giọt vào nhánh tương ứng (kể cả chọn lệch vẫn tặng giọt động viên).
 * - Động não 2 phút (`match`): +2 giọt phân bổ vào 1-2 nhánh của ván vừa ghép.
 * - Nhiệm vụ tra cứu hằng ngày (`daily_lookup`): +2 giọt tối đa 1 lần/ngày theo giờ VN.
 */
export function applyGardenAction(
  prev: PersonalGardenState,
  action: GardenActionInput,
  now: Date = new Date(),
): { next: PersonalGardenState; dropsAdded: number; alreadyClaimedToday?: boolean } {
  const nowIso = now.toISOString();
  const nextDrops = { ...prev.dropsByDomain };

  if (action.kind === "swipe") {
    const code = isValidGardenDomain(action.domainCode) ? action.domainCode : "P1";
    nextDrops[code] = (nextDrops[code] || 0) + 1;
    return {
      dropsAdded: 1,
      next: {
        ...prev,
        dropsByDomain: nextDrops,
        totalDrops: prev.totalDrops + 1,
        swipePlayed: prev.swipePlayed + 1,
        updatedAt: nowIso,
      },
    };
  }

  if (action.kind === "match") {
    const validCodes = (action.domainCodes || []).filter(isValidGardenDomain);
    const first = validCodes[0] || "P3";
    const second = validCodes[1] || first;
    nextDrops[first] = (nextDrops[first] || 0) + 1;
    nextDrops[second] = (nextDrops[second] || 0) + 1;
    return {
      dropsAdded: 2,
      next: {
        ...prev,
        dropsByDomain: nextDrops,
        totalDrops: prev.totalDrops + 2,
        matchPlayed: prev.matchPlayed + 1,
        updatedAt: nowIso,
      },
    };
  }

  // daily_lookup
  const todayVn = action.vnDateIso || getVnDateIso(now);
  const claimed = Array.isArray(prev.claimedDailyLookupDates) ? prev.claimedDailyLookupDates : [];
  if (claimed.includes(todayVn)) {
    return {
      dropsAdded: 0,
      alreadyClaimedToday: true,
      next: {
        ...prev,
        lookupCount: prev.lookupCount + 1,
        updatedAt: nowIso,
      },
    };
  }

  const code = isValidGardenDomain(action.domainCode) ? action.domainCode : "P3";
  nextDrops[code] = (nextDrops[code] || 0) + 2;
  const nextClaimed = [...claimed, todayVn].slice(-14);
  return {
    dropsAdded: 2,
    alreadyClaimedToday: false,
    next: {
      ...prev,
      dropsByDomain: nextDrops,
      totalDrops: prev.totalDrops + 2,
      lookupCount: prev.lookupCount + 1,
      claimedDailyLookupDates: nextClaimed,
      updatedAt: nowIso,
    },
  };
}

/**
 * Kho thẻ "Thư giãn 1 phút" (Quẹt Trái/Phải — Nên làm / Cần cân nhắc).
 * Nội dung rút gọn từ chuẩn ngoại trú thực tế, giọng điệu ấm áp, không đánh đố.
 */
export const RELAX_SWIPE_CARDS: readonly RelaxSwipeCard[] = [
  {
    id: "sw-c1-01",
    domainCode: "C1",
    statement: "Khi người bệnh bức xúc vì chờ lâu, điều đầu tiên nên làm là lắng nghe trọn vẹn và thừa nhận cảm giác mệt mỏi của họ trước khi giải thích.",
    isRecommendedPractice: true,
    gentleExplain: "Đúng tinh thần mô hình HEART: lắng nghe và đồng cảm trước giúp hạ nhiệt căng thẳng rất nhanh.",
    lookupKeyword: "HEART",
    sourceRef: "Mô hình giao tiếp HEART • KH 2009/KH-BYT",
  },
  {
    id: "sw-c1-02",
    domainCode: "C1",
    statement: "Sau khi dặn người bệnh cách chuẩn bị xét nghiệm, chỉ cần hỏi 'Cô/chú rõ chưa ạ?' là đủ chắc chắn họ đã hiểu đúng.",
    isRecommendedPractice: false,
    gentleExplain: "Kỹ thuật Teach-Back khuyên mời người bệnh nhắc lại ngắn gọn bằng lời của chính họ để tránh hiểu nhầm.",
    lookupKeyword: "Teach-Back",
    sourceRef: "Kỹ thuật Teach-Back • Giao tiếp An toàn",
  },
  {
    id: "sw-c1-03",
    domainCode: "C1",
    statement: "Chủ động chào, giới thiệu tên mình và ước lượng thời gian chờ giúp người bệnh cảm thấy an tâm hơn hẳn dù phòng đang đông.",
    isRecommendedPractice: true,
    gentleExplain: "Đó chính là 3 bước đầu của AIDET — giúp giảm lo âu và hạn chế người bệnh phải hỏi đi hỏi lại.",
    lookupKeyword: "AIDET",
    sourceRef: "Mô hình AIDET • Trải nghiệm Người bệnh",
  },
  {
    id: "sw-c1-04",
    domainCode: "C1",
    statement: "Khi gọi tên mời khám sản phụ khoa hoặc kết quả nhạy cảm, nên nói khẽ, giữ sự kín đáo thay vì nhắc chi tiết bệnh lý ở sảnh chờ.",
    isRecommendedPractice: true,
    gentleExplain: "Bảo vệ quyền riêng tư và phẩm giá người bệnh là cốt lõi của y đức và chuẩn văn hóa ứng xử.",
    lookupKeyword: "y đức",
    sourceRef: "TT 07/2014/TT-BYT • KH 2009/KH-BYT",
  },
  {
    id: "sw-c2-01",
    domainCode: "C2",
    statement: "Khi bàn giao giữa ca sáng và ca chiều, trình bày ngắn theo khung Tình huống – Bối cảnh – Đánh giá – Đề xuất giúp đồng nghiệp nắm ngay trọng tâm.",
    isRecommendedPractice: true,
    gentleExplain: "Khung SBAR giúp bàn giao mạch lạc, giảm tối đa nguy cơ sót thông tin quan trọng.",
    lookupKeyword: "SBAR",
    sourceRef: "Chuẩn bàn giao SBAR • TeamSTEPPS",
  },
  {
    id: "sw-c2-02",
    domainCode: "C2",
    statement: "Khi đồng nghiệp khu vực kế bên quá tải, cứ chờ hết hẳn việc bên mình rồi mới hỏi thăm chứ không cần báo trước.",
    isRecommendedPractice: false,
    gentleExplain: "Trong TeamSTEPPS, chủ động nhắn một câu ngắn nắm tình hình sớm giúp cả cụm phòng phối hợp nhịp nhàng hơn.",
    lookupKeyword: "TeamSTEPPS",
    sourceRef: "Phối hợp liên phòng • TeamSTEPPS",
  },
  {
    id: "sw-c2-03",
    domainCode: "C2",
    statement: "Khi hướng dẫn đồng nghiệp mới tại phòng khám, chia kỹ năng theo từng nấc độ khó từ dễ đến phức tạp giúp họ tự tin hơn là giao dồn một lúc.",
    isRecommendedPractice: true,
    gentleExplain: "Đó là tinh thần mô hình TSAM / Preceptor — học chắc từng nấc giúp giảm áp lực và ít sai sót.",
    lookupKeyword: "TSAM",
    sourceRef: "Mô hình TSAM • Preceptor",
  },
  {
    id: "sw-c3-01",
    domainCode: "C3",
    statement: "Phát hiện y lệnh hoặc liều thuốc có điểm bất thường, điều dưỡng nên trao đổi xác nhận lại nhẹ nhàng với bác sĩ trước khi thực hiện.",
    isRecommendedPractice: true,
    gentleExplain: "Kiểm tra chéo và phản hồi an toàn là chốt chặn bảo vệ cả người bệnh lẫn bác sĩ.",
    lookupKeyword: "IPSG",
    sourceRef: "IPSG • TT 32/2023/TT-BYT",
  },
  {
    id: "sw-c3-02",
    domainCode: "C3",
    statement: "Gặp sự cố gần xảy ra (chưa gây hại cho người bệnh) thì tự rút kinh nghiệm trong lòng, không cần báo cáo cho tổ QLCL.",
    isRecommendedPractice: false,
    gentleExplain: "Văn hóa an toàn theo TT 43/2018 khuyến khích báo cáo sự cố tự nguyện không đổ lỗi để cả hệ thống cùng phòng ngừa.",
    lookupKeyword: "TT 43",
    sourceRef: "TT 43/2018/TT-BYT • An toàn Người bệnh",
  },
  {
    id: "sw-c3-03",
    domainCode: "C3",
    statement: "Khi bác sĩ siêu âm trực hôm đó không thực hiện kỹ thuật vừa được chỉ định, chủ động báo sớm cho phòng khám và KHNV giúp điều phối lại êm xuôi cho người bệnh.",
    isRecommendedPractice: true,
    gentleExplain: "Thông tin sớm giữa các bộ phận giúp người bệnh không phải chờ oan và giảm căng thẳng cuối buổi.",
    lookupKeyword: "SOP",
    sourceRef: "Vận hành Ngoại trú • Phối hợp KHNV",
    internalOnly: true,
  },
  {
    id: "sw-p1-01",
    domainCode: "P1",
    statement: "Khi gặp phản vệ độ II trở lên tại phòng khám, điều dưỡng được quyền tiêm bắp Adrenaline ngay theo phác đồ mà không phải chờ y lệnh bác sĩ.",
    isRecommendedPractice: true,
    gentleExplain: "Theo TT 51/2017/TT-BYT và TT 32/2023/TT-BYT, tiêm bắp Adrenaline sớm là xử trí cứu mạng đầu tay.",
    lookupKeyword: "phản vệ",
    sourceRef: "TT 51/2017/TT-BYT • TT 32/2023/TT-BYT",
  },
  {
    id: "sw-p1-02",
    domainCode: "P1",
    statement: "Có thể đợi cuối buổi khám rồi mới ghi chép gộp một lần thời gian đo dấu hiệu sinh tồn hoặc thực hiện thủ thuật cho nhanh.",
    isRecommendedPractice: false,
    gentleExplain: "Ghi chép thời gian thực chính xác từng phút giúp bảo vệ pháp lý hồ sơ và phản ánh đúng diễn tiến lâm sàng.",
    lookupKeyword: "TT 32",
    sourceRef: "TT 32/2023/TT-BYT • Hồ sơ Điều dưỡng",
  },
  {
    id: "sw-p1-03",
    domainCode: "P1",
    statement: "Trước khi đo huyết áp chuẩn, nên để người bệnh ngồi nghỉ yên vài phút, tay đặt ngang mức tim thay vì đo ngay khi vừa đi bộ vội vào.",
    isRecommendedPractice: true,
    gentleExplain: "Giúp kết quả dấu hiệu sinh tồn chính xác, tránh chẩn đoán nhầm tăng huyết áp giả.",
    lookupKeyword: "sinh hiệu",
    sourceRef: "Thực hành Lâm sàng Ngoại trú",
  },
  {
    id: "sw-p1-04",
    domainCode: "P1",
    statement: "Với dịch vụ BHYT ngoại trú, cần đối chiếu thời gian thực hiện kỹ thuật trên phiếu và trên HIS khớp nhau, không trùng giờ 2 thủ thuật trên cùng 1 điều dưỡng.",
    isRecommendedPractice: true,
    gentleExplain: "Chuẩn QĐ 130/QĐ-BYT kiểm tra chéo dòng thời gian tự động; khớp giờ giúp tránh xuất toán oan.",
    lookupKeyword: "BHYT",
    sourceRef: "QĐ 130/QĐ-BYT • Giám định BHYT",
    internalOnly: true,
  },
  {
    id: "sw-p2-01",
    domainCode: "P2",
    statement: "Khi nhận người bệnh có dấu hiệu cảnh báo đỏ (đau ngực, khó thở, chóng mặt vã mồ hôi) ở khu chờ, ưu tiên phân loại khẩn (Triage) trước thay vì đợi theo số thứ tự.",
    isRecommendedPractice: true,
    gentleExplain: "Nhận diện dấu hiệu nguy kịch sớm (Triage) là chốt chặn an toàn sống còn tại ngoại trú.",
    lookupKeyword: "Triage",
    sourceRef: "Outpatient Triage • An toàn Ngoại trú",
  },
  {
    id: "sw-p2-02",
    domainCode: "P2",
    statement: "Khi hỗ trợ tăng cường ở vị trí lân cận, chỉ cần làm quen tay theo cảm tính mà không cần hỏi lại bảng kiểm hoặc lưu ý đặc thù của phòng đó.",
    isRecommendedPractice: false,
    gentleExplain: "Dành 30 giây xem nhanh lưu ý đặc thù hoặc hỏi đồng nghiệp trực chính giúp thao tác vừa nhanh vừa an toàn.",
    lookupKeyword: "SOP",
    sourceRef: "Luân chuyển Linh hoạt • SOP",
  },
  {
    id: "sw-p3-01",
    domainCode: "P3",
    statement: "Trước khi thực hiện kỹ thuật hoặc giao phiếu kết quả, luôn đối chiếu tối thiểu 2 thông tin định danh (họ tên đầy đủ và năm sinh/mã NB) thay vì chỉ gọi tên.",
    isRecommendedPractice: true,
    gentleExplain: "Nhận diện đúng người bệnh bằng ít nhất 2 định danh là Mục tiêu An toàn số 1 (IPSG 1).",
    lookupKeyword: "IPSG",
    sourceRef: "IPSG 1 • TT 46/2026/TT-BYT",
  },
  {
    id: "sw-p3-02",
    domainCode: "P3",
    statement: "Vật sắc nhọn sau thủ thuật cần bỏ ngay vào hộp kháng thủng màu vàng đặt trong tầm với, không đậy lại nắp kim bằng hai tay.",
    isRecommendedPractice: true,
    gentleExplain: "Phân loại tại nguồn theo TT 20/2021 và phòng phơi nhiễm theo TT 16/2018 bảo vệ trực tiếp đôi tay điều dưỡng.",
    lookupKeyword: "chất thải",
    sourceRef: "TT 20/2021/TT-BYT • TT 16/2018/TT-BYT",
  },
  {
    id: "sw-p3-03",
    domainCode: "P3",
    statement: "Áp dụng 5S gọn gàng xe tiêm và khu vực làm việc giúp tiết kiệm thời gian tìm dụng cụ và giảm hẳn căng thẳng lúc đông khách.",
    isRecommendedPractice: true,
    gentleExplain: "Không gian làm việc ngăn nắp theo 5S là một cách giảm tải tinh thần cực kỳ hiệu quả.",
    lookupKeyword: "5S",
    sourceRef: "Quản lý 5S • Chu trình PDCA",
  },
  {
    id: "sw-p3-04",
    domainCode: "P3",
    statement: "Cải tiến quy trình (PDCA) chỉ dành cho cấp quản lý, điều dưỡng trực tiếp không cần đề xuất thay đổi nhỏ ở góc làm việc.",
    isRecommendedPractice: false,
    gentleExplain: "Những cải tiến thiết thực nhất luôn bắt đầu từ chính người làm trực tiếp mỗi ngày theo vòng PDCA.",
    lookupKeyword: "PDCA",
    sourceRef: "Chu trình PDCA • TT 46/2026/TT-BYT",
  },
];

const EXTRA_MATCH_PAIRS: readonly RelaxMatchPair[] = [
  {
    id: "mp-reg-tt51",
    domainCode: "P1",
    left: "TT 51/2017/TT-BYT",
    right: "Hướng dẫn phòng, chẩn đoán và xử trí phản vệ",
    sourceRef: "Bộ Y tế",
  },
  {
    id: "mp-reg-tt43",
    domainCode: "P3",
    left: "TT 43/2018/TT-BYT",
    right: "Phòng ngừa và báo cáo sự cố y khoa tự nguyện",
    sourceRef: "Bộ Y tế",
  },
  {
    id: "mp-reg-tt16",
    domainCode: "P3",
    left: "TT 16/2018/TT-BYT",
    right: "Kiểm soát nhiễm khuẩn và phòng ngừa phơi nhiễm",
    sourceRef: "Bộ Y tế",
  },
  {
    id: "mp-reg-tt20",
    domainCode: "P3",
    left: "TT 20/2021/TT-BYT",
    right: "Quản lý và phân loại chất thải y tế tại nguồn",
    sourceRef: "Bộ Y tế",
  },
  {
    id: "mp-reg-tt32",
    domainCode: "P1",
    left: "TT 32/2023/TT-BYT",
    right: "Phạm vi hành nghề và hồ sơ bệnh án ngoại trú",
    sourceRef: "Bộ Y tế",
  },
  {
    id: "mp-reg-tt46",
    domainCode: "P3",
    left: "TT 46/2026/TT-BYT",
    right: "Tiêu chuẩn chất lượng cơ bản phòng khám (25 tiêu chuẩn)",
    sourceRef: "Bộ Y tế",
  },
  {
    id: "mp-reg-tt25",
    domainCode: "P2",
    left: "TT 25/2026/TT-BYT",
    right: "Quy định mới về khám sức khỏe định kỳ",
    sourceRef: "Bộ Y tế",
    internalOnly: true,
  },
  {
    id: "mp-reg-qd130",
    domainCode: "P1",
    left: "QĐ 130/QĐ-BYT",
    right: "Chuẩn dữ liệu điện tử phục vụ giám định BHYT",
    sourceRef: "Bộ Y tế",
    internalOnly: true,
  },
];

function inferAcronymDomain(term: string): CompetencyDomainCode {
  if (["AIDET", "HEART", "Teach-Back"].includes(term)) return "C1";
  if (["SBAR", "TeamSTEPPS", "Preceptor", "Mentorship", "TSAM"].includes(term)) return "C2";
  if (["IPSG", "PDCA", "5S", "JCI", "SOP"].includes(term)) return "P3";
  if (["Triage", "ECG", "HIS", "EMR"].includes(term)) return "P1";
  if (["CME", "CBE", "EBN", "EBP", "EBP Mentor", "EBP Education", "ICN", "WHO", "NLN"].includes(term)) {
    return "P2";
  }
  return "C3";
}

function isInternalAcronym(term: string): boolean {
  return term === "HIS";
}

/**
 * Lấy danh sách thẻ "Thư giãn 1 phút" phù hợp với đối tượng, ưu tiên nhánh ít giọt nước nhất.
 */
export function getSwipeDeckForStaff(
  isExternalOnly: boolean,
  dropsByDomain: Record<CompetencyDomainCode, number>,
): RelaxSwipeCard[] {
  const eligible = RELAX_SWIPE_CARDS.filter((c) => !(isExternalOnly && c.internalOnly));
  // Ưu tiên nhẹ các nhánh ít giọt nước hơn để người chơi tưới đều 6 nhánh một cách tự nhiên
  return [...eligible].sort((a, b) => {
    const da = dropsByDomain[a.domainCode] || 0;
    const db = dropsByDomain[b.domainCode] || 0;
    if (da !== db) return da - db;
    return a.id.localeCompare(b.id);
  });
}

/**
 * Lấy toàn bộ cặp "Động não 2 phút" (Từ điển thuật ngữ + Quy chuẩn y tế).
 */
export function getMatchPoolForStaff(isExternalOnly: boolean): RelaxMatchPair[] {
  const fromGlossary: RelaxMatchPair[] = FOREIGN_ACRONYM_GLOSSARY.filter(
    (entry) => !(isExternalOnly && isInternalAcronym(entry.term)),
  )
    .filter((entry) => !["AI", "PWA", "DOI", "MCQ", "SJT", "I-CVI"].includes(entry.term))
    .map((entry) => ({
      id: `mp-acr-${normalizeSearchKey(entry.term).replace(/\s+/g, "-")}`,
      domainCode: inferAcronymDomain(entry.term),
      left: entry.term,
      right: entry.meaningVi,
      sourceRef: entry.fullEn,
      internalOnly: isInternalAcronym(entry.term),
    }));

  const extras = EXTRA_MATCH_PAIRS.filter((p) => !(isExternalOnly && p.internalOnly));
  return [...fromGlossary, ...extras];
}

/**
 * Rút 4 cặp ghép cho 1 ván "Động não 2 phút" (dùng vòng xoay deterministic theo `roundIndex`).
 */
export function pickMatchRoundPairs(
  isExternalOnly: boolean,
  roundIndex: number,
  pairCount = 4,
): RelaxMatchPair[] {
  const pool = getMatchPoolForStaff(isExternalOnly);
  if (pool.length <= pairCount) return pool;
  const start = ((roundIndex % pool.length) + pool.length) % pool.length;
  const picked: RelaxMatchPair[] = [];
  for (let i = 0; i < pairCount; i++) {
    picked.push(pool[(start + i * 3) % pool.length]);
  }
  // Bảo đảm không trùng id nếu pool.length chia hết cho 3
  const unique = new Map<string, RelaxMatchPair>();
  for (const item of picked) unique.set(item.id, item);
  for (const item of pool) {
    if (unique.size >= pairCount) break;
    unique.set(item.id, item);
  }
  return Array.from(unique.values()).slice(0, pairCount);
}

/**
 * Xây dựng Kho Tra Cứu Nhanh 0đ từ:
 * 1) Từ điển thuật ngữ (`FOREIGN_ACRONYM_GLOSSARY`)
 * 2) Quy chuẩn ngoại trú (`EXTRA_MATCH_PAIRS`)
 * 3) Tập san Điều dưỡng (`ISSUE_01_LAUNCH` + `PLANNED_ISSUES_02_TO_07`)
 */
export function buildQuickLookupCatalog(isExternalOnly: boolean): RelaxLookupItem[] {
  const items: RelaxLookupItem[] = [];

  for (const entry of FOREIGN_ACRONYM_GLOSSARY) {
    const internalOnly = isInternalAcronym(entry.term);
    if (isExternalOnly && internalOnly) continue;
    items.push({
      id: `lk-acr-${normalizeSearchKey(entry.term).replace(/\s+/g, "-")}`,
      kind: "acronym",
      title: entry.term,
      subtitle: entry.fullEn,
      summary: entry.meaningVi,
      domainCode: inferAcronymDomain(entry.term),
      keywords: [entry.term, entry.fullEn, entry.meaningVi],
      internalOnly,
    });
  }

  for (const reg of EXTRA_MATCH_PAIRS) {
    if (isExternalOnly && reg.internalOnly) continue;
    items.push({
      id: `lk-${reg.id}`,
      kind: "regulation",
      title: reg.left,
      subtitle: reg.sourceRef,
      summary: reg.right,
      domainCode: reg.domainCode,
      keywords: [reg.left, reg.right, reg.sourceRef],
      internalOnly: reg.internalOnly,
    });
  }

  const allIssues = [ISSUE_01_LAUNCH, ...PLANNED_ISSUES_02_TO_07];
  for (const issue of allIssues) {
    for (const sec of issue.sections || []) {
      for (const art of sec.articles || []) {
        const textBlob = `${art.title} ${art.subtitle || ""} ${art.summary || ""}`;
        const isBhytHis = /\b(bhyt|his|xuất toán|giám định)\b/i.test(textBlob);
        if (isExternalOnly && isBhytHis) continue;
        items.push({
          id: `lk-mag-${issue.id}-${art.id}`,
          kind: "magazine",
          title: art.title,
          subtitle: `Tập san Kỳ ${issue.issueNumber} • ${art.badge || sec.title}`,
          summary: art.keyTakeaways?.[0] || art.summary,
          domainCode: sec.category === "policy" ? "P3" : sec.category === "clinical" ? "P1" : "C1",
          keywords: [art.title, art.subtitle || "", art.summary, ...(art.keyTakeaways || [])],
          href: isExternalOnly ? undefined : `/magazine/${issue.id}`,
          internalOnly: isBhytHis,
        });
      }
    }
  }

  return items;
}

/**
 * Chọn cố định 1 gợi ý "Tra cứu có thưởng nhẹ" cho ngày hôm nay theo giờ VN.
 */
export function pickDailyLookupSuggestion(
  vnDateIso: string,
  isExternalOnly: boolean,
): RelaxLookupItem {
  const catalog = buildQuickLookupCatalog(isExternalOnly);
  // Ưu tiên thuật ngữ & quy chuẩn ngắn gọn dễ đọc trong 10 giây
  const concise = catalog.filter((i) => i.kind === "acronym" || i.kind === "regulation");
  const pool = concise.length > 0 ? concise : catalog;
  let hash = 0;
  for (let i = 0; i < vnDateIso.length; i++) {
    hash = (hash * 31 + vnDateIso.charCodeAt(i)) >>> 0;
  }
  return pool[hash % pool.length];
}

export function searchQuickLookupCatalog(
  catalog: RelaxLookupItem[],
  query: string,
  limit = 6,
): RelaxLookupItem[] {
  const needle = normalizeSearchKey(query);
  if (!needle) return catalog.slice(0, limit);
  const terms = needle.split(" ").filter(Boolean);
  const scored: Array<{ item: RelaxLookupItem; score: number }> = [];

  for (const item of catalog) {
    const titleNorm = normalizeSearchKey(item.title);
    const bodyNorm = normalizeSearchKey(item.keywords.join(" "));
    let score = 0;
    if (titleNorm === needle) score += 100;
    else if (titleNorm.startsWith(needle)) score += 60;
    else if (titleNorm.includes(needle)) score += 40;

    let allMatch = true;
    for (const t of terms) {
      if (titleNorm.includes(t)) score += 15;
      else if (bodyNorm.includes(t)) score += 6;
      else allMatch = false;
    }
    if (allMatch && score > 0) {
      scored.push({ item, score });
    }
  }

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.item);
}

/**
 * Tổng hợp Vườn Chung Tập Thể ẩn danh 100% (không trả staffId hay tên cá nhân).
 */
export function buildCollectiveGardenSummary(
  byStaffId: Record<string, PersonalGardenState>,
  nowIso?: string,
): CollectiveGardenSummary {
  const dropsByDomain = createEmptyDropsRecord();
  let totalDrops = 0;
  let activeGardeners = 0;

  for (const entry of Object.values(byStaffId || {})) {
    if (!entry || entry.totalDrops <= 0) continue;
    activeGardeners += 1;
    totalDrops += entry.totalDrops;
    for (const code of GARDEN_DOMAIN_ORDER) {
      dropsByDomain[code] += entry.dropsByDomain?.[code] || 0;
    }
  }

  return {
    totalDrops,
    activeGardeners,
    dropsByDomain,
    stage: computeCollectiveGardenStage(totalDrops),
    updatedAt: nowIso || new Date().toISOString(),
  };
}
