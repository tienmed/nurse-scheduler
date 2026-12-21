import type { LeaveRecord, LeaveShift, LeaveReason, StaffMember } from "./types";

export const LEAVE_QUOTA_LIMIT = 2; // Định mức nghỉ phép thông thường: tối đa 2 người/buổi
export const STUDY_QUOTA_LIMIT = 3; // Định mức đi học: tối đa 3 người/buổi
export const ADVANCE_LEAVE_LOCK_DAYS = 7; // [QWEN3] Ngưỡng ngày đăng ký trước (>= 7 ngày) khóa đơn nghỉ phép vượt định mức

/**
 * [QWEN3] Lấy chuỗi ngày hiện tại (YYYY-MM-DD) theo chuẩn múi giờ Việt Nam (Asia/Ho_Chi_Minh),
 * độc lập với múi giờ hệ điều hành / trình duyệt.
 */
export function getVietnamTodayDateString(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/**
 * [QWEN3] Tính số ngày đăng ký trước giữa ngày nghỉ (slotDate) và ngày hiện tại (referenceDate)
 * theo đơn vị ngày lịch (YYYY-MM-DD).
 */
export function getDaysInAdvance(
  slotDate: string,
  referenceDate: string = getVietnamTodayDateString(),
): number {
  const parseYmdUtc = (ymd: string): number | null => {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec((ymd || "").trim());
    if (!match) return null;
    return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  };

  const slotMs = parseYmdUtc(slotDate);
  const refMs = parseYmdUtc(referenceDate);
  if (slotMs === null || refMs === null) return 0;

  return Math.round((slotMs - refMs) / 86_400_000);
}

/**
 * [QWEN3] Danh sách email của các nhân sự đặc thù được miễn tính vào cơ số giới hạn nghỉ phép
 * (BS. Trịnh Trung Tiến - Ban Giám đốc phụ trách phòng khám)
 */
export const EXEMPT_QUOTA_EMAILS = [
  "tienmed@gmail.com",
  "bstien@pnt.edu.vn",
];

/**
 * [QWEN3] Kiểm tra một nhân sự có được miễn cơ số tính toán giới hạn nghỉ phép hay không.
 * Các trường hợp được miễn:
 * 1. BS. Trịnh Trung Tiến (theo tên hoặc email)
 * 2. Nhân sự có mã chức danh Bác sĩ (code === "BS") hoặc Ban Giám đốc (role/notes)
 * 3. Ghi chú có tag [MIEN_QUOTA] hoặc [EXEMPT_QUOTA]
 */
export function isQuotaExemptStaff(staff?: StaffMember | null, staffId?: string, allStaff: StaffMember[] = []): boolean {
  const target = staff || allStaff.find((s) => s.id === staffId);
  if (!target) return false;

  const email = (target.email || "").trim().toLowerCase();
  if (EXEMPT_QUOTA_EMAILS.some((e) => e.toLowerCase() === email)) {
    return true;
  }

  const code = (target.code || "").trim().toUpperCase();
  if (code === "BS") {
    return true;
  }

  const name = (target.name || "").trim().toLowerCase();
  const normalizedName = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");

  if (normalizedName.includes("trinh trung tien") || normalizedName.includes("tienmed")) {
    return true;
  }

  const notes = (target.notes || "").toUpperCase();
  if (notes.includes("[MIEN_QUOTA]") || notes.includes("[EXEMPT_QUOTA]") || notes.includes("[BAN GIÁM ĐỐC]")) {
    return true;
  }

  return false;
}

export interface SlotEvaluationResult {
  status: "approved" | "pending";
  isAutoApproved: boolean;
  isAutoApprovedLeave: boolean;
  isAutoApprovedStudy: boolean;
  isQuotaExceeded: boolean;
  daysInAdvance: number;
  isBlockedByAdvanceQuota: boolean;
  morningCount: number;
  afternoonCount: number;
  relevantCount: number;
  quotaLimit: number;
  existingStaffNames: string[];
}

/**
 * Đánh giá định mức ca nghỉ và quyết định phê duyệt tự động.
 * Quy tắc cốt lõi:
 * - Nghỉ phép ("phep"): Nếu là người đầu tiên hoặc người thứ 2 của buổi (morningCount hoặc afternoonCount < 2),
 *   hệ thống TỰ ĐỘNG DUYỆT NGAY (status = "approved").
 * - Nếu buổi đó đã có từ 2 người trở lên (người mới là người thứ 3 trở đi):
 *   + Nếu đăng ký trước >= 7 ngày (daysInAdvance >= ADVANCE_LEAVE_LOCK_DAYS): KHÓA ĐĂNG KÝ (isBlockedByAdvanceQuota = true)
 *     do không thuộc diện việc khẩn để gửi duyệt.
 *   + Nếu đăng ký trong vòng < 7 ngày: chuyển sang "pending" (yêu cầu giải trình cấp thiết).
 * - Ca đi học ("dihoc"): Áp dụng định mức tối đa 3 người/buổi (buổi < 3 người tự động duyệt).
 * - Ca do Quản trị viên đăng ký hộ: Luôn được duyệt chính thức ngay lập tức.
 * - Ca bị từ chối ("rejected") hoặc ca của chính nhân sự mục tiêu không được tính vào định mức.
 * - Ca đi học không làm ảnh hưởng (không chiếm) định mức 2 người của ca nghỉ phép thông thường.
 */
export function evaluateSlotQuota(params: {
  slot: { date: string; shift: LeaveShift; reason: LeaveReason };
  existingLeaves: LeaveRecord[];
  targetStaffId: string;
  allStaff?: StaffMember[];
  isRegisteredByAdmin?: boolean;
  referenceDate?: string;
}): SlotEvaluationResult {
  const {
    slot,
    existingLeaves,
    targetStaffId,
    allStaff = [],
    isRegisteredByAdmin = false,
    referenceDate = getVietnamTodayDateString(),
  } = params;

  const daysInAdvance = getDaysInAdvance(slot.date, referenceDate);

  // [QWEN3] Kiểm tra nếu nhân sự mục tiêu là người được miễn cơ số (BS. Trịnh Trung Tiến / Bác sĩ):
  // Luôn tự động duyệt chính thức, không bao giờ bị tính vượt định mức hay chặn đăng ký.
  const targetStaff = allStaff.find((s) => s.id === targetStaffId);
  const isTargetExempt = isQuotaExemptStaff(targetStaff, targetStaffId, allStaff);

  if (isRegisteredByAdmin || isTargetExempt) {
    return {
      status: "approved",
      isAutoApproved: isTargetExempt,
      isAutoApprovedLeave: isTargetExempt && slot.reason !== "dihoc",
      isAutoApprovedStudy: isTargetExempt && slot.reason === "dihoc",
      isQuotaExceeded: false,
      daysInAdvance,
      isBlockedByAdvanceQuota: false,
      morningCount: 0,
      afternoonCount: 0,
      relevantCount: 0,
      quotaLimit: slot.reason === "dihoc" || slot.reason === "om" ? 0 : LEAVE_QUOTA_LIMIT,
      existingStaffNames: [],
    };
  }

  // [QWEN3] Đi học được xét riêng: hoàn toàn không tính quota cả khi đăng ký lẫn quota ngày
  if (slot.reason === "dihoc") {
    return {
      status: "approved",
      isAutoApproved: true,
      isAutoApprovedLeave: false,
      isAutoApprovedStudy: true,
      isQuotaExceeded: false,
      daysInAdvance,
      isBlockedByAdvanceQuota: false,
      morningCount: 0,
      afternoonCount: 0,
      relevantCount: 0,
      quotaLimit: 0,
      existingStaffNames: [],
    };
  }

  // [QWEN3] Nghỉ ốm: không ràng buộc quota khi đăng ký, nhưng bắt buộc gửi Quản lý duyệt (pending)
  // Lưu ý: khi tính nhân sự nghỉ trong ngày cho các đơn "phep" khác, các ca "om" vẫn được tính vào quota ngày.
  if (slot.reason === "om") {
    return {
      status: "pending",
      isAutoApproved: false,
      isAutoApprovedLeave: false,
      isAutoApprovedStudy: false,
      isQuotaExceeded: false,
      daysInAdvance,
      isBlockedByAdvanceQuota: false,
      morningCount: 0,
      afternoonCount: 0,
      relevantCount: 0,
      quotaLimit: 0,
      existingStaffNames: [],
    };
  }

  const isStudy = false;
  const quotaLimit = LEAVE_QUOTA_LIMIT;

  // Lọc các bản ghi nghỉ của nhân sự khác trong cùng ngày (loại bỏ rejected, chính staff, và nhân sự được miễn quota như BS. Tiến)
  // [QWEN3] Với ca nghỉ phép: loại trừ hoàn toàn ca đi học ("dihoc"), nhưng VẪN TÍNH ca nghỉ ốm ("om") vào nhân sự nghỉ trong ngày
  const sameDayLeaves = existingLeaves.filter((l) => {
    if (l.date !== slot.date) return false;
    if (l.staffId === targetStaffId) return false;
    if (l.status === "rejected") return false;
    if (l.reason === "dihoc") return false;
    // [QWEN3] Không tính ca nghỉ của BS. Trịnh Trung Tiến / Bác sĩ vào cơ số giới hạn
    if (isQuotaExemptStaff(undefined, l.staffId, allStaff)) return false;
    return true;
  });

  let morningCount = 0;
  let afternoonCount = 0;
  const morningStaffNames: string[] = [];
  const afternoonStaffNames: string[] = [];

  for (const l of sameDayLeaves) {
    const person = allStaff.find((s) => s.id === l.staffId);
    const staffName = person?.name || l.staffId;

    if (l.shift === "full-day") {
      morningCount++;
      afternoonCount++;
      if (!morningStaffNames.includes(staffName)) morningStaffNames.push(staffName);
      if (!afternoonStaffNames.includes(staffName)) afternoonStaffNames.push(staffName);
    } else if (l.shift === "morning") {
      morningCount++;
      if (!morningStaffNames.includes(staffName)) morningStaffNames.push(staffName);
    } else if (l.shift === "afternoon") {
      afternoonCount++;
      if (!afternoonStaffNames.includes(staffName)) afternoonStaffNames.push(staffName);
    }
  }

  let isQuotaExceeded = false;
  let relevantCount = 0;
  let existingStaffNames: string[] = [];

  if (slot.shift === "morning") {
    relevantCount = morningCount;
    isQuotaExceeded = morningCount >= quotaLimit;
    existingStaffNames = morningStaffNames;
  } else if (slot.shift === "afternoon") {
    relevantCount = afternoonCount;
    isQuotaExceeded = afternoonCount >= quotaLimit;
    existingStaffNames = afternoonStaffNames;
  } else {
    // Ca cả ngày (full-day): Vượt định mức nếu một trong hai buổi đã đủ quota
    relevantCount = Math.max(morningCount, afternoonCount);
    isQuotaExceeded = morningCount >= quotaLimit || afternoonCount >= quotaLimit;
    // Hợp nhất danh sách nhân sự không trùng lặp
    existingStaffNames = Array.from(new Set([...morningStaffNames, ...afternoonStaffNames]));
  }

  const isBlockedByAdvanceQuota = !isStudy && isQuotaExceeded && daysInAdvance >= ADVANCE_LEAVE_LOCK_DAYS;
  const isAutoApproved = !isQuotaExceeded;
  const isAutoApprovedLeave = !isStudy && isAutoApproved;
  const isAutoApprovedStudy = isStudy && isAutoApproved;

  return {
    status: isAutoApproved ? "approved" : "pending",
    isAutoApproved,
    isAutoApprovedLeave,
    isAutoApprovedStudy,
    isQuotaExceeded,
    daysInAdvance,
    isBlockedByAdvanceQuota,
    morningCount,
    afternoonCount,
    relevantCount,
    quotaLimit,
    existingStaffNames,
  };
}

/**
 * [QWEN3] Kiểm tra một đơn nghỉ có được xem là Đã duyệt hiệu lực hay không.
 * Quy tắc:
 * 1. Đơn có status === "approved" hoặc không có status (mặc định cũ).
 * 2. Đơn ở trạng thái "pending" (Chờ duyệt) nhưng ngày nghỉ thuộc QUÁ KHỨ (date < hôm nay theo giờ VN):
 *    Xem như đã duyệt trên thực tế vì ca nghỉ đã diễn ra.
 */
export function isEffectiveApprovedLeave(leave: { date: string; status?: string; shift?: string }): boolean {
  if (leave.status === "rejected" || leave.status === "cancel_pending") return false;
  if (leave.status === "approved" || !leave.status) return true;
  if (leave.status === "pending") {
    const vnToday = getVietnamTodayDateString();
    return leave.date < vnToday;
  }
  return false;
}

export interface MemberLeaveDayGroup {
  date: string;
  displayLeaves: LeaveRecord[];
  rawLeavesForOverload: LeaveRecord[];
  uniqueStaffCount: number;
}

export const MEMBER_LEAVE_HORIZON_OPTIONS = [7, 14, 30, 60] as const;

/**
 * [QWEN3] Lọc và gom nhóm lịch nghỉ đã duyệt của các thành viên theo khoảng ngày tới (horizonDays)
 * hoặc theo một ngày cụ thể (selectedDate dạng YYYY-MM-DD).
 * - Khử trùng lặp theo khóa staffId|date|shift.
 * - Gom ca S (morning) + C (afternoon) cùng nhân sự trong cùng ngày thành 1 thẻ CN (full-day).
 */
export function filterAndGroupMemberLeaves(
  allLeaves: LeaveRecord[],
  options: {
    todayIso?: string;
    horizonDays?: number;
    selectedDate?: string;
  } = {},
): MemberLeaveDayGroup[] {
  const todayIso = options.todayIso || getVietnamTodayDateString();
  const horizonDays = options.horizonDays ?? 14;
  const selectedDate = (options.selectedDate || "").trim();
  const hasSelectedDate = /^\d{4}-\d{2}-\d{2}$/.test(selectedDate);

  const seenMemberLeaves = new Set<string>();
  const approvedLeaves = allLeaves
    .filter((l) => {
      if (!l.staffId || !l.date || !/^\d{4}-\d{2}-\d{2}$/.test(l.date)) return false;
      const isApproved = l.status === "approved" || !l.status;
      if (!isApproved) return false;

      if (hasSelectedDate) {
        if (l.date !== selectedDate) return false;
      } else {
        const diffDays = getDaysInAdvance(l.date, todayIso);
        if (diffDays < 0 || diffDays > horizonDays) return false;
      }

      const dedupeKey = `${l.staffId}|${l.date}|${l.shift}`;
      if (seenMemberLeaves.has(dedupeKey)) return false;
      seenMemberLeaves.add(dedupeKey);
      return true;
    })
    .sort((a, b) => a.date.localeCompare(b.date));

  const groupedByDate = new Map<string, LeaveRecord[]>();
  for (const leave of approvedLeaves) {
    const list = groupedByDate.get(leave.date) ?? [];
    list.push(leave);
    groupedByDate.set(leave.date, list);
  }

  const results: MemberLeaveDayGroup[] = [];
  groupedByDate.forEach((leaves, dateStr) => {
    const staffLeavesMap = new Map<string, LeaveRecord[]>();
    for (const l of leaves) {
      const existing = staffLeavesMap.get(l.staffId) ?? [];
      existing.push(l);
      staffLeavesMap.set(l.staffId, existing);
    }

    const displayLeaves: LeaveRecord[] = [];
    staffLeavesMap.forEach((staffLeaves) => {
      const hasMorning = staffLeaves.some((l) => l.shift === "morning");
      const hasAfternoon = staffLeaves.some((l) => l.shift === "afternoon");
      const fullDayRecord = staffLeaves.find((l) => l.shift === "full-day");

      if (fullDayRecord) {
        displayLeaves.push(fullDayRecord);
      } else if (hasMorning && hasAfternoon) {
        const primary = staffLeaves.find((l) => l.shift === "morning") || staffLeaves[0];
        displayLeaves.push({
          ...primary,
          id: `${primary.staffId}-${dateStr}-merged-cn`,
          shift: "full-day",
        });
      } else {
        staffLeaves.forEach((l) => displayLeaves.push(l));
      }
    });

    results.push({
      date: dateStr,
      displayLeaves,
      rawLeavesForOverload: leaves,
      uniqueStaffCount: staffLeavesMap.size,
    });
  });

  return results;
}

