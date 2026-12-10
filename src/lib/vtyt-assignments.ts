/**
 * [QWEN3] Bảng phân công phụ trách theo dõi VTYT, vật tư tiêu hao theo từng phòng chuyên khoa
 * (Phương án 2 – Bản hiệu chỉnh hoàn chỉnh: 23 phòng/khu vực ↔ 14 điều dưỡng lâm sàng)
 * kèm ánh xạ HIS (TM_PHONGBAN & TM_KHODUOC) và logic tính Cảnh báo sớm.
 */

export type VtytAlertType = "expired" | "near_expiry" | "low_stock";

export interface VtytAlertBadge {
  type: VtytAlertType;
  severity: "critical" | "warning";
  label: string;
  detail: string;
}

export interface VtytUsageDetail {
  /** Ngày nhập chuẩn Việt Nam dd/mm/yyyy */
  dateVn: string;
  /** Ngày ISO yyyy-MM-dd dùng để sắp xếp */
  dateIso: string;
  /** Mã Y tế (MAYTE) từ HIS hoặc "Xuất tủ trực" cho phiếu xuất dùng chung */
  mayte: string;
  /** Số lượng tiêu hao của lượt nhập */
  qty: number;
  /** Nguồn dữ liệu: thủ thuật gắn BN hay xuất tủ trực */
  source: "phauthuat" | "tutruc";
  /** Họ tên người nhập liệu trên HIS (TM_NHANVIEN.TENNHANVIEN) */
  enteredBy?: string;
  /** Tên dịch vụ kỹ thuật (nếu có) */
  serviceName?: string;
}

export interface VtytLotInfo {
  lotNo: string;
  /** Hạn dùng chuẩn dd/mm/yyyy (hoặc "Không rõ") */
  expiryVn: string;
  /** Hạn dùng ISO yyyy-MM-dd (nếu có) */
  expiryIso?: string;
  /** Số ngày còn lại tính đến thời điểm đồng bộ (âm = đã quá hạn) */
  daysLeft: number | null;
  qty: number;
}

export interface VtytMonthlyItem {
  duocId: number;
  code: string;
  name: string;
  unit: string;
  /** Số tồn đầu kỳ (đầu tháng) */
  tonDauKy: number;
  /** Số lượng lĩnh/nhập bổ sung vào tủ trực trong tháng */
  nhapBuThang: number;
  /** Tổng số lượng đã nhập sử dụng trong tháng */
  daNhapThang: number;
  /** Số tồn còn lại hiện tại (sau khi đã trừ nhập sử dụng) */
  tonCon: number;
  /** Số lượt nhập trong tháng */
  usageCount: number;
  /** Danh sách cảnh báo sớm (quá hạn / cận hạn / sắp hết) */
  alerts: VtytAlertBadge[];
  /** Các lô đang còn tồn trong tủ trực */
  lots: VtytLotInfo[];
  /** Chi tiết từng lượt nhập trong tháng (Ngày nhập, Mã Y tế, Số lượng) */
  details: VtytUsageDetail[];
}

export interface VtytRoomAssignment {
  roomCode: string;
  roomName: string;
  staffId: string;
  staffShortName: string;
  staffFullName: string;
  staffEmail: string;
  /** Danh sách PHONGBAN_ID trên HIS (TM_PHONGBAN) ánh xạ về phòng này */
  hisPhongBanIds: number[];
  /** Danh sách KHODUOC_ID trên HIS (TM_KHODUOC - Tủ trực) ánh xạ về phòng này */
  hisKhoDuocIds: number[];
  /** Phòng đang tạm ngưng hoạt động (VD: Nội soi) */
  suspended?: boolean;
  /** Đơn vị không có tủ trực / không phát sinh VTYT cần theo dõi trên HIS */
  noVtyt?: boolean;
  note?: string;
}

export interface VtytRoomMonthlyReport {
  roomCode: string;
  roomName: string;
  monthKey: string; // yyyy-MM
  staffId: string;
  staffShortName: string;
  staffFullName: string;
  staffEmail: string;
  suspended?: boolean;
  noVtyt?: boolean;
  note?: string;
  syncedAtIso: string;
  syncedAtVn: string;
  summary: {
    totalItems: number;
    itemsUsedInMonth: number;
    totalUsageEntries: number;
    expiredCount: number;
    nearExpiryCount: number;
    lowStockCount: number;
  };
  items: VtytMonthlyItem[];
}

/** Ngưỡng cảnh báo sớm mặc định */
export const VTYT_ALERT_THRESHOLDS = {
  /** Số ngày trước hạn dùng kích hoạt cảnh báo cận hạn */
  nearExpiryDays: 60,
  /** Tỉ lệ tồn còn lại / tồn đầu kỳ kích hoạt cảnh báo sắp hết */
  lowStockRatio: 0.25,
  /** Số ngày sử dụng ước tính còn lại kích hoạt cảnh báo sắp hết */
  lowStockDaysCover: 5,
} as const;

/**
 * [QWEN3] Danh sách 23 phòng / khu vực chuyên khoa ↔ 14 điều dưỡng phụ trách chính (Phương án 2).
 */
export const VTYT_ROOM_ASSIGNMENTS: VtytRoomAssignment[] = [
  {
    roomCode: "tiep-nhan",
    roomName: "Tiếp nhận",
    staffId: "staff-1774922284323",
    staffShortName: "Phúc Anh",
    staffFullName: "Trần Thị Phúc Anh",
    staffEmail: "anhtransc@gmail.com",
    hisPhongBanIds: [],
    hisKhoDuocIds: [],
    noVtyt: true,
    note: "01 đầu mối chính (đã tách Lyna)",
  },
  {
    roomCode: "do-sinh-hieu",
    roomName: "Đo sinh hiệu",
    staffId: "staff-1774712084428",
    staffShortName: "Thịnh",
    staffFullName: "Nguyễn Phú Thịnh",
    staffEmail: "tpn040994@gmail.com",
    hisPhongBanIds: [],
    hisKhoDuocIds: [],
    noVtyt: true,
    note: "Đổi tên chuẩn từ Hướng dẫn",
  },
  {
    roomCode: "noi-soi",
    roomName: "Nội soi",
    staffId: "staff-1774712084428",
    staffShortName: "Thịnh",
    staffFullName: "Nguyễn Phú Thịnh",
    staffEmail: "tpn040994@gmail.com",
    hisPhongBanIds: [30],
    hisKhoDuocIds: [395],
    suspended: true,
    note: "Tạm ngưng hoạt động — chốt tồn, niêm phong & theo dõi hạn dùng định kỳ",
  },
  {
    roomCode: "cap-cuu",
    roomName: "Cấp cứu",
    staffId: "staff-dd2-gmail-com",
    staffShortName: "Hạnh",
    staffFullName: "Nguyễn Thị Ngọc Hạnh",
    staffEmail: "hanhntn@pnt.edu.vn",
    hisPhongBanIds: [6],
    hisKhoDuocIds: [384],
    note: "Chuyên trách Cấp cứu — kiểm soát chặt hạn dùng & xe cấp cứu",
  },
  {
    roomCode: "dien-tim",
    roomName: "Điện tim",
    staffId: "staff-1774712128869",
    staffShortName: "Thủy",
    staffFullName: "Trần Thanh Thủy",
    staffEmail: "thuytt@pnt.edu.vn",
    hisPhongBanIds: [27],
    hisKhoDuocIds: [409],
  },
  {
    roomCode: "bsgd",
    roomName: "Bác sĩ Gia đình (BSGĐ)",
    staffId: "staff-1774712128869",
    staffShortName: "Thủy",
    staffFullName: "Trần Thanh Thủy",
    staffEmail: "thuytt@pnt.edu.vn",
    hisPhongBanIds: [793],
    hisKhoDuocIds: [],
    noVtyt: true,
  },
  {
    roomCode: "co-xuong-khop",
    roomName: "Cơ xương khớp",
    staffId: "staff-dd4-gmail-com",
    staffShortName: "Nga",
    staffFullName: "Nhữ Thị Phương Nga",
    staffEmail: "nhuphuongnga1701@gmail.com",
    hisPhongBanIds: [12, 787],
    hisKhoDuocIds: [385],
    note: "Bao gồm Phòng khám Ngoại CXK & Thủ thuật Tiêm khớp",
  },
  {
    roomCode: "noi-1",
    roomName: "Nội I",
    staffId: "staff-1774712183681",
    staffShortName: "Liên",
    staffFullName: "Nguyễn Ngọc Ái Liên",
    staffEmail: "liennna@pnt.edu.vn",
    hisPhongBanIds: [9],
    hisKhoDuocIds: [386],
  },
  {
    roomCode: "noi-2",
    roomName: "Nội II",
    staffId: "staff-1774712183681",
    staffShortName: "Liên",
    staffFullName: "Nguyễn Ngọc Ái Liên",
    staffEmail: "liennna@pnt.edu.vn",
    hisPhongBanIds: [10],
    hisKhoDuocIds: [387],
  },
  {
    roomCode: "noi-than-kinh",
    roomName: "Nội Thần kinh",
    staffId: "staff-1774924267325",
    staffShortName: "Lyna",
    staffFullName: "Lưu Đào Marry Lyna",
    staffEmail: "salyluu0102@gmail.com",
    hisPhongBanIds: [11],
    hisKhoDuocIds: [397],
    noVtyt: true,
  },
  {
    roomCode: "san",
    roomName: "Sản",
    staffId: "staff-dd5-gmail-com",
    staffShortName: "Vĩnh",
    staffFullName: "Nguyễn Thị Vĩnh",
    staffEmail: "vinh81802@gmail.com",
    hisPhongBanIds: [18],
    hisKhoDuocIds: [389],
  },
  {
    roomCode: "ngoai",
    roomName: "Ngoại",
    staffId: "staff-dd5-gmail-com",
    staffShortName: "Vĩnh",
    staffFullName: "Nguyễn Thị Vĩnh",
    staffEmail: "vinh81802@gmail.com",
    hisPhongBanIds: [13, 34],
    hisKhoDuocIds: [398, 411, 412],
    note: "Bao gồm Ngoại Tổng quát & Thủ thuật / Tiểu phẫu Ngoại",
  },
  {
    roomCode: "tai-mui-hong",
    roomName: "Tai Mũi Họng",
    staffId: "staff-dd7-gmail-com",
    staffShortName: "Điệp",
    staffFullName: "Nguyễn Thị Ngọc Điệp",
    staffEmail: "diepngoc1649@gmail.com",
    hisPhongBanIds: [21],
    hisKhoDuocIds: [390],
  },
  {
    roomCode: "tltt",
    roomName: "Tâm lý – Tâm thần (TLTT)",
    staffId: "staff-dd7-gmail-com",
    staffShortName: "Điệp",
    staffFullName: "Nguyễn Thị Ngọc Điệp",
    staffEmail: "diepngoc1649@gmail.com",
    hisPhongBanIds: [19, 20],
    hisKhoDuocIds: [403, 404],
    noVtyt: true,
  },
  {
    roomCode: "mat",
    roomName: "Mắt",
    staffId: "staff-dd8-gmail-com",
    staffShortName: "Chuyền",
    staffFullName: "Nguyễn Thị Kim Chuyền",
    staffEmail: "kimchuyen190888@gmail.com",
    hisPhongBanIds: [8, 790, 28],
    hisKhoDuocIds: [391, 392],
    note: "Bao gồm PK Mắt, Thủ thuật Mắt & Đo Khúc xạ",
  },
  {
    roomCode: "noi-tim-mach",
    roomName: "Nội Tim mạch",
    staffId: "staff-dd8-gmail-com",
    staffShortName: "Chuyền",
    staffFullName: "Nguyễn Thị Kim Chuyền",
    staffEmail: "kimchuyen190888@gmail.com",
    hisPhongBanIds: [806],
    hisKhoDuocIds: [],
    noVtyt: true,
  },
  {
    roomCode: "da-lieu",
    roomName: "Da liễu",
    staffId: "staff-dd6-gmail-com",
    staffShortName: "Nhiên",
    staffFullName: "Đoàn Thị Mỹ Nhiên",
    staffEmail: "doanthimynhien95@gmail.com",
    hisPhongBanIds: [7, 786],
    hisKhoDuocIds: [388],
    note: "Bao gồm PK Da liễu & Thủ thuật Da liễu",
  },
  {
    roomCode: "cham-soc-da",
    roomName: "Chăm sóc da",
    staffId: "staff-dd6-gmail-com",
    staffShortName: "Nhiên",
    staffFullName: "Đoàn Thị Mỹ Nhiên",
    staffEmail: "doanthimynhien95@gmail.com",
    hisPhongBanIds: [],
    hisKhoDuocIds: [],
    noVtyt: true,
    note: "Đi cùng Da liễu do Nhiên phụ trách",
  },
  {
    roomCode: "yhct",
    roomName: "Y học Cổ truyền (YHCT)",
    staffId: "staff-1774718907633",
    staffShortName: "C. Nhân",
    staffFullName: "Lê Thị Nhân",
    staffEmail: "dd16@gmail.com",
    hisPhongBanIds: [23],
    hisKhoDuocIds: [405],
  },
  {
    roomCode: "thanh-trung",
    roomName: "Thanh trùng",
    staffId: "staff-1774718907633",
    staffShortName: "C. Nhân",
    staffFullName: "Lê Thị Nhân",
    staffEmail: "dd16@gmail.com",
    hisPhongBanIds: [800],
    hisKhoDuocIds: [415],
    note: "Tủ Kiểm soát nhiễm khuẩn / Thanh trùng",
  },
  {
    roomCode: "chuyen-gia",
    roomName: "Khu Chuyên gia (Nội, CXK, CTCH, NHTL)",
    staffId: "staff-dd3-gmail-com",
    staffShortName: "Hoa",
    staffFullName: "Huỳnh Thị Kim Hoa",
    staffEmail: "kimhoa2509@gmail.com",
    hisPhongBanIds: [25],
    hisKhoDuocIds: [407],
  },
  {
    roomCode: "di-ung-md",
    roomName: "Dị ứng – Miễn dịch",
    staffId: "staff-dd3-gmail-com",
    staffShortName: "Hoa",
    staffFullName: "Huỳnh Thị Kim Hoa",
    staffEmail: "kimhoa2509@gmail.com",
    hisPhongBanIds: [796],
    hisKhoDuocIds: [],
    noVtyt: true,
  },
  {
    roomCode: "sieu-am",
    roomName: "Siêu âm",
    staffId: "staff-1774711054183",
    staffShortName: "Thảo",
    staffFullName: "Nguyễn Thị Bích Thảo",
    staffEmail: "bichthao030591@gmail.com",
    hisPhongBanIds: [2],
    hisKhoDuocIds: [393],
  },
];

export function getRoomsForStaff(
  staffId?: string | null,
  staffEmail?: string | null,
): VtytRoomAssignment[] {
  const normId = (staffId || "").trim().toLowerCase();
  const normEmail = (staffEmail || "").trim().toLowerCase();
  return VTYT_ROOM_ASSIGNMENTS.filter((r) => {
    if (normId && r.staffId.toLowerCase() === normId) return true;
    if (normEmail && r.staffEmail.toLowerCase() === normEmail) return true;
    return false;
  });
}

export function getTrackedVtytRoomsForStaff(
  staffId?: string | null,
  staffEmail?: string | null,
): VtytRoomAssignment[] {
  return getRoomsForStaff(staffId, staffEmail).filter((r) => !r.noVtyt);
}

export function getDistinctVtytManagers(options?: {
  onlyWithVtyt?: boolean;
}): Array<{
  staffId: string;
  staffShortName: string;
  staffFullName: string;
  staffEmail: string;
  roomNames: string[];
}> {
  const onlyWithVtyt = options?.onlyWithVtyt ?? true;
  const map = new Map<
    string,
    {
      staffId: string;
      staffShortName: string;
      staffFullName: string;
      staffEmail: string;
      roomNames: string[];
    }
  >();
  for (const r of VTYT_ROOM_ASSIGNMENTS) {
    if (onlyWithVtyt && r.noVtyt) continue;
    const existing = map.get(r.staffId);
    if (existing) {
      existing.roomNames.push(r.roomName);
    } else {
      map.set(r.staffId, {
        staffId: r.staffId,
        staffShortName: r.staffShortName,
        staffFullName: r.staffFullName,
        staffEmail: r.staffEmail,
        roomNames: [r.roomName],
      });
    }
  }
  return Array.from(map.values());
}

/**
 * Tính danh sách Cảnh báo sớm cho 1 mặt hàng VTYT:
 * - Quá hạn dùng (expired): có lô tồn > 0 với daysLeft <= 0
 * - Cận hạn dùng (near_expiry): có lô tồn > 0 với 1 <= daysLeft <= 60
 * - Sắp hết hàng (low_stock): tồn còn lại <= 0 (khi có dùng), hoặc <= 25% tồn đầu kỳ, hoặc dự kiến dùng < 5 ngày làm việc
 */
export function evaluateVtytEarlyAlerts(params: {
  tonDauKy: number;
  nhapBuThang: number;
  daNhapThang: number;
  tonCon: number;
  lots: VtytLotInfo[];
  elapsedWorkdays?: number;
}): VtytAlertBadge[] {
  const alerts: VtytAlertBadge[] = [];
  const { tonDauKy, nhapBuThang, daNhapThang, tonCon, lots, elapsedWorkdays = 10 } = params;

  const activeLots = lots.filter((l) => l.qty > 0 && l.daysLeft !== null);
  const expiredLots = activeLots.filter((l) => (l.daysLeft as number) <= 0);
  if (expiredLots.length > 0) {
    const oldest = expiredLots.sort((a, b) => (a.daysLeft ?? 0) - (b.daysLeft ?? 0))[0];
    alerts.push({
      type: "expired",
      severity: "critical",
      label: "Đã quá hạn",
      detail: `${expiredLots.length} lô quá hạn (HD ${oldest.expiryVn})`,
    });
  }

  const nearLots = activeLots.filter(
    (l) =>
      (l.daysLeft as number) > 0 &&
      (l.daysLeft as number) <= VTYT_ALERT_THRESHOLDS.nearExpiryDays,
  );
  if (nearLots.length > 0) {
    const soonest = nearLots.sort((a, b) => (a.daysLeft ?? 999) - (b.daysLeft ?? 999))[0];
    alerts.push({
      type: "near_expiry",
      severity: (soonest.daysLeft ?? 999) <= 15 ? "critical" : "warning",
      label: `Cận hạn (${soonest.daysLeft} ngày)`,
      detail: `${nearLots.length} lô cận hạn — sớm nhất ${soonest.expiryVn}`,
    });
  }

  const baseStock = Math.max(tonDauKy + nhapBuThang, tonDauKy);
  const dailyRate = elapsedWorkdays > 0 && daNhapThang > 0 ? daNhapThang / elapsedWorkdays : 0;
  const daysCover = dailyRate > 0 ? tonCon / dailyRate : Infinity;

  if (tonCon <= 0 && (daNhapThang > 0 || baseStock > 0)) {
    alerts.push({
      type: "low_stock",
      severity: "critical",
      label: "Hết tồn",
      detail: "Tồn kho bằng 0 — cần lĩnh bù cơ số ngay",
    });
  } else if (baseStock > 0 && tonCon / baseStock <= VTYT_ALERT_THRESHOLDS.lowStockRatio) {
    const pct = Math.max(0, Math.round((tonCon / baseStock) * 100));
    alerts.push({
      type: "low_stock",
      severity: pct <= 10 ? "critical" : "warning",
      label: `Sắp hết (${pct}%)`,
      detail: `Tồn còn ${pct}% so với đầu kỳ — nên dự trù lĩnh bù`,
    });
  } else if (
    Number.isFinite(daysCover) &&
    daysCover < VTYT_ALERT_THRESHOLDS.lowStockDaysCover
  ) {
    const roundedDays = Math.max(1, Math.floor(daysCover));
    alerts.push({
      type: "low_stock",
      severity: roundedDays <= 2 ? "critical" : "warning",
      label: `Đủ dùng ~${roundedDays} ngày`,
      detail: `Theo tốc độ tiêu hao tháng này, dự kiến cạn sau ~${roundedDays} ngày làm việc`,
    });
  }

  return alerts;
}

export function getCurrentVnMonthKey(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(now);
  const y = parts.find((p) => p.type === "year")?.value || String(now.getFullYear());
  const m = parts.find((p) => p.type === "month")?.value || String(now.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export function formatMonthKeyVn(monthKey: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(monthKey.trim());
  if (!m) return monthKey;
  return `${m[2]}/${m[1]}`;
}

export function buildEmptyRoomReport(
  assignment: VtytRoomAssignment,
  monthKey: string,
  syncedAtIso = "",
  syncedAtVn = "",
): VtytRoomMonthlyReport {
  return {
    roomCode: assignment.roomCode,
    roomName: assignment.roomName,
    monthKey,
    staffId: assignment.staffId,
    staffShortName: assignment.staffShortName,
    staffFullName: assignment.staffFullName,
    staffEmail: assignment.staffEmail,
    suspended: assignment.suspended,
    noVtyt: assignment.noVtyt,
    note: assignment.note,
    syncedAtIso,
    syncedAtVn,
    summary: {
      totalItems: 0,
      itemsUsedInMonth: 0,
      totalUsageEntries: 0,
      expiredCount: 0,
      nearExpiryCount: 0,
      lowStockCount: 0,
    },
    items: [],
  };
}
