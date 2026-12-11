import type {
  CompetencyResponse,
  CompetencySummary,
  CompetencySurvey,
} from "@/lib/types";
import type { SurveyConsentGroup } from "@/lib/competency-token";

/**
 * [QWEN3] Mốc thứ Hai của Tuần 1 chương trình khảo sát phát triển năng lực.
 */
export const PROGRAM_START_WEEK_KEY = "2026-11-30";

export type PriorParticipationStatus = "completed" | "in_progress" | "none";

export interface PriorParticipationInfo {
  hasParticipatedBefore: boolean;
  priorWeeksCount: number;
  priorCompletedWeeksCount: number;
  priorInProgressWeeksCount: number;
  priorStatus: PriorParticipationStatus;
  participatedLastWeek: boolean;
}

export interface DynamicWeeklyInviteCopy {
  subject: string;
  eyebrow: string;
  headerTitle: string;
  badgeText: string;
  introHtml: string;
  bodyHtml: string;
  highlightTitle: string;
  highlights: string[];
  ctaText: string;
  footerHint: string;
  themeColor: "teal" | "sky" | "slate";
}

export interface WeekendSurveyInviteBreakdown {
  accepted: number;
  pending: number;
  declined: number;
  acceptedReturning: number;
  acceptedNew: number;
  pendingReturning: number;
  pendingNew: number;
  declinedReturning: number;
  declinedNew: number;
  returningTotal: number;
  notYetParticipatedTotal: number;
}

function parseIsoDateUtcMs(isoDate: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec((isoDate || "").trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const ms = Date.UTC(year, month - 1, day);
  return Number.isNaN(ms) ? null : ms;
}

/**
 * [QWEN3] Tính số thứ tự tuần của chương trình khảo sát (Tuần 1, Tuần 2, Tuần 3...)
 * dựa trên mốc tuần mở đầu PROGRAM_START_WEEK_KEY ("2026-11-30").
 */
export function computeProgramWeekNumber(
  weekKey: string,
  programStartWeekKey: string = PROGRAM_START_WEEK_KEY,
): number {
  const startMs = parseIsoDateUtcMs(programStartWeekKey);
  const currentMs = parseIsoDateUtcMs(weekKey);
  if (startMs === null || currentMs === null) return 1;
  const diffDays = Math.floor((currentMs - startMs) / 86_400_000);
  if (diffDays < 0) return 1;
  return Math.floor(diffDays / 7) + 1;
}

function getPreviousWeekKey(weekKey: string): string | null {
  const ms = parseIsoDateUtcMs(weekKey);
  if (ms === null) return null;
  const prev = new Date(ms - 7 * 86_400_000);
  const y = prev.getUTCFullYear();
  const m = String(prev.getUTCMonth() + 1).padStart(2, "0");
  const d = String(prev.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * [QWEN3] Tổng hợp lịch sử tham gia các đợt khảo sát TRƯỚC tuần hiện tại (< currentWeekKey)
 * cho từng nhân sự. Tính cả người đã hoàn tất (completed/summary) và người đang làm dở
 * (in_progress hoặc đã trả lời >= 1 câu) là "đã tham gia đợt trước".
 */
export function computePriorParticipationMap(params: {
  currentWeekKey: string;
  surveys: Array<Pick<CompetencySurvey, "id" | "staffId" | "weekKey" | "status">>;
  responses: Array<Pick<CompetencyResponse, "surveyId" | "staffId" | "weekKey" | "questionIndex">>;
  summaries: Array<Pick<CompetencySummary, "staffId" | "weekKey">>;
}): Map<string, PriorParticipationInfo> {
  const { currentWeekKey, surveys, responses, summaries } = params;
  const previousWeekKey = getPreviousWeekKey(currentWeekKey);
  const completedWeeksByStaff = new Map<string, Set<string>>();
  const inProgressWeeksByStaff = new Map<string, Set<string>>();
  const surveyWeekById = new Map<string, { staffId: string; weekKey: string }>();

  const isRealStaff = (staffId?: string) =>
    Boolean(staffId && !staffId.startsWith("__"));

  const addWeek = (
    target: Map<string, Set<string>>,
    staffId: string,
    wk: string,
  ) => {
    let set = target.get(staffId);
    if (!set) {
      set = new Set<string>();
      target.set(staffId, set);
    }
    set.add(wk);
  };

  for (const s of surveys) {
    if (!isRealStaff(s.staffId)) continue;
    surveyWeekById.set(s.id, { staffId: s.staffId, weekKey: s.weekKey });
    if (s.weekKey >= currentWeekKey) continue;
    if (s.status === "completed") {
      addWeek(completedWeeksByStaff, s.staffId, s.weekKey);
    } else if (s.status === "in_progress") {
      addWeek(inProgressWeeksByStaff, s.staffId, s.weekKey);
    }
  }

  for (const sm of summaries) {
    if (!isRealStaff(sm.staffId)) continue;
    if (sm.weekKey >= currentWeekKey) continue;
    addWeek(completedWeeksByStaff, sm.staffId, sm.weekKey);
  }

  for (const r of responses) {
    const linkedSurvey = r.surveyId ? surveyWeekById.get(r.surveyId) : undefined;
    const staffId = r.staffId || linkedSurvey?.staffId || "";
    const wk = r.weekKey || linkedSurvey?.weekKey || "";
    if (!isRealStaff(staffId) || !wk || wk >= currentWeekKey) continue;
    addWeek(inProgressWeeksByStaff, staffId, wk);
  }

  const allStaffIds = new Set<string>([
    ...completedWeeksByStaff.keys(),
    ...inProgressWeeksByStaff.keys(),
  ]);

  const result = new Map<string, PriorParticipationInfo>();
  for (const staffId of allStaffIds) {
    const completedSet = completedWeeksByStaff.get(staffId) ?? new Set<string>();
    const rawInProgress = inProgressWeeksByStaff.get(staffId) ?? new Set<string>();
    const pureInProgress = new Set<string>(
      [...rawInProgress].filter((wk) => !completedSet.has(wk)),
    );
    const totalWeeks = completedSet.size + pureInProgress.size;
    const priorStatus: PriorParticipationStatus =
      completedSet.size > 0
        ? "completed"
        : pureInProgress.size > 0
          ? "in_progress"
          : "none";

    const participatedLastWeek = Boolean(
      previousWeekKey &&
        (completedSet.has(previousWeekKey) || pureInProgress.has(previousWeekKey)),
    );

    result.set(staffId, {
      hasParticipatedBefore: totalWeeks > 0,
      priorWeeksCount: totalWeeks,
      priorCompletedWeeksCount: completedSet.size,
      priorInProgressWeeksCount: pureInProgress.size,
      priorStatus,
      participatedLastWeek,
    });
  }

  return result;
}

interface WeeklyThemeAngle {
  tagline: string;
  progressBenefit: string;
  gentleNudge: string;
}

/**
 * [QWEN3] Bộ góc nhìn xoay vòng tự động theo từng tuần (không lặp cứng mẫu email hàng tuần,
 * không cần chỉnh sửa thủ công mỗi tuần).
 */
const WEEKLY_THEME_ANGLES: WeeklyThemeAngle[] = [
  {
    tagline: "Khởi động nhẹ nhàng góc nhìn nghề nghiệp",
    progressBenefit:
      "mỗi lựa chọn đều phản chiếu kinh nghiệm thực tế tại phòng khám để chính bạn tự nhìn lại bản thân một cách khách quan",
    gentleNudge:
      "chỉ cần vài phút rảnh cuối tuần, không cần ôn bài hay chuẩn bị trước",
  },
  {
    tagline: "Nối nhịp đều đặn — Thấy rõ đường tiến triển đầu tiên",
    progressBenefit:
      "khi có từ 2 tuần trở lên, biểu đồ năng lực cá nhân bắt đầu hiện rõ những điểm mạnh nổi bật và sự chuyển biến qua từng tuần",
    gentleNudge:
      "duy trì một nhịp nhỏ đều đặn mỗi cuối tuần luôn nhẹ nhàng và hiệu quả hơn bất kỳ đợt kiểm tra nặng nề nào",
  },
  {
    tagline: "Mở rộng góc nhìn từ tình huống ngoại trú đời thực",
    progressBenefit:
      "các tình huống mới mỗi tuần giúp bạn đối chiếu cách xử trí quen thuộc với nhiều góc tiếp cận lâm sàng – giao tiếp thực tế hơn",
    gentleNudge:
      "bạn có thể chọn làm đúng những tình huống mình thấy hứng thú và bỏ qua bất kỳ câu nào chưa muốn trả lời",
  },
  {
    tagline: "Nhìn lại chặng đường trưởng thành sau từng cột mốc tuần",
    progressBenefit:
      "sự tích lũy đều đặn từng tuần tạo thành bức tranh tiến bộ rất rõ nét của riêng bạn mà không ai khác can thiệp",
    gentleNudge:
      "mỗi tuần dành ít phút tự soi chiếu là một khoản đầu tư nhẹ nhàng cho sự tự tin nghề nghiệp của chính mình",
  },
  {
    tagline: "Củng cố sự vững vàng trong phối hợp & chăm sóc người bệnh",
    progressBenefit:
      "từng đợt khảo sát ngắn giúp bạn nhận ra những thói quen chuyên môn tinh tế đang ngày càng sắc bén hơn theo thời gian",
    gentleNudge:
      "không áp lực điểm số, không so sánh ai với ai — chỉ là không gian riêng để bạn lắng nghe kinh nghiệm của chính mình",
  },
  {
    tagline: "Giữ nhịp phát triển bền vững cho hành trình điều dưỡng",
    progressBenefit:
      "càng tham gia đều đặn hàng tuần, đường cong tiến triển năng lực cá nhân càng chân thực và hữu ích cho định hướng lâu dài của bạn",
    gentleNudge:
      "mở trên điện thoại lúc nào tiện nhất trong hai ngày cuối tuần, chạm đâu lưu đó rất gọn gàng",
  },
];

function getWeeklyThemeAngle(programWeekNumber: number): WeeklyThemeAngle {
  const safeWeek = Math.max(1, Math.floor(programWeekNumber || 1));
  const idx = (safeWeek - 1) % WEEKLY_THEME_ANGLES.length;
  return WEEKLY_THEME_ANGLES[idx];
}

/**
 * [QWEN3] Tự động sinh tiêu đề, lời mở đầu, thông điệp thuyết phục và nút CTA thay đổi linh hoạt
 * theo: (1) số thứ tự tuần chương trình, (2) tình trạng sẵn sàng tham gia (accepted/pending/declined),
 * và (3) số tuần đã tham gia thực tế (0, 1, 2–3, 4+ tuần & vừa tham gia tuần trước hay gián đoạn).
 * Hoàn toàn tự động cho mọi tuần kế tiếp — không cần sửa tay hàng tuần.
 */
export function buildDynamicWeeklyInviteCopy(params: {
  weekKey: string;
  programWeekNumber: number;
  consentGroup: SurveyConsentGroup;
  hasParticipatedBefore?: boolean;
  priorWeeksCount?: number;
  priorStatus?: PriorParticipationStatus;
  participatedLastWeek?: boolean;
  isTest?: boolean;
}): DynamicWeeklyInviteCopy {
  const {
    weekKey,
    programWeekNumber,
    consentGroup,
    priorStatus = "none",
    participatedLastWeek = false,
    isTest = false,
  } = params;

  const weekNum = Math.max(1, Math.floor(programWeekNumber || 1));
  const priorCount = Math.max(
    0,
    Math.floor(params.priorWeeksCount ?? (params.hasParticipatedBefore ? 1 : 0)),
  );
  const hasPrior = Boolean(params.hasParticipatedBefore) || priorCount > 0;
  const isFirstWeek = weekNum <= 1;
  const prefix = isTest ? "[THỬ NGHIỆM] " : "";
  const theme = getWeeklyThemeAngle(weekNum);
  const weekBadge = isFirstWeek
    ? `Tuần 1 (Mở đầu) • ${weekKey}`
    : `Tuần ${weekNum} • ${weekKey}`;

  if (consentGroup === "accepted") {
    // 1A. Tuần mở đầu
    if (isFirstWeek) {
      return {
        subject: `${prefix}[NurseFlow] Tuần 1: Bắt đầu hành trình theo dõi phát triển năng lực bản thân (${weekKey})`,
        eyebrow: "NurseFlow • Lộ Trình Phát Triển Năng Lực Điều Dưỡng",
        headerTitle: "Cảm Ơn Bạn Đã Sẵn Sàng Đồng Hành",
        badgeText: weekBadge,
        introHtml:
          `Xin gửi lời <strong>cảm ơn chân thành</strong> vì bạn đã tin tưởng và sẵn sàng tham gia dự án phát triển năng lực điều dưỡng. Sự đồng hành của bạn chính là <strong>nguồn động lực to lớn</strong> để hành trình này mang lại giá trị thiết thực cho mỗi điều dưỡng.`,
        bodyHtml:
          `Đây <strong>không phải là một bài thi</strong>, mà là một cuộc khảo sát nhẹ nhàng hàng tuần để chính bạn quan sát <strong>tiến trình phát triển năng lực của bản thân</strong> qua thời gian — ${theme.progressBenefit}. ${theme.gentleNudge.charAt(0).toUpperCase() + theme.gentleNudge.slice(1)}.`,
        highlightTitle: "Trải nghiệm nhẹ nhàng & bảo mật tuyệt đối:",
        highlights: [
          "<strong>Không phải bài thi, không áp lực:</strong> Không chấm điểm đúng/sai; bạn thoải mái chọn câu phù hợp và có thể bỏ qua bất kỳ câu nào chưa muốn trả lời.",
          "<strong>Theo dõi tiến trình bản thân hàng tuần:</strong> Tham gia đều đặn giúp chính bạn nhìn rõ sự trưởng thành năng lực của riêng mình.",
          "<strong>Tuyệt đối không lộ thông tin cá nhân:</strong> Dữ liệu cá nhân được bảo mật kín đáo, báo cáo tập thể ẩn danh 100%.",
          "<strong>Vào thẳng không cần đăng nhập:</strong> Liên kết bên dưới đã mã hóa riêng cho bạn, lưu tự động từng chạm trên điện thoại.",
        ],
        ctaText: "Bắt Đầu Khảo Sát Tuần 1 →",
        footerHint:
          "Liên kết cá nhân hóa đã mã hóa (không cần đăng nhập) • Mở cổng 07:00 Thứ 7 – 23:59 Chủ nhật.",
        themeColor: "teal",
      };
    }

    // 1B. Đã sẵn sàng nhưng chưa tham gia tuần nào (0 tuần)
    if (!hasPrior) {
      return {
        subject: `${prefix}[NurseFlow] Tuần ${weekNum}: ${theme.tagline} — Bắt đầu nhẹ nhàng bất cứ lúc nào (${weekKey})`,
        eyebrow: "NurseFlow • Hành Trình Phát Triển Năng Lực Hàng Tuần",
        headerTitle: `Bắt Đầu Nhịp Phát Triển Bản Thân Từ Tuần ${weekNum}`,
        badgeText: `${weekBadge} • ${theme.tagline}`,
        introHtml:
          `Cảm ơn bạn đã sẵn sàng đăng ký đồng hành cùng dự án. Có thể các tuần trước bạn bận công việc hoặc gia đình nên chưa kịp mở khảo sát — <strong>không hề muộn chút nào nhé, bắt đầu từ Tuần ${weekNum} vẫn rất trọn vẹn và thoải mái!</strong>`,
        bodyHtml:
          `Xin nhắc lại thật nhẹ nhàng: đây <strong>không phải là một bài thi</strong>, mà là một cuộc khảo sát định kỳ giúp chính bạn theo dõi <strong>tiến trình phát triển năng lực của bản thân</strong> khi tham gia đều đặn hàng tuần (${theme.progressBenefit}). ${theme.gentleNudge.charAt(0).toUpperCase() + theme.gentleNudge.slice(1)}.`,
        highlightTitle: "Thoải mái bắt đầu • Không áp lực • Kín đáo tuyệt đối:",
        highlights: [
          "<strong>Không phải bài thi:</strong> Không chấm điểm đúng/sai, không xếp hạng; làm vài câu mình thích hoặc bỏ qua câu chưa muốn trả lời đều được.",
          "<strong>Thấy rõ sự tiến bộ qua từng tuần:</strong> Chỉ cần bắt đầu từ tuần này để tạo mốc đầu tiên cho biểu đồ năng lực riêng của bạn.",
          "<strong>Không lộ thông tin cá nhân:</strong> Mọi lựa chọn của bạn được bảo mật riêng tư, báo cáo tập thể ẩn danh hoàn toàn 100%.",
          "<strong>Vào thẳng trên điện thoại:</strong> Liên kết cá nhân đã mã hóa sẵn, không cần đăng nhập tài khoản.",
        ],
        ctaText: `Mở Khảo Sát Tuần ${weekNum} Ngay →`,
        footerHint:
          "Liên kết cá nhân hóa đã mã hóa (không cần đăng nhập) • Mở cổng 07:00 Thứ 7 – 23:59 Chủ nhật.",
        themeColor: "teal",
      };
    }

    // 1C. Đã sẵn sàng & đã tham gia >= 1 tuần (thích ứng theo số tuần: 1, 2–3, 4+ & có gián đoạn hay không)
    const milestoneText =
      priorCount >= 4
        ? `Thật trân quý khi bạn đã duy trì đều đặn qua <strong>${priorCount} tuần</strong> — một cột mốc bền bỉ rất đáng tự hào!`
        : priorCount >= 2
          ? `Cảm ơn bạn đã duy trì tham gia qua <strong>${priorCount} tuần</strong>! Sự đều đặn này đang giúp bức tranh năng lực cá nhân của bạn hiện rõ từng tuần một.`
          : priorStatus === "in_progress"
            ? `Cảm ơn bạn đã dành thời gian ghé mở và trả lời một phần khảo sát ở đợt đầu — <strong>chỉ cần bắt đầu như vậy đã là bước khởi động rất đáng quý rồi</strong>.`
            : `Cảm ơn bạn đã đồng hành và hoàn thành <strong>đợt khảo sát đầu tiên</strong>. Bạn đã có mốc xuất phát cho riêng mình!`;

    const returnNote =
      !participatedLastWeek && weekNum >= 3
        ? ` Tuần vừa rồi có thể bạn hơi bận nên tạm nghỉ một nhịp — hoàn toàn không sao cả, tuần này quay lại tiếp nối thật nhẹ nhàng nhé.`
        : "";

    const headerTitle =
      priorCount >= 4
        ? `Tuần ${weekNum}: Duy Trì Phong Độ Sau ${priorCount} Tuần Đồng Hành`
        : priorCount >= 2
          ? `Tuần ${weekNum}: Tiếp Nối Nhịp Phát Triển (${priorCount} Tuần Đã Tham Gia)`
          : `Tuần ${weekNum}: Tiếp Nối Nhịp Phát Triển Năng Lực Của Bạn`;

    const subject =
      priorCount >= 4
        ? `${prefix}[NurseFlow] Tuần ${weekNum} (${priorCount} tuần đồng hành): ${theme.tagline} (${weekKey})`
        : `${prefix}[NurseFlow] Tuần ${weekNum}: Tiếp nối hành trình phát triển năng lực — ${theme.tagline} (${weekKey})`;

    return {
      subject,
      eyebrow: `NurseFlow • Đã Đồng Hành ${priorCount} Tuần`,
      headerTitle,
      badgeText: `${weekBadge} • ${theme.tagline}`,
      introHtml: `${milestoneText}${returnNote}`,
      bodyHtml:
        `Mời bạn tiếp tục <strong>đợt khảo sát Tuần ${weekNum}</strong>. Đây <strong>không phải là một bài thi</strong>, mà là không gian tự soi chiếu chuyên môn hàng tuần giúp chính bạn nhìn thấy <strong>tiến trình phát triển năng lực của bản thân</strong> — ${theme.progressBenefit}.`,
      highlightTitle: "Nhẹ nhàng • Kín đáo • Vì sự trưởng thành của riêng bạn:",
      highlights: [
        "<strong>Không phải bài thi, không gây áp lực:</strong> Không chấm điểm đúng/sai; bạn thoải mái chọn câu phù hợp và có thể bỏ qua bất kỳ câu nào chưa muốn trả lời.",
        `<strong>Thấy rõ tiến trình qua từng tuần:</strong> Bạn đã tích lũy <strong>${priorCount} tuần</strong> — thêm Tuần ${weekNum} giúp biểu đồ năng lực cá nhân phản ánh sát hơn sự trưởng thành của bạn.`,
        "<strong>Tuyệt đối không lộ thông tin cá nhân:</strong> Dữ liệu cá nhân được bảo mật kín đáo, báo cáo tập thể ẩn danh 100%, không dùng để so sánh hay phê bình.",
        "<strong>Vào thẳng không cần đăng nhập:</strong> Liên kết cá nhân đã mã hóa sẵn, chạm đâu lưu đó ngay trên điện thoại.",
      ],
      ctaText: `Tiếp Tục Khảo Sát Tuần ${weekNum} →`,
      footerHint:
        "Liên kết cá nhân hóa đã mã hóa (không cần đăng nhập) • Mở cổng 07:00 Thứ 7 – 23:59 Chủ nhật.",
      themeColor: "teal",
    };
  }

  if (consentGroup === "pending") {
    // 2A. Chưa đăng ký chính thức nhưng đã từng mở thử >= 1 tuần
    if (hasPrior) {
      const priorLabel = priorCount === 1 ? "1 tuần trước" : `${priorCount} tuần qua`;
      return {
        subject: `${prefix}[NurseFlow] Tuần ${weekNum}: Mời bạn tiếp tục trải nghiệm theo dõi năng lực bản thân (${weekKey})`,
        eyebrow: `NurseFlow • Đã Trải Nghiệm ${priorCount} Tuần`,
        headerTitle: `Cảm Ơn Bạn Đã Ghé Thử — Mời Tiếp Tục Tuần ${weekNum}`,
        badgeText: `${weekBadge} • Không phải bài thi`,
        introHtml:
          `Cảm ơn bạn dù chưa chính thức đăng ký nhưng đã dành thời gian ghé trải nghiệm khảo sát ở <strong>${priorLabel}</strong>. Hy vọng bạn đã cảm nhận được sự nhẹ nhàng và gần gũi của các tình huống thực tế tại phòng khám!`,
        bodyHtml:
          `Mời bạn tiếp tục mở thử <strong>đợt khảo sát Tuần ${weekNum}</strong> (${theme.tagline.toLowerCase()}). Đây <strong>không phải là một bài thi</strong> mà là cách nhẹ nhàng để bạn tự nhìn thấy <strong>tiến trình phát triển năng lực của bản thân</strong> khi tham gia đều đặn hàng tuần — <strong>không gây áp lực, không lộ thông tin cá nhân</strong>, và bạn hoàn toàn chủ động quyết định đồng hành khi nào thấy thật sự phù hợp.`,
        highlightTitle: "Cam kết nhẹ nhàng & tôn trọng quyền riêng tư:",
        highlights: [
          "<strong>Không phải bài thi, không áp lực hoàn thành:</strong> Thích câu nào chọn câu đó, bỏ qua câu nào cũng được, dừng lúc nào tùy bạn.",
          "<strong>Nhìn rõ tiến trình bản thân:</strong> Tham gia đều đặn hàng tuần giúp chính bạn tự theo dõi sự trưởng thành nghề nghiệp của mình.",
          "<strong>Tuyệt đối không lộ thông tin cá nhân:</strong> Dữ liệu được bảo mật kín đáo, báo cáo tập thể ẩn danh 100%.",
          "<strong>Mở trực tiếp trên điện thoại:</strong> Liên kết bên dưới đã mã hóa riêng cho bạn, không cần đăng nhập tài khoản.",
        ],
        ctaText: `Tiếp Tục Trải Nghiệm Tuần ${weekNum} →`,
        footerHint:
          "Liên kết cá nhân hóa đã mã hóa (không cần đăng nhập) • Mở cổng 07:00 Thứ 7 – 23:59 Chủ nhật.",
        themeColor: "sky",
      };
    }

    // 2B. Chưa đăng ký & chưa thử tuần nào (0 tuần) — nội dung thay đổi theo tuần để thuyết phục tự nhiên
    return {
      subject: isFirstWeek
        ? `${prefix}[NurseFlow] Tuần 1: Mời bạn trải nghiệm lộ trình phát triển năng lực — Không áp lực (${weekKey})`
        : `${prefix}[NurseFlow] Tuần ${weekNum}: ${theme.tagline} — Mời bạn ghé trải nghiệm không áp lực (${weekKey})`,
      eyebrow: "NurseFlow • Lời Mời Trải Nghiệm Tự Do, Không Áp Lực",
      headerTitle: isFirstWeek
        ? "Thử Trải Nghiệm Ngày Đầu Lộ Trình Phát Triển"
        : `Mời Bạn Trải Nghiệm Nhẹ Nhàng Khảo Sát Tuần ${weekNum}`,
      badgeText: `${weekBadge} • Không phải bài thi`,
      introHtml: isFirstWeek
        ? `Cảm ơn bạn đã dành chút thời gian đọc thư này. Xin gửi lời mời nhẹ nhàng đến bạn cùng trải nghiệm chương trình phát triển năng lực điều dưỡng.`
        : `Cảm ơn bạn đã dành chút thời gian đọc thư này. Chương trình phát triển năng lực điều dưỡng đã bước sang <strong>Tuần ${weekNum}</strong>, và cánh cửa luôn rộng mở bất cứ lúc nào bạn muốn ghé thử.`,
      bodyHtml:
        `Có thể bạn vẫn còn cân nhắc vì lo ngại mất thời gian hay sợ bị kiểm tra, đánh giá. Thực tế, đây <strong>hoàn toàn không phải bài thi</strong> mà là một cuộc khảo sát định kỳ giúp chính bạn quan sát <strong>tiến trình phát triển năng lực của bản thân</strong> khi tham gia đều đặn hàng tuần (${theme.progressBenefit}) — <strong>không gây áp lực, tuyệt đối không lộ thông tin cá nhân</strong>. ${theme.gentleNudge.charAt(0).toUpperCase() + theme.gentleNudge.slice(1)}.`,
      highlightTitle: "Cam kết nhẹ nhàng & tôn trọng quyền riêng tư:",
      highlights: [
        "<strong>Không phải bài thi, không áp lực hoàn thành:</strong> Bạn có thể trả lời vài câu mình thích hoặc bỏ qua bất kỳ câu nào, dừng lúc nào tùy ý.",
        "<strong>Theo dõi tiến trình phát triển bản thân:</strong> Tham gia đều đặn hàng tuần giúp chính bạn nhìn rõ sự trưởng thành nghề nghiệp của mình.",
        "<strong>Không lộ thông tin cá nhân:</strong> Dữ liệu được bảo mật kín đáo, báo cáo tập thể ẩn danh 100%, không dùng để phê bình hay so sánh.",
        "<strong>Mở trực tiếp trên điện thoại:</strong> Liên kết bên dưới đã mã hóa riêng cho bạn, không cần đăng nhập tài khoản.",
      ],
      ctaText: isFirstWeek
        ? "Thử Trải Nghiệm Tuần 1 →"
        : `Trải Nghiệm Nhẹ Nhàng Tuần ${weekNum} →`,
      footerHint:
        "Liên kết cá nhân hóa đã mã hóa (không cần đăng nhập) • Mở cổng 07:00 Thứ 7 – 23:59 Chủ nhật.",
      themeColor: "sky",
    };
  }

  // Mẫu 3: declined (Không đồng ý / Chưa sẵn sàng) — chế độ trải nghiệm an toàn (trial), KHÔNG ghi nhận dữ liệu dự án
  const declinedSubject = isFirstWeek
    ? `${prefix}[NurseFlow] Tuần 1: Cảm ơn & không gian trải nghiệm an toàn — Không ghi nhận dữ liệu (${weekKey})`
    : `${prefix}[NurseFlow] Tuần ${weekNum}: Không gian trải nghiệm an toàn — Không áp lực, không ghi nhận dữ liệu (${weekKey})`;

  const declinedBody = hasPrior
    ? `Chương trình đã bước sang <strong>Tuần ${weekNum}</strong> (${theme.tagline.toLowerCase()}). Nếu bạn muốn tiếp tục xem thử các tình huống tuần mới ở chế độ trải nghiệm an toàn để tự kiểm chứng giá trị theo dõi năng lực cá nhân, liên kết riêng vẫn luôn mở sẵn cho bạn.`
    : `Chương trình đã bước sang <strong>Tuần ${weekNum}</strong> (${theme.tagline.toLowerCase()}). Xin nhấn mạnh rằng đây <strong>không phải bài thi</strong> mà chỉ là không gian giúp mỗi điều dưỡng tự quan sát tiến trình phát triển năng lực của bản thân khi tham gia đều đặn hàng tuần — <strong>không áp lực, không lộ thông tin cá nhân</strong>. Nếu lúc nào rảnh và muốn tự mình kiểm chứng, bạn có thể mở thử liên kết trải nghiệm bên dưới.`;

  return {
    subject: declinedSubject,
    eyebrow: "NurseFlow • Không Gian Trải Nghiệm An Toàn",
    headerTitle: "Trân Trọng Quyết Định Của Bạn",
    badgeText: `${weekBadge} • Chế độ trải nghiệm (Không ghi nhận dữ liệu)`,
    introHtml:
      `Trước hết, xin gửi lời <strong>cảm ơn sâu sắc</strong> vì bạn đã thẳng thắn phản hồi. Dự án hoàn toàn tôn trọng lựa chọn của bạn và <strong>tuyệt đối không có bất kỳ sự trách móc hay áp lực nào</strong>.`,
    bodyHtml: `${declinedBody}`,
    highlightTitle: "Cam kết bảo mật tuyệt đối cho chế độ trải nghiệm:",
    highlights: [
      "<strong>KHÔNG ghi nhận dữ liệu &amp; KHÔNG lộ thông tin cá nhân:</strong> Mọi thao tác trong chế độ trải nghiệm này sẽ không được lưu vào hệ thống đánh giá dự án cho đến khi nào chính bạn thấy thật sự yên tâm, thay đổi ý định và chủ động chọn tham gia.",
      "<strong>Không phải bài thi, không gây áp lực:</strong> Không chấm điểm, không đánh giá, bạn có thể xem thử vài câu rồi dừng lại bất cứ lúc nào.",
      "<strong>Không cần đăng nhập:</strong> Liên kết trải nghiệm riêng bên dưới mở trực tiếp trên điện thoại, hoàn toàn tự nguyện.",
    ],
    ctaText: `Trải Nghiệm Tuần ${weekNum} (Không Ghi Nhận Dữ Liệu) →`,
    footerHint:
      "Liên kết trải nghiệm riêng đã mã hóa (không cần đăng nhập) • Hoàn toàn tự nguyện.",
    themeColor: "slate",
  };
}

/**
 * [QWEN3] Thống kê chi tiết danh sách gửi email mời khảo sát theo 2 chiều:
 * (3 nhóm đồng thuận) x (đã tham gia đợt trước hay chưa).
 */
export function buildInviteBreakdown(
  recipients: Array<{
    consentGroup: SurveyConsentGroup;
    hasParticipatedBefore?: boolean;
  }>,
): WeekendSurveyInviteBreakdown {
  let acceptedReturning = 0;
  let acceptedNew = 0;
  let pendingReturning = 0;
  let pendingNew = 0;
  let declinedReturning = 0;
  let declinedNew = 0;

  for (const r of recipients) {
    const returning = Boolean(r.hasParticipatedBefore);
    if (r.consentGroup === "accepted") {
      if (returning) acceptedReturning += 1;
      else acceptedNew += 1;
    } else if (r.consentGroup === "pending") {
      if (returning) pendingReturning += 1;
      else pendingNew += 1;
    } else {
      if (returning) declinedReturning += 1;
      else declinedNew += 1;
    }
  }

  const accepted = acceptedReturning + acceptedNew;
  const pending = pendingReturning + pendingNew;
  const declined = declinedReturning + declinedNew;
  const returningTotal = acceptedReturning + pendingReturning + declinedReturning;
  const notYetParticipatedTotal = acceptedNew + pendingNew + declinedNew;

  return {
    accepted,
    pending,
    declined,
    acceptedReturning,
    acceptedNew,
    pendingReturning,
    pendingNew,
    declinedReturning,
    declinedNew,
    returningTotal,
    notYetParticipatedTotal,
  };
}
