import { google } from "googleapis";
import { randomUUID } from "node:crypto";

const sheetId = process.env.GOOGLE_SHEET_ID;
const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
const key = process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY?.replace(/\\n/g, "\n");

if (!sheetId || !email || !key) {
  console.error(
    "❌ BLOCKED_MISSING_ENV: Thiếu biến môi trường Google Sheets (GOOGLE_SHEET_ID, GOOGLE_SERVICE_ACCOUNT_EMAIL, GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY)."
  );
  process.exit(1);
}

const auth = new google.auth.JWT({
  email,
  key,
  scopes: ["https://www.googleapis.com/auth/spreadsheets"],
});

const sheets = google.sheets({ version: "v4", auth });

const weekStart = "2026-12-14";

// Định danh nhân sự (Staff ID theo hệ thống NurseFlow)
const STAFF = {
  NHIEN: "staff-dd6-gmail-com",
  CHUYEN: "staff-dd8-gmail-com",
  LIEN: "staff-1774712183681",
  DIEP: "staff-dd7-gmail-com",
  THUY: "staff-1774712128869",
  NHAN: "staff-1774718907633",
  THAO: "staff-1774711054183",
  HANH: "staff-dd2-gmail-com",
  THINH: "staff-1774712084428",
  NGA: "staff-dd4-gmail-com",
  VINH: "staff-dd5-gmail-com",
  HOA: "staff-dd3-gmail-com",
  PHUC_ANH: "staff-1774922284323",
  LYNA: "staff-1774924267325",
};

const STAFF_SHORT_NAME = {
  [STAFF.NHIEN]: "Nhiên",
  [STAFF.CHUYEN]: "Chuyền",
  [STAFF.LIEN]: "Liên",
  [STAFF.DIEP]: "Điệp",
  [STAFF.THUY]: "Thủy",
  [STAFF.NHAN]: "Nhân",
  [STAFF.THAO]: "Thảo",
  [STAFF.HANH]: "Hạnh",
  [STAFF.THINH]: "Thịnh",
  [STAFF.NGA]: "Nga",
  [STAFF.VINH]: "Vĩnh",
  [STAFF.HOA]: "Hoa",
  [STAFF.PHUC_ANH]: "Phúc Anh",
  [STAFF.LYNA]: "Lyna",
};

// Định danh vị trí (Position ID theo hệ thống NurseFlow)
const POS = {
  DA_LIEU: "position-phong-kham-da-lieu",
  CSD: "position-phong-cham-soc-da",
  MAT: "position-phong-kham-mat",
  TMH: "position-phong-kham-tmh",
  TL_TT: "position-phong-kham-ttk",
  NOI_TIM_MACH: "position-noi-tim-mach",
  YHCT: "position-yhct",
  THANH_TRUNG: "position-thanh-trung",
  SIEU_AM: "position-phong-sieu-am",
  CAP_CUU: "position-phong-cap-cuu",
  CXK: "position-phong-kham-ctch",
  NOI_1: "position-phong-kham-noi-1",
  NGOAI: "position-phong-kham-ngoai",
  SAN: "position-phong-kham-phu-san",
  NOI_2: "position-phong-kham-noi-2",
  ECG: "position-phong-o-ecg",
  BSGD: "position-phong-kham-bsgd",
  NOI_TK: "position-noi-than-kinh",
  NHI: "position-nhi",
  DO_SINH_HIEU: "position-o-sinh-hieu",
  CHUYEN_GIA: "position-phong-kham-chuyen-gia",
  DU_MD: "pos-1775185718350-um0fc",
  TIEP_NHAN: "position-tiep-nhan",
};

const POS_LABEL = {
  [POS.DA_LIEU]: "Da liễu",
  [POS.CSD]: "CSD",
  [POS.MAT]: "Mắt",
  [POS.TMH]: "TMH",
  [POS.TL_TT]: "TL-TT",
  [POS.NOI_TIM_MACH]: "Nội Tim Mạch",
  [POS.YHCT]: "YHCT",
  [POS.THANH_TRUNG]: "Thanh Trùng",
  [POS.SIEU_AM]: "Siêu âm",
  [POS.CAP_CUU]: "Cấp cứu",
  [POS.CXK]: "CXK (CTCH)",
  [POS.NOI_1]: "Nội 1",
  [POS.NGOAI]: "Ngoại",
  [POS.SAN]: "Sản",
  [POS.NOI_2]: "Nội 2",
  [POS.ECG]: "ECG",
  [POS.BSGD]: "BSGĐ",
  [POS.NOI_TK]: "Nội TK",
  [POS.NHI]: "Nhi",
  [POS.DO_SINH_HIEU]: "Đo sinh hiệu",
  [POS.CHUYEN_GIA]: "Chuyên Gia",
  [POS.DU_MD]: "D.Ứ/MD",
  [POS.TIEP_NHAN]: "Tiếp nhận",
};

// Dữ liệu phân công tuần 14/12/2026 - 18/12/2026 (theo ảnh lịch tuần)
const assignmentsDef = [
  // ==================== THỨ 2 (2026-12-14) ====================
  // Nghỉ: Phúc Anh (phép), Điệp (phép), Nga (ốm)
  // Sáng
  { date: "2026-12-14", shift: "morning", pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-14", shift: "morning", pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-14", shift: "morning", pos: POS.MAT, staff: STAFF.THUY },
  { date: "2026-12-14", shift: "morning", pos: POS.TMH, staff: STAFF.THUY },
  { date: "2026-12-14", shift: "morning", pos: POS.TL_TT, staff: STAFF.THUY },
  { date: "2026-12-14", shift: "morning", pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-14", shift: "morning", pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-14", shift: "morning", pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-14", shift: "morning", pos: POS.CAP_CUU, staff: STAFF.HANH },
  { date: "2026-12-14", shift: "morning", pos: POS.CXK, staff: STAFF.LIEN },
  { date: "2026-12-14", shift: "morning", pos: POS.NGOAI, staff: STAFF.THINH },
  { date: "2026-12-14", shift: "morning", pos: POS.SAN, staff: STAFF.VINH },
  { date: "2026-12-14", shift: "morning", pos: POS.NOI_2, staff: STAFF.HOA },
  { date: "2026-12-14", shift: "morning", pos: POS.ECG, staff: STAFF.HANH },
  { date: "2026-12-14", shift: "morning", pos: POS.BSGD, staff: STAFF.HANH },
  { date: "2026-12-14", shift: "morning", pos: POS.NOI_TK, staff: STAFF.THINH },
  { date: "2026-12-14", shift: "morning", pos: POS.DO_SINH_HIEU, staff: STAFF.VINH },
  { date: "2026-12-14", shift: "morning", pos: POS.DU_MD, staff: STAFF.HOA },
  { date: "2026-12-14", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.LYNA, slotIndex: 0 },
  { date: "2026-12-14", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.CHUYEN, slotIndex: 1 },

  // Chiều
  { date: "2026-12-14", shift: "afternoon", pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-14", shift: "afternoon", pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-14", shift: "afternoon", pos: POS.MAT, staff: STAFF.CHUYEN },
  { date: "2026-12-14", shift: "afternoon", pos: POS.TMH, staff: STAFF.NHIEN },
  { date: "2026-12-14", shift: "afternoon", pos: POS.TL_TT, staff: STAFF.CHUYEN },
  { date: "2026-12-14", shift: "afternoon", pos: POS.NOI_TIM_MACH, staff: STAFF.CHUYEN },
  { date: "2026-12-14", shift: "afternoon", pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-14", shift: "afternoon", pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-14", shift: "afternoon", pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-14", shift: "afternoon", pos: POS.CAP_CUU, staff: STAFF.THINH },
  { date: "2026-12-14", shift: "afternoon", pos: POS.CXK, staff: STAFF.LIEN },
  { date: "2026-12-14", shift: "afternoon", pos: POS.NOI_1, staff: STAFF.LIEN },
  { date: "2026-12-14", shift: "afternoon", pos: POS.NGOAI, staff: STAFF.VINH },
  { date: "2026-12-14", shift: "afternoon", pos: POS.SAN, staff: STAFF.VINH },
  { date: "2026-12-14", shift: "afternoon", pos: POS.ECG, staff: STAFF.THUY },
  { date: "2026-12-14", shift: "afternoon", pos: POS.BSGD, staff: STAFF.THUY },
  { date: "2026-12-14", shift: "afternoon", pos: POS.DO_SINH_HIEU, staff: STAFF.HOA },
  { date: "2026-12-14", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.LYNA, slotIndex: 0 },
  { date: "2026-12-14", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.HANH, slotIndex: 1 },

  // ==================== THỨ 3 (2026-12-15) ====================
  // Nghỉ: Nga (ốm)
  // Sáng
  { date: "2026-12-15", shift: "morning", pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-15", shift: "morning", pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-15", shift: "morning", pos: POS.MAT, staff: STAFF.THUY },
  { date: "2026-12-15", shift: "morning", pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-15", shift: "morning", pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-15", shift: "morning", pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-15", shift: "morning", pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-15", shift: "morning", pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-15", shift: "morning", pos: POS.CAP_CUU, staff: STAFF.THINH },
  { date: "2026-12-15", shift: "morning", pos: POS.CXK, staff: STAFF.LIEN },
  { date: "2026-12-15", shift: "morning", pos: POS.NOI_1, staff: STAFF.LIEN },
  { date: "2026-12-15", shift: "morning", pos: POS.NGOAI, staff: STAFF.VINH, slotIndex: 0 },
  { date: "2026-12-15", shift: "morning", pos: POS.NGOAI, staff: STAFF.LYNA, slotIndex: 1 },
  { date: "2026-12-15", shift: "morning", pos: POS.SAN, staff: STAFF.VINH, slotIndex: 0 },
  { date: "2026-12-15", shift: "morning", pos: POS.SAN, staff: STAFF.LYNA, slotIndex: 1 },
  { date: "2026-12-15", shift: "morning", pos: POS.NOI_2, staff: STAFF.HOA },
  { date: "2026-12-15", shift: "morning", pos: POS.ECG, staff: STAFF.HANH },
  { date: "2026-12-15", shift: "morning", pos: POS.BSGD, staff: STAFF.HANH },
  { date: "2026-12-15", shift: "morning", pos: POS.NOI_TK, staff: STAFF.HOA },
  { date: "2026-12-15", shift: "morning", pos: POS.DO_SINH_HIEU, staff: STAFF.THINH },
  { date: "2026-12-15", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 0 },
  { date: "2026-12-15", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.CHUYEN, slotIndex: 1 },

  // Chiều
  { date: "2026-12-15", shift: "afternoon", pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-15", shift: "afternoon", pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-15", shift: "afternoon", pos: POS.MAT, staff: STAFF.CHUYEN },
  { date: "2026-12-15", shift: "afternoon", pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-15", shift: "afternoon", pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-15", shift: "afternoon", pos: POS.NOI_TIM_MACH, staff: STAFF.CHUYEN },
  { date: "2026-12-15", shift: "afternoon", pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-15", shift: "afternoon", pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-15", shift: "afternoon", pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-15", shift: "afternoon", pos: POS.CAP_CUU, staff: STAFF.THINH },
  { date: "2026-12-15", shift: "afternoon", pos: POS.CXK, staff: STAFF.LIEN },
  { date: "2026-12-15", shift: "afternoon", pos: POS.NGOAI, staff: STAFF.VINH, slotIndex: 0 },
  { date: "2026-12-15", shift: "afternoon", pos: POS.NGOAI, staff: STAFF.LYNA, slotIndex: 1 },
  { date: "2026-12-15", shift: "afternoon", pos: POS.SAN, staff: STAFF.VINH, slotIndex: 0 },
  { date: "2026-12-15", shift: "afternoon", pos: POS.SAN, staff: STAFF.LYNA, slotIndex: 1 },
  { date: "2026-12-15", shift: "afternoon", pos: POS.NOI_2, staff: STAFF.HOA },
  { date: "2026-12-15", shift: "afternoon", pos: POS.ECG, staff: STAFF.THUY },
  { date: "2026-12-15", shift: "afternoon", pos: POS.BSGD, staff: STAFF.THUY },
  { date: "2026-12-15", shift: "afternoon", pos: POS.NOI_TK, staff: STAFF.LIEN },
  { date: "2026-12-15", shift: "afternoon", pos: POS.DO_SINH_HIEU, staff: STAFF.VINH },
  { date: "2026-12-15", shift: "afternoon", pos: POS.DU_MD, staff: STAFF.HOA },
  { date: "2026-12-15", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 0 },
  { date: "2026-12-15", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.HANH, slotIndex: 1 },

  // ==================== THỨ 4 (2026-12-16) ====================
  // Nghỉ: Nga (phép)
  // Sáng
  { date: "2026-12-16", shift: "morning", pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-16", shift: "morning", pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-16", shift: "morning", pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-16", shift: "morning", pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-16", shift: "morning", pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-16", shift: "morning", pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-16", shift: "morning", pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-16", shift: "morning", pos: POS.CAP_CUU, staff: STAFF.THINH },
  { date: "2026-12-16", shift: "morning", pos: POS.CXK, staff: STAFF.LIEN },
  { date: "2026-12-16", shift: "morning", pos: POS.NOI_1, staff: STAFF.LIEN },
  { date: "2026-12-16", shift: "morning", pos: POS.NGOAI, staff: STAFF.VINH, slotIndex: 0 },
  { date: "2026-12-16", shift: "morning", pos: POS.NGOAI, staff: STAFF.LYNA, slotIndex: 1 },
  { date: "2026-12-16", shift: "morning", pos: POS.SAN, staff: STAFF.VINH, slotIndex: 0 },
  { date: "2026-12-16", shift: "morning", pos: POS.SAN, staff: STAFF.LYNA, slotIndex: 1 },
  { date: "2026-12-16", shift: "morning", pos: POS.NOI_2, staff: STAFF.THINH },
  { date: "2026-12-16", shift: "morning", pos: POS.ECG, staff: STAFF.HANH },
  { date: "2026-12-16", shift: "morning", pos: POS.BSGD, staff: STAFF.HANH },
  { date: "2026-12-16", shift: "morning", pos: POS.DO_SINH_HIEU, staff: STAFF.THUY },
  { date: "2026-12-16", shift: "morning", pos: POS.CHUYEN_GIA, staff: STAFF.HOA },
  { date: "2026-12-16", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 0 },
  { date: "2026-12-16", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.CHUYEN, slotIndex: 1 },

  // Chiều
  { date: "2026-12-16", shift: "afternoon", pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-16", shift: "afternoon", pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-16", shift: "afternoon", pos: POS.MAT, staff: STAFF.CHUYEN },
  { date: "2026-12-16", shift: "afternoon", pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-16", shift: "afternoon", pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-16", shift: "afternoon", pos: POS.NOI_TIM_MACH, staff: STAFF.CHUYEN },
  { date: "2026-12-16", shift: "afternoon", pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-16", shift: "afternoon", pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-16", shift: "afternoon", pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-16", shift: "afternoon", pos: POS.CAP_CUU, staff: STAFF.THINH },
  { date: "2026-12-16", shift: "afternoon", pos: POS.CXK, staff: STAFF.LIEN },
  { date: "2026-12-16", shift: "afternoon", pos: POS.NGOAI, staff: STAFF.VINH, slotIndex: 0 },
  { date: "2026-12-16", shift: "afternoon", pos: POS.NGOAI, staff: STAFF.LYNA, slotIndex: 1 },
  { date: "2026-12-16", shift: "afternoon", pos: POS.SAN, staff: STAFF.VINH, slotIndex: 0 },
  { date: "2026-12-16", shift: "afternoon", pos: POS.SAN, staff: STAFF.LYNA, slotIndex: 1 },
  { date: "2026-12-16", shift: "afternoon", pos: POS.NOI_2, staff: STAFF.HOA },
  { date: "2026-12-16", shift: "afternoon", pos: POS.ECG, staff: STAFF.THUY },
  { date: "2026-12-16", shift: "afternoon", pos: POS.BSGD, staff: STAFF.THUY },
  { date: "2026-12-16", shift: "afternoon", pos: POS.DO_SINH_HIEU, staff: STAFF.LIEN },
  { date: "2026-12-16", shift: "afternoon", pos: POS.CHUYEN_GIA, staff: STAFF.HOA },
  { date: "2026-12-16", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 0 },
  { date: "2026-12-16", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.HANH, slotIndex: 1 },

  // ==================== THỨ 5 (2026-12-17) ====================
  // Nghỉ: Nga (phép), Lyna (phép)
  // Sáng
  { date: "2026-12-17", shift: "morning", pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-17", shift: "morning", pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-17", shift: "morning", pos: POS.MAT, staff: STAFF.THUY },
  { date: "2026-12-17", shift: "morning", pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-17", shift: "morning", pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-17", shift: "morning", pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-17", shift: "morning", pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-17", shift: "morning", pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-17", shift: "morning", pos: POS.CAP_CUU, staff: STAFF.HANH },
  { date: "2026-12-17", shift: "morning", pos: POS.CXK, staff: STAFF.LIEN },
  { date: "2026-12-17", shift: "morning", pos: POS.NOI_1, staff: STAFF.LIEN },
  { date: "2026-12-17", shift: "morning", pos: POS.NGOAI, staff: STAFF.VINH },
  { date: "2026-12-17", shift: "morning", pos: POS.SAN, staff: STAFF.VINH },
  { date: "2026-12-17", shift: "morning", pos: POS.NOI_2, staff: STAFF.THINH },
  { date: "2026-12-17", shift: "morning", pos: POS.ECG, staff: STAFF.HANH },
  { date: "2026-12-17", shift: "morning", pos: POS.BSGD, staff: STAFF.HANH },
  { date: "2026-12-17", shift: "morning", pos: POS.DO_SINH_HIEU, staff: STAFF.THINH },
  { date: "2026-12-17", shift: "morning", pos: POS.CHUYEN_GIA, staff: STAFF.HOA },
  { date: "2026-12-17", shift: "morning", pos: POS.DU_MD, staff: STAFF.HOA },
  { date: "2026-12-17", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 0 },
  { date: "2026-12-17", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.CHUYEN, slotIndex: 1 },

  // Chiều
  { date: "2026-12-17", shift: "afternoon", pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-17", shift: "afternoon", pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-17", shift: "afternoon", pos: POS.MAT, staff: STAFF.CHUYEN },
  { date: "2026-12-17", shift: "afternoon", pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-17", shift: "afternoon", pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-17", shift: "afternoon", pos: POS.NOI_TIM_MACH, staff: STAFF.CHUYEN },
  { date: "2026-12-17", shift: "afternoon", pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-17", shift: "afternoon", pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-17", shift: "afternoon", pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-17", shift: "afternoon", pos: POS.CAP_CUU, staff: STAFF.THINH },
  { date: "2026-12-17", shift: "afternoon", pos: POS.CXK, staff: STAFF.LIEN },
  { date: "2026-12-17", shift: "afternoon", pos: POS.NOI_1, staff: STAFF.LIEN },
  { date: "2026-12-17", shift: "afternoon", pos: POS.NGOAI, staff: STAFF.VINH },
  { date: "2026-12-17", shift: "afternoon", pos: POS.SAN, staff: STAFF.VINH },
  { date: "2026-12-17", shift: "afternoon", pos: POS.NOI_2, staff: STAFF.HOA },
  { date: "2026-12-17", shift: "afternoon", pos: POS.ECG, staff: STAFF.THUY },
  { date: "2026-12-17", shift: "afternoon", pos: POS.BSGD, staff: STAFF.THUY },
  { date: "2026-12-17", shift: "afternoon", pos: POS.DO_SINH_HIEU, staff: STAFF.HOA },
  { date: "2026-12-17", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 0 },
  { date: "2026-12-17", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.HANH, slotIndex: 1 },

  // ==================== THỨ 6 (2026-12-18) ====================
  // Nghỉ: Chiều Hạnh (ốm)
  // Sáng
  { date: "2026-12-18", shift: "morning", pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-18", shift: "morning", pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-18", shift: "morning", pos: POS.MAT, staff: STAFF.THUY },
  { date: "2026-12-18", shift: "morning", pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-18", shift: "morning", pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-18", shift: "morning", pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-18", shift: "morning", pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-18", shift: "morning", pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-18", shift: "morning", pos: POS.CAP_CUU, staff: STAFF.THINH },
  { date: "2026-12-18", shift: "morning", pos: POS.CXK, staff: STAFF.NGA },
  { date: "2026-12-18", shift: "morning", pos: POS.NGOAI, staff: STAFF.VINH, slotIndex: 0 },
  { date: "2026-12-18", shift: "morning", pos: POS.NGOAI, staff: STAFF.LYNA, slotIndex: 1 },
  { date: "2026-12-18", shift: "morning", pos: POS.SAN, staff: STAFF.VINH, slotIndex: 0 },
  { date: "2026-12-18", shift: "morning", pos: POS.SAN, staff: STAFF.LYNA, slotIndex: 1 },
  { date: "2026-12-18", shift: "morning", pos: POS.NOI_2, staff: STAFF.THINH },
  { date: "2026-12-18", shift: "morning", pos: POS.ECG, staff: STAFF.HANH },
  { date: "2026-12-18", shift: "morning", pos: POS.BSGD, staff: STAFF.HANH },
  { date: "2026-12-18", shift: "morning", pos: POS.DO_SINH_HIEU, staff: STAFF.LIEN },
  { date: "2026-12-18", shift: "morning", pos: POS.CHUYEN_GIA, staff: STAFF.HOA },
  { date: "2026-12-18", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 0 },
  { date: "2026-12-18", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.CHUYEN, slotIndex: 1 },

  // Chiều
  { date: "2026-12-18", shift: "afternoon", pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-18", shift: "afternoon", pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-18", shift: "afternoon", pos: POS.MAT, staff: STAFF.CHUYEN },
  { date: "2026-12-18", shift: "afternoon", pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-18", shift: "afternoon", pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-18", shift: "afternoon", pos: POS.NOI_TIM_MACH, staff: STAFF.CHUYEN },
  { date: "2026-12-18", shift: "afternoon", pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-18", shift: "afternoon", pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-18", shift: "afternoon", pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-18", shift: "afternoon", pos: POS.CAP_CUU, staff: STAFF.THINH },
  { date: "2026-12-18", shift: "afternoon", pos: POS.CXK, staff: STAFF.NGA },
  { date: "2026-12-18", shift: "afternoon", pos: POS.NGOAI, staff: STAFF.VINH, slotIndex: 0 },
  { date: "2026-12-18", shift: "afternoon", pos: POS.NGOAI, staff: STAFF.LYNA, slotIndex: 1 },
  { date: "2026-12-18", shift: "afternoon", pos: POS.SAN, staff: STAFF.VINH, slotIndex: 0 },
  { date: "2026-12-18", shift: "afternoon", pos: POS.SAN, staff: STAFF.LYNA, slotIndex: 1 },
  { date: "2026-12-18", shift: "afternoon", pos: POS.NOI_2, staff: STAFF.LIEN },
  { date: "2026-12-18", shift: "afternoon", pos: POS.ECG, staff: STAFF.THUY },
  { date: "2026-12-18", shift: "afternoon", pos: POS.BSGD, staff: STAFF.THUY },
  { date: "2026-12-18", shift: "afternoon", pos: POS.DO_SINH_HIEU, staff: STAFF.VINH },
  { date: "2026-12-18", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 0 },
  { date: "2026-12-18", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.HOA, slotIndex: 1 },
];

// Danh sách nghỉ phép / ốm theo ảnh tuần 14/12 - 18/12
const leavesDef = [
  { staffId: STAFF.PHUC_ANH, date: "2026-12-14", shift: "full-day", reason: "phep", note: "[Theo lịch tuần 14/12]" },
  { staffId: STAFF.DIEP, date: "2026-12-14", shift: "full-day", reason: "phep", note: "[Theo lịch tuần 14/12]" },
  { staffId: STAFF.NGA, date: "2026-12-14", shift: "full-day", reason: "om", note: "[Theo lịch tuần 14/12]" },
  { staffId: STAFF.NGA, date: "2026-12-15", shift: "full-day", reason: "om", note: "[Theo lịch tuần 14/12]" },
  { staffId: STAFF.NGA, date: "2026-12-16", shift: "full-day", reason: "phep", note: "[Theo lịch tuần 14/12]" },
  { staffId: STAFF.NGA, date: "2026-12-17", shift: "full-day", reason: "phep", note: "[Theo lịch tuần 14/12]" },
  { staffId: STAFF.LYNA, date: "2026-12-17", shift: "full-day", reason: "phep", note: "[Theo lịch tuần 14/12]" },
  { staffId: STAFF.HANH, date: "2026-12-18", shift: "afternoon", reason: "om", note: "[Theo lịch tuần 14/12]" },
];

// Các vị trí thuộc phạm vi lịch tuần ảnh (bảo toàn 100% position-khnv, position-nhap-lieu-ksk & Thứ 7)
const IMPORTED_POSITIONS = new Set(Object.values(POS));

function groupBySlot(rows) {
  const map = new Map();
  for (const r of rows) {
    const key = `${r.date}|${r.shift}|${r.pos}`;
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(r.staff);
  }
  for (const [k, arr] of map.entries()) {
    map.set(k, [...arr].sort());
  }
  return map;
}

async function run() {
  console.log(`🚀 Bắt đầu nạp lịch tuần ${weekStart} lên Google Sheets...`);

  // 1. Đọc dữ liệu hiện tại của weekly_schedule
  const scheduleRes = await sheets.spreadsheets.values.get({
    spreadsheetId: sheetId,
    range: "weekly_schedule!A:J",
  });

  const allRows = scheduleRes.data.values || [];
  const header = allRows[0] || [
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
  ];

  // Giữ lại các tuần khác + giữ nguyên KHNV, Nhập liệu KSK và các ngày ngoài T2-T6 (Thứ 7)
  // Bỏ qua các hàng trống và pad đủ 10 cột để tránh Google Sheets API values.update bỏ qua ô cũ
  const padRow = (r) => Array.from({ length: 10 }, (_, idx) => (r[idx] ?? ""));
  const keepRows = [padRow(header)];
  const oldTargetRows = [];
  const seenSameWeekKept = new Set();
  let keptSameWeekKhnv = 0;
  let keptSameWeekOther = 0;

  for (let i = 1; i < allRows.length; i++) {
    const r = allRows[i];
    if (!r || r.length === 0 || !r[0]) continue;
    const isTargetWeek = r[1] === weekStart;
    const isMonToFri = r[2] >= "2026-12-14" && r[2] <= "2026-12-18";
    const isImportedPos = IMPORTED_POSITIONS.has(r[4]);

    if (isTargetWeek && isMonToFri && isImportedPos) {
      oldTargetRows.push({ date: r[2], shift: r[3], pos: r[4], staff: r[5] });
      continue;
    }
    if (isTargetWeek) {
      const dedupKey = `${r[2]}|${r[3]}|${r[4]}|${r[5]}`;
      if (seenSameWeekKept.has(dedupKey)) continue;
      seenSameWeekKept.add(dedupKey);
      if (r[4] === "position-khnv") keptSameWeekKhnv++;
      else keptSameWeekOther++;
    }
    keepRows.push(padRow(r));
  }

  // 1b. Đối soát thay đổi giữa lịch cũ trên hệ thống và lịch mới trong ảnh
  const oldMap = groupBySlot(oldTargetRows);
  const newMap = groupBySlot(assignmentsDef);
  const allKeys = [...new Set([...oldMap.keys(), ...newMap.keys()])].sort();

  const diffs = [];
  for (const key of allKeys) {
    const oldArr = oldMap.get(key) || [];
    const newArr = newMap.get(key) || [];
    if (oldArr.join(",") !== newArr.join(",")) {
      const [date, shift, pos] = key.split("|");
      diffs.push({
        date,
        shift,
        pos,
        posLabel: POS_LABEL[pos] || pos,
        oldStaff: oldArr.map((id) => STAFF_SHORT_NAME[id] || id),
        newStaff: newArr.map((id) => STAFF_SHORT_NAME[id] || id),
      });
    }
  }

  console.log(`\n=== ĐỐI SOÁT THAY ĐỔI (${diffs.length} ô vị trí-ca thay đổi) ===`);
  for (const d of diffs) {
    const shiftVn = d.shift === "morning" ? "Sáng" : "Chiều";
    const oldTxt = d.oldStaff.length ? d.oldStaff.join(", ") : "(trống)";
    const newTxt = d.newStaff.length ? d.newStaff.join(", ") : "(trống)";
    console.log(`${d.date} | ${shiftVn} | ${d.posLabel} | ${oldTxt} -> ${newTxt}`);
  }

  // 2. Chuyển đổi assignmentsDef thành hàng sheet (source: "manual", status: "published")
  const newRows = assignmentsDef.map((a, idx) => [
    `assign-${weekStart}-${idx + 1}-${randomUUID().slice(0, 8)}`,
    weekStart,
    a.date,
    a.shift,
    a.pos,
    a.staff,
    String(a.slotIndex ?? 0),
    "manual",
    "published",
    a.note ?? "Nhập từ lịch tuần ảnh 14/12",
  ]);

  const finalScheduleRows = [...keepRows, ...newRows];

  // Ghi đè trực tiếp từ A1 (cấm values.clear toàn bảng trước update)
  await sheets.spreadsheets.values.update({
    spreadsheetId: sheetId,
    range: `weekly_schedule!A1:J${finalScheduleRows.length}`,
    valueInputOption: "RAW",
    requestBody: {
      values: finalScheduleRows,
    },
  });

  // Chỉ clear phần đuôi thừa nếu tổng số dòng mới ít hơn số dòng cũ
  if (finalScheduleRows.length < allRows.length) {
    await sheets.spreadsheets.values.clear({
      spreadsheetId: sheetId,
      range: `weekly_schedule!A${finalScheduleRows.length + 1}:J${allRows.length}`,
    });
  }

  console.log(
    `\n✅ Đã nạp thành công ${newRows.length} ca trực cho tuần ${weekStart} (thay thế ${oldTargetRows.length} dòng cũ, giữ nguyên ${keptSameWeekKhnv} dòng KHNV + ${keptSameWeekOther} dòng khác, tổng bảng: ${finalScheduleRows.length} dòng).`
  );

  // 3. Đồng bộ danh sách nghỉ phép/ốm vào leave_requests
  const leaveRes = await sheets.spreadsheets.values.get({
    spreadsheetId: sheetId,
    range: "leave_requests!A:I",
  });

  const currentLeaves = (leaveRes.data.values || []).slice(1);
  const newLeavesToAppend = [];

  for (const item of leavesDef) {
    const coveredByFullOrSame = currentLeaves.some(
      (r) =>
        r[1] === item.staffId &&
        r[2] === item.date &&
        r[6] === "approved" &&
        (r[3] === item.shift || r[3] === "full-day")
    );
    const coveredByBothHalves =
      item.shift === "full-day" &&
      currentLeaves.some((r) => r[1] === item.staffId && r[2] === item.date && r[6] === "approved" && r[3] === "morning") &&
      currentLeaves.some((r) => r[1] === item.staffId && r[2] === item.date && r[6] === "approved" && r[3] === "afternoon");

    if (!coveredByFullOrSame && !coveredByBothHalves) {
      newLeavesToAppend.push([
        `leave-${Date.now()}-${randomUUID().slice(0, 6)}`,
        item.staffId,
        item.date,
        item.shift,
        item.reason,
        item.note,
        "approved",
        randomUUID(),
        new Date().toISOString(),
      ]);
    }
  }

  if (newLeavesToAppend.length > 0) {
    await sheets.spreadsheets.values.append({
      spreadsheetId: sheetId,
      range: "leave_requests!A:I",
      valueInputOption: "RAW",
      requestBody: {
        values: newLeavesToAppend,
      },
    });
    console.log(`✅ Đã bổ sung ${newLeavesToAppend.length} đơn nghỉ phép/ốm vào leave_requests.`);
  } else {
    console.log("ℹ️ Toàn bộ 8 ngày/buổi nghỉ phép/ốm trong ảnh đã có sẵn trên leave_requests.");
  }

  // 4. Kiểm chứng độc lập sau khi nạp
  const verifyRes = await sheets.spreadsheets.values.get({
    spreadsheetId: sheetId,
    range: "weekly_schedule!A:J",
  });
  const verifiedRows = (verifyRes.data.values || []).slice(1).filter((r) => r[1] === weekStart);
  const khnvKept = verifiedRows.filter((r) => r[4] === "position-khnv").length;
  const byDayShift = {};
  for (const r of verifiedRows.filter((r) => IMPORTED_POSITIONS.has(r[4]))) {
    const k = `${r[2]}|${r[3]}`;
    byDayShift[k] = (byDayShift[k] || 0) + 1;
  }

  // Kiểm tra xung đột với leave_requests đang approved
  const approvedLeaves = currentLeaves.filter(
    (r) => r[2] >= "2026-12-14" && r[2] <= "2026-12-18" && r[6] === "approved"
  );
  const conflicts = [];
  for (const r of verifiedRows.filter((r) => IMPORTED_POSITIONS.has(r[4]))) {
    const hit = approvedLeaves.find(
      (l) => l[1] === r[5] && l[2] === r[2] && (l[3] === "full-day" || l[3] === r[3])
    );
    if (hit) {
      conflicts.push({
        date: r[2],
        shift: r[3],
        pos: POS_LABEL[r[4]] || r[4],
        staff: STAFF_SHORT_NAME[r[5]] || r[5],
        leaveId: hit[0],
        leaveShift: hit[3],
        leaveReason: hit[4],
      });
    }
  }

  console.log("\n=== KIỂM CHỨNG ĐỘC LẬP SAU NẠP ===");
  console.log(`KHNV_KEPT: ${khnvKept}`);
  console.log(`COUNT_BY_DAY_SHIFT:`, JSON.stringify(byDayShift));
  console.log(`CONFLICTS_WITH_LEAVE: ${conflicts.length}`);
  if (conflicts.length > 0) {
    for (const c of conflicts) {
      console.log(`  ⚠️ ${c.date} ${c.shift} | ${c.pos} | ${c.staff} trùng đơn ${c.leaveId} (${c.leaveReason}, ${c.leaveShift})`);
    }
  }
  console.log("🎉 HOÀN TẤT NẠP LỊCH TUẦN 14/12/2026 - 18/12/2026!");
}

run().catch((err) => {
  console.error("❌ Lỗi khi nạp lịch:", err);
  process.exit(1);
});
