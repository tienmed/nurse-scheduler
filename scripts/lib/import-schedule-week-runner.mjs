import { google } from "googleapis";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Định danh nhân sự chuẩn (Staff ID theo hệ thống NurseFlow)
export const STAFF = {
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

export const STAFF_SHORT_NAME = {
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

// Định danh vị trí chuẩn (Position ID theo hệ thống NurseFlow)
export const POS = {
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
  HO_SO_KSK: "position-nhap-lieu-ksk",
};

export const POS_LABEL = {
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
  [POS.HO_SO_KSK]: "Hồ sơ KSK",
};

const DEFAULT_SCHEDULE_HEADERS = [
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

function loadEnvLocalIfNeeded() {
  if (
    process.env.GOOGLE_SHEET_ID &&
    process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL &&
    process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY
  ) {
    return;
  }
  const envPath = fileURLToPath(new URL("../../.env.local", import.meta.url));
  if (existsSync(envPath) && typeof process.loadEnvFile === "function") {
    process.loadEnvFile(envPath);
  }
}

function createSheetsClient() {
  loadEnvLocalIfNeeded();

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

  return { sheetId, sheets: google.sheets({ version: "v4", auth }) };
}

function addDaysIso(isoDate, days) {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function formatDdMm(isoDate) {
  const [, m, d] = isoDate.split("-");
  return `${d}/${m}`;
}

function formatDdMmYyyy(isoDate) {
  const [y, m, d] = isoDate.split("-");
  return `${d}/${m}/${y}`;
}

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

export async function runImportScheduleWeek({
  weekStart,
  assignmentsDef,
  leavesDef = [],
  defaultNote = `Nhập từ lịch tuần ảnh ${formatDdMm(weekStart)}`,
  importedPositions,
  extraChecks,
}) {
  const { sheetId, sheets } = createSheetsClient();
  const weekEnd = addDaysIso(weekStart, 4);
  const saturdayDate = addDaysIso(weekStart, 5);

  // Mặc định bảo toàn position-khnv, SAT_OT, và chỉ thay thế position-nhap-lieu-ksk khi tuần này có nạp nó
  const hasHoSoKsk = assignmentsDef.some((a) => a.pos === POS.HO_SO_KSK);
  const importedPosSet =
    importedPositions instanceof Set
      ? importedPositions
      : new Set(
          Object.values(POS).filter((posId) => hasHoSoKsk || posId !== POS.HO_SO_KSK)
        );

  console.log(`🚀 Bắt đầu nạp lịch tuần ${weekStart} lên Google Sheets...`);

  // 1. Đọc dữ liệu hiện tại của weekly_schedule
  const scheduleRes = await sheets.spreadsheets.values.get({
    spreadsheetId: sheetId,
    range: "weekly_schedule!A:J",
  });

  const allRows = scheduleRes.data.values || [];
  const header = allRows[0] || DEFAULT_SCHEDULE_HEADERS;

  // Pad đủ 10 cột để Google Sheets values.update không bỏ sót ô cũ
  const padRow = (r) => Array.from({ length: 10 }, (_, idx) => r[idx] ?? "");
  const keepRows = [padRow(header)];
  const oldTargetRows = [];
  const seenSameWeekKept = new Set();
  let keptSameWeekKhnv = 0;
  let keptSameWeekOther = 0;

  for (let i = 1; i < allRows.length; i++) {
    const r = allRows[i];
    if (!r || r.length === 0 || !r[0]) continue;
    const isTargetWeek = r[1] === weekStart;
    const isMonToFri = r[2] >= weekStart && r[2] <= weekEnd;
    const isImportedPos = importedPosSet.has(r[4]);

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

  // 1b. Đối soát thay đổi giữa lịch cũ trên hệ thống và lịch mới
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

  // 2. Chuyển đổi assignmentsDef thành hàng sheet (enum chuẩn: manual / published)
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
    a.note ?? defaultNote,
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
      currentLeaves.some(
        (r) => r[1] === item.staffId && r[2] === item.date && r[6] === "approved" && r[3] === "morning"
      ) &&
      currentLeaves.some(
        (r) => r[1] === item.staffId && r[2] === item.date && r[6] === "approved" && r[3] === "afternoon"
      );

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
  } else if (leavesDef.length > 0) {
    console.log(`ℹ️ Toàn bộ ${leavesDef.length} ngày/buổi nghỉ phép/ốm trong ảnh đã có sẵn trên leave_requests.`);
  }

  // 4. Kiểm chứng độc lập sau khi nạp
  const verifyRes = await sheets.spreadsheets.values.get({
    spreadsheetId: sheetId,
    range: "weekly_schedule!A:J",
  });
  const verifiedRows = (verifyRes.data.values || []).slice(1).filter((r) => r[1] === weekStart);
  const khnvKept = verifiedRows.filter((r) => r[4] === "position-khnv").length;
  const satKept = verifiedRows.filter((r) => r[2] === saturdayDate).length;
  const byDayShift = {};
  for (const r of verifiedRows.filter((r) => importedPosSet.has(r[4]))) {
    const k = `${r[2]}|${r[3]}`;
    byDayShift[k] = (byDayShift[k] || 0) + 1;
  }

  // Kiểm tra xung đột với toàn bộ leave_requests đang approved (gồm cả đơn vừa bổ sung)
  const allLeavesAfter = [...currentLeaves, ...newLeavesToAppend];
  const approvedLeaves = allLeavesAfter.filter(
    (r) => r[2] >= weekStart && r[2] <= weekEnd && r[6] === "approved"
  );
  const conflicts = [];
  for (const r of verifiedRows.filter((r) => importedPosSet.has(r[4]))) {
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
  console.log(`SAT_KEPT: ${satKept}`);
  console.log(`COUNT_BY_DAY_SHIFT:`, JSON.stringify(byDayShift));
  console.log(`CONFLICTS_WITH_LEAVE: ${conflicts.length}`);
  if (typeof extraChecks === "function") {
    extraChecks({ verifiedRows, importedPosSet, weekStart, weekEnd, saturdayDate });
  }
  if (conflicts.length > 0) {
    for (const c of conflicts) {
      console.log(
        `  ⚠️ ${c.date} ${c.shift} | ${c.pos} | ${c.staff} trùng đơn ${c.leaveId} (${c.leaveReason}, ${c.leaveShift})`
      );
    }
  }
  console.log(`🎉 HOÀN TẤT NẠP LỊCH TUẦN ${formatDdMmYyyy(weekStart)} - ${formatDdMmYyyy(weekEnd)}!`);
}
