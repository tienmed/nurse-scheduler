import { describe, expect, it } from "vitest";
import {
  isIntraWeekDate,
  generateLeaveSubstitutionPlan,
  renderSubstitutionPlanHtml,
  createSubstituteConfirmToken,
  verifySubstituteConfirmToken,
} from "@/lib/substitution-logic";
import { ADMIN_APPROVER_EMAIL, NOTIFY_BCC_EMAIL } from "@/lib/email-service";
import type {
  StaffMember,
  Position,
  WeeklyAssignment,
  LeaveRecord,
} from "@/lib/types";

describe("[QWEN3] Intra-Week Leave Substitution Plan (substitution-logic.ts)", () => {
  const refDate = new Date("2026-11-16T08:00:00Z"); // Thứ 2, tuần 2026-11-16
  const monDate = "2026-11-16"; // Thứ 2 (trong tuần)
  const tueDate = "2026-11-17"; // Thứ 3 (trong tuần)
  const nextMonDate = "2026-11-23"; // Thứ 2 tuần sau (ngoài tuần)

  const mockStaff: StaffMember[] = [
    {
      id: "st-thao",
      name: "Trần Bích Thảo",
      code: "DD09",
      email: "thao@test.com",
      role: "viewer",
      positionIds: ["pos-sieuam"],
      active: true,
      prefersOvertime: false,
    },
    {
      id: "st-lyna",
      name: "Nguyễn Lyna",
      code: "DD21",
      email: "lyna@test.com",
      role: "viewer",
      positionIds: ["pos-sieuam", "pos-tiepnhan"],
      active: true,
      prefersOvertime: false,
    },
    {
      id: "st-pa",
      name: "Lê Phúc Anh",
      code: "DD20",
      email: "pa@test.com",
      role: "viewer",
      positionIds: ["pos-tiepnhan"],
      active: true,
      prefersOvertime: false,
    },
    {
      id: "st-thuy",
      name: "Đỗ Thị Thu Thủy",
      code: "DD11",
      email: "thuy@test.com",
      role: "viewer",
      positionIds: ["pos-tiepnhan"],
      active: true,
      prefersOvertime: false,
    },
    {
      id: "st-nhien",
      name: "Đoàn Thị Mỹ Nhiên",
      code: "DD06",
      email: "nhien@test.com",
      role: "viewer",
      positionIds: ["pos-dalieu", "pos-csd"],
      active: true,
      prefersOvertime: false,
    },
    {
      id: "st-ailien",
      name: "Trần Ái Liên",
      code: "DD12",
      email: "ailien@test.com",
      role: "viewer",
      positionIds: ["pos-dalieu", "pos-csd"],
      active: true,
      prefersOvertime: false,
    },
  ];

  const mockPositions: Position[] = [
    {
      id: "pos-sieuam",
      name: "Phòng Siêu âm (P1.6)",
      area: "Khu vực 1",
      staffOrder: ["st-thao", "st-lyna"],
    },
    {
      id: "pos-tiepnhan",
      name: "Bàn Tiếp nhận",
      area: "Sảnh",
      staffOrder: ["st-lyna", "st-pa", "st-thuy"],
    },
    {
      id: "pos-dalieu",
      name: "Phòng khám Da liễu (P2.6)",
      area: "Khu vực 2",
      staffOrder: ["st-nhien", "st-ailien"],
    },
  ];

  describe("1. Kiểm tra nhận diện ngày trong tuần (isIntraWeekDate)", () => {
    it("Nhận diện đúng các ngày Thứ 2 đến Thứ 6 trong tuần hiện tại", () => {
      expect(isIntraWeekDate(monDate, refDate)).toBe(true);
      expect(isIntraWeekDate(tueDate, refDate)).toBe(true);
      expect(isIntraWeekDate("2026-11-18", refDate)).toBe(true); // Thứ 4
      expect(isIntraWeekDate("2026-11-19", refDate)).toBe(true); // Thứ 5
      expect(isIntraWeekDate("2026-11-20", refDate)).toBe(true); // Thứ 6
    });

    it("Loại trừ Thứ 7 và Chủ Nhật dù nằm trong tuần hiện tại (chỉ gợi ý T2–T6)", () => {
      expect(isIntraWeekDate("2026-11-21", refDate)).toBe(false); // Thứ 7
      expect(isIntraWeekDate("2026-11-22", refDate)).toBe(false); // Chủ Nhật
    });

    it("Nhận diện ngày tuần sau và tuần trước không thuộc tuần hiện tại", () => {
      expect(isIntraWeekDate(nextMonDate, refDate)).toBe(false);
      expect(isIntraWeekDate("2026-11-13", refDate)).toBe(false); // Thứ 6 tuần trước
    });

    it("Hoạt động chính xác theo múi giờ Việt Nam (UTC+7) tại ranh giới 00:30 Thứ Hai trên server UTC", () => {
      // 2026-12-13T17:30:00Z = 00:30 Thứ Hai 14/12/2026 (giờ Việt Nam)
      const vnMonEarly = new Date("2026-12-13T17:30:00Z");
      expect(isIntraWeekDate("2026-12-14", vnMonEarly)).toBe(true); // T2 tuần mới ở VN
      expect(isIntraWeekDate("2026-12-18", vnMonEarly)).toBe(true); // T6 tuần mới ở VN
      expect(isIntraWeekDate("2026-12-19", vnMonEarly)).toBe(false); // T7 không gợi ý
      expect(isIntraWeekDate("2026-12-11", vnMonEarly)).toBe(false); // T6 tuần trước
    });
  });

  describe("2. Kế hoạch thay thế cho ca nghỉ phép đột xuất (generateLeaveSubstitutionPlan)", () => {
    it("Không kích hoạt kế hoạch thay thế khi ca nghỉ rơi vào tuần sau (dù chưa có hay đã có lịch tuần)", () => {
      // Kịch bản thực tế 09/12/2026 (Thứ 4): đăng ký nghỉ 14/12/2026 (Thứ 2 tuần sau) dù weeklySchedule đã có lịch tuần sau
      const decWedRef = new Date("2026-12-09T06:51:35Z"); // 13:51 VN, Thứ 4 09/12/2026
      const nextWeekSchedule: WeeklyAssignment[] = [
        {
          id: "w-next-mon",
          weekStart: "2026-12-14",
          date: "2026-12-14",
          shift: "morning",
          positionId: "pos-sieuam",
          staffId: "st-thao",
          source: "manual",
          status: "published",
        },
      ];

      const plan = generateLeaveSubstitutionPlan({
        slots: [{ date: "2026-12-14", shift: "morning" }],
        targetStaff: mockStaff[0],
        staff: mockStaff,
        positions: mockPositions,
        weeklySchedule: nextWeekSchedule,
        templateSchedule: [],
        leaveRequests: [],
        referenceDate: decWedRef,
      });

      expect(plan.hasIntraWeekSlots).toBe(false);
      expect(plan.items.length).toBe(0);
      expect(renderSubstitutionPlanHtml(plan, "https://nurseflow.example")).toBe("");
    });

    it("Không kích hoạt kế hoạch thay thế khi ca nghỉ rơi vào Thứ 7 của tuần hiện tại", () => {
      const satSchedule: WeeklyAssignment[] = [
        {
          id: "w-sat",
          weekStart: "2026-11-16",
          date: "2026-11-21",
          shift: "morning",
          positionId: "pos-sieuam",
          staffId: "st-thao",
          source: "manual",
          status: "published",
        },
      ];

      const plan = generateLeaveSubstitutionPlan({
        slots: [{ date: "2026-11-21", shift: "morning" }],
        targetStaff: mockStaff[0],
        staff: mockStaff,
        positions: mockPositions,
        weeklySchedule: satSchedule,
        templateSchedule: [],
        leaveRequests: [],
        referenceDate: refDate,
      });

      expect(plan.hasIntraWeekSlots).toBe(false);
      expect(plan.items.length).toBe(0);
    });

    it("Phát hiện ca trong tuần nhưng nhân sự không có lịch phân công trực", () => {
      const plan = generateLeaveSubstitutionPlan({
        slots: [{ date: monDate, shift: "morning" }],
        targetStaff: mockStaff[0], // Bích Thảo
        staff: mockStaff,
        positions: mockPositions,
        weeklySchedule: [], // Không có lịch
        templateSchedule: [],
        leaveRequests: [],
        referenceDate: refDate,
      });

      expect(plan.hasIntraWeekSlots).toBe(true);
      expect(plan.items.length).toBe(0); // Không bị khuyết vị trí nào
    });

    it("Phát hiện vị trí bị khuyết từ weekly_schedule và đề xuất ứng viên thay thế phù hợp", () => {
      // Giả lập: Bích Thảo được phân công trực Siêu âm sáng Thứ 2
      const weeklySchedule: WeeklyAssignment[] = [
        {
          id: "w1",
          weekStart: "2026-11-16",
          date: monDate,
          shift: "morning",
          positionId: "pos-sieuam",
          staffId: "st-thao",
          source: "manual",
          status: "published",
        },
      ];

      // Bích Thảo xin nghỉ phép đột xuất sáng Thứ 2
      const plan = generateLeaveSubstitutionPlan({
        slots: [{ date: monDate, shift: "morning" }],
        targetStaff: mockStaff[0], // Bích Thảo
        staff: mockStaff,
        positions: mockPositions,
        weeklySchedule,
        leaveRequests: [],
        referenceDate: refDate,
      });

      expect(plan.hasIntraWeekSlots).toBe(true);
      expect(plan.items.length).toBe(1);

      const item = plan.items[0];
      expect(item.positionId).toBe("pos-sieuam");
      expect(item.positionName).toBe("Phòng Siêu âm (P1.6)");
      expect(item.vacatedStaffId).toBe("st-thao");
      expect(item.shift).toBe("morning");

      // Lyna là người hỗ trợ thường trực Siêu âm (matchBackupStaff trong FIXED_ROOM_STAFF_RULES)
      expect(item.candidates.length).toBeGreaterThan(0);
      expect(item.candidates[0].staffId).toBe("st-lyna");
      expect(item.candidates[0].isFree).toBe(true); // Chưa có ca nào trong buổi
      expect(item.candidates[0].reasons.some((r) => r.includes("Siêu âm"))).toBe(true);
    });

    it("Tự động fallback sang lịch tuần gần nhất cùng thứ/ca nếu tuần hiện tại chưa có lịch", () => {
      // Giả lập lịch tuần trước (Thứ 2, 2026-11-09): Mỹ Nhiên trực Da liễu
      const prevWeekSchedule: WeeklyAssignment[] = [
        {
          id: "w-prev-1",
          weekStart: "2026-11-09",
          date: "2026-11-09", // Thứ 2 tuần trước
          shift: "morning",
          positionId: "pos-dalieu",
          staffId: "st-nhien",
          source: "manual",
          status: "published",
        },
      ];

      // Mỹ Nhiên xin nghỉ Thứ 2 sáng tuần hiện tại (2026-11-16 chưa sinh lịch)
      const plan = generateLeaveSubstitutionPlan({
        slots: [{ date: monDate, shift: "morning" }],
        targetStaff: mockStaff[4], // Mỹ Nhiên
        staff: mockStaff,
        positions: mockPositions,
        weeklySchedule: prevWeekSchedule,
        leaveRequests: [],
        referenceDate: refDate,
      });

      expect(plan.hasIntraWeekSlots).toBe(true);
      expect(plan.items.length).toBe(1);
      expect(plan.items[0].positionId).toBe("pos-dalieu");
      expect(plan.items[0].vacatedStaffId).toBe("st-nhien");

      // Ứng viên thay thế hàng đầu cho Da liễu khi Nhiên nghỉ là Ái Liên
      expect(plan.items[0].candidates[0].staffId).toBe("st-ailien");
    });

    it("Loại trừ ứng viên đang nghỉ phép hoặc đi học khỏi danh sách gợi ý", () => {
      const weeklySchedule: WeeklyAssignment[] = [
        {
          id: "w1",
          weekStart: "2026-11-16",
          date: monDate,
          shift: "morning",
          positionId: "pos-sieuam",
          staffId: "st-thao",
          source: "manual",
          status: "published",
        },
      ];

      // Giả lập: Lyna cũng có đơn nghỉ phép cùng buổi sáng Thứ 2
      const leaveRequests: LeaveRecord[] = [
        {
          id: "l-lyna",
          staffId: "st-lyna",
          date: monDate,
          shift: "morning",
          reason: "phep",
          status: "approved",
        },
      ];

      const plan = generateLeaveSubstitutionPlan({
        slots: [{ date: monDate, shift: "morning" }],
        targetStaff: mockStaff[0], // Bích Thảo
        staff: mockStaff,
        positions: mockPositions,
        weeklySchedule,
        leaveRequests,
        referenceDate: refDate,
      });

      expect(plan.items.length).toBe(1);
      // Lyna không được xuất hiện trong danh sách gợi ý do bận nghỉ
      expect(plan.items[0].candidates.some((c) => c.staffId === "st-lyna")).toBe(false);
    });

    it("Xử lý đúng ca nghỉ cả ngày (full-day) bằng cách rà soát cả Sáng và Chiều", () => {
      const weeklySchedule: WeeklyAssignment[] = [
        {
          id: "w-morn",
          weekStart: "2026-11-16",
          date: monDate,
          shift: "morning",
          positionId: "pos-sieuam",
          staffId: "st-thao",
          source: "manual",
          status: "published",
        },
        {
          id: "w-after",
          weekStart: "2026-11-16",
          date: monDate,
          shift: "afternoon",
          positionId: "pos-sieuam",
          staffId: "st-thao",
          source: "manual",
          status: "published",
        },
      ];

      const plan = generateLeaveSubstitutionPlan({
        slots: [{ date: monDate, shift: "full-day" }],
        targetStaff: mockStaff[0],
        staff: mockStaff,
        positions: mockPositions,
        weeklySchedule,
        leaveRequests: [],
        referenceDate: refDate,
      });

      expect(plan.items.length).toBe(2);
      expect(plan.items[0].shift).toBe("morning");
      expect(plan.items[1].shift).toBe("afternoon");
    });
  });

  describe("3. Khối giao diện HTML gửi Email (renderSubstitutionPlanHtml)", () => {
    it("Trả về chuỗi rỗng khi không có vị trí bị khuyết trong tuần", () => {
      const html = renderSubstitutionPlanHtml(
        { hasIntraWeekSlots: false, weekStart: "2026-11-16", items: [] },
        "http://localhost:3000"
      );
      expect(html).toBe("");
    });

    it("Render đúng khối giao diện Teal, nút mở phân phòng và không chứa bất kỳ màu tím nào", () => {
      const samplePlan = {
        hasIntraWeekSlots: true,
        weekStart: "2026-11-16",
        items: [
          {
            date: monDate,
            dateLabel: "16/11 (Thứ Hai)",
            shift: "morning" as const,
            shiftLabel: "Sáng",
            positionId: "pos-sieuam",
            positionName: "Phòng Siêu âm (P1.6)",
            vacatedStaffId: "st-thao",
            vacatedStaffName: "Trần Bích Thảo",
            vacatedStaffCode: "DD09",
            candidates: [
              {
                staffId: "st-lyna",
                staffName: "Nguyễn Lyna",
                staffCode: "DD21",
                reasons: ["Hỗ trợ Siêu âm", "Rảnh chưa có ca"],
                score: 1500,
                isFree: true,
              },
            ],
          },
        ],
      };

      const html = renderSubstitutionPlanHtml(samplePlan, "http://localhost:3000");

      expect(html).toContain("Kế hoạch gợi ý thay thế vị trí phép đột xuất (Tuần này)");
      expect(html).toContain("Phòng Siêu âm (P1.6)");
      expect(html).toContain("Nguyễn Lyna");
      expect(html).toContain("Rảnh ca");
      expect(html).toContain("room-assignment?week=2026-11-16&openAdjust=1");

      // [P0-UI-01] Purple Ban: Tuyệt đối không chứa bất kỳ mã màu tím nào
      expect(html.toLowerCase()).not.toContain("#7e22ce");
      expect(html.toLowerCase()).not.toContain("#a855f7");
      expect(html.toLowerCase()).not.toContain("#9333ea");
      expect(html.toLowerCase()).not.toContain("#c084fc");
      expect(html.toLowerCase()).not.toContain("purple");
      expect(html.toLowerCase()).not.toContain("fuchsia");
      expect(html.toLowerCase()).not.toContain("violet");
    });
  });

  describe("4. Cấu hình người nhận Quản lý và ĐD Nghĩa", () => {
    it("Xác nhận đúng email Quản lý và ĐD Nghĩa theo chuẩn", () => {
      expect(ADMIN_APPROVER_EMAIL).toBe("tienmed@gmail.com");
      expect(NOTIFY_BCC_EMAIL).toBe("nghiadn.pk@pnt.edu.vn");
    });
  });

  describe("5. Cơ chế Token 1-Click xác nhận thay thế vị trí", () => {
    it("Tạo và xác thực token 1-click thành công với chữ ký HMAC hợp lệ", () => {
      const payload = {
        weekStart: "2026-11-16",
        vacatedStaffId: "st-thao",
        vacatedStaffName: "Trần Bích Thảo",
        assignments: [
          {
            date: "2026-11-16",
            shift: "morning" as const,
            positionId: "pos-sieuam",
            positionName: "Phòng Siêu âm (P1.6)",
            vacatedStaffId: "st-thao",
            vacatedStaffName: "Trần Bích Thảo",
            substituteStaffId: "st-lyna",
            substituteStaffName: "Nguyễn Lyna",
            substituteStaffCode: "DD21",
            substituteEmail: "lyna@test.com",
          },
        ],
        createdAt: Date.now(),
      };

      const token = createSubstituteConfirmToken(payload);
      expect(typeof token).toBe("string");
      expect(token).toContain(".");

      const verified = verifySubstituteConfirmToken(token);
      expect(verified).not.toBeNull();
      expect(verified?.vacatedStaffName).toBe("Trần Bích Thảo");
      expect(verified?.assignments.length).toBe(1);
      expect(verified?.assignments[0].substituteStaffName).toBe("Nguyễn Lyna");
    });

    it("Từ chối token nếu bị sửa đổi giả mạo (tampered token)", () => {
      const payload = {
        weekStart: "2026-11-16",
        vacatedStaffId: "st-thao",
        vacatedStaffName: "Trần Bích Thảo",
        assignments: [],
        createdAt: Date.now(),
      };

      const token = createSubstituteConfirmToken(payload);
      const parts = token.split(".");
      const tamperedToken = `${parts[0]}tampered.${parts[1]}`;

      const verified = verifySubstituteConfirmToken(tamperedToken);
      expect(verified).toBeNull();
    });

    it("Email HTML chứa khối đề xuất 1-click và link xác nhận thay thế", () => {
      const samplePlan = {
        hasIntraWeekSlots: true,
        weekStart: "2026-11-16",
        items: [
          {
            date: monDate,
            dateLabel: "16/11 (Thứ Hai)",
            shift: "morning" as const,
            shiftLabel: "Sáng",
            positionId: "pos-sieuam",
            positionName: "Phòng Siêu âm (P1.6)",
            vacatedStaffId: "st-thao",
            vacatedStaffName: "Trần Bích Thảo",
            vacatedStaffCode: "DD09",
            assignedSubstitute: {
              staffId: "st-lyna",
              staffName: "Nguyễn Lyna",
              staffCode: "DD21",
              reasons: ["Hỗ trợ Siêu âm", "Rảnh chưa có ca"],
              score: 1500,
              isFree: true,
              email: "lyna@test.com",
            },
            candidates: [
              {
                staffId: "st-lyna",
                staffName: "Nguyễn Lyna",
                staffCode: "DD21",
                reasons: ["Hỗ trợ Siêu âm", "Rảnh chưa có ca"],
                score: 1500,
                isFree: true,
              },
            ],
          },
        ],
      };

      const html = renderSubstitutionPlanHtml(samplePlan, "https://nurseflow.local");
      expect(html).toContain("Đề xuất phân công thay thế (1-Click duyệt nhanh)");
      expect(html).toContain("/api/schedule/substitute-confirm?token=");
      expect(html).toContain("1-CLICK: ĐỒNG Ý CÁC VỊ TRÍ THAY THẾ & BÁO NHÂN SỰ");
    });
  });
});
