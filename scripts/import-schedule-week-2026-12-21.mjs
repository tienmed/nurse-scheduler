import { POS, STAFF, runImportScheduleWeek } from "./lib/import-schedule-week-runner.mjs";

const weekStart = "2026-12-21";

const THU_MORNING_NOTE =
  "Nhập từ lịch tuần ảnh 21/12 (Sáng T5: Hội nghị VC-NLĐ cuối năm ở Tân Nhựt — Nghĩa, Phúc Anh, Vĩnh, Chuyền, Thiên Trang)";

// Dữ liệu phân công tuần 21/12/2026 - 25/12/2026 (theo ảnh lịch tuần)
const assignmentsDef = [
  // ==================== THỨ 2 (2026-12-21) ====================
  // Nghỉ: không có
  // Sáng
  { date: "2026-12-21", shift: "morning", pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-21", shift: "morning", pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-21", shift: "morning", pos: POS.MAT, staff: STAFF.THUY },
  { date: "2026-12-21", shift: "morning", pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-21", shift: "morning", pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-21", shift: "morning", pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-21", shift: "morning", pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-21", shift: "morning", pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-21", shift: "morning", pos: POS.CAP_CUU, staff: STAFF.HANH },
  { date: "2026-12-21", shift: "morning", pos: POS.CXK, staff: STAFF.NGA },
  { date: "2026-12-21", shift: "morning", pos: POS.NOI_1, staff: STAFF.LIEN },
  { date: "2026-12-21", shift: "morning", pos: POS.NGOAI, staff: STAFF.VINH, slotIndex: 0 },
  { date: "2026-12-21", shift: "morning", pos: POS.NGOAI, staff: STAFF.LYNA, slotIndex: 1 },
  { date: "2026-12-21", shift: "morning", pos: POS.SAN, staff: STAFF.VINH, slotIndex: 0 },
  { date: "2026-12-21", shift: "morning", pos: POS.SAN, staff: STAFF.LYNA, slotIndex: 1 },
  { date: "2026-12-21", shift: "morning", pos: POS.NOI_2, staff: STAFF.LIEN },
  { date: "2026-12-21", shift: "morning", pos: POS.ECG, staff: STAFF.HANH },
  { date: "2026-12-21", shift: "morning", pos: POS.BSGD, staff: STAFF.HANH },
  { date: "2026-12-21", shift: "morning", pos: POS.NOI_TK, staff: STAFF.THINH },
  { date: "2026-12-21", shift: "morning", pos: POS.DO_SINH_HIEU, staff: STAFF.VINH },
  { date: "2026-12-21", shift: "morning", pos: POS.DU_MD, staff: STAFF.HOA },
  { date: "2026-12-21", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 0 },
  { date: "2026-12-21", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.CHUYEN, slotIndex: 1 },

  // Chiều
  { date: "2026-12-21", shift: "afternoon", pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-21", shift: "afternoon", pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-21", shift: "afternoon", pos: POS.MAT, staff: STAFF.CHUYEN },
  { date: "2026-12-21", shift: "afternoon", pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-21", shift: "afternoon", pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-21", shift: "afternoon", pos: POS.NOI_TIM_MACH, staff: STAFF.CHUYEN },
  { date: "2026-12-21", shift: "afternoon", pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-21", shift: "afternoon", pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-21", shift: "afternoon", pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-21", shift: "afternoon", pos: POS.CAP_CUU, staff: STAFF.THINH },
  { date: "2026-12-21", shift: "afternoon", pos: POS.CXK, staff: STAFF.NGA },
  { date: "2026-12-21", shift: "afternoon", pos: POS.NGOAI, staff: STAFF.VINH, slotIndex: 0 },
  { date: "2026-12-21", shift: "afternoon", pos: POS.NGOAI, staff: STAFF.LYNA, slotIndex: 1 },
  { date: "2026-12-21", shift: "afternoon", pos: POS.SAN, staff: STAFF.VINH, slotIndex: 0 },
  { date: "2026-12-21", shift: "afternoon", pos: POS.SAN, staff: STAFF.LYNA, slotIndex: 1 },
  { date: "2026-12-21", shift: "afternoon", pos: POS.NOI_2, staff: STAFF.LIEN },
  { date: "2026-12-21", shift: "afternoon", pos: POS.ECG, staff: STAFF.THUY },
  { date: "2026-12-21", shift: "afternoon", pos: POS.BSGD, staff: STAFF.THUY },
  { date: "2026-12-21", shift: "afternoon", pos: POS.DO_SINH_HIEU, staff: STAFF.HOA },
  { date: "2026-12-21", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 0 },
  { date: "2026-12-21", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.HANH, slotIndex: 1 },

  // ==================== THỨ 3 (2026-12-22) ====================
  // Nghỉ: Chiều Chuyền (phép), Phúc Anh (phép)
  // Sáng
  { date: "2026-12-22", shift: "morning", pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-22", shift: "morning", pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-22", shift: "morning", pos: POS.MAT, staff: STAFF.THUY },
  { date: "2026-12-22", shift: "morning", pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-22", shift: "morning", pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-22", shift: "morning", pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-22", shift: "morning", pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-22", shift: "morning", pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-22", shift: "morning", pos: POS.CAP_CUU, staff: STAFF.HANH },
  { date: "2026-12-22", shift: "morning", pos: POS.CXK, staff: STAFF.NGA },
  { date: "2026-12-22", shift: "morning", pos: POS.NOI_1, staff: STAFF.LIEN },
  { date: "2026-12-22", shift: "morning", pos: POS.NGOAI, staff: STAFF.VINH, slotIndex: 0 },
  { date: "2026-12-22", shift: "morning", pos: POS.NGOAI, staff: STAFF.LYNA, slotIndex: 1 },
  { date: "2026-12-22", shift: "morning", pos: POS.SAN, staff: STAFF.VINH, slotIndex: 0 },
  { date: "2026-12-22", shift: "morning", pos: POS.SAN, staff: STAFF.LYNA, slotIndex: 1 },
  { date: "2026-12-22", shift: "morning", pos: POS.NOI_2, staff: STAFF.LIEN },
  { date: "2026-12-22", shift: "morning", pos: POS.ECG, staff: STAFF.HANH },
  { date: "2026-12-22", shift: "morning", pos: POS.BSGD, staff: STAFF.HANH },
  { date: "2026-12-22", shift: "morning", pos: POS.NOI_TK, staff: STAFF.THINH },
  { date: "2026-12-22", shift: "morning", pos: POS.DO_SINH_HIEU, staff: STAFF.HOA },
  { date: "2026-12-22", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 0 },
  { date: "2026-12-22", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.CHUYEN, slotIndex: 1 },

  // Chiều
  { date: "2026-12-22", shift: "afternoon", pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-22", shift: "afternoon", pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-22", shift: "afternoon", pos: POS.MAT, staff: STAFF.THUY },
  { date: "2026-12-22", shift: "afternoon", pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-22", shift: "afternoon", pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-22", shift: "afternoon", pos: POS.NOI_TIM_MACH, staff: STAFF.THUY },
  { date: "2026-12-22", shift: "afternoon", pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-22", shift: "afternoon", pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-22", shift: "afternoon", pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-22", shift: "afternoon", pos: POS.CAP_CUU, staff: STAFF.THINH },
  { date: "2026-12-22", shift: "afternoon", pos: POS.CXK, staff: STAFF.NGA },
  { date: "2026-12-22", shift: "afternoon", pos: POS.NGOAI, staff: STAFF.VINH },
  { date: "2026-12-22", shift: "afternoon", pos: POS.SAN, staff: STAFF.VINH },
  { date: "2026-12-22", shift: "afternoon", pos: POS.NOI_2, staff: STAFF.LIEN },
  { date: "2026-12-22", shift: "afternoon", pos: POS.ECG, staff: STAFF.THINH },
  { date: "2026-12-22", shift: "afternoon", pos: POS.BSGD, staff: STAFF.THINH },
  { date: "2026-12-22", shift: "afternoon", pos: POS.DO_SINH_HIEU, staff: STAFF.LIEN },
  { date: "2026-12-22", shift: "afternoon", pos: POS.CHUYEN_GIA, staff: STAFF.HOA },
  { date: "2026-12-22", shift: "afternoon", pos: POS.DU_MD, staff: STAFF.HOA },
  { date: "2026-12-22", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.LYNA, slotIndex: 0 },
  { date: "2026-12-22", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.HANH, slotIndex: 1 },

  // ==================== THỨ 4 (2026-12-23) ====================
  // Nghỉ: Vĩnh (phép cả ngày)
  // Sáng
  { date: "2026-12-23", shift: "morning", pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-23", shift: "morning", pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-23", shift: "morning", pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-23", shift: "morning", pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-23", shift: "morning", pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-23", shift: "morning", pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-23", shift: "morning", pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-23", shift: "morning", pos: POS.CAP_CUU, staff: STAFF.HANH },
  { date: "2026-12-23", shift: "morning", pos: POS.CXK, staff: STAFF.NGA },
  { date: "2026-12-23", shift: "morning", pos: POS.NOI_1, staff: STAFF.LIEN },
  { date: "2026-12-23", shift: "morning", pos: POS.NGOAI, staff: STAFF.LYNA },
  { date: "2026-12-23", shift: "morning", pos: POS.SAN, staff: STAFF.LYNA },
  { date: "2026-12-23", shift: "morning", pos: POS.NOI_2, staff: STAFF.LIEN },
  { date: "2026-12-23", shift: "morning", pos: POS.ECG, staff: STAFF.HANH },
  { date: "2026-12-23", shift: "morning", pos: POS.BSGD, staff: STAFF.HANH },
  { date: "2026-12-23", shift: "morning", pos: POS.DO_SINH_HIEU, staff: STAFF.THINH },
  { date: "2026-12-23", shift: "morning", pos: POS.CHUYEN_GIA, staff: STAFF.HOA },
  { date: "2026-12-23", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 0 },
  { date: "2026-12-23", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.CHUYEN, slotIndex: 1 },

  // Chiều
  { date: "2026-12-23", shift: "afternoon", pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-23", shift: "afternoon", pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-23", shift: "afternoon", pos: POS.MAT, staff: STAFF.CHUYEN },
  { date: "2026-12-23", shift: "afternoon", pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-23", shift: "afternoon", pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-23", shift: "afternoon", pos: POS.NOI_TIM_MACH, staff: STAFF.CHUYEN },
  { date: "2026-12-23", shift: "afternoon", pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-23", shift: "afternoon", pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-23", shift: "afternoon", pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-23", shift: "afternoon", pos: POS.CAP_CUU, staff: STAFF.THINH },
  { date: "2026-12-23", shift: "afternoon", pos: POS.CXK, staff: STAFF.NGA },
  { date: "2026-12-23", shift: "afternoon", pos: POS.NGOAI, staff: STAFF.LYNA },
  { date: "2026-12-23", shift: "afternoon", pos: POS.SAN, staff: STAFF.LYNA },
  { date: "2026-12-23", shift: "afternoon", pos: POS.NOI_2, staff: STAFF.LIEN },
  { date: "2026-12-23", shift: "afternoon", pos: POS.ECG, staff: STAFF.THUY },
  { date: "2026-12-23", shift: "afternoon", pos: POS.BSGD, staff: STAFF.THUY },
  { date: "2026-12-23", shift: "afternoon", pos: POS.DO_SINH_HIEU, staff: STAFF.LIEN },
  { date: "2026-12-23", shift: "afternoon", pos: POS.CHUYEN_GIA, staff: STAFF.HOA },
  { date: "2026-12-23", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 0 },
  { date: "2026-12-23", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.HANH, slotIndex: 1 },

  // ==================== THỨ 5 (2026-12-24) ====================
  // Nghỉ: Hạnh (phép cả ngày)
  // Công tác sáng T5: Hội nghị VC-NLĐ cuối năm ở Tân Nhựt (Nghĩa, Phúc Anh, Vĩnh, Chuyền, Thiên Trang)
  // Sáng
  { date: "2026-12-24", shift: "morning", pos: POS.DA_LIEU, staff: STAFF.NHIEN, note: THU_MORNING_NOTE },
  { date: "2026-12-24", shift: "morning", pos: POS.CSD, staff: STAFF.NHIEN, note: THU_MORNING_NOTE },
  { date: "2026-12-24", shift: "morning", pos: POS.MAT, staff: STAFF.NHIEN, note: THU_MORNING_NOTE },
  { date: "2026-12-24", shift: "morning", pos: POS.TMH, staff: STAFF.DIEP, note: THU_MORNING_NOTE },
  { date: "2026-12-24", shift: "morning", pos: POS.TL_TT, staff: STAFF.DIEP, note: THU_MORNING_NOTE },
  { date: "2026-12-24", shift: "morning", pos: POS.YHCT, staff: STAFF.NHAN, note: THU_MORNING_NOTE },
  { date: "2026-12-24", shift: "morning", pos: POS.THANH_TRUNG, staff: STAFF.NHAN, note: THU_MORNING_NOTE },
  { date: "2026-12-24", shift: "morning", pos: POS.SIEU_AM, staff: STAFF.THAO, note: THU_MORNING_NOTE },
  { date: "2026-12-24", shift: "morning", pos: POS.CAP_CUU, staff: STAFF.THINH, note: THU_MORNING_NOTE },
  { date: "2026-12-24", shift: "morning", pos: POS.CXK, staff: STAFF.NGA, note: THU_MORNING_NOTE },
  { date: "2026-12-24", shift: "morning", pos: POS.NOI_1, staff: STAFF.LIEN, note: THU_MORNING_NOTE },
  { date: "2026-12-24", shift: "morning", pos: POS.NGOAI, staff: STAFF.LIEN, note: THU_MORNING_NOTE },
  { date: "2026-12-24", shift: "morning", pos: POS.SAN, staff: STAFF.THAO, note: THU_MORNING_NOTE },
  { date: "2026-12-24", shift: "morning", pos: POS.NOI_2, staff: STAFF.LIEN, note: THU_MORNING_NOTE },
  { date: "2026-12-24", shift: "morning", pos: POS.ECG, staff: STAFF.THINH, note: THU_MORNING_NOTE },
  { date: "2026-12-24", shift: "morning", pos: POS.BSGD, staff: STAFF.THINH, note: THU_MORNING_NOTE },
  { date: "2026-12-24", shift: "morning", pos: POS.DO_SINH_HIEU, staff: STAFF.HOA, note: THU_MORNING_NOTE },
  { date: "2026-12-24", shift: "morning", pos: POS.DU_MD, staff: STAFF.HOA, note: THU_MORNING_NOTE },
  { date: "2026-12-24", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.LYNA, slotIndex: 0, note: THU_MORNING_NOTE },
  { date: "2026-12-24", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.THUY, slotIndex: 1, note: THU_MORNING_NOTE },

  // Chiều
  { date: "2026-12-24", shift: "afternoon", pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-24", shift: "afternoon", pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-24", shift: "afternoon", pos: POS.MAT, staff: STAFF.CHUYEN },
  { date: "2026-12-24", shift: "afternoon", pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-24", shift: "afternoon", pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-24", shift: "afternoon", pos: POS.NOI_TIM_MACH, staff: STAFF.CHUYEN },
  { date: "2026-12-24", shift: "afternoon", pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-24", shift: "afternoon", pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-24", shift: "afternoon", pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-24", shift: "afternoon", pos: POS.CAP_CUU, staff: STAFF.THINH },
  { date: "2026-12-24", shift: "afternoon", pos: POS.CXK, staff: STAFF.NGA },
  { date: "2026-12-24", shift: "afternoon", pos: POS.NGOAI, staff: STAFF.LYNA },
  { date: "2026-12-24", shift: "afternoon", pos: POS.SAN, staff: STAFF.LYNA },
  { date: "2026-12-24", shift: "afternoon", pos: POS.NOI_2, staff: STAFF.LIEN },
  { date: "2026-12-24", shift: "afternoon", pos: POS.ECG, staff: STAFF.THINH },
  { date: "2026-12-24", shift: "afternoon", pos: POS.BSGD, staff: STAFF.THINH },
  { date: "2026-12-24", shift: "afternoon", pos: POS.DO_SINH_HIEU, staff: STAFF.VINH },
  { date: "2026-12-24", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 0 },
  { date: "2026-12-24", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.THUY, slotIndex: 1 },

  // ==================== THỨ 6 (2026-12-25) ====================
  // Nghỉ: không có
  // Sáng
  { date: "2026-12-25", shift: "morning", pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-25", shift: "morning", pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-25", shift: "morning", pos: POS.MAT, staff: STAFF.THUY },
  { date: "2026-12-25", shift: "morning", pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-25", shift: "morning", pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-25", shift: "morning", pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-25", shift: "morning", pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-25", shift: "morning", pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-25", shift: "morning", pos: POS.CAP_CUU, staff: STAFF.HANH },
  { date: "2026-12-25", shift: "morning", pos: POS.CXK, staff: STAFF.NGA },
  { date: "2026-12-25", shift: "morning", pos: POS.NGOAI, staff: STAFF.VINH, slotIndex: 0 },
  { date: "2026-12-25", shift: "morning", pos: POS.NGOAI, staff: STAFF.LYNA, slotIndex: 1 },
  { date: "2026-12-25", shift: "morning", pos: POS.SAN, staff: STAFF.VINH, slotIndex: 0 },
  { date: "2026-12-25", shift: "morning", pos: POS.SAN, staff: STAFF.LYNA, slotIndex: 1 },
  { date: "2026-12-25", shift: "morning", pos: POS.NOI_2, staff: STAFF.LIEN },
  { date: "2026-12-25", shift: "morning", pos: POS.ECG, staff: STAFF.HANH },
  { date: "2026-12-25", shift: "morning", pos: POS.BSGD, staff: STAFF.HANH },
  { date: "2026-12-25", shift: "morning", pos: POS.DO_SINH_HIEU, staff: STAFF.THINH },
  { date: "2026-12-25", shift: "morning", pos: POS.CHUYEN_GIA, staff: STAFF.HOA },
  { date: "2026-12-25", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 0 },
  { date: "2026-12-25", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.CHUYEN, slotIndex: 1 },

  // Chiều
  { date: "2026-12-25", shift: "afternoon", pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-25", shift: "afternoon", pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-25", shift: "afternoon", pos: POS.MAT, staff: STAFF.CHUYEN },
  { date: "2026-12-25", shift: "afternoon", pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-25", shift: "afternoon", pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-25", shift: "afternoon", pos: POS.NOI_TIM_MACH, staff: STAFF.CHUYEN },
  { date: "2026-12-25", shift: "afternoon", pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-25", shift: "afternoon", pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-25", shift: "afternoon", pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-25", shift: "afternoon", pos: POS.CAP_CUU, staff: STAFF.THINH },
  { date: "2026-12-25", shift: "afternoon", pos: POS.CXK, staff: STAFF.NGA },
  { date: "2026-12-25", shift: "afternoon", pos: POS.NGOAI, staff: STAFF.VINH, slotIndex: 0 },
  { date: "2026-12-25", shift: "afternoon", pos: POS.NGOAI, staff: STAFF.LYNA, slotIndex: 1 },
  { date: "2026-12-25", shift: "afternoon", pos: POS.SAN, staff: STAFF.VINH, slotIndex: 0 },
  { date: "2026-12-25", shift: "afternoon", pos: POS.SAN, staff: STAFF.LYNA, slotIndex: 1 },
  { date: "2026-12-25", shift: "afternoon", pos: POS.NOI_2, staff: STAFF.LIEN },
  { date: "2026-12-25", shift: "afternoon", pos: POS.ECG, staff: STAFF.THUY },
  { date: "2026-12-25", shift: "afternoon", pos: POS.BSGD, staff: STAFF.THUY },
  { date: "2026-12-25", shift: "afternoon", pos: POS.DO_SINH_HIEU, staff: STAFF.VINH },
  { date: "2026-12-25", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 0 },
  { date: "2026-12-25", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.HANH, slotIndex: 1 },
];

// Danh sách nghỉ phép theo ảnh tuần 21/12 - 25/12
const leavesDef = [
  { staffId: STAFF.CHUYEN, date: "2026-12-22", shift: "afternoon", reason: "phep", note: "[Theo lịch tuần 21/12]" },
  { staffId: STAFF.PHUC_ANH, date: "2026-12-22", shift: "afternoon", reason: "phep", note: "[Theo lịch tuần 21/12]" },
  { staffId: STAFF.VINH, date: "2026-12-23", shift: "full-day", reason: "phep", note: "[Theo lịch tuần 21/12]" },
  { staffId: STAFF.HANH, date: "2026-12-24", shift: "full-day", reason: "phep", note: "[Theo lịch tuần 21/12]" },
];

runImportScheduleWeek({
  weekStart,
  assignmentsDef,
  leavesDef,
  extraChecks: ({ verifiedRows, importedPosSet }) => {
    // Kiểm tra riêng 3 nhân sự lâm sàng dự Hội nghị Tân Nhựt sáng T5 (2026-12-24)
    const conferenceClinicalIds = new Set([STAFF.PHUC_ANH, STAFF.VINH, STAFF.CHUYEN]);
    const conferenceConflicts = verifiedRows.filter(
      (r) =>
        r[2] === "2026-12-24" &&
        r[3] === "morning" &&
        importedPosSet.has(r[4]) &&
        conferenceClinicalIds.has(r[5])
    );
    console.log(`CONFLICTS_THU_AM_CONFERENCE: ${conferenceConflicts.length}`);
  },
}).catch((err) => {
  console.error("❌ Lỗi khi nạp lịch:", err);
  process.exit(1);
});
