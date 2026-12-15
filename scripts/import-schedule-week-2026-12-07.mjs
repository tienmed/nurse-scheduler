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

const weekStart = "2026-12-07";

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

// Dữ liệu phân công tuần 07/12/2026 - 11/12/2026 (theo ảnh lịch tuần)
const assignmentsDef = [
  // ==================== THỨ 2 (2026-12-07) ====================
  // Sáng (Phúc Anh nghỉ phép; Nga nghỉ ốm)
  { date: "2026-12-07", shift: "morning", pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-07", shift: "morning", pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-07", shift: "morning", pos: POS.MAT, staff: STAFF.THUY },
  { date: "2026-12-07", shift: "morning", pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-07", shift: "morning", pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-07", shift: "morning", pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-07", shift: "morning", pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-07", shift: "morning", pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-07", shift: "morning", pos: POS.CAP_CUU, staff: STAFF.HANH },
  { date: "2026-12-07", shift: "morning", pos: POS.CXK, staff: STAFF.LIEN },
  { date: "2026-12-07", shift: "morning", pos: POS.NOI_1, staff: STAFF.LIEN },
  { date: "2026-12-07", shift: "morning", pos: POS.NGOAI, staff: STAFF.VINH },
  { date: "2026-12-07", shift: "morning", pos: POS.SAN, staff: STAFF.VINH },
  { date: "2026-12-07", shift: "morning", pos: POS.NOI_2, staff: STAFF.HOA },
  { date: "2026-12-07", shift: "morning", pos: POS.ECG, staff: STAFF.HANH },
  { date: "2026-12-07", shift: "morning", pos: POS.BSGD, staff: STAFF.HANH },
  { date: "2026-12-07", shift: "morning", pos: POS.NOI_TK, staff: STAFF.THINH },
  { date: "2026-12-07", shift: "morning", pos: POS.DO_SINH_HIEU, staff: STAFF.THINH },
  { date: "2026-12-07", shift: "morning", pos: POS.DU_MD, staff: STAFF.HOA },
  { date: "2026-12-07", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.LYNA, slotIndex: 0 },
  { date: "2026-12-07", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.CHUYEN, slotIndex: 1 },

  // Chiều
  { date: "2026-12-07", shift: "afternoon", pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-07", shift: "afternoon", pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-07", shift: "afternoon", pos: POS.MAT, staff: STAFF.CHUYEN },
  { date: "2026-12-07", shift: "afternoon", pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-07", shift: "afternoon", pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-07", shift: "afternoon", pos: POS.NOI_TIM_MACH, staff: STAFF.CHUYEN },
  { date: "2026-12-07", shift: "afternoon", pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-07", shift: "afternoon", pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-07", shift: "afternoon", pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-07", shift: "afternoon", pos: POS.CAP_CUU, staff: STAFF.THINH },
  { date: "2026-12-07", shift: "afternoon", pos: POS.CXK, staff: STAFF.LIEN },
  { date: "2026-12-07", shift: "afternoon", pos: POS.NOI_1, staff: STAFF.LIEN },
  { date: "2026-12-07", shift: "afternoon", pos: POS.NGOAI, staff: STAFF.VINH },
  { date: "2026-12-07", shift: "afternoon", pos: POS.SAN, staff: STAFF.VINH },
  { date: "2026-12-07", shift: "afternoon", pos: POS.NOI_2, staff: STAFF.THINH },
  { date: "2026-12-07", shift: "afternoon", pos: POS.ECG, staff: STAFF.THUY },
  { date: "2026-12-07", shift: "afternoon", pos: POS.BSGD, staff: STAFF.THUY },
  { date: "2026-12-07", shift: "afternoon", pos: POS.DO_SINH_HIEU, staff: STAFF.HOA },
  { date: "2026-12-07", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.LYNA, slotIndex: 0 },
  { date: "2026-12-07", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.HANH, slotIndex: 1 },
  { date: "2026-12-07", shift: "afternoon", pos: POS.HO_SO_KSK, staff: STAFF.THINH },

  // ==================== THỨ 3 (2026-12-08) ====================
  // Sáng (Nga nghỉ ốm)
  { date: "2026-12-08", shift: "morning", pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-08", shift: "morning", pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-08", shift: "morning", pos: POS.MAT, staff: STAFF.THUY },
  { date: "2026-12-08", shift: "morning", pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-08", shift: "morning", pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-08", shift: "morning", pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-08", shift: "morning", pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-08", shift: "morning", pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-08", shift: "morning", pos: POS.CAP_CUU, staff: STAFF.HANH },
  { date: "2026-12-08", shift: "morning", pos: POS.CXK, staff: STAFF.LIEN },
  { date: "2026-12-08", shift: "morning", pos: POS.NOI_1, staff: STAFF.LIEN },
  { date: "2026-12-08", shift: "morning", pos: POS.NGOAI, staff: STAFF.VINH },
  { date: "2026-12-08", shift: "morning", pos: POS.SAN, staff: STAFF.VINH },
  { date: "2026-12-08", shift: "morning", pos: POS.NOI_2, staff: STAFF.HOA },
  { date: "2026-12-08", shift: "morning", pos: POS.ECG, staff: STAFF.HANH },
  { date: "2026-12-08", shift: "morning", pos: POS.BSGD, staff: STAFF.HANH },
  { date: "2026-12-08", shift: "morning", pos: POS.NOI_TK, staff: STAFF.THINH },
  { date: "2026-12-08", shift: "morning", pos: POS.DO_SINH_HIEU, staff: STAFF.THINH },
  { date: "2026-12-08", shift: "morning", pos: POS.DU_MD, staff: STAFF.HOA },
  { date: "2026-12-08", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.LYNA, slotIndex: 0 },
  { date: "2026-12-08", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 1 },
  { date: "2026-12-08", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.CHUYEN, slotIndex: 2 },

  // Chiều
  { date: "2026-12-08", shift: "afternoon", pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-08", shift: "afternoon", pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-08", shift: "afternoon", pos: POS.MAT, staff: STAFF.CHUYEN },
  { date: "2026-12-08", shift: "afternoon", pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-08", shift: "afternoon", pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-08", shift: "afternoon", pos: POS.NOI_TIM_MACH, staff: STAFF.CHUYEN },
  { date: "2026-12-08", shift: "afternoon", pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-08", shift: "afternoon", pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-08", shift: "afternoon", pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-08", shift: "afternoon", pos: POS.CAP_CUU, staff: STAFF.THINH },
  { date: "2026-12-08", shift: "afternoon", pos: POS.CXK, staff: STAFF.LIEN },
  { date: "2026-12-08", shift: "afternoon", pos: POS.NGOAI, staff: STAFF.VINH },
  { date: "2026-12-08", shift: "afternoon", pos: POS.SAN, staff: STAFF.VINH },
  { date: "2026-12-08", shift: "afternoon", pos: POS.NOI_2, staff: STAFF.HOA },
  { date: "2026-12-08", shift: "afternoon", pos: POS.ECG, staff: STAFF.THUY },
  { date: "2026-12-08", shift: "afternoon", pos: POS.BSGD, staff: STAFF.THUY },
  { date: "2026-12-08", shift: "afternoon", pos: POS.NOI_TK, staff: STAFF.LIEN },
  { date: "2026-12-08", shift: "afternoon", pos: POS.DO_SINH_HIEU, staff: STAFF.THINH },
  { date: "2026-12-08", shift: "afternoon", pos: POS.DU_MD, staff: STAFF.HOA },
  { date: "2026-12-08", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.LYNA, slotIndex: 0 },
  { date: "2026-12-08", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 1 },
  { date: "2026-12-08", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.HANH, slotIndex: 2 },
  { date: "2026-12-08", shift: "afternoon", pos: POS.HO_SO_KSK, staff: STAFF.THINH },

  // ==================== THỨ 4 (2026-12-09) ====================
  // Sáng (Nga nghỉ ốm)
  { date: "2026-12-09", shift: "morning", pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-09", shift: "morning", pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-09", shift: "morning", pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-09", shift: "morning", pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-09", shift: "morning", pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-09", shift: "morning", pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-09", shift: "morning", pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-09", shift: "morning", pos: POS.CAP_CUU, staff: STAFF.HANH },
  { date: "2026-12-09", shift: "morning", pos: POS.CXK, staff: STAFF.LIEN },
  { date: "2026-12-09", shift: "morning", pos: POS.NOI_1, staff: STAFF.LIEN },
  { date: "2026-12-09", shift: "morning", pos: POS.NGOAI, staff: STAFF.VINH },
  { date: "2026-12-09", shift: "morning", pos: POS.SAN, staff: STAFF.VINH },
  { date: "2026-12-09", shift: "morning", pos: POS.NOI_2, staff: STAFF.THUY },
  { date: "2026-12-09", shift: "morning", pos: POS.ECG, staff: STAFF.THUY },
  { date: "2026-12-09", shift: "morning", pos: POS.BSGD, staff: STAFF.HANH },
  { date: "2026-12-09", shift: "morning", pos: POS.DO_SINH_HIEU, staff: STAFF.THINH },
  { date: "2026-12-09", shift: "morning", pos: POS.CHUYEN_GIA, staff: STAFF.HOA },
  { date: "2026-12-09", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.LYNA, slotIndex: 0 },
  { date: "2026-12-09", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 1 },
  { date: "2026-12-09", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.CHUYEN, slotIndex: 2 },

  // Chiều
  { date: "2026-12-09", shift: "afternoon", pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-09", shift: "afternoon", pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-09", shift: "afternoon", pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-09", shift: "afternoon", pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-09", shift: "afternoon", pos: POS.NOI_TIM_MACH, staff: STAFF.CHUYEN },
  { date: "2026-12-09", shift: "afternoon", pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-09", shift: "afternoon", pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-09", shift: "afternoon", pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-09", shift: "afternoon", pos: POS.CAP_CUU, staff: STAFF.THINH },
  { date: "2026-12-09", shift: "afternoon", pos: POS.NGOAI, staff: STAFF.VINH },
  { date: "2026-12-09", shift: "afternoon", pos: POS.SAN, staff: STAFF.VINH },
  { date: "2026-12-09", shift: "afternoon", pos: POS.NOI_2, staff: STAFF.HOA },
  { date: "2026-12-09", shift: "afternoon", pos: POS.ECG, staff: STAFF.THUY },
  { date: "2026-12-09", shift: "afternoon", pos: POS.BSGD, staff: STAFF.THUY },
  { date: "2026-12-09", shift: "afternoon", pos: POS.DO_SINH_HIEU, staff: STAFF.LIEN },
  { date: "2026-12-09", shift: "afternoon", pos: POS.CHUYEN_GIA, staff: STAFF.HOA },
  { date: "2026-12-09", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.LYNA, slotIndex: 0 },
  { date: "2026-12-09", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 1 },
  { date: "2026-12-09", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.HANH, slotIndex: 2 },
  { date: "2026-12-09", shift: "afternoon", pos: POS.HO_SO_KSK, staff: STAFF.THINH },

  // ==================== THỨ 5 (2026-12-10) ====================
  // Sáng (Nga nghỉ ốm)
  { date: "2026-12-10", shift: "morning", pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-10", shift: "morning", pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-10", shift: "morning", pos: POS.MAT, staff: STAFF.THUY },
  { date: "2026-12-10", shift: "morning", pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-10", shift: "morning", pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-10", shift: "morning", pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-10", shift: "morning", pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-10", shift: "morning", pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-10", shift: "morning", pos: POS.CAP_CUU, staff: STAFF.HANH },
  { date: "2026-12-10", shift: "morning", pos: POS.CXK, staff: STAFF.LIEN },
  { date: "2026-12-10", shift: "morning", pos: POS.NOI_1, staff: STAFF.LIEN },
  { date: "2026-12-10", shift: "morning", pos: POS.NGOAI, staff: STAFF.VINH },
  { date: "2026-12-10", shift: "morning", pos: POS.SAN, staff: STAFF.VINH },
  { date: "2026-12-10", shift: "morning", pos: POS.NOI_2, staff: STAFF.HOA },
  { date: "2026-12-10", shift: "morning", pos: POS.ECG, staff: STAFF.HANH },
  { date: "2026-12-10", shift: "morning", pos: POS.BSGD, staff: STAFF.HANH },
  { date: "2026-12-10", shift: "morning", pos: POS.DO_SINH_HIEU, staff: STAFF.THINH },
  { date: "2026-12-10", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.LYNA, slotIndex: 0 },
  { date: "2026-12-10", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 1 },
  { date: "2026-12-10", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.CHUYEN, slotIndex: 2 },

  // Chiều
  { date: "2026-12-10", shift: "afternoon", pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-10", shift: "afternoon", pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-10", shift: "afternoon", pos: POS.MAT, staff: STAFF.CHUYEN },
  { date: "2026-12-10", shift: "afternoon", pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-10", shift: "afternoon", pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-10", shift: "afternoon", pos: POS.NOI_TIM_MACH, staff: STAFF.CHUYEN },
  { date: "2026-12-10", shift: "afternoon", pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-10", shift: "afternoon", pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-10", shift: "afternoon", pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-10", shift: "afternoon", pos: POS.CAP_CUU, staff: STAFF.THINH },
  { date: "2026-12-10", shift: "afternoon", pos: POS.CXK, staff: STAFF.LIEN },
  { date: "2026-12-10", shift: "afternoon", pos: POS.NOI_1, staff: STAFF.LIEN },
  { date: "2026-12-10", shift: "afternoon", pos: POS.NGOAI, staff: STAFF.VINH },
  { date: "2026-12-10", shift: "afternoon", pos: POS.SAN, staff: STAFF.VINH },
  { date: "2026-12-10", shift: "afternoon", pos: POS.NOI_2, staff: STAFF.HOA },
  { date: "2026-12-10", shift: "afternoon", pos: POS.ECG, staff: STAFF.THUY },
  { date: "2026-12-10", shift: "afternoon", pos: POS.BSGD, staff: STAFF.THUY },
  { date: "2026-12-10", shift: "afternoon", pos: POS.DO_SINH_HIEU, staff: STAFF.HOA },
  { date: "2026-12-10", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.LYNA, slotIndex: 0 },
  { date: "2026-12-10", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 1 },
  { date: "2026-12-10", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.HANH, slotIndex: 2 },
  { date: "2026-12-10", shift: "afternoon", pos: POS.HO_SO_KSK, staff: STAFF.THINH },

  // ==================== THỨ 6 (2026-12-11) ====================
  // Sáng (Vĩnh nghỉ phép; Nga nghỉ ốm)
  { date: "2026-12-11", shift: "morning", pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-11", shift: "morning", pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-11", shift: "morning", pos: POS.MAT, staff: STAFF.CHUYEN },
  { date: "2026-12-11", shift: "morning", pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-11", shift: "morning", pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-11", shift: "morning", pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-11", shift: "morning", pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-11", shift: "morning", pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-11", shift: "morning", pos: POS.CAP_CUU, staff: STAFF.THINH },
  { date: "2026-12-11", shift: "morning", pos: POS.CXK, staff: STAFF.LIEN },
  { date: "2026-12-11", shift: "morning", pos: POS.NGOAI, staff: STAFF.HANH },
  { date: "2026-12-11", shift: "morning", pos: POS.SAN, staff: STAFF.HANH },
  { date: "2026-12-11", shift: "morning", pos: POS.NOI_2, staff: STAFF.THUY },
  { date: "2026-12-11", shift: "morning", pos: POS.ECG, staff: STAFF.THUY },
  { date: "2026-12-11", shift: "morning", pos: POS.BSGD, staff: STAFF.THUY },
  { date: "2026-12-11", shift: "morning", pos: POS.DO_SINH_HIEU, staff: STAFF.THINH },
  { date: "2026-12-11", shift: "morning", pos: POS.CHUYEN_GIA, staff: STAFF.HOA },
  { date: "2026-12-11", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.LYNA, slotIndex: 0 },
  { date: "2026-12-11", shift: "morning", pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 1 },

  // Chiều
  { date: "2026-12-11", shift: "afternoon", pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-11", shift: "afternoon", pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-11", shift: "afternoon", pos: POS.MAT, staff: STAFF.CHUYEN },
  { date: "2026-12-11", shift: "afternoon", pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-11", shift: "afternoon", pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-11", shift: "afternoon", pos: POS.NOI_TIM_MACH, staff: STAFF.CHUYEN },
  { date: "2026-12-11", shift: "afternoon", pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-11", shift: "afternoon", pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-11", shift: "afternoon", pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-11", shift: "afternoon", pos: POS.CAP_CUU, staff: STAFF.THINH },
  { date: "2026-12-11", shift: "afternoon", pos: POS.CXK, staff: STAFF.LIEN },
  { date: "2026-12-11", shift: "afternoon", pos: POS.NGOAI, staff: STAFF.HANH },
  { date: "2026-12-11", shift: "afternoon", pos: POS.SAN, staff: STAFF.HANH },
  { date: "2026-12-11", shift: "afternoon", pos: POS.NOI_2, staff: STAFF.THINH },
  { date: "2026-12-11", shift: "afternoon", pos: POS.ECG, staff: STAFF.THUY },
  { date: "2026-12-11", shift: "afternoon", pos: POS.BSGD, staff: STAFF.THUY },
  { date: "2026-12-11", shift: "afternoon", pos: POS.DO_SINH_HIEU, staff: STAFF.HOA },
  { date: "2026-12-11", shift: "afternoon", pos: POS.CHUYEN_GIA, staff: STAFF.HOA },
  { date: "2026-12-11", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.LYNA, slotIndex: 0 },
  { date: "2026-12-11", shift: "afternoon", pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 1 },
  { date: "2026-12-11", shift: "afternoon", pos: POS.HO_SO_KSK, staff: STAFF.THINH },
];

// Danh sách nghỉ phép / ốm cần đồng bộ vào tab leave_requests (nếu chưa có)
const leavesDef = [
  // Phép
  { staffId: STAFF.PHUC_ANH, date: "2026-12-07", shift: "full-day", reason: "phep", note: "[Theo lịch tuần 07/12]" },
  { staffId: STAFF.VINH, date: "2026-12-11", shift: "full-day", reason: "phep", note: "[Theo lịch tuần 07/12]" },
  // Ốm (Nga cả tuần T2 - T6)
  { staffId: STAFF.NGA, date: "2026-12-07", shift: "full-day", reason: "om", note: "[Theo lịch tuần 07/12]" },
  { staffId: STAFF.NGA, date: "2026-12-08", shift: "full-day", reason: "om", note: "[Theo lịch tuần 07/12]" },
  { staffId: STAFF.NGA, date: "2026-12-09", shift: "full-day", reason: "om", note: "[Theo lịch tuần 07/12]" },
  { staffId: STAFF.NGA, date: "2026-12-10", shift: "full-day", reason: "om", note: "[Theo lịch tuần 07/12]" },
  { staffId: STAFF.NGA, date: "2026-12-11", shift: "full-day", reason: "om", note: "[Theo lịch tuần 07/12]" },
];

// Các vị trí thuộc phạm vi lịch tuần ảnh (chỉ thay thế các vị trí này, giữ nguyên KHNV & Thứ 7)
const IMPORTED_POSITIONS = new Set(Object.values(POS));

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

  // Giữ lại các tuần khác + giữ nguyên KHNV và các ngày ngoài T2-T6 (như Thứ 7) của tuần weekStart
  const keepRows = [header];
  let keptSameWeekKhnv = 0;
  let replacedSameWeek = 0;
  for (let i = 1; i < allRows.length; i++) {
    const r = allRows[i];
    const isTargetWeek = r[1] === weekStart;
    const isMonToFri = r[2] >= "2026-12-07" && r[2] <= "2026-12-11";
    const isImportedPos = IMPORTED_POSITIONS.has(r[4]);

    if (isTargetWeek && isMonToFri && isImportedPos) {
      replacedSameWeek++;
      continue;
    }
    if (isTargetWeek) keptSameWeekKhnv++;
    keepRows.push(r);
  }

  // 2. Chuyển đổi assignmentsDef thành định dạng hàng sheet (source: "manual", status: "published")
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
    a.note ?? "Nhập từ lịch tuần ảnh 07/12",
  ]);

  const finalScheduleRows = [...keepRows, ...newRows];

  // Ghi đè trực tiếp từ A1 (cấm values.clear toàn bảng trước update theo P0-OPS-06)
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
    `✅ Đã nạp thành công ${newRows.length} ca trực cho tuần ${weekStart} (thay thế ${replacedSameWeek} dòng cũ, giữ nguyên ${keptSameWeekKhnv} dòng KHNV/khác, tổng bảng: ${finalScheduleRows.length} dòng).`
  );

  // 3. Đồng bộ danh sách nghỉ phép/ốm vào leave_requests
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
    console.log(`✅ Đã bổ sung ${newLeavesToAppend.length} đơn nghỉ phép/ốm vào leave_requests.`);
  } else {
    console.log("ℹ️ Toàn bộ 7 ngày nghỉ phép/ốm trong ảnh đã có sẵn trên leave_requests, không cần thêm.");
  }

  console.log("🎉 HOÀN TẤT NẠP LỊCH TUẦN 07/12/2026 - 11/12/2026!");
}

run().catch((err) => {
  console.error("❌ Lỗi khi nạp lịch:", err);
  process.exit(1);
});
