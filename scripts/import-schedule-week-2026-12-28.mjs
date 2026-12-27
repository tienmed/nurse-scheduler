import { POS, STAFF, runImportScheduleWeek } from "./lib/import-schedule-week-runner.mjs";

const weekStart = "2026-12-28";

// Dữ liệu phân công tuần 28/12/2026 - 01/01/2027 (theo ảnh lịch tuần; Thứ 6 01/01/2027 Nghỉ lễ)
const assignmentsDef = [
  // ==================== THỨ 2 (2026-12-28) ====================
  // Nghỉ: Chuyền (phép), Nga (ốm)
  // Sáng
  { date: "2026-12-28", shift: "morning", pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-28", shift: "morning", pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-28", shift: "morning", pos: POS.MAT, staff: STAFF.NHIEN },
  { date: "2026-12-28", shift: "morning", pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-28", shift: "morning", pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-28", shift: "morning", pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-28", shift: "morning", pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-28", shift: "morning", pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-28", shift: "morning", pos: POS.CAP_CUU, staff: STAFF.THINH },
  { date: "2026-12-28", shift: "morning", pos: POS.CXK, staff: STAFF.LIEN },
  { date: "2026-12-28", shift: "morning", pos: POS.NOI_1, staff: STAFF.LIEN },
  { date: "2026-12-28", shift: "morning", pos: POS.NGOAI, staff: STAFF.VINH, slotIndex: 0 },
  { date: "2026-12-28", shift: "morning", pos: POS.NGOAI, staff: STAFF.LYNA, slotIndex: 1 },
  { date: "2026-12-28", shift: "morning", pos: POS.SAN, staff: STAFF.VINH, slotIndex: 0 },
  { date: "2026-12-28", shift: "morning", pos: POS.SAN, staff: STAFF.LYNA, slotIndex: 1 },
  { date: "2026-12-28", shift: "morning", pos: POS.NOI_2, staff: STAFF.LIEN },
  { date: "2026-12-28", shift: "morning", pos: POS.ECG, staff: STAFF.HANH },
  { date: "2026-12-28", shift: "morning", pos: POS.BSGD, staff: STAFF.HANH },
  { date: "2026-12-28", shift: "morning", pos: POS.NOI_TK, staff: STAFF.THINH },
  { date: "2026-12-28", shift: "morning", pos: POS.DO_SINH_HIEU, staff: STAFF.VINH },
  { date: "2026-12-28", shift: "morning", pos: POS.DU_MD, staff: STAFF.HOA },
  { date: "2026-12-28", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 0 },
  { date: "2026-12-28", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.THUY, slotIndex: 1 },

  // Chiều
  { date: "2026-12-28", shift: "afternoon", pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-28", shift: "afternoon", pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-28", shift: "afternoon", pos: POS.MAT, staff: STAFF.NHIEN },
  { date: "2026-12-28", shift: "afternoon", pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-28", shift: "afternoon", pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-28", shift: "afternoon", pos: POS.NOI_TIM_MACH, staff: STAFF.DIEP },
  { date: "2026-12-28", shift: "afternoon", pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-28", shift: "afternoon", pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-28", shift: "afternoon", pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-28", shift: "afternoon", pos: POS.CAP_CUU, staff: STAFF.THINH },
  { date: "2026-12-28", shift: "afternoon", pos: POS.CXK, staff: STAFF.LIEN },
  { date: "2026-12-28", shift: "afternoon", pos: POS.NGOAI, staff: STAFF.VINH, slotIndex: 0 },
  { date: "2026-12-28", shift: "afternoon", pos: POS.NGOAI, staff: STAFF.LYNA, slotIndex: 1 },
  { date: "2026-12-28", shift: "afternoon", pos: POS.SAN, staff: STAFF.VINH, slotIndex: 0 },
  { date: "2026-12-28", shift: "afternoon", pos: POS.SAN, staff: STAFF.LYNA, slotIndex: 1 },
  { date: "2026-12-28", shift: "afternoon", pos: POS.NOI_2, staff: STAFF.LIEN },
  { date: "2026-12-28", shift: "afternoon", pos: POS.ECG, staff: STAFF.THUY },
  { date: "2026-12-28", shift: "afternoon", pos: POS.BSGD, staff: STAFF.THUY },
  { date: "2026-12-28", shift: "afternoon", pos: POS.DO_SINH_HIEU, staff: STAFF.HOA },
  { date: "2026-12-28", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 0 },
  { date: "2026-12-28", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.HANH, slotIndex: 1 },

  // ==================== THỨ 3 (2026-12-29) ====================
  // Nghỉ: Chuyền (phép), Thủy (phép), Nga (ốm)
  // Sáng
  { date: "2026-12-29", shift: "morning", pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-29", shift: "morning", pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-29", shift: "morning", pos: POS.MAT, staff: STAFF.NHIEN },
  { date: "2026-12-29", shift: "morning", pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-29", shift: "morning", pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-29", shift: "morning", pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-29", shift: "morning", pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-29", shift: "morning", pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-29", shift: "morning", pos: POS.CAP_CUU, staff: STAFF.THINH },
  { date: "2026-12-29", shift: "morning", pos: POS.CXK, staff: STAFF.LIEN },
  { date: "2026-12-29", shift: "morning", pos: POS.NOI_1, staff: STAFF.LIEN },
  { date: "2026-12-29", shift: "morning", pos: POS.NGOAI, staff: STAFF.VINH },
  { date: "2026-12-29", shift: "morning", pos: POS.SAN, staff: STAFF.VINH },
  { date: "2026-12-29", shift: "morning", pos: POS.NOI_2, staff: STAFF.LIEN },
  { date: "2026-12-29", shift: "morning", pos: POS.ECG, staff: STAFF.HANH },
  { date: "2026-12-29", shift: "morning", pos: POS.BSGD, staff: STAFF.HANH },
  { date: "2026-12-29", shift: "morning", pos: POS.NOI_TK, staff: STAFF.THINH },
  { date: "2026-12-29", shift: "morning", pos: POS.DO_SINH_HIEU, staff: STAFF.HOA },
  { date: "2026-12-29", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 0 },
  { date: "2026-12-29", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.LYNA, slotIndex: 1 },

  // Chiều
  { date: "2026-12-29", shift: "afternoon", pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-29", shift: "afternoon", pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-29", shift: "afternoon", pos: POS.MAT, staff: STAFF.NHIEN },
  { date: "2026-12-29", shift: "afternoon", pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-29", shift: "afternoon", pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-29", shift: "afternoon", pos: POS.NOI_TIM_MACH, staff: STAFF.DIEP },
  { date: "2026-12-29", shift: "afternoon", pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-29", shift: "afternoon", pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-29", shift: "afternoon", pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-29", shift: "afternoon", pos: POS.CAP_CUU, staff: STAFF.THINH },
  { date: "2026-12-29", shift: "afternoon", pos: POS.CXK, staff: STAFF.LIEN },
  { date: "2026-12-29", shift: "afternoon", pos: POS.NGOAI, staff: STAFF.VINH },
  { date: "2026-12-29", shift: "afternoon", pos: POS.SAN, staff: STAFF.VINH },
  { date: "2026-12-29", shift: "afternoon", pos: POS.NOI_2, staff: STAFF.LIEN },
  { date: "2026-12-29", shift: "afternoon", pos: POS.ECG, staff: STAFF.HOA },
  { date: "2026-12-29", shift: "afternoon", pos: POS.BSGD, staff: STAFF.THINH },
  { date: "2026-12-29", shift: "afternoon", pos: POS.NOI_TK, staff: STAFF.THINH },
  { date: "2026-12-29", shift: "afternoon", pos: POS.DO_SINH_HIEU, staff: STAFF.LYNA },
  { date: "2026-12-29", shift: "afternoon", pos: POS.DU_MD, staff: STAFF.HOA },
  { date: "2026-12-29", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 0 },
  { date: "2026-12-29", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.HANH, slotIndex: 1 },

  // ==================== THỨ 4 (2026-12-30) ====================
  // Nghỉ: Chuyền (phép), Vĩnh (phép), Thủy (phép), Nga (ốm)
  // Sáng
  { date: "2026-12-30", shift: "morning", pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-30", shift: "morning", pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-30", shift: "morning", pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-30", shift: "morning", pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-30", shift: "morning", pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-30", shift: "morning", pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-30", shift: "morning", pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-30", shift: "morning", pos: POS.CAP_CUU, staff: STAFF.THINH },
  { date: "2026-12-30", shift: "morning", pos: POS.CXK, staff: STAFF.LIEN },
  { date: "2026-12-30", shift: "morning", pos: POS.NOI_1, staff: STAFF.LIEN },
  { date: "2026-12-30", shift: "morning", pos: POS.NGOAI, staff: STAFF.LYNA },
  { date: "2026-12-30", shift: "morning", pos: POS.SAN, staff: STAFF.LYNA },
  { date: "2026-12-30", shift: "morning", pos: POS.NOI_2, staff: STAFF.LIEN },
  { date: "2026-12-30", shift: "morning", pos: POS.ECG, staff: STAFF.THINH },
  { date: "2026-12-30", shift: "morning", pos: POS.BSGD, staff: STAFF.THINH },
  { date: "2026-12-30", shift: "morning", pos: POS.DO_SINH_HIEU, staff: STAFF.HOA },
  { date: "2026-12-30", shift: "morning", pos: POS.CHUYEN_GIA, staff: STAFF.HOA },
  { date: "2026-12-30", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 0 },
  { date: "2026-12-30", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.HANH, slotIndex: 1 },

  // Chiều
  { date: "2026-12-30", shift: "afternoon", pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-30", shift: "afternoon", pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-30", shift: "afternoon", pos: POS.MAT, staff: STAFF.NHIEN },
  { date: "2026-12-30", shift: "afternoon", pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-30", shift: "afternoon", pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-30", shift: "afternoon", pos: POS.NOI_TIM_MACH, staff: STAFF.DIEP },
  { date: "2026-12-30", shift: "afternoon", pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-30", shift: "afternoon", pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-30", shift: "afternoon", pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-30", shift: "afternoon", pos: POS.CAP_CUU, staff: STAFF.THINH },
  { date: "2026-12-30", shift: "afternoon", pos: POS.CXK, staff: STAFF.LIEN },
  { date: "2026-12-30", shift: "afternoon", pos: POS.NGOAI, staff: STAFF.LYNA },
  { date: "2026-12-30", shift: "afternoon", pos: POS.SAN, staff: STAFF.LYNA },
  { date: "2026-12-30", shift: "afternoon", pos: POS.NOI_2, staff: STAFF.LIEN },
  { date: "2026-12-30", shift: "afternoon", pos: POS.ECG, staff: STAFF.HOA },
  { date: "2026-12-30", shift: "afternoon", pos: POS.BSGD, staff: STAFF.THINH },
  { date: "2026-12-30", shift: "afternoon", pos: POS.DO_SINH_HIEU, staff: STAFF.THINH },
  { date: "2026-12-30", shift: "afternoon", pos: POS.CHUYEN_GIA, staff: STAFF.HOA },
  { date: "2026-12-30", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 0 },
  { date: "2026-12-30", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.HANH, slotIndex: 1 },

  // ==================== THỨ 5 (2026-12-31) ====================
  // Nghỉ: Chuyền (phép), Vĩnh (phép), Thủy (phép), Nga (ốm), Lyna (ốm)
  // Sáng
  { date: "2026-12-31", shift: "morning", pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-31", shift: "morning", pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-31", shift: "morning", pos: POS.MAT, staff: STAFF.NHIEN },
  { date: "2026-12-31", shift: "morning", pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-31", shift: "morning", pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-31", shift: "morning", pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-31", shift: "morning", pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-31", shift: "morning", pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-31", shift: "morning", pos: POS.CAP_CUU, staff: STAFF.THINH },
  { date: "2026-12-31", shift: "morning", pos: POS.CXK, staff: STAFF.LIEN },
  { date: "2026-12-31", shift: "morning", pos: POS.NOI_1, staff: STAFF.LIEN },
  { date: "2026-12-31", shift: "morning", pos: POS.NGOAI, staff: STAFF.LIEN },
  { date: "2026-12-31", shift: "morning", pos: POS.SAN, staff: STAFF.THAO },
  { date: "2026-12-31", shift: "morning", pos: POS.NOI_2, staff: STAFF.HOA },
  { date: "2026-12-31", shift: "morning", pos: POS.ECG, staff: STAFF.THINH },
  { date: "2026-12-31", shift: "morning", pos: POS.BSGD, staff: STAFF.THINH },
  { date: "2026-12-31", shift: "morning", pos: POS.DO_SINH_HIEU, staff: STAFF.NHAN },
  { date: "2026-12-31", shift: "morning", pos: POS.CHUYEN_GIA, staff: STAFF.HOA },
  { date: "2026-12-31", shift: "morning", pos: POS.DU_MD, staff: STAFF.HOA },
  { date: "2026-12-31", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 0 },
  { date: "2026-12-31", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.HANH, slotIndex: 1 },

  // Chiều
  { date: "2026-12-31", shift: "afternoon", pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-31", shift: "afternoon", pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-31", shift: "afternoon", pos: POS.MAT, staff: STAFF.NHIEN },
  { date: "2026-12-31", shift: "afternoon", pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-31", shift: "afternoon", pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-31", shift: "afternoon", pos: POS.NOI_TIM_MACH, staff: STAFF.DIEP },
  { date: "2026-12-31", shift: "afternoon", pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-31", shift: "afternoon", pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-31", shift: "afternoon", pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-31", shift: "afternoon", pos: POS.CAP_CUU, staff: STAFF.THINH },
  { date: "2026-12-31", shift: "afternoon", pos: POS.CXK, staff: STAFF.LIEN },
  { date: "2026-12-31", shift: "afternoon", pos: POS.NGOAI, staff: STAFF.LIEN },
  { date: "2026-12-31", shift: "afternoon", pos: POS.SAN, staff: STAFF.THAO },
  { date: "2026-12-31", shift: "afternoon", pos: POS.NOI_2, staff: STAFF.HOA },
  { date: "2026-12-31", shift: "afternoon", pos: POS.ECG, staff: STAFF.HOA },
  { date: "2026-12-31", shift: "afternoon", pos: POS.BSGD, staff: STAFF.HOA },
  { date: "2026-12-31", shift: "afternoon", pos: POS.DO_SINH_HIEU, staff: STAFF.THINH },
  { date: "2026-12-31", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 0 },
  { date: "2026-12-31", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.HANH, slotIndex: 1 },

  // ==================== THỨ 6 (2027-01-01) ====================
  // Nghỉ lễ Tết Dương lịch 01/01/2027 -> 0 ca trực
];

// Danh sách nghỉ phép / ốm theo ảnh tuần 28/12/2026 - 01/01/2027
const leavesDef = [
  // Phép
  { staffId: STAFF.CHUYEN, date: "2026-12-28", shift: "full-day", reason: "phep", note: "[Theo lịch tuần 28/12]" },
  { staffId: STAFF.CHUYEN, date: "2026-12-29", shift: "full-day", reason: "phep", note: "[Theo lịch tuần 28/12]" },
  { staffId: STAFF.CHUYEN, date: "2026-12-30", shift: "full-day", reason: "phep", note: "[Theo lịch tuần 28/12]" },
  { staffId: STAFF.CHUYEN, date: "2026-12-31", shift: "full-day", reason: "phep", note: "[Theo lịch tuần 28/12]" },
  { staffId: STAFF.THUY, date: "2026-12-29", shift: "full-day", reason: "phep", note: "[Theo lịch tuần 28/12]" },
  { staffId: STAFF.THUY, date: "2026-12-30", shift: "full-day", reason: "phep", note: "[Theo lịch tuần 28/12]" },
  { staffId: STAFF.THUY, date: "2026-12-31", shift: "full-day", reason: "phep", note: "[Theo lịch tuần 28/12]" },
  { staffId: STAFF.VINH, date: "2026-12-30", shift: "full-day", reason: "phep", note: "[Theo lịch tuần 28/12]" },
  { staffId: STAFF.VINH, date: "2026-12-31", shift: "full-day", reason: "phep", note: "[Theo lịch tuần 28/12]" },
  // Ốm
  { staffId: STAFF.NGA, date: "2026-12-28", shift: "full-day", reason: "om", note: "[Theo lịch tuần 28/12]" },
  { staffId: STAFF.NGA, date: "2026-12-29", shift: "full-day", reason: "om", note: "[Theo lịch tuần 28/12]" },
  { staffId: STAFF.NGA, date: "2026-12-30", shift: "full-day", reason: "om", note: "[Theo lịch tuần 28/12]" },
  { staffId: STAFF.NGA, date: "2026-12-31", shift: "full-day", reason: "om", note: "[Theo lịch tuần 28/12]" },
  { staffId: STAFF.LYNA, date: "2026-12-31", shift: "full-day", reason: "om", note: "[Theo lịch tuần 28/12]" },
];

runImportScheduleWeek({
  weekStart,
  assignmentsDef,
  leavesDef,
  extraChecks: ({ verifiedRows, importedPosSet }) => {
    const holidayRows = verifiedRows.filter(
      (r) => r[2] === "2027-01-01" && importedPosSet.has(r[4])
    );
    console.log(`HOLIDAY_2027_01_01_ROWS: ${holidayRows.length}`);
  },
}).catch((err) => {
  console.error("❌ Lỗi khi nạp lịch:", err);
  process.exit(1);
});
