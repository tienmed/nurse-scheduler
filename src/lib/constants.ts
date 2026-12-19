import type {
  AccessControlEntry,
  AssignmentStatus,
  ExternalSubscriber,
  LeaveReason,
  LeaveShift,
  LeaveStatus,
  Role,
  ScheduleRule,
  ShiftType,
} from "@/lib/types";

export const APP_NAME = "NurseFlow";
export const SATURDAY_OT_POSITION_ID = "SAT_OT";
export const EOFFICE_PNT_CREATE_JOB_URL = "https://e-office.pnt.edu.vn/app/create-jobs";

export const APP_TAGLINE =
  "Điều phối lịch làm việc của điều dưỡng theo tuần, cập nhật nghỉ phép và đồng bộ dữ liệu với Google Sheets.";

export const ROLE_LABELS: Record<Role, string> = {
  admin: "Quản trị",
  coordinator: "Điều phối",
  viewer: "Theo dõi",
};

export const SHIFT_LABELS: Record<ShiftType, string> = {
  morning: "Sáng",
  afternoon: "Chiều",
};

export const LEAVE_SHIFT_LABELS: Record<LeaveShift, string> = {
  morning: "Ca sáng",
  afternoon: "Ca chiều",
  "full-day": "Cả ngày",
};

export const LEAVE_REASON_LABELS: Record<LeaveReason, string> = {
  phep: "Phép",
  om: "Ốm",
  dihoc: "Đi học",
  khac: "Khác",
};

export const LEAVE_STATUS_LABELS: Record<LeaveStatus, string> = {
  pending: "Chờ duyệt",
  approved: "Đã duyệt",
  rejected: "Từ chối",
  cancel_pending: "Chờ duyệt hủy",
};

export const ASSIGNMENT_STATUS_LABELS: Record<AssignmentStatus, string> = {
  draft: "Dự thảo",
  adjusted: "Điều chỉnh",
  published: "Chính thức",
  "needs-review": "Cần rà soát",
};

export const WEEKDAY_LABELS = [
  "Chủ nhật",
  "Thứ 2",
  "Thứ 3",
  "Thứ 4",
  "Thứ 5",
  "Thứ 6",
  "Thứ 7",
] as const;

export const DEFAULT_SCHEDULE_RULES: ScheduleRule[] = [
  { id: "slot-1-morning", dayOfWeek: 1, shift: "morning", active: true, label: "Sáng thứ 2" },
  { id: "slot-1-afternoon", dayOfWeek: 1, shift: "afternoon", active: true, label: "Chiều thứ 2" },
  { id: "slot-2-morning", dayOfWeek: 2, shift: "morning", active: true, label: "Sáng thứ 3" },
  { id: "slot-2-afternoon", dayOfWeek: 2, shift: "afternoon", active: true, label: "Chiều thứ 3" },
  { id: "slot-3-morning", dayOfWeek: 3, shift: "morning", active: true, label: "Sáng thứ 4" },
  { id: "slot-3-afternoon", dayOfWeek: 3, shift: "afternoon", active: true, label: "Chiều thứ 4" },
  { id: "slot-4-morning", dayOfWeek: 4, shift: "morning", active: true, label: "Sáng thứ 5" },
  { id: "slot-4-afternoon", dayOfWeek: 4, shift: "afternoon", active: true, label: "Chiều thứ 5" },
  { id: "slot-5-morning", dayOfWeek: 5, shift: "morning", active: true, label: "Sáng thứ 6" },
  { id: "slot-5-afternoon", dayOfWeek: 5, shift: "afternoon", active: true, label: "Chiều thứ 6" },
  { id: "slot-6-morning", dayOfWeek: 6, shift: "morning", active: true, label: "Sáng thứ 7" },
  { id: "slot-6-afternoon", dayOfWeek: 6, shift: "afternoon", active: false, label: "Chiều thứ 7" },
];

export const SHEET_NAMES = {
  staff: "staff",
  positions: "positions",
  scheduleRules: "schedule_rules",
  templateSchedule: "template_schedule",
  weeklySchedule: "weekly_schedule",
  leaveRequests: "leave_requests",
  positionRules: "position_rules",
  accessControl: "access_control",
  leaveCancellations: "leave_cancellations",
  holidays: "holidays",
  magazineFeedback: "magazine_feedback",
  externalSubscribers: "external_subscribers",
  competencySurveys: "competency_surveys",
  competencyResponses: "competency_responses",
  competencySummaries: "competency_summaries",
  projectConsents: "project_consents",
} as const;

export const SHEET_HEADERS = {
  staff: ["id", "name", "code", "email", "role", "positionIds", "active", "prefersOvertime", "notes"],
  positions: ["id", "name", "area", "description", "quota", "staffOrder"],
  scheduleRules: ["id", "dayOfWeek", "shift", "active", "label"],
  templateSchedule: ["id", "dayOfWeek", "shift", "positionId", "staffId", "slotIndex", "note"],
  weeklySchedule: [
    "id",
    "weekStart",
    "date",
    "shift",
    "positionId",
    "staffId",
    "slotIndex",
    "source",
    "status",
    "note",
  ],
  leaveRequests: ["id", "staffId", "date", "shift", "reason", "note", "status", "approveToken", "createdAt"],
  positionRules: ["id", "positionId", "dayOfWeek", "shift", "active"],
  accessControl: ["id", "email", "role", "displayName"],
  leaveCancellations: ["id", "staffId", "date", "shift", "cancelledAt"],
  holidays: ["id", "date", "name", "note"],
  magazineFeedback: [
    "id",
    "timestamp",
    "issueId",
    "issueNumber",
    "articleId",
    "articleTitle",
    "rating",
    "feedbackType",
    "staffEmail",
    "staffName",
    "comment",
  ],
  externalSubscribers: [
    "id",
    "name",
    "email",
    "unit",
    "title",
    "channels",
    "active",
    "notes",
  ],
  competencySurveys: [
    "id",
    "weekKey",
    "staffId",
    "staffName",
    "primaryPositionId",
    "adjacentPositionIds",
    "accumulatedHoursJson",
    "focusDomainsJson",
    "questionsJson",
    "status",
    "generatedBy",
    "createdAt",
    "updatedAt",
  ],
  competencyResponses: [
    "id",
    "surveyId",
    "weekKey",
    "staffId",
    "questionIndex",
    "domainCode",
    "positionScope",
    "selectedOptionId",
    "bennerLevel",
    "sourceRef",
    "answeredAt",
  ],
  competencySummaries: [
    "id",
    "weekKey",
    "staffId",
    "radarJson",
    "prevRadarJson",
    "weakDomainsJson",
    "aiNarrativeNurse",
    "aiInsightManager",
    "completedAt",
  ],
  projectConsents: [
    "id",
    "email",
    "unit",
    "positionLabel",
    "sourceType",
    "token",
    "status",
    "channels",
    "invitedAt",
    "confirmedAt",
    "withdrawnAt",
    "updatedAt",
  ],
} as const;

export const DEFAULT_EXTERNAL_SUBSCRIBERS: ExternalSubscriber[] = [
  {
    id: "ext-rhm-luong-thi-ngoc-han",
    name: "Lương Thị Ngọc Hân",
    email: "hdk_luongthingochan@pnt.edu.vn",
    unit: "RHM",
    title: "ĐD.",
    channels: ["magazine", "cme", "competency"],
    active: true,
    notes: "Điều dưỡng đơn vị Răng Hàm Mặt - Nhận Tập san, CME & Khảo sát năng lực hàng tuần",
  },
  {
    id: "ext-rhm-vu-thanh-hien",
    name: "Vũ Thanh Hiền",
    email: "hienvt@pnt.edu.vn",
    unit: "RHM",
    title: "ĐD.",
    channels: ["magazine", "cme", "competency"],
    active: true,
    notes: "Điều dưỡng đơn vị Răng Hàm Mặt - Nhận Tập san, CME & Khảo sát năng lực hàng tuần",
  },
  {
    id: "ext-rhm-nguyen-thi-kim-yen",
    name: "Nguyễn Thị Kim Yến",
    email: "yenntk@pnt.edu.vn",
    unit: "RHM",
    title: "ĐD.",
    channels: ["magazine", "cme", "competency"],
    active: true,
    notes: "Điều dưỡng đơn vị Răng Hàm Mặt - Nhận Tập san, CME & Khảo sát năng lực hàng tuần",
  },
  {
    id: "ext-ngoai-pk-nguyen-huu-nhan",
    name: "Nguyễn Hữu Nhân",
    email: "huu_nhan@pnt.edu.vn",
    unit: "Ngoài PK",
    title: "ĐD.",
    channels: ["magazine", "cme", "competency"],
    active: true,
    notes: "Điều dưỡng ngoài phòng khám - Nhận Tập san & Chương trình Phát triển bản thân tổng quát",
  },
  {
    id: "ext-ngoai-pk-pham-nguyen-tuong-van",
    name: "Phạm Nguyễn Tường Vân",
    email: "vanpnt@pnt.edu.vn",
    unit: "Ngoài PK",
    title: "ĐD.",
    channels: ["magazine", "cme", "competency"],
    active: true,
    notes: "Điều dưỡng ngoài phòng khám - Nhận Tập san & Chương trình Phát triển bản thân tổng quát",
  },
  {
    id: "ext-ngoai-pk-nguyen-thi-kieu-trang",
    name: "Nguyễn Thị Kiều Trang",
    email: "trangntk@pnt.edu.vn",
    unit: "Ngoài PK",
    title: "NHS.",
    channels: ["magazine", "cme", "competency"],
    active: true,
    notes: "Nữ hộ sinh (Ngoài PK) - Nhận Tập san, CME & Khảo sát năng lực chuyên môn Điều dưỡng Sản - Phụ khoa ngoại trú",
  },
  {
    id: "ext-ngoai-pk-cao-tan-tai",
    name: "Cao Tấn Tải",
    email: "taict@pnt.edu.vn",
    unit: "Ngoài PK",
    title: "ĐD.",
    channels: ["magazine", "cme", "competency"],
    active: true,
    notes: "Điều dưỡng ngoài phòng khám - Nhận Tập san & Chương trình Phát triển bản thân tổng quát",
  },
  {
    id: "ext-ngoai-pk-dbtram",
    name: "Đ. B. Trâm",
    email: "dbtram264@gmail.com",
    unit: "Ngoài PK",
    title: "ĐD.",
    channels: ["magazine", "cme", "competency"],
    active: true,
    notes: "Điều dưỡng ngoài phòng khám - Nhận Tập san, CME & Chương trình Phát triển bản thân tổng quát",
  },
  {
    id: "ext-ngoai-pk-kieu-xuan",
    name: "Kiều Xuân",
    email: "kieuxuanbmt71@gmail.com",
    unit: "Ngoài PK",
    title: "ĐD.",
    channels: ["magazine", "cme", "competency"],
    active: true,
    notes:
      "Điều dưỡng ngoài phòng khám - Điều dưỡng đa khoa, có kinh nghiệm quản lý - Nhận Tập san, CME & Khảo sát năng lực hàng tuần",
  },
];

export const DEMO_ACCESS_CONTROL: AccessControlEntry[] = [
  {
    id: "access-admin-demo",
    email: "admin@nurseflow.local",
    role: "admin",
    displayName: "Điều phối demo",
  },
  {
    id: "access-viewer-demo",
    email: "viewer@nurseflow.local",
    role: "viewer",
    displayName: "Tài khoản xem demo",
  },
];
