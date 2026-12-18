/**
 * [QWEN3] Đồng bộ dữ liệu VTYT tiêu hao & tồn kho tủ trực theo tháng từ HIS (PKPNT_HIS_PRO)
 * lên Google Sheets (marker rows trên tab `competency_surveys`, giữ nguyên 100% SHEET_HEADERS).
 *
 * - 100% chỉ đọc (SELECT) trên HIS SQL Server qua PowerShell System.Data.SqlClient (windowsHide: true).
 * - Tính đầy đủ: Tồn đầu kỳ, Nhập bù trong tháng, Đã nhập trong tháng, Tồn còn lại,
 *   Chi tiết Ngày nhập (dd/mm/yyyy) | Mã Y tế | Số lượng, Số lô/Hạn dùng & Cảnh báo sớm.
 * - Bảo mật PII: KHÔNG lưu họ tên bệnh nhân, chỉ lưu Mã Y tế (MAYTE).
 *
 * Cách chạy:
 *   node --env-file=.env.local scripts/sync-vtyt-from-his.mjs
 *   node --env-file=.env.local scripts/sync-vtyt-from-his.mjs --months=2026-12,2026-11
 *   node --env-file=.env.local scripts/sync-vtyt-from-his.mjs --dry-run
 */

import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { google } from "googleapis";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, "..");

const VTYT_MONTHLY_STAFF_ID = "__vtyt_monthly__";
const VTYT_ROOM_MARKER_PREFIX = "vtyt-room-";

const NEAR_EXPIRY_DAYS = 60;
const LOW_STOCK_RATIO = 0.25;
const LOW_STOCK_DAYS_COVER = 5;

const ROOM_ASSIGNMENTS = [
  { roomCode: "tiep-nhan", roomName: "Tiếp nhận", staffId: "staff-1774922284323", staffShortName: "Phúc Anh", staffFullName: "Trần Thị Phúc Anh", staffEmail: "anhtransc@gmail.com", hisPhongBanIds: [], hisKhoDuocIds: [], note: "01 đầu mối chính (đã tách Lyna)" },
  { roomCode: "do-sinh-hieu", roomName: "Đo sinh hiệu", staffId: "staff-1774712084428", staffShortName: "Thịnh", staffFullName: "Nguyễn Phú Thịnh", staffEmail: "tpn040994@gmail.com", hisPhongBanIds: [], hisKhoDuocIds: [], note: "Đổi tên chuẩn từ Hướng dẫn" },
  { roomCode: "noi-soi", roomName: "Nội soi", staffId: "staff-1774712084428", staffShortName: "Thịnh", staffFullName: "Nguyễn Phú Thịnh", staffEmail: "tpn040994@gmail.com", hisPhongBanIds: [30], hisKhoDuocIds: [395], suspended: true, note: "Tạm ngưng hoạt động — chốt tồn, niêm phong & theo dõi hạn dùng định kỳ" },
  { roomCode: "cap-cuu", roomName: "Cấp cứu", staffId: "staff-dd2-gmail-com", staffShortName: "Hạnh", staffFullName: "Nguyễn Thị Ngọc Hạnh", staffEmail: "hanhntn@pnt.edu.vn", hisPhongBanIds: [6], hisKhoDuocIds: [384], note: "Chuyên trách Cấp cứu — kiểm soát chặt hạn dùng & xe cấp cứu" },
  { roomCode: "dien-tim", roomName: "Điện tim", staffId: "staff-1774712128869", staffShortName: "Thủy", staffFullName: "Trần Thanh Thủy", staffEmail: "thuytt@pnt.edu.vn", hisPhongBanIds: [27], hisKhoDuocIds: [409] },
  { roomCode: "bsgd", roomName: "Bác sĩ Gia đình (BSGĐ)", staffId: "staff-1774712128869", staffShortName: "Thủy", staffFullName: "Trần Thanh Thủy", staffEmail: "thuytt@pnt.edu.vn", hisPhongBanIds: [793], hisKhoDuocIds: [] },
  { roomCode: "co-xuong-khop", roomName: "Cơ xương khớp", staffId: "staff-dd4-gmail-com", staffShortName: "Nga", staffFullName: "Nhữ Thị Phương Nga", staffEmail: "nhuphuongnga1701@gmail.com", hisPhongBanIds: [12, 787], hisKhoDuocIds: [385], note: "Bao gồm Phòng khám Ngoại CXK & Thủ thuật Tiêm khớp" },
  { roomCode: "noi-1", roomName: "Nội I", staffId: "staff-1774712183681", staffShortName: "Liên", staffFullName: "Nguyễn Ngọc Ái Liên", staffEmail: "liennna@pnt.edu.vn", hisPhongBanIds: [9], hisKhoDuocIds: [386] },
  { roomCode: "noi-2", roomName: "Nội II", staffId: "staff-1774712183681", staffShortName: "Liên", staffFullName: "Nguyễn Ngọc Ái Liên", staffEmail: "liennna@pnt.edu.vn", hisPhongBanIds: [10], hisKhoDuocIds: [387] },
  { roomCode: "noi-than-kinh", roomName: "Nội Thần kinh", staffId: "staff-1774924267325", staffShortName: "Lyna", staffFullName: "Lưu Đào Marry Lyna", staffEmail: "salyluu0102@gmail.com", hisPhongBanIds: [11], hisKhoDuocIds: [397] },
  { roomCode: "san", roomName: "Sản", staffId: "staff-dd5-gmail-com", staffShortName: "Vĩnh", staffFullName: "Nguyễn Thị Vĩnh", staffEmail: "vinh81802@gmail.com", hisPhongBanIds: [18], hisKhoDuocIds: [389] },
  { roomCode: "ngoai", roomName: "Ngoại", staffId: "staff-dd5-gmail-com", staffShortName: "Vĩnh", staffFullName: "Nguyễn Thị Vĩnh", staffEmail: "vinh81802@gmail.com", hisPhongBanIds: [13, 34], hisKhoDuocIds: [398, 411, 412], note: "Bao gồm Ngoại Tổng quát & Thủ thuật / Tiểu phẫu Ngoại" },
  { roomCode: "tai-mui-hong", roomName: "Tai Mũi Họng", staffId: "staff-dd7-gmail-com", staffShortName: "Điệp", staffFullName: "Nguyễn Thị Ngọc Điệp", staffEmail: "diepngoc1649@gmail.com", hisPhongBanIds: [21], hisKhoDuocIds: [390] },
  { roomCode: "tltt", roomName: "Tâm lý – Tâm thần (TLTT)", staffId: "staff-dd7-gmail-com", staffShortName: "Điệp", staffFullName: "Nguyễn Thị Ngọc Điệp", staffEmail: "diepngoc1649@gmail.com", hisPhongBanIds: [19, 20], hisKhoDuocIds: [403, 404] },
  { roomCode: "mat", roomName: "Mắt", staffId: "staff-dd8-gmail-com", staffShortName: "Chuyền", staffFullName: "Nguyễn Thị Kim Chuyền", staffEmail: "kimchuyen190888@gmail.com", hisPhongBanIds: [8, 790, 28], hisKhoDuocIds: [391, 392], note: "Bao gồm PK Mắt, Thủ thuật Mắt & Đo Khúc xạ" },
  { roomCode: "noi-tim-mach", roomName: "Nội Tim mạch", staffId: "staff-dd8-gmail-com", staffShortName: "Chuyền", staffFullName: "Nguyễn Thị Kim Chuyền", staffEmail: "kimchuyen190888@gmail.com", hisPhongBanIds: [806], hisKhoDuocIds: [] },
  { roomCode: "da-lieu", roomName: "Da liễu", staffId: "staff-dd6-gmail-com", staffShortName: "Nhiên", staffFullName: "Đoàn Thị Mỹ Nhiên", staffEmail: "doanthimynhien95@gmail.com", hisPhongBanIds: [7, 786], hisKhoDuocIds: [388], note: "Bao gồm PK Da liễu & Thủ thuật Da liễu" },
  { roomCode: "cham-soc-da", roomName: "Chăm sóc da", staffId: "staff-dd6-gmail-com", staffShortName: "Nhiên", staffFullName: "Đoàn Thị Mỹ Nhiên", staffEmail: "doanthimynhien95@gmail.com", hisPhongBanIds: [], hisKhoDuocIds: [], note: "Đi cùng Da liễu do Nhiên phụ trách" },
  { roomCode: "yhct", roomName: "Y học Cổ truyền (YHCT)", staffId: "staff-1774718907633", staffShortName: "C. Nhân", staffFullName: "Lê Thị Nhân", staffEmail: "dd16@gmail.com", hisPhongBanIds: [23], hisKhoDuocIds: [405] },
  { roomCode: "thanh-trung", roomName: "Thanh trùng", staffId: "staff-1774718907633", staffShortName: "C. Nhân", staffFullName: "Lê Thị Nhân", staffEmail: "dd16@gmail.com", hisPhongBanIds: [800], hisKhoDuocIds: [415], note: "Tủ Kiểm soát nhiễm khuẩn / Thanh trùng" },
  { roomCode: "chuyen-gia", roomName: "Khu Chuyên gia (Nội, CXK, CTCH, NHTL)", staffId: "staff-dd3-gmail-com", staffShortName: "Hoa", staffFullName: "Huỳnh Thị Kim Hoa", staffEmail: "kimhoa2509@gmail.com", hisPhongBanIds: [25], hisKhoDuocIds: [407] },
  { roomCode: "di-ung-md", roomName: "Dị ứng – Miễn dịch", staffId: "staff-dd3-gmail-com", staffShortName: "Hoa", staffFullName: "Huỳnh Thị Kim Hoa", staffEmail: "kimhoa2509@gmail.com", hisPhongBanIds: [796], hisKhoDuocIds: [] },
  { roomCode: "sieu-am", roomName: "Siêu âm", staffId: "staff-1774711054183", staffShortName: "Thảo", staffFullName: "Nguyễn Thị Bích Thảo", staffEmail: "bichthao030591@gmail.com", hisPhongBanIds: [2], hisKhoDuocIds: [393] },
];

function loadOptionalEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

function formatVnTimestamp(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (t) => parts.find((p) => p.type === t)?.value || "00";
  const hour = get("hour") === "24" ? "00" : get("hour");
  return `${get("day")}/${get("month")}/${get("year")}, ${hour}:${get("minute")}:${get("second")}`;
}

function getDefaultMonthKeys(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(now);
  const y = Number(parts.find((p) => p.type === "year")?.value || now.getFullYear());
  const m = Number(parts.find((p) => p.type === "month")?.value || now.getMonth() + 1);
  const curr = `${y}-${String(m).padStart(2, "0")}`;
  const prevDate = new Date(Date.UTC(y, m - 2, 1));
  const prev = `${prevDate.getUTCFullYear()}-${String(prevDate.getUTCMonth() + 1).padStart(2, "0")}`;
  return [curr, prev];
}

function getMonthDateBounds(monthKey) {
  const [yStr, mStr] = monthKey.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  const startIso = `${y}-${String(m).padStart(2, "0")}-01`;
  const nextDate = new Date(Date.UTC(y, m, 1));
  const endIso = `${nextDate.getUTCFullYear()}-${String(nextDate.getUTCMonth() + 1).padStart(2, "0")}-01`;
  return { startIso, endIso };
}

function sleepSync(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function runHisQuery(query, label = "HIS query", maxAttempts = 3) {
  const server = process.env.HIS_SQL_SERVER || "172.16.254.253";
  const database = process.env.HIS_SQL_DATABASE || "PKPNT_HIS_PRO";
  const user = process.env.HIS_SQL_USER || "";
  const password = process.env.HIS_SQL_PASSWORD || "";
  if (!user || !password) {
    throw new Error("BLOCKED_MISSING_ENV: Thiếu HIS_SQL_USER hoặc HIS_SQL_PASSWORD trong .env.local hoặc Alert PT-VTYT/.env");
  }

  // Chỉ đọc không khóa bảng OLTP HIS (chống blocking giờ cao điểm 16:30)
  const readOnlyQuery = `SET TRANSACTION ISOLATION LEVEL READ UNCOMMITTED;\n${query}`;

  const psScript = `
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$cs = "Server=$($env:HIS_SQL_SERVER);Database=$($env:HIS_SQL_DATABASE);User ID=$($env:HIS_SQL_USER);Password=$($env:HIS_SQL_PASSWORD);TrustServerCertificate=True;Connection Timeout=20"
$conn = New-Object System.Data.SqlClient.SqlConnection $cs
try {
    $conn.Open()
    $cmd = $conn.CreateCommand()
    $cmd.CommandTimeout = 90
    $cmd.CommandText = $env:HIS_SQL_QUERY
    $da = New-Object System.Data.SqlClient.SqlDataAdapter $cmd
    $dt = New-Object System.Data.DataTable
    [void]$da.Fill($dt)
    $out = foreach ($r in $dt.Rows) {
        $h = [ordered]@{}
        foreach ($c in $dt.Columns) {
            $val = $r[$c.ColumnName]
            $h[$c.ColumnName] = if ([DBNull]::Value.Equals($val)) { $null } elseif ($val -is [datetime]) { $val.ToString("yyyy-MM-ddTHH:mm:ss") } else { $val }
        }
        [pscustomobject]$h
    }
    if ($null -eq $out) { "[]" } else { ConvertTo-Json -InputObject @($out) -Depth 4 -Compress }
} finally {
    $conn.Close()
}
`;

  let lastError = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const res = spawnSync(
      "powershell.exe",
      ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", psScript],
      {
        env: {
          ...process.env,
          HIS_SQL_SERVER: server,
          HIS_SQL_DATABASE: database,
          HIS_SQL_USER: user,
          HIS_SQL_PASSWORD: password,
          HIS_SQL_QUERY: readOnlyQuery,
        },
        encoding: "utf8",
        windowsHide: true,
        maxBuffer: 50 * 1024 * 1024,
        timeout: 150000,
      },
    );

    if (res.status === 0) {
      const txt = (res.stdout || "").trim();
      if (!txt) return [];
      const parsed = JSON.parse(txt);
      return Array.isArray(parsed) ? parsed : [parsed];
    }

    const detail = [
      `exit=${res.status}`,
      res.signal ? `signal=${res.signal}` : "",
      res.error ? `error=${res.error.code || res.error.message}` : "",
      (res.stderr || "").trim().slice(0, 400),
    ]
      .filter(Boolean)
      .join(" | ");
    lastError = new Error(`HIS SQL [${label}] thất bại (lần ${attempt}/${maxAttempts}): ${detail}`);

    if (attempt < maxAttempts) {
      const waitMs = attempt * 3000;
      console.warn(`[vtyt-his-sync] ${lastError.message} — thử lại sau ${waitMs / 1000}s...`);
      sleepSync(waitMs);
    }
  }
  throw lastError;
}

function evaluateEarlyAlerts({ tonDauKy, nhapBuThang, daNhapThang, tonCon, lots, elapsedWorkdays }) {
  const alerts = [];
  const activeLots = lots.filter((l) => l.qty > 0 && l.daysLeft !== null);
  const expiredLots = activeLots.filter((l) => l.daysLeft <= 0);
  if (expiredLots.length > 0) {
    const oldest = [...expiredLots].sort((a, b) => a.daysLeft - b.daysLeft)[0];
    alerts.push({
      type: "expired",
      severity: "critical",
      label: "Đã quá hạn",
      detail: `${expiredLots.length} lô quá hạn (HD ${oldest.expiryVn})`,
    });
  }
  const nearLots = activeLots.filter((l) => l.daysLeft > 0 && l.daysLeft <= NEAR_EXPIRY_DAYS);
  if (nearLots.length > 0) {
    const soonest = [...nearLots].sort((a, b) => a.daysLeft - b.daysLeft)[0];
    alerts.push({
      type: "near_expiry",
      severity: soonest.daysLeft <= 15 ? "critical" : "warning",
      label: `Cận hạn (${soonest.daysLeft} ngày)`,
      detail: `${nearLots.length} lô cận hạn — sớm nhất ${soonest.expiryVn}`,
    });
  }
  const baseStock = Math.max(tonDauKy + nhapBuThang, tonDauKy);
  const dailyRate = elapsedWorkdays > 0 && daNhapThang > 0 ? daNhapThang / elapsedWorkdays : 0;
  const daysCover = dailyRate > 0 ? tonCon / dailyRate : Infinity;

  if (tonCon <= 0 && (daNhapThang > 0 || baseStock > 0)) {
    alerts.push({
      type: "low_stock",
      severity: "critical",
      label: "Hết tồn",
      detail: "Tồn kho bằng 0 — cần lĩnh bù cơ số ngay",
    });
  } else if (baseStock > 0 && tonCon / baseStock <= LOW_STOCK_RATIO) {
    const pct = Math.max(0, Math.round((tonCon / baseStock) * 100));
    alerts.push({
      type: "low_stock",
      severity: pct <= 10 ? "critical" : "warning",
      label: `Sắp hết (${pct}%)`,
      detail: `Tồn còn ${pct}% so với đầu kỳ — nên dự trù lĩnh bù`,
    });
  } else if (Number.isFinite(daysCover) && daysCover < LOW_STOCK_DAYS_COVER) {
    const roundedDays = Math.max(1, Math.floor(daysCover));
    alerts.push({
      type: "low_stock",
      severity: roundedDays <= 2 ? "critical" : "warning",
      label: `Đủ dùng ~${roundedDays} ngày`,
      detail: `Theo tốc độ tiêu hao tháng này, dự kiến cạn sau ~${roundedDays} ngày làm việc`,
    });
  }
  return alerts;
}

function roundQty(n) {
  return Math.round((Number(n) || 0) * 1000) / 1000;
}

function isoToVnDate(isoStr) {
  if (!isoStr) return "";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(isoStr));
  if (!m) return String(isoStr);
  return `${m[3]}/${m[2]}/${m[1]}`;
}

function fetchCurrentStockRows(khoIn) {
  return runHisQuery(`
    SELECT
      t.KHODUOC_ID,
      t.DUOC_ID,
      ISNULL(d.MADUOCBV, ISNULL(d.MADUOC, CAST(t.DUOC_ID AS VARCHAR(20)))) AS MADUOC,
      COALESCE(d.TENDUOCDAYDU, d.TENHANG, N'VTYT #' + CAST(t.DUOC_ID AS NVARCHAR(20))) AS TENDUOC,
      ISNULL(d.DONVITINH, N'') AS DONVITINH,
      ISNULL(sl.SOLOSANPHAM, ISNULL(sl.SOLONHAP, N'')) AS SOLOSANPHAM,
      CONVERT(VARCHAR(10), sl.HANDUNG, 23) AS HANDUNG_ISO,
      CASE WHEN sl.HANDUNG IS NULL THEN NULL ELSE DATEDIFF(DAY, CAST(GETDATE() AS DATE), CAST(sl.HANDUNG AS DATE)) END AS DAYS_LEFT,
      CAST(t.SOLUONG AS FLOAT) AS SOLUONG
    FROM TT_DUOC_TONKHO t
    JOIN TM_DUOC d ON t.DUOC_ID = d.DUOC_ID
    LEFT JOIN TT_DUOC_CHUNGTU_SOLONHAP sl ON t.SOLONHAP_ID = sl.SOLONHAP_ID
    WHERE t.KHODUOC_ID IN (${khoIn})
      AND t.SOLUONG > 0
  `, "currentStock");
}

function fetchMovementRowsSince(earliestStartIso, khoIn) {
  return runHisQuery(`
    SELECT
      ct.KHOXUAT_ID,
      ct.KHONHAP_ID,
      ct.LOAICHUNGTU,
      ct.CHUNGTU_ID,
      CONVERT(VARCHAR(10), ct.NGAYCHUNGTU, 23) AS NGAY_ISO,
      ctct.DUOC_ID,
      ISNULL(d.MADUOCBV, ISNULL(d.MADUOC, CAST(ctct.DUOC_ID AS VARCHAR(20)))) AS MADUOC,
      COALESCE(d.TENDUOCDAYDU, d.TENHANG, N'VTYT #' + CAST(ctct.DUOC_ID AS NVARCHAR(20))) AS TENDUOC,
      ISNULL(d.DONVITINH, N'') AS DONVITINH,
      ISNULL(nv.TENNHANVIEN, N'Không rõ') AS NGUOI_NHAP,
      CAST(COALESCE(ctct.SOLUONGTHUCTE, ctct.SOLUONGYEUCAU, 0) AS FLOAT) AS SOLUONG
    FROM TT_DUOC_CHUNGTU ct
    JOIN TT_DUOC_CHUNGTU_CHITIET ctct ON ct.CHUNGTU_ID = ctct.CHUNGTU_ID
    JOIN TM_DUOC d ON ctct.DUOC_ID = d.DUOC_ID
    LEFT JOIN TM_NHANVIEN nv ON ct.NGUOITAO_ID = nv.NHANVIEN_ID
    WHERE ct.NGAYCHUNGTU >= '${earliestStartIso}'
      AND (ct.KHOXUAT_ID IN (${khoIn}) OR ct.KHONHAP_ID IN (${khoIn}))
      AND COALESCE(ctct.SOLUONGTHUCTE, ctct.SOLUONGYEUCAU, 0) > 0
  `, `movements>=${earliestStartIso}`);
}

function computeMonthReports(monthKey, now, sharedCache = null) {
  const { startIso, endIso } = getMonthDateBounds(monthKey);
  const allKhoIds = [...new Set(ROOM_ASSIGNMENTS.flatMap((r) => r.hisKhoDuocIds))];
  const allPbIds = [...new Set(ROOM_ASSIGNMENTS.flatMap((r) => r.hisPhongBanIds))];
  const khoIn = allKhoIds.join(",");
  const pbIn = allPbIds.join(",");

  // 1. Tồn kho hiện tại theo Tủ trực + Lô + Hạn dùng (tái sử dụng 1 lần cho mọi tháng)
  const currentStockRows = sharedCache?.currentStockRows ?? fetchCurrentStockRows(khoIn);

  // 2. Tổng nhập/xuất từ đầu tháng [startIso] đến hiện tại (lọc từ cache nếu đã nạp mốc sớm hơn)
  const movementRows = sharedCache?.movementRows
    ? sharedCache.movementRows.filter((m) => m.NGAY_ISO && m.NGAY_ISO >= startIso)
    : fetchMovementRowsSince(startIso, khoIn);

  // 3. Chi tiết nhập VTYT gắn Mã Y tế theo thủ thuật trong tháng [startIso, endIso)
  const ptRows = runHisQuery(`
    SELECT
      v.PHAUTHUAT_VTYT_ID,
      v.CHUNGTU_ID,
      v.KHOSUDUNG_ID,
      COALESCE(yc.NOITHUCHIEN_ID, kb.PHONGBAN_ID) AS PHONGBAN_ID,
      v.DUOC_ID,
      ISNULL(d.MADUOCBV, ISNULL(d.MADUOC, CAST(v.DUOC_ID AS VARCHAR(20)))) AS MADUOC,
      COALESCE(d.TENDUOCDAYDU, d.TENHANG, N'VTYT #' + CAST(v.DUOC_ID AS NVARCHAR(20))) AS TENDUOC,
      ISNULL(d.DONVITINH, N'') AS DONVITINH,
      CONVERT(VARCHAR(10), COALESCE(v.NGAYSUDUNG, v.NGAYTAO), 23) AS NGAY_ISO,
      ISNULL(bn.MAYTE, N'Không rõ') AS MAYTE,
      ISNULL(nv.TENNHANVIEN, N'Không rõ') AS NGUOI_NHAP,
      ISNULL(v.TENDICHVU, ISNULL(dv.TENDICHVU, N'')) AS TENDICHVU,
      CAST(v.SOLUONG AS FLOAT) AS SOLUONG
    FROM TT_PHAUTHUAT_VTYT v
    JOIN TM_DUOC d ON v.DUOC_ID = d.DUOC_ID
    LEFT JOIN TM_NHANVIEN nv ON v.NGUOITAO_ID = nv.NHANVIEN_ID
    LEFT JOIN TT_PHAUTHUAT_YEUCAU pty ON v.PHAUTHUAT_ID = pty.PHAUTHUAT_ID
    LEFT JOIN TT_DVYEUCAU yc ON pty.DVYEUCAU_ID = yc.DVYEUCAU_ID
    LEFT JOIN TM_DICHVU dv ON yc.DICHVU_ID = dv.DICHVU_ID
    LEFT JOIN TT_TIEPNHAN tn ON yc.TIEPNHAN_ID = tn.TIEPNHAN_ID
    LEFT JOIN TT_BENHNHAN bn ON tn.BENHNHAN_ID = bn.BENHNHAN_ID
    LEFT JOIN TT_NGOAITRU_KHAMBENH kb ON yc.KHAMBENH_ID = kb.KHAMBENH_ID
    WHERE (
        (v.NGAYSUDUNG >= '${startIso}' AND v.NGAYSUDUNG < '${endIso}')
        OR (v.NGAYSUDUNG IS NULL AND v.NGAYTAO >= '${startIso}' AND v.NGAYTAO < '${endIso}')
      )
      AND v.SOLUONG > 0
      AND (v.KHOSUDUNG_ID IN (${khoIn}) OR COALESCE(yc.NOITHUCHIEN_ID, kb.PHONGBAN_ID) IN (${pbIn}))
    ORDER BY COALESCE(v.NGAYSUDUNG, v.NGAYTAO) DESC
  `, `ptRows:${monthKey}`);

  const ptChungTuIds = new Set(ptRows.map((r) => r.CHUNGTU_ID).filter(Boolean));
  const syncedAtIso = now.toISOString();
  const syncedAtVn = formatVnTimestamp(now);
  const elapsedWorkdays = Math.max(1, Math.min(22, now.getDate()));

  const reports = ROOM_ASSIGNMENTS.map((room) => {
    const khoSet = new Set(room.hisKhoDuocIds);
    const pbSet = new Set(room.hisPhongBanIds);
    const itemMap = new Map();

    const ensureItem = (duocId, code, name, unit) => {
      let item = itemMap.get(duocId);
      if (!item) {
        item = {
          duocId: Number(duocId),
          code: String(code || duocId),
          name: String(name || `VTYT #${duocId}`),
          unit: String(unit || ""),
          currentStockNow: 0,
          nhapTuDauThangDenNay: 0,
          xuatTuDauThangDenNay: 0,
          nhapBuThang: 0,
          daNhapThang: 0,
          lots: [],
          details: [],
        };
        itemMap.set(duocId, item);
      }
      return item;
    };

    // Nạp tồn kho hiện tại & lô hạn dùng
    for (const s of currentStockRows) {
      if (!khoSet.has(Number(s.KHODUOC_ID))) continue;
      const item = ensureItem(s.DUOC_ID, s.MADUOC, s.TENDUOC, s.DONVITINH);
      const qty = roundQty(s.SOLUONG);
      item.currentStockNow = roundQty(item.currentStockNow + qty);
      item.lots.push({
        lotNo: String(s.SOLOSANPHAM || "—"),
        expiryVn: s.HANDUNG_ISO ? isoToVnDate(s.HANDUNG_ISO) : "Không rõ",
        expiryIso: s.HANDUNG_ISO || undefined,
        daysLeft: s.DAYS_LEFT === null || s.DAYS_LEFT === undefined ? null : Number(s.DAYS_LEFT),
        qty,
      });
    }

    // Nạp nhập/xuất chứng từ từ đầu tháng đến nay
    for (const m of movementRows) {
      const qty = roundQty(m.SOLUONG);
      const isNhap = khoSet.has(Number(m.KHONHAP_ID));
      const isXuat = khoSet.has(Number(m.KHOXUAT_ID));
      if (!isNhap && !isXuat) continue;
      const inMonth = Boolean(m.NGAY_ISO && m.NGAY_ISO >= startIso && m.NGAY_ISO < endIso);

      const item = ensureItem(m.DUOC_ID, m.MADUOC, m.TENDUOC, m.DONVITINH);
      if (isNhap) {
        item.nhapTuDauThangDenNay = roundQty(item.nhapTuDauThangDenNay + qty);
        if (inMonth) {
          item.nhapBuThang = roundQty(item.nhapBuThang + qty);
        }
      }
      if (isXuat) {
        item.xuatTuDauThangDenNay = roundQty(item.xuatTuDauThangDenNay + qty);
        // Nếu phiếu xuất tủ trực không nằm trong TT_PHAUTHUAT_VTYT, ghi nhận vào chi tiết xuất tủ trực
        if (inMonth && !ptChungTuIds.has(m.CHUNGTU_ID)) {
          item.daNhapThang = roundQty(item.daNhapThang + qty);
          item.details.push({
            dateVn: isoToVnDate(m.NGAY_ISO),
            dateIso: m.NGAY_ISO,
            mayte: "Xuất tủ trực",
            qty,
            source: "tutruc",
            enteredBy: m.NGUOI_NHAP ? String(m.NGUOI_NHAP).trim() : "Không rõ",
          });
        }
      }
    }

    // Nạp chi tiết thủ thuật gắn Mã Y tế trong tháng
    for (const p of ptRows) {
      const matchKho = khoSet.has(Number(p.KHOSUDUNG_ID));
      const matchPb = pbSet.has(Number(p.PHONGBAN_ID));
      if (!matchKho && !matchPb) continue;

      const qty = roundQty(p.SOLUONG);
      const item = ensureItem(p.DUOC_ID, p.MADUOC, p.TENDUOC, p.DONVITINH);
      item.daNhapThang = roundQty(item.daNhapThang + qty);
      item.details.push({
        dateVn: isoToVnDate(p.NGAY_ISO),
        dateIso: p.NGAY_ISO,
        mayte: String(p.MAYTE || "Không rõ"),
        qty,
        source: "phauthuat",
        enteredBy: p.NGUOI_NHAP ? String(p.NGUOI_NHAP).trim() : "Không rõ",
        serviceName: p.TENDICHVU ? String(p.TENDICHVU) : undefined,
      });
    }

    const items = Array.from(itemMap.values()).map((raw) => {
      // Tồn đầu kỳ = Tồn hiện tại + Tổng xuất từ đầu tháng đến nay - Tổng nhập từ đầu tháng đến nay
      const tonDauKy = Math.max(
        0,
        roundQty(raw.currentStockNow + raw.xuatTuDauThangDenNay - raw.nhapTuDauThangDenNay),
      );
      const tonCon = Math.max(
        0,
        roundQty(tonDauKy + raw.nhapBuThang - raw.daNhapThang),
      );

      raw.details.sort((a, b) => b.dateIso.localeCompare(a.dateIso));
      raw.lots.sort((a, b) => (a.daysLeft ?? 99999) - (b.daysLeft ?? 99999));

      const alerts = evaluateEarlyAlerts({
        tonDauKy,
        nhapBuThang: raw.nhapBuThang,
        daNhapThang: raw.daNhapThang,
        tonCon,
        lots: raw.lots,
        elapsedWorkdays,
      });

      return {
        duocId: raw.duocId,
        code: raw.code,
        name: raw.name,
        unit: raw.unit,
        tonDauKy,
        nhapBuThang: raw.nhapBuThang,
        daNhapThang: raw.daNhapThang,
        tonCon,
        usageCount: raw.details.length,
        alerts,
        lots: raw.lots,
        details: raw.details,
      };
    });

    // Sắp xếp: ưu tiên mặt hàng có cảnh báo sớm trước, sau đó theo lượng tiêu hao trong tháng giảm dần
    items.sort((a, b) => {
      const aCrit = a.alerts.some((x) => x.severity === "critical") ? 2 : a.alerts.length > 0 ? 1 : 0;
      const bCrit = b.alerts.some((x) => x.severity === "critical") ? 2 : b.alerts.length > 0 ? 1 : 0;
      if (bCrit !== aCrit) return bCrit - aCrit;
      if (b.daNhapThang !== a.daNhapThang) return b.daNhapThang - a.daNhapThang;
      return a.name.localeCompare(b.name, "vi");
    });

    const summary = {
      totalItems: items.length,
      itemsUsedInMonth: items.filter((i) => i.daNhapThang > 0).length,
      totalUsageEntries: items.reduce((s, i) => s + i.usageCount, 0),
      expiredCount: items.filter((i) => i.alerts.some((a) => a.type === "expired")).length,
      nearExpiryCount: items.filter((i) => i.alerts.some((a) => a.type === "near_expiry")).length,
      lowStockCount: items.filter((i) => i.alerts.some((a) => a.type === "low_stock")).length,
    };

    return {
      roomCode: room.roomCode,
      roomName: room.roomName,
      monthKey,
      staffId: room.staffId,
      staffShortName: room.staffShortName,
      staffFullName: room.staffFullName,
      staffEmail: room.staffEmail,
      suspended: Boolean(room.suspended),
      note: room.note,
      syncedAtIso,
      syncedAtVn,
      summary,
      items,
    };
  });

  return reports;
}

async function saveReportsDirectToGoogleSheets(monthKey, reports, maxAttempts = 3) {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const rawKey = process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY || "";
  const spreadsheetId = process.env.GOOGLE_SHEET_ID;
  if (!email || !rawKey || !spreadsheetId) {
    throw new Error("BLOCKED_MISSING_ENV: Thiếu cấu hình Google Sheets trong .env.local");
  }
  const key = rawKey.replace(/\\n/g, "\n");
  const auth = new google.auth.JWT({
    email,
    key,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });
  const sheets = google.sheets({ version: "v4", auth });
  const sheetName = "competency_surveys";

  let lastError = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await sheets.spreadsheets.values.get({
        spreadsheetId,
        range: `${sheetName}!A1:M2000`,
      });

      const existingValues = res.data.values || [];
      const header = existingValues[0] || [
        "id",
        "weekKey",
        "staffId",
        "staffName",
        "primaryPositionId",
        "adjacentPositionIds",
        "accumulatedHoursJson",
        "focusDomainsJson",
        "questionsJson",
        "status",
        "generatedBy",
        "createdAt",
        "updatedAt",
      ];

      const rowMap = new Map();
      for (let i = 1; i < existingValues.length; i++) {
        const row = existingValues[i];
        if (row && row[0]) rowMap.set(row[0], row);
      }

      const nowIso = new Date().toISOString();
      for (const report of reports) {
        const markerId = `${VTYT_ROOM_MARKER_PREFIX}${monthKey}-${report.roomCode}`;
        const jsonStr = JSON.stringify([report]);
        if (jsonStr.length > 48000) {
          // Cắt bớt details cũ nhất nếu vượt sát ngưỡng 50,000 ký tự của 1 ô Google Sheets
          const trimmed = {
            ...report,
            items: report.items.map((it) => ({
              ...it,
              details: it.details.slice(0, 80),
            })),
          };
          rowMap.set(markerId, [
            markerId,
            monthKey,
            VTYT_MONTHLY_STAFF_ID,
            `VTYT ${report.roomName} (${report.staffShortName})`,
            report.roomCode,
            "",
            "{}",
            "[]",
            JSON.stringify([trimmed]),
            "ready",
            "vtyt-his-sync",
            report.syncedAtIso || nowIso,
            nowIso,
          ]);
        } else {
          rowMap.set(markerId, [
            markerId,
            monthKey,
            VTYT_MONTHLY_STAFF_ID,
            `VTYT ${report.roomName} (${report.staffShortName})`,
            report.roomCode,
            "",
            "{}",
            "[]",
            jsonStr,
            "ready",
            "vtyt-his-sync",
            report.syncedAtIso || nowIso,
            nowIso,
          ]);
        }
      }

      const nextValues = [header, ...Array.from(rowMap.values())];
      await sheets.spreadsheets.values.update({
        spreadsheetId,
        range: `${sheetName}!A1:M${nextValues.length}`,
        valueInputOption: "RAW",
        requestBody: { values: nextValues },
      });
      return;
    } catch (err) {
      lastError = err;
      if (attempt < maxAttempts) {
        const waitMs = attempt * 3000;
        console.warn(
          `[vtyt-his-sync] Lưu Google Sheets tháng ${monthKey} thất bại (lần ${attempt}/${maxAttempts}): ${err?.message || err} — thử lại sau ${waitMs / 1000}s...`,
        );
        await new Promise((r) => setTimeout(r, waitMs));
      }
    }
  }
  throw lastError;
}

async function main() {
  loadOptionalEnvFile(path.join(PROJECT_ROOT, ".env.local"));
  loadOptionalEnvFile(path.resolve(PROJECT_ROOT, "..", "Alert PT-VTYT", ".env"));

  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const monthsArg = args.find((a) => a.startsWith("--months="));
  const monthKeys = monthsArg
    ? monthsArg
        .slice("--months=".length)
        .split(",")
        .map((s) => s.trim())
        .filter((s) => /^\d{4}-\d{2}$/.test(s))
    : getDefaultMonthKeys(new Date());

  const now = new Date();
  console.log(`[vtyt-his-sync] Bắt đầu đồng bộ HIS (${formatVnTimestamp(now)}) cho các tháng: ${monthKeys.join(", ")}`);

  // Nạp 1 lần tồn kho hiện tại & chứng từ từ mốc sớm nhất để giảm số lần gọi PowerShell/HIS
  const allKhoIds = [...new Set(ROOM_ASSIGNMENTS.flatMap((r) => r.hisKhoDuocIds))];
  const khoIn = allKhoIds.join(",");
  const earliestStartIso = monthKeys
    .map((mk) => getMonthDateBounds(mk).startIso)
    .sort()[0];
  const sharedCache = {
    currentStockRows: fetchCurrentStockRows(khoIn),
    movementRows: fetchMovementRowsSince(earliestStartIso, khoIn),
  };

  for (const monthKey of monthKeys) {
    const reports = computeMonthReports(monthKey, now, sharedCache);
    const totalItems = reports.reduce((s, r) => s + r.summary.totalItems, 0);
    const totalEntries = reports.reduce((s, r) => s + r.summary.totalUsageEntries, 0);
    const totalAlerts = reports.reduce(
      (s, r) => s + r.summary.expiredCount + r.summary.nearExpiryCount + r.summary.lowStockCount,
      0,
    );
    console.log(
      `[vtyt-his-sync] Tháng ${monthKey}: ${reports.length} phòng | ${totalItems} mặt hàng | ${totalEntries} lượt nhập | ${totalAlerts} cảnh báo sớm`,
    );

    if (!dryRun) {
      await saveReportsDirectToGoogleSheets(monthKey, reports);
      console.log(`[vtyt-his-sync] Đã lưu Google Sheets thành công cho tháng ${monthKey}.`);
    }
  }
}

main().catch((err) => {
  console.error("[vtyt-his-sync] LỖI:", err.message || err);
  process.exit(1);
});
