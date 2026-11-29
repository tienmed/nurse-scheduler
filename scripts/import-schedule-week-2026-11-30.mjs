import { google } from "googleapis";
import { randomUUID } from "node:crypto";

const sheetId = process.env.GOOGLE_SHEET_ID;
const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
const key = process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY?.replace(/\\n/g, "\n");

if (!sheetId || !email || !key) {
  console.error("❌ BLOCKED_MISSING_ENV: Thiếu biến môi trường Google Sheets (GOOGLE_SHEET_ID, GOOGLE_SERVICE_ACCOUNT_EMAIL, GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY).");
  process.exit(1);
}

const auth = new google.auth.JWT({
  email,
  key,
  scopes: ["https://www.googleapis.com/auth/spreadsheets"],
});

const sheets = google.sheets({ version: "v4", auth });

const weekStart = "2026-11-30";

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
  DO_SINH_HIEU: "position-o-sinh-hieu",
  CHUYEN_GIA: "position-phong-kham-chuyen-gia",
  DU_MD: "pos-1775185718350-um0fc",
  TIEP_NHAN: "position-tiep-nhan",
  HO_SO_KSK: "position-nhap-lieu-ksk",
};

// Dữ liệu phân công tuần 30/11/2026 - 04/12/2026
const assignmentsDef = [
  // ==================== THỨ 2 (2026-11-30) ====================
  // Sáng
  { date: "2026-11-30", shift: "morning", pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-11-30", shift: "morning", pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-11-30", shift: "morning", pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-11-30", shift: "morning", pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-11-30", shift: "morning", pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-11-30", shift: "morning", pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-11-30", shift: "morning", pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-11-30", shift: "morning", pos: POS.CAP_CUU, staff: STAFF.HANH },
  { date: "2026-11-30", shift: "morning", pos: POS.CXK, staff: STAFF.NGA },
  { date: "2026-11-30", shift: "morning", pos: POS.NOI_1, staff: STAFF.NGA },
  { date: "2026-11-30", shift: "morning", pos: POS.NGOAI, staff: STAFF.VINH },
  { date: "2026-11-30", shift: "morning", pos: POS.SAN, staff: STAFF.VINH },
  { date: "2026-11-30", shift: "morning", pos: POS.NOI_2, staff: STAFF.HOA },
  { date: "2026-11-30", shift: "morning", pos: POS.ECG, staff: STAFF.HANH },
  { date: "2026-11-30", shift: "morning", pos: POS.NOI_TK, staff: STAFF.HOA },
  { date: "2026-11-30", shift: "morning", pos: POS.DO_SINH_HIEU, staff: STAFF.THINH },
  { date: "2026-11-30", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.LYNA, slotIndex: 0 },
  { date: "2026-11-30", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 1 },
  { date: "2026-11-30", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.THUY, slotIndex: 2 },

  // Chiều
  { date: "2026-11-30", shift: "afternoon", pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-11-30", shift: "afternoon", pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-11-30", shift: "afternoon", pos: POS.MAT, staff: STAFF.CHUYEN },
  { date: "2026-11-30", shift: "afternoon", pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-11-30", shift: "afternoon", pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-11-30", shift: "afternoon", pos: POS.NOI_TIM_MACH, staff: STAFF.CHUYEN },
  { date: "2026-11-30", shift: "afternoon", pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-11-30", shift: "afternoon", pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-11-30", shift: "afternoon", pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-11-30", shift: "afternoon", pos: POS.CAP_CUU, staff: STAFF.THINH },
  { date: "2026-11-30", shift: "afternoon", pos: POS.CXK, staff: STAFF.NGA },
  { date: "2026-11-30", shift: "afternoon", pos: POS.NGOAI, staff: STAFF.VINH },
  { date: "2026-11-30", shift: "afternoon", pos: POS.SAN, staff: STAFF.VINH },
  { date: "2026-11-30", shift: "afternoon", pos: POS.NOI_2, staff: STAFF.THINH },
  { date: "2026-11-30", shift: "afternoon", pos: POS.ECG, staff: STAFF.HOA },
  { date: "2026-11-30", shift: "afternoon", pos: POS.BSGD, staff: STAFF.HOA },
  { date: "2026-11-30", shift: "afternoon", pos: POS.DO_SINH_HIEU, staff: STAFF.THUY },
  { date: "2026-11-30", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.LYNA, slotIndex: 0 },
  { date: "2026-11-30", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 1 },
  { date: "2026-11-30", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.HANH, slotIndex: 2 },
  { date: "2026-11-30", shift: "afternoon", pos: POS.HO_SO_KSK, staff: STAFF.THINH },

  // ==================== THỨ 3 (2026-12-01) ====================
  // Sáng
  { date: "2026-12-01", shift: "morning", pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-01", shift: "morning", pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-01", shift: "morning", pos: POS.MAT, staff: STAFF.THUY },
  { date: "2026-12-01", shift: "morning", pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-01", shift: "morning", pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-01", shift: "morning", pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-01", shift: "morning", pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-01", shift: "morning", pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-01", shift: "morning", pos: POS.CAP_CUU, staff: STAFF.HANH },
  { date: "2026-12-01", shift: "morning", pos: POS.CXK, staff: STAFF.NGA },
  { date: "2026-12-01", shift: "morning", pos: POS.NOI_1, staff: STAFF.NGA },
  { date: "2026-12-01", shift: "morning", pos: POS.NGOAI, staff: STAFF.VINH },
  { date: "2026-12-01", shift: "morning", pos: POS.SAN, staff: STAFF.VINH },
  { date: "2026-12-01", shift: "morning", pos: POS.ECG, staff: STAFF.HANH },
  { date: "2026-12-01", shift: "morning", pos: POS.NOI_TK, staff: STAFF.HOA },
  { date: "2026-12-01", shift: "morning", pos: POS.DO_SINH_HIEU, staff: STAFF.THINH },
  { date: "2026-12-01", shift: "morning", pos: POS.CHUYEN_GIA, staff: STAFF.HOA },
  { date: "2026-12-01", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.LYNA, slotIndex: 0 },
  { date: "2026-12-01", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 1 },
  { date: "2026-12-01", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.CHUYEN, slotIndex: 2 },

  // Chiều
  { date: "2026-12-01", shift: "afternoon", pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-01", shift: "afternoon", pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-01", shift: "afternoon", pos: POS.MAT, staff: STAFF.CHUYEN },
  { date: "2026-12-01", shift: "afternoon", pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-01", shift: "afternoon", pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-01", shift: "afternoon", pos: POS.NOI_TIM_MACH, staff: STAFF.CHUYEN },
  { date: "2026-12-01", shift: "afternoon", pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-01", shift: "afternoon", pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-01", shift: "afternoon", pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-01", shift: "afternoon", pos: POS.CAP_CUU, staff: STAFF.THINH },
  { date: "2026-12-01", shift: "afternoon", pos: POS.CXK, staff: STAFF.NGA },
  { date: "2026-12-01", shift: "afternoon", pos: POS.NGOAI, staff: STAFF.VINH },
  { date: "2026-12-01", shift: "afternoon", pos: POS.SAN, staff: STAFF.VINH },
  { date: "2026-12-01", shift: "afternoon", pos: POS.NOI_2, staff: STAFF.THINH },
  { date: "2026-12-01", shift: "afternoon", pos: POS.ECG, staff: STAFF.HOA },
  { date: "2026-12-01", shift: "afternoon", pos: POS.BSGD, staff: STAFF.THUY },
  { date: "2026-12-01", shift: "afternoon", pos: POS.NOI_TK, staff: STAFF.THINH },
  { date: "2026-12-01", shift: "afternoon", pos: POS.DO_SINH_HIEU, staff: STAFF.THUY },
  { date: "2026-12-01", shift: "afternoon", pos: POS.DU_MD, staff: STAFF.HOA },
  { date: "2026-12-01", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.LYNA, slotIndex: 0 },
  { date: "2026-12-01", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 1 },
  { date: "2026-12-01", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.HANH, slotIndex: 2 },
  { date: "2026-12-01", shift: "afternoon", pos: POS.HO_SO_KSK, staff: STAFF.THINH },

  // ==================== THỨ 4 (2026-12-02) ====================
  // Sáng (Cấp cứu: Thịnh trực cả ngày)
  { date: "2026-12-02", shift: "morning", pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-02", shift: "morning", pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-02", shift: "morning", pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-02", shift: "morning", pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-02", shift: "morning", pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-02", shift: "morning", pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-02", shift: "morning", pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-02", shift: "morning", pos: POS.CAP_CUU, staff: STAFF.THINH },
  { date: "2026-12-02", shift: "morning", pos: POS.CXK, staff: STAFF.NGA },
  { date: "2026-12-02", shift: "morning", pos: POS.NOI_1, staff: STAFF.NGA },
  { date: "2026-12-02", shift: "morning", pos: POS.NGOAI, staff: STAFF.VINH },
  { date: "2026-12-02", shift: "morning", pos: POS.SAN, staff: STAFF.VINH },
  { date: "2026-12-02", shift: "morning", pos: POS.NOI_2, staff: STAFF.THINH },
  { date: "2026-12-02", shift: "morning", pos: POS.ECG, staff: STAFF.HANH },
  { date: "2026-12-02", shift: "morning", pos: POS.CHUYEN_GIA, staff: STAFF.HOA },
  { date: "2026-12-02", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.LYNA, slotIndex: 0 },
  { date: "2026-12-02", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 1 },
  { date: "2026-12-02", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.CHUYEN, slotIndex: 2 },

  // Chiều
  { date: "2026-12-02", shift: "afternoon", pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-02", shift: "afternoon", pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-02", shift: "afternoon", pos: POS.MAT, staff: STAFF.CHUYEN },
  { date: "2026-12-02", shift: "afternoon", pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-02", shift: "afternoon", pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-02", shift: "afternoon", pos: POS.NOI_TIM_MACH, staff: STAFF.CHUYEN },
  { date: "2026-12-02", shift: "afternoon", pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-02", shift: "afternoon", pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-02", shift: "afternoon", pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-02", shift: "afternoon", pos: POS.CAP_CUU, staff: STAFF.THINH },
  { date: "2026-12-02", shift: "afternoon", pos: POS.NGOAI, staff: STAFF.VINH },
  { date: "2026-12-02", shift: "afternoon", pos: POS.SAN, staff: STAFF.VINH },
  { date: "2026-12-02", shift: "afternoon", pos: POS.NOI_2, staff: STAFF.NGA },
  { date: "2026-12-02", shift: "afternoon", pos: POS.ECG, staff: STAFF.THUY },
  { date: "2026-12-02", shift: "afternoon", pos: POS.BSGD, staff: STAFF.THUY },
  { date: "2026-12-02", shift: "afternoon", pos: POS.DO_SINH_HIEU, staff: STAFF.LIEN },
  { date: "2026-12-02", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.LYNA, slotIndex: 0 },
  { date: "2026-12-02", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 1 },
  { date: "2026-12-02", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.HANH, slotIndex: 2 },
  { date: "2026-12-02", shift: "afternoon", pos: POS.HO_SO_KSK, staff: STAFF.THINH },

  // ==================== THỨ 5 (2026-12-03) ====================
  // Sáng (Thuỷ & Lyna nghỉ phép)
  { date: "2026-12-03", shift: "morning", pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-03", shift: "morning", pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-03", shift: "morning", pos: POS.MAT, staff: STAFF.LIEN },
  { date: "2026-12-03", shift: "morning", pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-03", shift: "morning", pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-03", shift: "morning", pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-03", shift: "morning", pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-03", shift: "morning", pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-03", shift: "morning", pos: POS.CAP_CUU, staff: STAFF.HANH },
  { date: "2026-12-03", shift: "morning", pos: POS.NOI_1, staff: STAFF.HOA },
  { date: "2026-12-03", shift: "morning", pos: POS.NGOAI, staff: STAFF.VINH },
  { date: "2026-12-03", shift: "morning", pos: POS.SAN, staff: STAFF.VINH },
  { date: "2026-12-03", shift: "morning", pos: POS.ECG, staff: STAFF.HANH },
  { date: "2026-12-03", shift: "morning", pos: POS.DO_SINH_HIEU, staff: STAFF.THINH },
  { date: "2026-12-03", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 0 },
  { date: "2026-12-03", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.CHUYEN, slotIndex: 1 },

  // Chiều (Thuỷ & Lyna nghỉ phép)
  { date: "2026-12-03", shift: "afternoon", pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-03", shift: "afternoon", pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-03", shift: "afternoon", pos: POS.MAT, staff: STAFF.CHUYEN },
  { date: "2026-12-03", shift: "afternoon", pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-03", shift: "afternoon", pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-03", shift: "afternoon", pos: POS.NOI_TIM_MACH, staff: STAFF.CHUYEN },
  { date: "2026-12-03", shift: "afternoon", pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-03", shift: "afternoon", pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-03", shift: "afternoon", pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-03", shift: "afternoon", pos: POS.CAP_CUU, staff: STAFF.THINH },
  { date: "2026-12-03", shift: "afternoon", pos: POS.CXK, staff: STAFF.NGA },
  { date: "2026-12-03", shift: "afternoon", pos: POS.NGOAI, staff: STAFF.VINH },
  { date: "2026-12-03", shift: "afternoon", pos: POS.SAN, staff: STAFF.VINH },
  { date: "2026-12-03", shift: "afternoon", pos: POS.NOI_2, staff: STAFF.THINH },
  { date: "2026-12-03", shift: "afternoon", pos: POS.ECG, staff: STAFF.LIEN },
  { date: "2026-12-03", shift: "afternoon", pos: POS.BSGD, staff: STAFF.LIEN },
  { date: "2026-12-03", shift: "afternoon", pos: POS.DO_SINH_HIEU, staff: STAFF.LIEN },
  { date: "2026-12-03", shift: "afternoon", pos: POS.DU_MD, staff: STAFF.HOA },
  { date: "2026-12-03", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 0 },
  { date: "2026-12-03", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.HANH, slotIndex: 1 },
  { date: "2026-12-03", shift: "afternoon", pos: POS.HO_SO_KSK, staff: STAFF.THINH },

  // ==================== THỨ 6 (2026-12-04) ====================
  // Sáng (Thuỷ & Liên nghỉ phép; Tiếp nhận đủ giờ tích lũy -> 2 người)
  { date: "2026-12-04", shift: "morning", pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-04", shift: "morning", pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-04", shift: "morning", pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-04", shift: "morning", pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-04", shift: "morning", pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-04", shift: "morning", pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-04", shift: "morning", pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-04", shift: "morning", pos: POS.CAP_CUU, staff: STAFF.HANH },
  { date: "2026-12-04", shift: "morning", pos: POS.NOI_1, staff: STAFF.HOA },
  { date: "2026-12-04", shift: "morning", pos: POS.NGOAI, staff: STAFF.VINH },
  { date: "2026-12-04", shift: "morning", pos: POS.SAN, staff: STAFF.VINH },
  { date: "2026-12-04", shift: "morning", pos: POS.ECG, staff: STAFF.HANH },
  { date: "2026-12-04", shift: "morning", pos: POS.DO_SINH_HIEU, staff: STAFF.THINH },
  { date: "2026-12-04", shift: "morning", pos: POS.CHUYEN_GIA, staff: STAFF.HOA },
  { date: "2026-12-04", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.LYNA, slotIndex: 0 },
  { date: "2026-12-04", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 1 },

  // Chiều (Thuỷ & Liên nghỉ phép; Tiếp nhận đủ giờ tích lũy -> 2 người)
  { date: "2026-12-04", shift: "afternoon", pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-04", shift: "afternoon", pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-04", shift: "afternoon", pos: POS.MAT, staff: STAFF.CHUYEN },
  { date: "2026-12-04", shift: "afternoon", pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-04", shift: "afternoon", pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-04", shift: "afternoon", pos: POS.NOI_TIM_MACH, staff: STAFF.CHUYEN },
  { date: "2026-12-04", shift: "afternoon", pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-04", shift: "afternoon", pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-04", shift: "afternoon", pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-04", shift: "afternoon", pos: POS.CAP_CUU, staff: STAFF.THINH },
  { date: "2026-12-04", shift: "afternoon", pos: POS.CXK, staff: STAFF.NGA },
  { date: "2026-12-04", shift: "afternoon", pos: POS.NGOAI, staff: STAFF.VINH },
  { date: "2026-12-04", shift: "afternoon", pos: POS.SAN, staff: STAFF.VINH },
  { date: "2026-12-04", shift: "afternoon", pos: POS.NOI_2, staff: STAFF.THINH },
  { date: "2026-12-04", shift: "afternoon", pos: POS.DO_SINH_HIEU, staff: STAFF.HOA },
  { date: "2026-12-04", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.LYNA, slotIndex: 0 },
  { date: "2026-12-04", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 1 },
  { date: "2026-12-04", shift: "afternoon", pos: POS.HO_SO_KSK, staff: STAFF.THINH },
];

// Danh sách nghỉ phép cần đồng bộ vào tab leave_requests
const leavesDef = [
  // Thứ 2 (30/11) & Thứ 3 (01/12): Liên
  { staffId: STAFF.LIEN, date: "2026-11-30", shift: "full-day", reason: "phep", note: "[Theo lịch tuần 30/11]" },
  { staffId: STAFF.LIEN, date: "2026-12-01", shift: "full-day", reason: "phep", note: "[Theo lịch tuần 30/11]" },
  // Thứ 5 (03/12): Thuỷ & Lyna
  { staffId: STAFF.THUY, date: "2026-12-03", shift: "full-day", reason: "phep", note: "[Theo lịch tuần 30/11]" },
  { staffId: STAFF.LYNA, date: "2026-12-03", shift: "full-day", reason: "phep", note: "[Theo lịch tuần 30/11]" },
  // Thứ 6 (04/12): Thuỷ & Liên
  { staffId: STAFF.THUY, date: "2026-12-04", shift: "full-day", reason: "phep", note: "[Theo lịch tuần 30/11]" },
  { staffId: STAFF.LIEN, date: "2026-12-04", shift: "full-day", reason: "phep", note: "[Theo lịch tuần 30/11]" },
];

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

  // Giữ lại các tuần khác, loại bỏ tuần weekStart để nạp đè chính thức
  const keepRows = [header];
  for (let i = 1; i < allRows.length; i++) {
    const r = allRows[i];
    if (r[1] !== weekStart) {
      keepRows.push(r);
    }
  }

  // 2. Chuyển đổi assignmentsDef thành định dạng hàng sheet
  const newRows = assignmentsDef.map((a, idx) => {
    return [
      `assign-${weekStart}-${idx + 1}-${randomUUID().slice(0, 8)}`,
      weekStart,
      a.date,
      a.shift,
      a.pos,
      a.staff,
      String(a.slotIndex ?? 0),
      "manual_import",
      "approved",
      a.note ?? "Nhập từ lịch tuần ảnh 30/11",
    ];
  });

  const finalScheduleRows = [...keepRows, ...newRows];

  // Ghi lại bảng weekly_schedule
  await sheets.spreadsheets.values.clear({
    spreadsheetId: sheetId,
    range: "weekly_schedule!A:Z",
  });

  await sheets.spreadsheets.values.update({
    spreadsheetId: sheetId,
    range: `weekly_schedule!A1:J${finalScheduleRows.length}`,
    valueInputOption: "RAW",
    requestBody: {
      values: finalScheduleRows,
    },
  });

  console.log(`✅ Đã nạp thành công ${newRows.length} ca trực cho tuần ${weekStart} vào weekly_schedule!`);

  // 3. Đồng bộ danh sách nghỉ phép vào leave_requests
  const leaveRes = await sheets.spreadsheets.values.get({
    spreadsheetId: sheetId,
    range: "leave_requests!A:I",
  });

  const currentLeaves = leaveRes.data.values || [];
  const newLeavesToAppend = [];

  for (const item of leavesDef) {
    const exists = currentLeaves.some(
      (r) => r[1] === item.staffId && r[2] === item.date && (r[3] === item.shift || r[3] === "full-day")
    );

    if (!exists) {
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
    console.log(`✅ Đã đồng bộ ${newLeavesToAppend.length} đơn nghỉ phép chính thức vào leave_requests.`);
  } else {
    console.log("ℹ️ Các ngày nghỉ phép đã tồn tại trong hệ thống, không cần ghi đè.");
  }

  console.log("🎉 HOÀN TẤT NẠP LỊCH CHÍNH THỨC!");
}

run().catch((err) => {
  console.error("❌ Lỗi khi nạp lịch:", err);
  process.exit(1);
});
