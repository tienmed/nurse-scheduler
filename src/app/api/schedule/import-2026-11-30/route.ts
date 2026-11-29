import { NextRequest, NextResponse } from "next/server";
import { getAppData, writeAppDataKeysToSheets, invalidateAppDataCache } from "@/lib/repository";
import type { WeeklyAssignment, LeaveRecord } from "@/lib/types";

export const dynamic = "force-dynamic";

const weekStart = "2026-11-30";

// Định danh nhân sự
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

// Định danh vị trí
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

// Dữ liệu phân công chuẩn hóa tuần 30/11 - 04/12/2026
const assignmentsDef = [
  // ==================== THỨ 2 (2026-11-30) ====================
  // Sáng
  { date: "2026-11-30", shift: "morning" as const, pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-11-30", shift: "morning" as const, pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-11-30", shift: "morning" as const, pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-11-30", shift: "morning" as const, pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-11-30", shift: "morning" as const, pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-11-30", shift: "morning" as const, pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-11-30", shift: "morning" as const, pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-11-30", shift: "morning" as const, pos: POS.CAP_CUU, staff: STAFF.HANH },
  { date: "2026-11-30", shift: "morning" as const, pos: POS.CXK, staff: STAFF.NGA },
  { date: "2026-11-30", shift: "morning" as const, pos: POS.NOI_1, staff: STAFF.NGA },
  { date: "2026-11-30", shift: "morning" as const, pos: POS.NGOAI, staff: STAFF.VINH },
  { date: "2026-11-30", shift: "morning" as const, pos: POS.SAN, staff: STAFF.VINH },
  { date: "2026-11-30", shift: "morning" as const, pos: POS.NOI_2, staff: STAFF.HOA },
  { date: "2026-11-30", shift: "morning" as const, pos: POS.ECG, staff: STAFF.HANH },
  { date: "2026-11-30", shift: "morning" as const, pos: POS.NOI_TK, staff: STAFF.HOA },
  { date: "2026-11-30", shift: "morning" as const, pos: POS.DO_SINH_HIEU, staff: STAFF.THINH },
  { date: "2026-11-30", shift: "morning" as const, pos: POS.TIEP_NHAN, staff: STAFF.LYNA, slotIndex: 0 },
  { date: "2026-11-30", shift: "morning" as const, pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 1 },
  { date: "2026-11-30", shift: "morning" as const, pos: POS.TIEP_NHAN, staff: STAFF.THUY, slotIndex: 2 },

  // Chiều
  { date: "2026-11-30", shift: "afternoon" as const, pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-11-30", shift: "afternoon" as const, pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-11-30", shift: "afternoon" as const, pos: POS.MAT, staff: STAFF.CHUYEN },
  { date: "2026-11-30", shift: "afternoon" as const, pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-11-30", shift: "afternoon" as const, pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-11-30", shift: "afternoon" as const, pos: POS.NOI_TIM_MACH, staff: STAFF.CHUYEN },
  { date: "2026-11-30", shift: "afternoon" as const, pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-11-30", shift: "afternoon" as const, pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-11-30", shift: "afternoon" as const, pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-11-30", shift: "afternoon" as const, pos: POS.CAP_CUU, staff: STAFF.THINH },
  { date: "2026-11-30", shift: "afternoon" as const, pos: POS.CXK, staff: STAFF.NGA },
  { date: "2026-11-30", shift: "afternoon" as const, pos: POS.NGOAI, staff: STAFF.VINH },
  { date: "2026-11-30", shift: "afternoon" as const, pos: POS.SAN, staff: STAFF.VINH },
  { date: "2026-11-30", shift: "afternoon" as const, pos: POS.NOI_2, staff: STAFF.THINH },
  { date: "2026-11-30", shift: "afternoon" as const, pos: POS.ECG, staff: STAFF.HOA },
  { date: "2026-11-30", shift: "afternoon" as const, pos: POS.BSGD, staff: STAFF.HOA },
  { date: "2026-11-30", shift: "afternoon" as const, pos: POS.DO_SINH_HIEU, staff: STAFF.THUY },
  { date: "2026-11-30", shift: "afternoon" as const, pos: POS.TIEP_NHAN, staff: STAFF.LYNA, slotIndex: 0 },
  { date: "2026-11-30", shift: "afternoon" as const, pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 1 },
  { date: "2026-11-30", shift: "afternoon" as const, pos: POS.TIEP_NHAN, staff: STAFF.HANH, slotIndex: 2 },
  { date: "2026-11-30", shift: "afternoon" as const, pos: POS.HO_SO_KSK, staff: STAFF.THINH },

  // ==================== THỨ 3 (2026-12-01) ====================
  // Sáng
  { date: "2026-12-01", shift: "morning" as const, pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-01", shift: "morning" as const, pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-01", shift: "morning" as const, pos: POS.MAT, staff: STAFF.THUY },
  { date: "2026-12-01", shift: "morning" as const, pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-01", shift: "morning" as const, pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-01", shift: "morning" as const, pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-01", shift: "morning" as const, pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-01", shift: "morning" as const, pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-01", shift: "morning" as const, pos: POS.CAP_CUU, staff: STAFF.HANH },
  { date: "2026-12-01", shift: "morning" as const, pos: POS.CXK, staff: STAFF.NGA },
  { date: "2026-12-01", shift: "morning" as const, pos: POS.NOI_1, staff: STAFF.NGA },
  { date: "2026-12-01", shift: "morning" as const, pos: POS.NGOAI, staff: STAFF.VINH },
  { date: "2026-12-01", shift: "morning" as const, pos: POS.SAN, staff: STAFF.VINH },
  { date: "2026-12-01", shift: "morning" as const, pos: POS.ECG, staff: STAFF.HANH },
  { date: "2026-12-01", shift: "morning" as const, pos: POS.NOI_TK, staff: STAFF.HOA },
  { date: "2026-12-01", shift: "morning" as const, pos: POS.DO_SINH_HIEU, staff: STAFF.THINH },
  { date: "2026-12-01", shift: "morning" as const, pos: POS.CHUYEN_GIA, staff: STAFF.HOA },
  { date: "2026-12-01", shift: "morning" as const, pos: POS.TIEP_NHAN, staff: STAFF.LYNA, slotIndex: 0 },
  { date: "2026-12-01", shift: "morning" as const, pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 1 },
  { date: "2026-12-01", shift: "morning" as const, pos: POS.TIEP_NHAN, staff: STAFF.CHUYEN, slotIndex: 2 },

  // Chiều
  { date: "2026-12-01", shift: "afternoon" as const, pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-01", shift: "afternoon" as const, pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-01", shift: "afternoon" as const, pos: POS.MAT, staff: STAFF.CHUYEN },
  { date: "2026-12-01", shift: "afternoon" as const, pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-01", shift: "afternoon" as const, pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-01", shift: "afternoon" as const, pos: POS.NOI_TIM_MACH, staff: STAFF.CHUYEN },
  { date: "2026-12-01", shift: "afternoon" as const, pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-01", shift: "afternoon" as const, pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-01", shift: "afternoon" as const, pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-01", shift: "afternoon" as const, pos: POS.CAP_CUU, staff: STAFF.THINH },
  { date: "2026-12-01", shift: "afternoon" as const, pos: POS.CXK, staff: STAFF.NGA },
  { date: "2026-12-01", shift: "afternoon" as const, pos: POS.NGOAI, staff: STAFF.VINH },
  { date: "2026-12-01", shift: "afternoon" as const, pos: POS.SAN, staff: STAFF.VINH },
  { date: "2026-12-01", shift: "afternoon" as const, pos: POS.NOI_2, staff: STAFF.THINH },
  { date: "2026-12-01", shift: "afternoon" as const, pos: POS.ECG, staff: STAFF.HOA },
  { date: "2026-12-01", shift: "afternoon" as const, pos: POS.BSGD, staff: STAFF.THUY },
  { date: "2026-12-01", shift: "afternoon" as const, pos: POS.NOI_TK, staff: STAFF.THINH },
  { date: "2026-12-01", shift: "afternoon" as const, pos: POS.DO_SINH_HIEU, staff: STAFF.THUY },
  { date: "2026-12-01", shift: "afternoon" as const, pos: POS.DU_MD, staff: STAFF.HOA },
  { date: "2026-12-01", shift: "afternoon" as const, pos: POS.TIEP_NHAN, staff: STAFF.LYNA, slotIndex: 0 },
  { date: "2026-12-01", shift: "afternoon" as const, pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 1 },
  { date: "2026-12-01", shift: "afternoon" as const, pos: POS.TIEP_NHAN, staff: STAFF.HANH, slotIndex: 2 },
  { date: "2026-12-01", shift: "afternoon" as const, pos: POS.HO_SO_KSK, staff: STAFF.THINH },

  // ==================== THỨ 4 (2026-12-02) ====================
  // Sáng (Thịnh trực Cấp cứu cả ngày)
  { date: "2026-12-02", shift: "morning" as const, pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-02", shift: "morning" as const, pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-02", shift: "morning" as const, pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-02", shift: "morning" as const, pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-02", shift: "morning" as const, pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-02", shift: "morning" as const, pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-02", shift: "morning" as const, pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-02", shift: "morning" as const, pos: POS.CAP_CUU, staff: STAFF.THINH },
  { date: "2026-12-02", shift: "morning" as const, pos: POS.CXK, staff: STAFF.NGA },
  { date: "2026-12-02", shift: "morning" as const, pos: POS.NOI_1, staff: STAFF.NGA },
  { date: "2026-12-02", shift: "morning" as const, pos: POS.NGOAI, staff: STAFF.VINH },
  { date: "2026-12-02", shift: "morning" as const, pos: POS.SAN, staff: STAFF.VINH },
  { date: "2026-12-02", shift: "morning" as const, pos: POS.NOI_2, staff: STAFF.THINH },
  { date: "2026-12-02", shift: "morning" as const, pos: POS.ECG, staff: STAFF.HANH },
  { date: "2026-12-02", shift: "morning" as const, pos: POS.CHUYEN_GIA, staff: STAFF.HOA },
  { date: "2026-12-02", shift: "morning" as const, pos: POS.TIEP_NHAN, staff: STAFF.LYNA, slotIndex: 0 },
  { date: "2026-12-02", shift: "morning" as const, pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 1 },
  { date: "2026-12-02", shift: "morning" as const, pos: POS.TIEP_NHAN, staff: STAFF.CHUYEN, slotIndex: 2 },

  // Chiều
  { date: "2026-12-02", shift: "afternoon" as const, pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-02", shift: "afternoon" as const, pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-02", shift: "afternoon" as const, pos: POS.MAT, staff: STAFF.CHUYEN },
  { date: "2026-12-02", shift: "afternoon" as const, pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-02", shift: "afternoon" as const, pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-02", shift: "afternoon" as const, pos: POS.NOI_TIM_MACH, staff: STAFF.CHUYEN },
  { date: "2026-12-02", shift: "afternoon" as const, pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-02", shift: "afternoon" as const, pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-02", shift: "afternoon" as const, pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-02", shift: "afternoon" as const, pos: POS.CAP_CUU, staff: STAFF.THINH },
  { date: "2026-12-02", shift: "afternoon" as const, pos: POS.NGOAI, staff: STAFF.VINH },
  { date: "2026-12-02", shift: "afternoon" as const, pos: POS.SAN, staff: STAFF.VINH },
  { date: "2026-12-02", shift: "afternoon" as const, pos: POS.NOI_2, staff: STAFF.NGA },
  { date: "2026-12-02", shift: "afternoon" as const, pos: POS.ECG, staff: STAFF.THUY },
  { date: "2026-12-02", shift: "afternoon" as const, pos: POS.BSGD, staff: STAFF.THUY },
  { date: "2026-12-02", shift: "afternoon" as const, pos: POS.DO_SINH_HIEU, staff: STAFF.LIEN },
  { date: "2026-12-02", shift: "afternoon" as const, pos: POS.TIEP_NHAN, staff: STAFF.LYNA, slotIndex: 0 },
  { date: "2026-12-02", shift: "afternoon" as const, pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 1 },
  { date: "2026-12-02", shift: "afternoon" as const, pos: POS.TIEP_NHAN, staff: STAFF.HANH, slotIndex: 2 },
  { date: "2026-12-02", shift: "afternoon" as const, pos: POS.HO_SO_KSK, staff: STAFF.THINH },

  // ==================== THỨ 5 (2026-12-03) ====================
  // Sáng (Thuỷ & Lyna nghỉ phép)
  { date: "2026-12-03", shift: "morning" as const, pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-03", shift: "morning" as const, pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-03", shift: "morning" as const, pos: POS.MAT, staff: STAFF.LIEN },
  { date: "2026-12-03", shift: "morning" as const, pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-03", shift: "morning" as const, pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-03", shift: "morning" as const, pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-03", shift: "morning" as const, pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-03", shift: "morning" as const, pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-03", shift: "morning" as const, pos: POS.CAP_CUU, staff: STAFF.HANH },
  { date: "2026-12-03", shift: "morning" as const, pos: POS.NOI_1, staff: STAFF.HOA },
  { date: "2026-12-03", shift: "morning" as const, pos: POS.NGOAI, staff: STAFF.VINH },
  { date: "2026-12-03", shift: "morning" as const, pos: POS.SAN, staff: STAFF.VINH },
  { date: "2026-12-03", shift: "morning" as const, pos: POS.ECG, staff: STAFF.HANH },
  { date: "2026-12-03", shift: "morning" as const, pos: POS.DO_SINH_HIEU, staff: STAFF.THINH },
  { date: "2026-12-03", shift: "morning" as const, pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 0 },
  { date: "2026-12-03", shift: "morning" as const, pos: POS.TIEP_NHAN, staff: STAFF.CHUYEN, slotIndex: 1 },

  // Chiều (Thuỷ & Lyna nghỉ phép)
  { date: "2026-12-03", shift: "afternoon" as const, pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-03", shift: "afternoon" as const, pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-03", shift: "afternoon" as const, pos: POS.MAT, staff: STAFF.CHUYEN },
  { date: "2026-12-03", shift: "afternoon" as const, pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-03", shift: "afternoon" as const, pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-03", shift: "afternoon" as const, pos: POS.NOI_TIM_MACH, staff: STAFF.CHUYEN },
  { date: "2026-12-03", shift: "afternoon" as const, pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-03", shift: "afternoon" as const, pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-03", shift: "afternoon" as const, pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-03", shift: "afternoon" as const, pos: POS.CAP_CUU, staff: STAFF.THINH },
  { date: "2026-12-03", shift: "afternoon" as const, pos: POS.CXK, staff: STAFF.NGA },
  { date: "2026-12-03", shift: "afternoon" as const, pos: POS.NGOAI, staff: STAFF.VINH },
  { date: "2026-12-03", shift: "afternoon" as const, pos: POS.SAN, staff: STAFF.VINH },
  { date: "2026-12-03", shift: "afternoon" as const, pos: POS.NOI_2, staff: STAFF.THINH },
  { date: "2026-12-03", shift: "afternoon" as const, pos: POS.ECG, staff: STAFF.LIEN },
  { date: "2026-12-03", shift: "afternoon" as const, pos: POS.BSGD, staff: STAFF.LIEN },
  { date: "2026-12-03", shift: "afternoon" as const, pos: POS.DO_SINH_HIEU, staff: STAFF.LIEN },
  { date: "2026-12-03", shift: "afternoon" as const, pos: POS.DU_MD, staff: STAFF.HOA },
  { date: "2026-12-03", shift: "afternoon" as const, pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 0 },
  { date: "2026-12-03", shift: "afternoon" as const, pos: POS.TIEP_NHAN, staff: STAFF.HANH, slotIndex: 1 },
  { date: "2026-12-03", shift: "afternoon" as const, pos: POS.HO_SO_KSK, staff: STAFF.THINH },

  // ==================== THỨ 6 (2026-12-04) ====================
  // Sáng (Thuỷ & Liên nghỉ phép; Tiếp nhận đủ giờ tích lũy -> 2 người)
  { date: "2026-12-04", shift: "morning" as const, pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-04", shift: "morning" as const, pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-04", shift: "morning" as const, pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-04", shift: "morning" as const, pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-04", shift: "morning" as const, pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-04", shift: "morning" as const, pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-04", shift: "morning" as const, pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-04", shift: "morning" as const, pos: POS.CAP_CUU, staff: STAFF.HANH },
  { date: "2026-12-04", shift: "morning" as const, pos: POS.NOI_1, staff: STAFF.HOA },
  { date: "2026-12-04", shift: "morning" as const, pos: POS.NGOAI, staff: STAFF.VINH },
  { date: "2026-12-04", shift: "morning" as const, pos: POS.SAN, staff: STAFF.VINH },
  { date: "2026-12-04", shift: "morning" as const, pos: POS.ECG, staff: STAFF.HANH },
  { date: "2026-12-04", shift: "morning" as const, pos: POS.DO_SINH_HIEU, staff: STAFF.THINH },
  { date: "2026-12-04", shift: "morning" as const, pos: POS.CHUYEN_GIA, staff: STAFF.HOA },
  { date: "2026-12-04", shift: "morning" as const, pos: POS.TIEP_NHAN, staff: STAFF.LYNA, slotIndex: 0 },
  { date: "2026-12-04", shift: "morning" as const, pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 1 },

  // Chiều (Thuỷ & Liên nghỉ phép; Tiếp nhận đủ giờ tích lũy -> 2 người)
  { date: "2026-12-04", shift: "afternoon" as const, pos: POS.DA_LIEU, staff: STAFF.NHIEN },
  { date: "2026-12-04", shift: "afternoon" as const, pos: POS.CSD, staff: STAFF.NHIEN },
  { date: "2026-12-04", shift: "afternoon" as const, pos: POS.MAT, staff: STAFF.CHUYEN },
  { date: "2026-12-04", shift: "afternoon" as const, pos: POS.TMH, staff: STAFF.DIEP },
  { date: "2026-12-04", shift: "afternoon" as const, pos: POS.TL_TT, staff: STAFF.DIEP },
  { date: "2026-12-04", shift: "afternoon" as const, pos: POS.NOI_TIM_MACH, staff: STAFF.CHUYEN },
  { date: "2026-12-04", shift: "afternoon" as const, pos: POS.YHCT, staff: STAFF.NHAN },
  { date: "2026-12-04", shift: "afternoon" as const, pos: POS.THANH_TRUNG, staff: STAFF.NHAN },
  { date: "2026-12-04", shift: "afternoon" as const, pos: POS.SIEU_AM, staff: STAFF.THAO },
  { date: "2026-12-04", shift: "afternoon" as const, pos: POS.CAP_CUU, staff: STAFF.THINH },
  { date: "2026-12-04", shift: "afternoon" as const, pos: POS.CXK, staff: STAFF.NGA },
  { date: "2026-12-04", shift: "afternoon" as const, pos: POS.NGOAI, staff: STAFF.VINH },
  { date: "2026-12-04", shift: "afternoon" as const, pos: POS.SAN, staff: STAFF.VINH },
  { date: "2026-12-04", shift: "afternoon" as const, pos: POS.NOI_2, staff: STAFF.THINH },
  { date: "2026-12-04", shift: "afternoon" as const, pos: POS.DO_SINH_HIEU, staff: STAFF.HOA },
  { date: "2026-12-04", shift: "afternoon" as const, pos: POS.TIEP_NHAN, staff: STAFF.LYNA, slotIndex: 0 },
  { date: "2026-12-04", shift: "afternoon" as const, pos: POS.TIEP_NHAN, staff: STAFF.PHUC_ANH, slotIndex: 1 },
  { date: "2026-12-04", shift: "afternoon" as const, pos: POS.HO_SO_KSK, staff: STAFF.THINH },
];

// Danh sách nghỉ phép
const leavesDef = [
  { staffId: STAFF.LIEN, date: "2026-11-30", shift: "full-day" as const, reason: "phep" as const, note: "[Theo lịch tuần 30/11]" },
  { staffId: STAFF.LIEN, date: "2026-12-01", shift: "full-day" as const, reason: "phep" as const, note: "[Theo lịch tuần 30/11]" },
  { staffId: STAFF.THUY, date: "2026-12-03", shift: "full-day" as const, reason: "phep" as const, note: "[Theo lịch tuần 30/11]" },
  { staffId: STAFF.LYNA, date: "2026-12-03", shift: "full-day" as const, reason: "phep" as const, note: "[Theo lịch tuần 30/11]" },
  { staffId: STAFF.THUY, date: "2026-12-04", shift: "full-day" as const, reason: "phep" as const, note: "[Theo lịch tuần 30/11]" },
  { staffId: STAFF.LIEN, date: "2026-12-04", shift: "full-day" as const, reason: "phep" as const, note: "[Theo lịch tuần 30/11]" },
];

export async function GET(req: NextRequest) {
  try {
    const data = await getAppData({ ignoreHorizon: true });

    // 1. Lọc bỏ các ca cũ của tuần weekStart
    const remainingAssignments = data.weeklySchedule.filter((a) => a.weekStart !== weekStart);

    // 2. Chuyển đổi assignmentsDef thành WeeklyAssignment
    const newWeeklyAssignments: WeeklyAssignment[] = assignmentsDef.map((a, idx) => ({
      id: `assign-${weekStart}-${idx + 1}`,
      weekStart,
      date: a.date,
      shift: a.shift,
      positionId: a.pos,
      staffId: a.staff,
      slotIndex: a.slotIndex ?? 0,
      source: "manual",
      status: "approved",
      note: "Nhập từ ảnh lịch tuần 30/11",
    }));

    data.weeklySchedule = [...remainingAssignments, ...newWeeklyAssignments];

    // 3. Đồng bộ danh sách nghỉ phép
    const existingLeaves = data.leaveRequests || [];
    const newLeaves: LeaveRecord[] = [...existingLeaves];

    for (const item of leavesDef) {
      const exists = existingLeaves.some(
        (l) => l.staffId === item.staffId && l.date === item.date && (l.shift === item.shift || l.shift === "full-day")
      );
      if (!exists) {
        newLeaves.push({
          id: `leave-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          staffId: item.staffId,
          date: item.date,
          shift: item.shift,
          reason: item.reason,
          note: item.note,
          status: "approved",
          approveToken: "auto-approved",
          createdAt: new Date().toISOString(),
        });
      }
    }
    data.leaveRequests = newLeaves;

    // 4. Ghi trực tiếp lên Google Sheets
    await writeAppDataKeysToSheets(data, ["weeklySchedule", "leaveRequests"]);
    await invalidateAppDataCache();

    return NextResponse.json({
      success: true,
      message: `Đã nạp thành công ${newWeeklyAssignments.length} ca trực cho tuần ${weekStart} lên Google Sheets!`,
      importedCount: newWeeklyAssignments.length,
      leavesUpdated: leavesDef.length,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || "Lỗi khi nạp lịch" },
      { status: 500 }
    );
  }
}
