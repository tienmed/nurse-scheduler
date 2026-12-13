import { describe, expect, it } from "vitest";
import { ADMIN_APPROVER_EMAIL, NOTIFY_BCC_EMAIL } from "@/lib/email-service";
import { shouldSkipManagerBccForAutoApprovedLeave } from "@/lib/leave-lifecycle";
import {
  ADVANCE_LEAVE_LOCK_DAYS,
  evaluateSlotQuota,
  getDaysInAdvance,
  isQuotaExemptStaff,
  LEAVE_QUOTA_LIMIT,
  STUDY_QUOTA_LIMIT,
} from "@/lib/leave-logic";
import type { LeaveRecord, StaffMember } from "@/lib/types";

describe("[QWEN3] Leave Auto-Approval & Notification Rules (leave-logic.ts)", () => {
  const testDate = "2026-05-11"; // Thứ 2

  describe("Hằng số định mức chuẩn", () => {
    it("Định mức nghỉ phép thông thường là 2 người/buổi", () => {
      expect(LEAVE_QUOTA_LIMIT).toBe(2);
    });

    it("Định mức nghỉ đi học là 3 người/buổi", () => {
      expect(STUDY_QUOTA_LIMIT).toBe(3);
    });
  });

  describe("Quy tắc tự động duyệt nghỉ phép (Người thứ 1 hoặc thứ 2 trong buổi)", () => {
    it("Tự động duyệt khi là người đầu tiên đăng ký ca sáng (0 người đã nghỉ)", () => {
      const result = evaluateSlotQuota({
        slot: { date: testDate, shift: "morning", reason: "phep" },
        existingLeaves: [],
        targetStaffId: "nurse-new",
      });

      expect(result.status).toBe("approved");
      expect(result.isAutoApproved).toBe(true);
      expect(result.isAutoApprovedLeave).toBe(true);
      expect(result.isQuotaExceeded).toBe(false);
      expect(result.morningCount).toBe(0);
      expect(result.relevantCount).toBe(0);
    });

    it("Tự động duyệt khi là người thứ 2 đăng ký ca sáng (đã có 1 người nghỉ)", () => {
      const existing: LeaveRecord[] = [
        {
          id: "l1",
          staffId: "nurse-01",
          date: testDate,
          shift: "morning",
          reason: "phep",
          status: "approved",
        },
      ];

      const result = evaluateSlotQuota({
        slot: { date: testDate, shift: "morning", reason: "phep" },
        existingLeaves: existing,
        targetStaffId: "nurse-new",
      });

      expect(result.status).toBe("approved");
      expect(result.isAutoApproved).toBe(true);
      expect(result.isAutoApprovedLeave).toBe(true);
      expect(result.isQuotaExceeded).toBe(false);
      expect(result.morningCount).toBe(1);
      expect(result.relevantCount).toBe(1);
    });

    it("Chuyển sang pending (chờ Quản lý duyệt) khi là người thứ 3 đăng ký ca sáng (đã có 2 người nghỉ)", () => {
      const existing: LeaveRecord[] = [
        { id: "l1", staffId: "nurse-01", date: testDate, shift: "morning", reason: "phep", status: "approved" },
        { id: "l2", staffId: "nurse-02", date: testDate, shift: "morning", reason: "phep", status: "approved" },
      ];

      const result = evaluateSlotQuota({
        slot: { date: testDate, shift: "morning", reason: "phep" },
        existingLeaves: existing,
        targetStaffId: "nurse-new",
      });

      expect(result.status).toBe("pending");
      expect(result.isAutoApproved).toBe(false);
      expect(result.isAutoApprovedLeave).toBe(false);
      expect(result.isQuotaExceeded).toBe(true);
      expect(result.morningCount).toBe(2);
      expect(result.relevantCount).toBe(2);
    });

    it("Tự động duyệt khi là người đầu tiên hoặc thứ 2 ca chiều", () => {
      const existing: LeaveRecord[] = [
        { id: "l1", staffId: "nurse-01", date: testDate, shift: "afternoon", reason: "phep", status: "approved" },
      ];

      const result = evaluateSlotQuota({
        slot: { date: testDate, shift: "afternoon", reason: "phep" },
        existingLeaves: existing,
        targetStaffId: "nurse-new",
      });

      expect(result.status).toBe("approved");
      expect(result.isAutoApprovedLeave).toBe(true);
      expect(result.afternoonCount).toBe(1);
      expect(result.relevantCount).toBe(1);
    });

    it("Chuyển sang pending khi là người thứ 3 đăng ký ca chiều (đã có 2 người nghỉ)", () => {
      const existing: LeaveRecord[] = [
        { id: "l1", staffId: "nurse-01", date: testDate, shift: "afternoon", reason: "phep", status: "approved" },
        { id: "l2", staffId: "nurse-02", date: testDate, shift: "afternoon", reason: "phep", status: "approved" },
      ];

      const result = evaluateSlotQuota({
        slot: { date: testDate, shift: "afternoon", reason: "phep" },
        existingLeaves: existing,
        targetStaffId: "nurse-new",
      });

      expect(result.status).toBe("pending");
      expect(result.isQuotaExceeded).toBe(true);
      expect(result.afternoonCount).toBe(2);
    });

    it("Cô lập giữa buổi sáng và chiều: Sáng đủ 2 người nghỉ, đăng ký ca chiều vẫn tự động duyệt ngay", () => {
      const existing: LeaveRecord[] = [
        { id: "l1", staffId: "nurse-01", date: testDate, shift: "morning", reason: "phep", status: "approved" },
        { id: "l2", staffId: "nurse-02", date: testDate, shift: "morning", reason: "phep", status: "approved" },
      ];

      const result = evaluateSlotQuota({
        slot: { date: testDate, shift: "afternoon", reason: "phep" },
        existingLeaves: existing,
        targetStaffId: "nurse-new",
      });

      // Buổi chiều chưa có ai nghỉ (0 người) -> Tự động duyệt ngay!
      expect(result.status).toBe("approved");
      expect(result.isAutoApprovedLeave).toBe(true);
      expect(result.isQuotaExceeded).toBe(false);
      expect(result.afternoonCount).toBe(0);
    });

    it("Tự động duyệt ca cả ngày khi cả sáng và chiều đều < 2 người", () => {
      const existing: LeaveRecord[] = [
        { id: "l1", staffId: "nurse-01", date: testDate, shift: "morning", reason: "phep", status: "approved" },
        { id: "l2", staffId: "nurse-02", date: testDate, shift: "afternoon", reason: "phep", status: "approved" },
      ];

      const result = evaluateSlotQuota({
        slot: { date: testDate, shift: "full-day", reason: "phep" },
        existingLeaves: existing,
        targetStaffId: "nurse-new",
      });

      expect(result.status).toBe("approved");
      expect(result.isAutoApprovedLeave).toBe(true);
      expect(result.isQuotaExceeded).toBe(false);
      expect(result.morningCount).toBe(1);
      expect(result.afternoonCount).toBe(1);
      expect(result.relevantCount).toBe(1);
    });

    it("Chuyển sang pending ca cả ngày nếu một trong hai buổi đã đủ 2 người", () => {
      const existing: LeaveRecord[] = [
        { id: "l1", staffId: "nurse-01", date: testDate, shift: "morning", reason: "phep", status: "approved" },
        { id: "l2", staffId: "nurse-02", date: testDate, shift: "morning", reason: "phep", status: "approved" },
      ];

      const result = evaluateSlotQuota({
        slot: { date: testDate, shift: "full-day", reason: "phep" },
        existingLeaves: existing,
        targetStaffId: "nurse-new",
      });

      expect(result.status).toBe("pending");
      expect(result.isAutoApprovedLeave).toBe(false);
      expect(result.isQuotaExceeded).toBe(true);
      expect(result.morningCount).toBe(2);
      expect(result.afternoonCount).toBe(0);
      expect(result.relevantCount).toBe(2);
    });

    it("Ca cả ngày của nhân sự khác tính đồng thời vào cả sáng và chiều", () => {
      const existing: LeaveRecord[] = [
        { id: "l1", staffId: "nurse-01", date: testDate, shift: "full-day", reason: "phep", status: "approved" },
      ];

      // Đăng ký ca sáng: đã có 1 người (ca cả ngày l1)
      const resMorning = evaluateSlotQuota({
        slot: { date: testDate, shift: "morning", reason: "phep" },
        existingLeaves: existing,
        targetStaffId: "nurse-new",
      });
      expect(resMorning.status).toBe("approved");
      expect(resMorning.morningCount).toBe(1);

      // Đăng ký ca chiều: đã có 1 người (ca cả ngày l1)
      const resAfternoon = evaluateSlotQuota({
        slot: { date: testDate, shift: "afternoon", reason: "phep" },
        existingLeaves: existing,
        targetStaffId: "nurse-new",
      });
      expect(resAfternoon.status).toBe("approved");
      expect(resAfternoon.afternoonCount).toBe(1);
    });

    it("Ca đi học (dihoc) không làm ảnh hưởng định mức 2 người của nghỉ phép (phep)", () => {
      const existing: LeaveRecord[] = [
        { id: "l1", staffId: "nurse-01", date: testDate, shift: "morning", reason: "dihoc", status: "approved" },
        { id: "l2", staffId: "nurse-02", date: testDate, shift: "morning", reason: "dihoc", status: "approved" },
      ];

      const result = evaluateSlotQuota({
        slot: { date: testDate, shift: "morning", reason: "phep" },
        existingLeaves: existing,
        targetStaffId: "nurse-new",
      });

      // Dù có 2 người đi học, nghỉ phép vẫn tính là người đầu tiên
      expect(result.status).toBe("approved");
      expect(result.isAutoApprovedLeave).toBe(true);
      expect(result.morningCount).toBe(0);
    });

    it("Bản ghi bị từ chối (rejected) không tính vào số lượng người nghỉ", () => {
      const existing: LeaveRecord[] = [
        { id: "l1", staffId: "nurse-01", date: testDate, shift: "morning", reason: "phep", status: "rejected" },
        { id: "l2", staffId: "nurse-02", date: testDate, shift: "morning", reason: "phep", status: "rejected" },
      ];

      const result = evaluateSlotQuota({
        slot: { date: testDate, shift: "morning", reason: "phep" },
        existingLeaves: existing,
        targetStaffId: "nurse-new",
      });

      expect(result.status).toBe("approved");
      expect(result.isAutoApprovedLeave).toBe(true);
      expect(result.morningCount).toBe(0);
    });

    it("Bản ghi của chính nhân sự mục tiêu không tự tính làm vượt định mức của chính mình", () => {
      const existing: LeaveRecord[] = [
        { id: "l1", staffId: "nurse-self", date: testDate, shift: "morning", reason: "phep", status: "pending" },
      ];

      const result = evaluateSlotQuota({
        slot: { date: testDate, shift: "morning", reason: "phep" },
        existingLeaves: existing,
        targetStaffId: "nurse-self",
      });

      expect(result.status).toBe("approved");
      expect(result.morningCount).toBe(0);
    });

    it("Ca do Quản trị viên đăng ký hộ luôn luôn được duyệt chính thức ngay lập tức", () => {
      const existing: LeaveRecord[] = [
        { id: "l1", staffId: "nurse-01", date: testDate, shift: "morning", reason: "phep", status: "approved" },
        { id: "l2", staffId: "nurse-02", date: testDate, shift: "morning", reason: "phep", status: "approved" },
        { id: "l3", staffId: "nurse-03", date: testDate, shift: "morning", reason: "phep", status: "approved" },
      ];

      const result = evaluateSlotQuota({
        slot: { date: testDate, shift: "morning", reason: "phep" },
        existingLeaves: existing,
        targetStaffId: "nurse-new",
        isRegisteredByAdmin: true,
      });

      expect(result.status).toBe("approved");
      expect(result.isQuotaExceeded).toBe(false);
    });
  });

  describe("Quy tắc ca đi học (dihoc) và nghỉ ốm (om) [QWEN3]", () => {
    it("Đi học (dihoc) hoàn toàn không tính quota khi đăng ký (kể cả khi buổi đã có 3+ người nghỉ/đi học)", () => {
      const existing: LeaveRecord[] = [
        { id: "l1", staffId: "nurse-01", date: testDate, shift: "morning", reason: "phep", status: "approved" },
        { id: "l2", staffId: "nurse-02", date: testDate, shift: "morning", reason: "dihoc", status: "approved" },
        { id: "l3", staffId: "nurse-03", date: testDate, shift: "morning", reason: "om", status: "approved" },
      ];

      const result = evaluateSlotQuota({
        slot: { date: testDate, shift: "morning", reason: "dihoc" },
        existingLeaves: existing,
        targetStaffId: "nurse-new",
      });

      expect(result.status).toBe("approved");
      expect(result.isAutoApprovedStudy).toBe(true);
      expect(result.isQuotaExceeded).toBe(false);
      expect(result.isBlockedByAdvanceQuota).toBe(false);
      expect(result.quotaLimit).toBe(0);
    });

    it("Nghỉ ốm (om) không ràng buộc quota khi đăng ký nhưng BẮT BUỘC chờ Quản lý duyệt (pending), kể cả ngày trống", () => {
      const resultEmptyDay = evaluateSlotQuota({
        slot: { date: testDate, shift: "morning", reason: "om" },
        existingLeaves: [],
        targetStaffId: "nurse-new",
      });

      expect(resultEmptyDay.status).toBe("pending");
      expect(resultEmptyDay.isAutoApproved).toBe(false);
      expect(resultEmptyDay.isQuotaExceeded).toBe(false);
      expect(resultEmptyDay.isBlockedByAdvanceQuota).toBe(false);

      const fullExisting: LeaveRecord[] = [
        { id: "l1", staffId: "nurse-01", date: testDate, shift: "morning", reason: "phep", status: "approved" },
        { id: "l2", staffId: "nurse-02", date: testDate, shift: "morning", reason: "phep", status: "approved" },
      ];

      const resultFullDay = evaluateSlotQuota({
        slot: { date: testDate, shift: "morning", reason: "om" },
        existingLeaves: fullExisting,
        targetStaffId: "nurse-new",
        referenceDate: "2026-04-01",
      });

      expect(resultFullDay.status).toBe("pending");
      expect(resultFullDay.isAutoApproved).toBe(false);
      expect(resultFullDay.isQuotaExceeded).toBe(false);
      expect(resultFullDay.isBlockedByAdvanceQuota).toBe(false);
    });

    it("Nghỉ ốm (om) VẪN được tính vào nhân sự nghỉ trong ngày khi xét quota cho đơn nghỉ phép (phep)", () => {
      const existing: LeaveRecord[] = [
        { id: "l1", staffId: "nurse-01", date: testDate, shift: "morning", reason: "phep", status: "approved" },
        { id: "l2", staffId: "nurse-02", date: testDate, shift: "morning", reason: "om", status: "pending" },
        { id: "l3", staffId: "nurse-03", date: testDate, shift: "morning", reason: "dihoc", status: "approved" },
      ];

      const result = evaluateSlotQuota({
        slot: { date: testDate, shift: "morning", reason: "phep" },
        existingLeaves: existing,
        targetStaffId: "nurse-new",
      });

      // Tính nurse-01 (phep) + nurse-02 (om) = 2 người; bỏ qua nurse-03 (dihoc) -> vượt quota 2 người/buổi
      expect(result.morningCount).toBe(2);
      expect(result.relevantCount).toBe(2);
      expect(result.isQuotaExceeded).toBe(true);
      expect(result.status).toBe("pending");
    });
  });

  describe("Cấu hình Email thông báo đã duyệt (BCC cả ĐD Nghĩa và tienmed)", () => {
    it("Định nghĩa đúng địa chỉ Quản lý tienmed và ĐD Nghĩa", () => {
      expect(ADMIN_APPROVER_EMAIL).toBe("tienmed@gmail.com");
      expect(NOTIFY_BCC_EMAIL).toBe("nghiadn.pk@pnt.edu.vn");
    });

    it("Danh sách BCC chứa cả ĐD Nghĩa và tienmed khi gửi thông báo duyệt", () => {
      const staffEmail = "nurse01@pnt.edu.vn";
      const bccList = [NOTIFY_BCC_EMAIL, ADMIN_APPROVER_EMAIL].filter(
        (email) => email.toLowerCase() !== staffEmail.toLowerCase(),
      );

      expect(bccList).toContain("nghiadn.pk@pnt.edu.vn");
      expect(bccList).toContain("tienmed@gmail.com");
      expect(bccList.length).toBe(2);
    });

    it("Tự động loại bỏ chính email người nhận khỏi danh sách BCC nếu trùng lặp (trường hợp tienmed đăng ký)", () => {
      const staffEmail = "tienmed@gmail.com";
      const bccList = [NOTIFY_BCC_EMAIL, ADMIN_APPROVER_EMAIL].filter(
        (email) => email.toLowerCase() !== staffEmail.toLowerCase(),
      );

      expect(bccList).toEqual(["nghiadn.pk@pnt.edu.vn"]);
      expect(bccList).not.toContain("tienmed@gmail.com");
    });

    it("Tự động loại bỏ chính email người nhận khỏi danh sách BCC nếu trùng lặp (trường hợp ĐD Nghĩa đăng ký)", () => {
      const staffEmail = "nghiadn.pk@pnt.edu.vn";
      const bccList = [NOTIFY_BCC_EMAIL, ADMIN_APPROVER_EMAIL].filter(
        (email) => email.toLowerCase() !== staffEmail.toLowerCase(),
      );

      expect(bccList).toEqual(["tienmed@gmail.com"]);
      expect(bccList).not.toContain("nghiadn.pk@pnt.edu.vn");
    });
  });

  describe("[QWEN3] Miễn cơ số tính toán giới hạn nghỉ phép cho BS. Trịnh Trung Tiến & Bác sĩ", () => {
    const mockStaff: StaffMember[] = [
      {
        id: "st-bs-tien",
        name: "Trịnh Trung Tiến",
        code: "BS",
        email: "tienmed@gmail.com",
        role: "admin",
        positionIds: [],
        active: true,
        prefersOvertime: false,
      },
      {
        id: "st-bs-khanh",
        name: "Nguyễn Văn Khánh",
        code: "BS",
        email: "khanhnv@pnt.edu.vn",
        role: "admin",
        positionIds: [],
        active: true,
        prefersOvertime: false,
      },
      {
        id: "st-nurse-01",
        name: "Nguyễn Thị Hoa",
        code: "DD01",
        email: "hoant@pnt.edu.vn",
        role: "viewer",
        positionIds: ["pos-1"],
        active: true,
        prefersOvertime: false,
      },
      {
        id: "st-nurse-02",
        name: "Trần Thị Lan",
        code: "DD02",
        email: "lantt@pnt.edu.vn",
        role: "viewer",
        positionIds: ["pos-1"],
        active: true,
        prefersOvertime: false,
      },
      {
        id: "st-nurse-03",
        name: "Lê Văn Cường",
        code: "DD03",
        email: "cuonglv@pnt.edu.vn",
        role: "viewer",
        positionIds: ["pos-1"],
        active: true,
        prefersOvertime: false,
      },
    ];

    it("isQuotaExemptStaff nhận diện đúng BS. Trịnh Trung Tiến qua tên, email hoặc mã BS", () => {
      expect(isQuotaExemptStaff(mockStaff[0])).toBe(true);
      expect(isQuotaExemptStaff(undefined, "st-bs-tien", mockStaff)).toBe(true);
      expect(isQuotaExemptStaff({ id: "custom", name: "BS. Trịnh Trung Tiến", code: "BS", positionIds: [], email: "", role: "admin", active: true, prefersOvertime: false })).toBe(true);
      expect(isQuotaExemptStaff({ id: "custom2", name: "Bs Tien", code: "BS", positionIds: [], email: "bstien@pnt.edu.vn", role: "admin", active: true, prefersOvertime: false })).toBe(true);
      expect(isQuotaExemptStaff(mockStaff[1])).toBe(true); // code: "BS"
      expect(isQuotaExemptStaff(mockStaff[2])).toBe(false); // Điều dưỡng bình thường
    });

    it("Đơn của BS. Trịnh Trung Tiến luôn được duyệt và không bao giờ bị tính vượt định mức (kể cả khi ca đã có người nghỉ)", () => {
      const existing: LeaveRecord[] = [
        { id: "l1", staffId: "st-nurse-01", date: testDate, shift: "morning", reason: "phep", status: "approved" },
        { id: "l2", staffId: "st-nurse-02", date: testDate, shift: "morning", reason: "phep", status: "approved" },
      ];

      const result = evaluateSlotQuota({
        slot: { date: testDate, shift: "morning", reason: "phep" },
        existingLeaves: existing,
        targetStaffId: "st-bs-tien",
        allStaff: mockStaff,
      });

      expect(result.status).toBe("approved");
      expect(result.isAutoApproved).toBe(true);
      expect(result.isQuotaExceeded).toBe(false);
      expect(result.morningCount).toBe(0);
    });

    it("Ca nghỉ phép của BS. Trịnh Trung Tiến không bị tính vào cơ số 2 người/buổi của điều dưỡng", () => {
      // Giả sử BS. Tiến và ĐD Hoa đã đăng ký nghỉ ca sáng
      const existing: LeaveRecord[] = [
        { id: "l-tien", staffId: "st-bs-tien", date: testDate, shift: "morning", reason: "phep", status: "approved" },
        { id: "l-hoa", staffId: "st-nurse-01", date: testDate, shift: "morning", reason: "phep", status: "approved" },
      ];

      // ĐD Lan đăng ký vào cùng buổi sáng -> phải được tính là người thứ 2 (chỉ tính ĐD Hoa, bỏ qua BS. Tiến)
      const resultLan = evaluateSlotQuota({
        slot: { date: testDate, shift: "morning", reason: "phep" },
        existingLeaves: existing,
        targetStaffId: "st-nurse-02",
        allStaff: mockStaff,
      });

      expect(resultLan.status).toBe("approved");
      expect(resultLan.isAutoApproved).toBe(true);
      expect(resultLan.isQuotaExceeded).toBe(false);
      expect(resultLan.morningCount).toBe(1); // Chỉ đếm ĐD Hoa
      expect(resultLan.existingStaffNames).toEqual(["Nguyễn Thị Hoa"]); // Không chứa tên BS. Tiến trong cơ số tính hạn ngạch
    });

    it("Điều dưỡng thứ 3 đăng ký chỉ bị vượt định mức khi đã có đủ 2 điều dưỡng khác nghỉ (bỏ qua BS. Tiến)", () => {
      // Đã có: BS. Tiến, ĐD Hoa, ĐD Lan
      const existing: LeaveRecord[] = [
        { id: "l-tien", staffId: "st-bs-tien", date: testDate, shift: "morning", reason: "phep", status: "approved" },
        { id: "l-hoa", staffId: "st-nurse-01", date: testDate, shift: "morning", reason: "phep", status: "approved" },
        { id: "l-lan", staffId: "st-nurse-02", date: testDate, shift: "morning", reason: "phep", status: "approved" },
      ];

      // ĐD Cường là người thứ 3 (trong số điều dưỡng) -> chuyển sang pending (vượt định mức)
      const resultCuong = evaluateSlotQuota({
        slot: { date: testDate, shift: "morning", reason: "phep" },
        existingLeaves: existing,
        targetStaffId: "st-nurse-03",
        allStaff: mockStaff,
      });

      expect(resultCuong.status).toBe("pending");
      expect(resultCuong.isQuotaExceeded).toBe(true);
      expect(resultCuong.morningCount).toBe(2); // Chỉ đếm Hoa và Lan (2 người), không phải 3
      expect(resultCuong.existingStaffNames).toEqual(["Nguyễn Thị Hoa", "Trần Thị Lan"]);
    });
  });

  describe("[QWEN3] Quy tắc khóa đăng ký khi xin nghỉ phép trước >= 7 ngày và đã đủ 2 người/buổi", () => {
    const referenceDate = "2026-05-01"; // Giả lập ngày hiện tại theo giờ VN
    const day6Advance = "2026-05-07"; // Trước 6 ngày (< 7 ngày)
    const day7Advance = "2026-05-08"; // Trước đúng 7 ngày (>= 7 ngày)
    const day12Advance = "2026-05-13"; // Trước 12 ngày (>= 7 ngày)

    it("Hằng số ADVANCE_LEAVE_LOCK_DAYS là 7 ngày và getDaysInAdvance tính đúng ngày lịch", () => {
      expect(ADVANCE_LEAVE_LOCK_DAYS).toBe(7);
      expect(getDaysInAdvance(day6Advance, referenceDate)).toBe(6);
      expect(getDaysInAdvance(day7Advance, referenceDate)).toBe(7);
      expect(getDaysInAdvance(day12Advance, referenceDate)).toBe(12);
    });

    it("Khóa đăng ký ngay khi đăng ký trước đúng 7 ngày và buổi đã có 2 người (Chờ duyệt + Đã duyệt)", () => {
      const existing: LeaveRecord[] = [
        { id: "l1", staffId: "nurse-01", date: day7Advance, shift: "morning", reason: "phep", status: "approved" },
        { id: "l2", staffId: "nurse-02", date: day7Advance, shift: "morning", reason: "phep", status: "pending" },
      ];

      const result = evaluateSlotQuota({
        slot: { date: day7Advance, shift: "morning", reason: "phep" },
        existingLeaves: existing,
        targetStaffId: "nurse-03",
        referenceDate,
      });

      expect(result.daysInAdvance).toBe(7);
      expect(result.isQuotaExceeded).toBe(true);
      expect(result.isBlockedByAdvanceQuota).toBe(true);
      expect(result.isAutoApproved).toBe(false);
    });

    it("Khóa đăng ký khi đăng ký trước 12 ngày và buổi đã có >= 2 người", () => {
      const existing: LeaveRecord[] = [
        { id: "l1", staffId: "nurse-01", date: day12Advance, shift: "full-day", reason: "phep", status: "approved" },
        { id: "l2", staffId: "nurse-02", date: day12Advance, shift: "afternoon", reason: "phep", status: "approved" },
      ];

      const result = evaluateSlotQuota({
        slot: { date: day12Advance, shift: "full-day", reason: "phep" },
        existingLeaves: existing,
        targetStaffId: "nurse-03",
        referenceDate,
      });

      expect(result.daysInAdvance).toBe(12);
      expect(result.isQuotaExceeded).toBe(true);
      expect(result.isBlockedByAdvanceQuota).toBe(true);
    });

    it("KHÔNG khóa khi đăng ký trong vòng 6 ngày (< 7 ngày) dù đã đủ 2 người — vẫn cho gửi duyệt khẩn (pending)", () => {
      const existing: LeaveRecord[] = [
        { id: "l1", staffId: "nurse-01", date: day6Advance, shift: "morning", reason: "phep", status: "approved" },
        { id: "l2", staffId: "nurse-02", date: day6Advance, shift: "morning", reason: "phep", status: "approved" },
      ];

      const result = evaluateSlotQuota({
        slot: { date: day6Advance, shift: "morning", reason: "phep" },
        existingLeaves: existing,
        targetStaffId: "nurse-03",
        referenceDate,
      });

      expect(result.daysInAdvance).toBe(6);
      expect(result.isQuotaExceeded).toBe(true);
      expect(result.isBlockedByAdvanceQuota).toBe(false);
      expect(result.status).toBe("pending");
    });

    it("Phiếu nhiều ngày: chỉ khóa ngày vượt ngưỡng (>= 7 ngày & đủ 2 người), ngày khác đạt chuẩn vẫn tự động duyệt", () => {
      const existing: LeaveRecord[] = [
        { id: "l1", staffId: "nurse-01", date: day7Advance, shift: "morning", reason: "phep", status: "approved" },
        { id: "l2", staffId: "nurse-02", date: day7Advance, shift: "morning", reason: "phep", status: "approved" },
        { id: "l3", staffId: "nurse-01", date: day12Advance, shift: "morning", reason: "phep", status: "approved" },
      ];

      const blockedDay = evaluateSlotQuota({
        slot: { date: day7Advance, shift: "morning", reason: "phep" },
        existingLeaves: existing,
        targetStaffId: "nurse-03",
        referenceDate,
      });
      const autoApprovedDay = evaluateSlotQuota({
        slot: { date: day12Advance, shift: "morning", reason: "phep" },
        existingLeaves: existing,
        targetStaffId: "nurse-03",
        referenceDate,
      });

      expect(blockedDay.isBlockedByAdvanceQuota).toBe(true);
      expect(autoApprovedDay.isBlockedByAdvanceQuota).toBe(false);
      expect(autoApprovedDay.status).toBe("approved");
      expect(autoApprovedDay.isAutoApprovedLeave).toBe(true);
    });

    it("Admin đăng ký hộ và nhân sự miễn cơ số (BS) KHÔNG bị khóa dù trước >= 7 ngày và đã đủ 2 người", () => {
      const bsStaff: StaffMember = {
        id: "st-bs-tien",
        code: "BS",
        name: "BS. Trịnh Trung Tiến",
        email: "tienmed@gmail.com",
        role: "admin",
        positionIds: [],
        active: true,
        prefersOvertime: false,
      };
      const existing: LeaveRecord[] = [
        { id: "l1", staffId: "nurse-01", date: day12Advance, shift: "morning", reason: "phep", status: "approved" },
        { id: "l2", staffId: "nurse-02", date: day12Advance, shift: "morning", reason: "phep", status: "approved" },
      ];

      const adminResult = evaluateSlotQuota({
        slot: { date: day12Advance, shift: "morning", reason: "phep" },
        existingLeaves: existing,
        targetStaffId: "nurse-03",
        isRegisteredByAdmin: true,
        referenceDate,
      });
      const bsResult = evaluateSlotQuota({
        slot: { date: day12Advance, shift: "morning", reason: "phep" },
        existingLeaves: existing,
        targetStaffId: "st-bs-tien",
        allStaff: [bsStaff],
        referenceDate,
      });

      expect(adminResult.isBlockedByAdvanceQuota).toBe(false);
      expect(adminResult.status).toBe("approved");
      expect(bsResult.isBlockedByAdvanceQuota).toBe(false);
      expect(bsResult.status).toBe("approved");
    });

    it("Ca đi học (dihoc) hoàn toàn miễn quota và không bị khóa dù đăng ký trước >= 7 ngày", () => {
      const existing: LeaveRecord[] = [
        { id: "l1", staffId: "nurse-01", date: day12Advance, shift: "morning", reason: "dihoc", status: "approved" },
        { id: "l2", staffId: "nurse-02", date: day12Advance, shift: "morning", reason: "dihoc", status: "approved" },
        { id: "l3", staffId: "nurse-03", date: day12Advance, shift: "morning", reason: "dihoc", status: "approved" },
      ];

      const studyResult = evaluateSlotQuota({
        slot: { date: day12Advance, shift: "morning", reason: "dihoc" },
        existingLeaves: existing,
        targetStaffId: "nurse-04",
        referenceDate,
      });

      expect(studyResult.isQuotaExceeded).toBe(false);
      expect(studyResult.isBlockedByAdvanceQuota).toBe(false);
      expect(studyResult.status).toBe("approved");
    });
  });

  describe("[QWEN3] Quy tắc bỏ qua gửi email cho Tiến & Nghĩa khi tự động duyệt nghỉ phép tuần sau", () => {
    // Thứ 4 ngày 2026-12-16 (tuần hiện tại: T2 2026-12-14 -> T6 2026-12-18)
    const refWed = new Date("2026-12-16T03:00:00Z"); // 10:00 giờ VN

    it("Tắt gửi/BCC cho Tiến & Nghĩa (skipBcc = true) khi toàn bộ ca tự động duyệt thuộc tuần sau", () => {
      expect(
        shouldSkipManagerBccForAutoApprovedLeave(["2026-12-21", "2026-12-23"], refWed),
      ).toBe(true);
    });

    it("Vẫn gửi email cho Tiến & Nghĩa (skipBcc = false) khi có ca tự động duyệt rơi vào tuần hiện tại", () => {
      expect(
        shouldSkipManagerBccForAutoApprovedLeave(["2026-12-17"], refWed),
      ).toBe(false);
    });

    it("Vẫn gửi email cho Tiến & Nghĩa (skipBcc = false) khi phiếu gộp cả ca tuần hiện tại lẫn tuần sau", () => {
      expect(
        shouldSkipManagerBccForAutoApprovedLeave(["2026-12-18", "2026-12-22"], refWed),
      ).toBe(false);
    });
  });
});
