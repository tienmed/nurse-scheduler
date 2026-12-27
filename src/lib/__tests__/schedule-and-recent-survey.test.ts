import { describe, expect, it } from "vitest";
import { buildPreviewFromRecentWeek, buildSmartWeeklyAssignments, suggestStaffForSlot } from "@/lib/schedule";
import { generateLeaveSubstitutionPlan } from "@/lib/substitution-logic";
import { resolveStaffPositionMatrix } from "@/lib/competency-framework";
import type { LeaveRecord, Position, ScheduleRule, StaffMember, WeeklyAssignment } from "@/lib/types";

const POSITIONS: Position[] = [
  { id: "position-tiep-nhan", name: "Tiếp nhận", area: "Sảnh", quota: 2, staffOrder: [] },
  { id: "position-phong-cap-cuu", name: "Phòng cấp cứu (P1.7)", area: "Tầng trệt", quota: 1, staffOrder: [] },
  { id: "position-phong-o-ecg", name: "Phòng đo ECG (P1.8)", area: "Tầng trệt", quota: 1, staffOrder: [] },
  { id: "position-o-sinh-hieu", name: "Đo sinh hiệu", area: "Sảnh", quota: 2, staffOrder: [] },
  { id: "position-phong-kham-noi-1", name: "Phòng khám Nội 1", area: "Tầng trệt", quota: 1, staffOrder: [] },
  { id: "position-phong-kham-noi-2", name: "Phòng khám Nội 2", area: "Tầng trệt", quota: 1, staffOrder: [] },
  { id: "position-phong-kham-bsgd", name: "Phòng khám BSGĐ (P1.14)", area: "Tầng trệt", quota: 1, staffOrder: [] },
  { id: "position-phong-kham-ngoai", name: "Phòng khám Ngoại", area: "Tầng trệt", quota: 1, staffOrder: [] },
  { id: "position-phong-kham-phu-san", name: "Phòng khám Phụ - Sản", area: "Tầng trệt", quota: 1, staffOrder: [] },
  { id: "position-phong-sieu-am", name: "Phòng Siêu âm (P1.6)", area: "Tầng trệt", quota: 1, staffOrder: [] },
  { id: "position-nhap-lieu-ksk", name: "Nhập liệu KSK", area: "Hành chính", quota: 1, staffOrder: [] },
];

const STAFF: StaffMember[] = [
  {
    id: "staff-phuc-anh",
    code: "DD01",
    name: "Nguyễn Phúc Anh",
    email: "phucanh@pnt.edu.vn",
    role: "viewer",
    active: true,
    positionIds: ["position-tiep-nhan"],
    prefersOvertime: false,
  },
  {
    id: "staff-ngoc-hanh",
    code: "DD02",
    name: "Nguyễn Thị Ngọc Hạnh",
    email: "ngochanh@pnt.edu.vn",
    role: "viewer",
    active: true,
    positionIds: ["position-tiep-nhan"],
    prefersOvertime: false,
  },
  {
    id: "staff-thinh",
    code: "DD10",
    name: "Nguyễn Phú Thịnh",
    email: "phuthinh@pnt.edu.vn",
    role: "viewer",
    active: true,
    positionIds: [
      "position-phong-cap-cuu",
      "position-o-sinh-hieu",
      "position-phong-o-ecg",
      "position-phong-kham-noi-1",
      "position-phong-kham-noi-2",
      "position-phong-kham-bsgd",
      "position-phong-kham-ngoai",
    ],
    prefersOvertime: false,
  },
  {
    id: "staff-lyna",
    code: "DD21",
    name: "Trần Thị Lyna",
    email: "lyna@pnt.edu.vn",
    role: "viewer",
    active: true,
    positionIds: [
      "position-phong-kham-phu-san",
      "position-phong-kham-ngoai",
      "position-phong-kham-noi-1",
      "position-phong-kham-noi-2",
      "position-phong-kham-bsgd",
      "position-o-sinh-hieu",
      "position-phong-sieu-am",
    ],
    prefersOvertime: false,
  },
  {
    id: "staff-thuy",
    code: "DD11",
    name: "Đỗ Thị Thu Thủy",
    email: "thuy@pnt.edu.vn",
    role: "viewer",
    active: true,
    positionIds: ["position-tiep-nhan", "position-o-sinh-hieu", "position-phong-kham-noi-1"],
    prefersOvertime: false,
  },
  {
    id: "staff-bich-thao",
    code: "DD09",
    name: "Trần Bích Thảo",
    email: "bichthao@pnt.edu.vn",
    role: "viewer",
    active: true,
    positionIds: ["position-phong-sieu-am", "position-o-sinh-hieu"],
    prefersOvertime: false,
  },
];

const ONE_SHIFT_RULE: ScheduleRule[] = [
  { id: "r1", dayOfWeek: 1, shift: "morning", active: true },
];

describe("Cập nhật phân bố lịch tuần (Thịnh, Ngọc Hạnh, Lyna, Phúc Anh)", () => {
  it("xếp Phúc Anh + Ngọc Hạnh toàn thời gian Tiếp nhận, Thịnh trực Cấp cứu & ECG, không gợi ý nhân sự làm Hồ sơ KSK", () => {
    const assignments = buildSmartWeeklyAssignments({
      templateSchedule: [],
      positions: POSITIONS,
      staff: STAFF,
      weeklySchedule: [],
      weekStart: "2026-12-14",
      leaveRequests: [],
      scheduleRules: ONE_SHIFT_RULE,
    });

    const tiepNhanStaff = assignments
      .filter((a) => a.positionId === "position-tiep-nhan")
      .map((a) => a.staffId)
      .sort();
    expect(tiepNhanStaff).toEqual(["staff-ngoc-hanh", "staff-phuc-anh"]);

    const capCuu = assignments.find((a) => a.positionId === "position-phong-cap-cuu");
    const ecg = assignments.find((a) => a.positionId === "position-phong-o-ecg");
    expect(capCuu?.staffId).toBe("staff-thinh");
    expect(ecg?.staffId).toBe("staff-thinh");

    const anyKskAssignment = assignments.filter(
      (a) => a.positionId === "position-nhap-lieu-ksk",
    );
    expect(anyKskAssignment).toEqual([]);

    const kskSlotSuggestions = suggestStaffForSlot(
      STAFF,
      POSITIONS,
      "2026-12-14",
      "morning",
      "position-nhap-lieu-ksk",
      [],
      [],
      [],
    );
    expect(kskSlotSuggestions).toEqual([]);
  });

  it("khi Phúc Anh vắng -> Lyna trám Tiếp nhận cùng Ngọc Hạnh", () => {
    const leaves: LeaveRecord[] = [
      {
        id: "lv-pa",
        staffId: "staff-phuc-anh",
        date: "2026-12-14",
        shift: "morning",
        reason: "phep",
        status: "approved",
        note: "",
        createdAt: "2026-12-13T00:00:00Z",
      },
    ];

    const assignments = buildSmartWeeklyAssignments({
      templateSchedule: [],
      positions: POSITIONS,
      staff: STAFF,
      weeklySchedule: [],
      weekStart: "2026-12-14",
      leaveRequests: leaves,
      scheduleRules: ONE_SHIFT_RULE,
    });

    const tiepNhanStaff = assignments
      .filter((a) => a.positionId === "position-tiep-nhan")
      .map((a) => a.staffId)
      .sort();
    expect(tiepNhanStaff).toEqual(["staff-lyna", "staff-ngoc-hanh"]);
  });

  it("khi Ngọc Hạnh vắng (Phúc Anh đi làm) -> KHÔNG xếp Lyna chung Tiếp nhận với Phúc Anh, ưu tiên người có tích lũy giờ Tiếp nhận", () => {
    const leaves: LeaveRecord[] = [
      {
        id: "lv-hanh",
        staffId: "staff-ngoc-hanh",
        date: "2026-12-14",
        shift: "morning",
        reason: "phep",
        status: "approved",
        note: "",
        createdAt: "2026-12-13T00:00:00Z",
      },
    ];

    const historyWithThuyTiepNhan: WeeklyAssignment[] = [
      {
        id: "hist-1",
        weekStart: "2026-11-30",
        date: "2026-12-01",
        shift: "morning",
        positionId: "position-tiep-nhan",
        staffId: "staff-thuy",
        slotIndex: 0,
        source: "manual",
        status: "published",
        note: "",
      },
    ];

    const assignments = buildSmartWeeklyAssignments({
      templateSchedule: [],
      positions: POSITIONS,
      staff: STAFF,
      weeklySchedule: historyWithThuyTiepNhan,
      weekStart: "2026-12-14",
      leaveRequests: leaves,
      scheduleRules: ONE_SHIFT_RULE,
    });

    const tiepNhanStaff = assignments
      .filter((a) => a.positionId === "position-tiep-nhan")
      .map((a) => a.staffId)
      .sort();
    expect(tiepNhanStaff).toEqual(["staff-phuc-anh", "staff-thuy"]);
    expect(tiepNhanStaff).not.toContain("staff-lyna");

    const suggestions = suggestStaffForSlot(
      STAFF,
      POSITIONS,
      "2026-12-14",
      "morning",
      "position-tiep-nhan",
      leaves,
      [],
      historyWithThuyTiepNhan,
    );
    const thuyRank = suggestions.findIndex((s) => s.staff.id === "staff-thuy");
    const lynaRank = suggestions.findIndex((s) => s.staff.id === "staff-lyna");
    expect(thuyRank).toBeLessThan(lynaRank);
  });

  it("khi Bích Thảo vắng -> Lyna vẫn hỗ trợ phòng Siêu âm", () => {
    const leaves: LeaveRecord[] = [
      {
        id: "lv-thao",
        staffId: "staff-bich-thao",
        date: "2026-12-14",
        shift: "morning",
        reason: "phep",
        status: "approved",
        note: "",
        createdAt: "2026-12-13T00:00:00Z",
      },
    ];

    const assignments = buildSmartWeeklyAssignments({
      templateSchedule: [],
      positions: POSITIONS,
      staff: STAFF,
      weeklySchedule: [],
      weekStart: "2026-12-14",
      leaveRequests: leaves,
      scheduleRules: ONE_SHIFT_RULE,
    });

    const sieuAm = assignments.find((a) => a.positionId === "position-phong-sieu-am");
    expect(sieuAm?.staffId).toBe("staff-lyna");
  });
});

describe("Khảo sát năng lực bám sát các vị trí làm trong 4 tuần gần đây", () => {
  it("ưu tiên vị trí làm trong 4 tuần gần đây thay vì vị trí cũ nhiều tháng trước, vẫn giữ tổng giờ tích lũy", () => {
    const thinh = STAFF.find((s) => s.id === "staff-thinh")!;
    const history: WeeklyAssignment[] = [];

    // 10 ca cũ ở Nhập liệu KSK cách đây > 2 tháng (tháng 9/2026)
    for (let i = 0; i < 10; i++) {
      history.push({
        id: `old-ksk-${i}`,
        weekStart: "2026-09-07",
        date: `2026-09-${String(7 + (i % 5)).padStart(2, "0")}`,
        shift: i < 5 ? "morning" : "afternoon",
        positionId: "position-nhap-lieu-ksk",
        staffId: thinh.id,
        slotIndex: 0,
        source: "manual",
        status: "published",
        note: "",
      });
    }

    // 3 ca gần đây (tuần 2026-12-07) ở Phòng cấp cứu + 1 ca ECG
    for (let i = 0; i < 3; i++) {
      history.push({
        id: `recent-cc-${i}`,
        weekStart: "2026-12-07",
        date: `2026-12-${String(7 + i).padStart(2, "0")}`,
        shift: "morning",
        positionId: "position-phong-cap-cuu",
        staffId: thinh.id,
        slotIndex: 0,
        source: "manual",
        status: "published",
        note: "",
      });
    }
    history.push({
      id: "recent-ecg-1",
      weekStart: "2026-12-07",
      date: "2026-12-10",
      shift: "afternoon",
      positionId: "position-phong-o-ecg",
      staffId: thinh.id,
      slotIndex: 0,
      source: "manual",
      status: "published",
      note: "",
    });

    const profile = resolveStaffPositionMatrix(thinh, POSITIONS, history, "2026-12-14");
    expect(profile.primaryPositionId).toBe("position-phong-cap-cuu");
    expect(profile.primaryGroup).toBe("cap_cuu");
    expect(profile.recentPositionIds).toEqual(["position-phong-cap-cuu", "position-phong-o-ecg"]);
    expect(profile.adjacentPositionIds[0]).toBe("position-phong-o-ecg");
    // Tổng giờ lịch sử vẫn giữ đầy đủ cả KSK cũ lẫn gần đây
    expect(profile.accumulatedHours["position-nhap-lieu-ksk"]).toBeGreaterThan(0);
    expect(profile.totalHours).toBeGreaterThan(40);
  });
});

describe("Bỏ lịch trực nền — Bản nháp tham khảo & Fallback gợi ý người thay từ lịch tuần gần nhất", () => {
  it("buildPreviewFromRecentWeek mô phỏng đúng ca từ tuần gần nhất và đánh dấu xung đột nghỉ phép", () => {
    const prevWeekAssignments: WeeklyAssignment[] = [
      {
        id: "w-prev-1",
        weekStart: "2026-12-07",
        date: "2026-12-07",
        shift: "morning",
        positionId: "position-phong-cap-cuu",
        staffId: "staff-thinh",
        slotIndex: 0,
        source: "manual",
        status: "published",
      },
      {
        id: "w-prev-2",
        weekStart: "2026-12-07",
        date: "2026-12-07",
        shift: "morning",
        positionId: "position-phong-sieu-am",
        staffId: "staff-han",
        slotIndex: 0,
        source: "manual",
        status: "published",
      },
    ];

    const leaves: LeaveRecord[] = [
      {
        id: "l-han",
        staffId: "staff-han",
        date: "2026-12-14",
        shift: "morning",
        reason: "phep",
        status: "approved",
        note: "",
        createdAt: "2026-12-13T00:00:00Z",
      },
    ];

    const preview = buildPreviewFromRecentWeek(
      prevWeekAssignments,
      POSITIONS,
      "2026-12-14",
      leaves,
      ONE_SHIFT_RULE,
    );

    const capCuu = preview.find((a) => a.positionId === "position-phong-cap-cuu");
    const sieuAm = preview.find((a) => a.positionId === "position-phong-sieu-am");
    expect(capCuu?.date).toBe("2026-12-14");
    expect(capCuu?.staffId).toBe("staff-thinh");
    expect(capCuu?.status).toBe("draft");
    expect(sieuAm?.staffId).toBe("");
    expect(sieuAm?.status).toBe("needs-review");
  });

  it("generateLeaveSubstitutionPlan fallback sang lịch tuần gần nhất cùng thứ/ca khi tuần hiện tại chưa sinh lịch", () => {
    const bichThao = STAFF.find((s) => s.id === "staff-bich-thao")!;
    const prevWeekOnly: WeeklyAssignment[] = [
      {
        id: "w-prev-thao",
        weekStart: "2026-12-07",
        date: "2026-12-07", // Thứ Hai tuần trước
        shift: "morning",
        positionId: "position-phong-sieu-am",
        staffId: bichThao.id,
        slotIndex: 0,
        source: "manual",
        status: "published",
      },
    ];

    const plan = generateLeaveSubstitutionPlan({
      slots: [{ date: "2026-12-14", shift: "morning" }], // Thứ Hai tuần hiện tại chưa có lịch
      targetStaff: bichThao,
      staff: STAFF,
      positions: POSITIONS,
      weeklySchedule: prevWeekOnly,
      leaveRequests: [],
      referenceDate: new Date("2026-12-14T08:00:00+07:00"),
    });

    expect(plan.hasIntraWeekSlots).toBe(true);
    expect(plan.items.length).toBe(1);
    expect(plan.items[0].positionId).toBe("position-phong-sieu-am");
    expect(plan.items[0].candidates.length).toBeGreaterThan(0);
    expect(plan.items[0].candidates.every((c) => c.staffId !== bichThao.id)).toBe(true);
  });
});
