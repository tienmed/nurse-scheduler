/**
 * [QWEN3] Bộ điều phối chạy ngầm thống nhất cho các tác vụ tự động local của NurseFlow.
 * - Dùng 100% đường dẫn động (không hardcode C:\Users\...).
 * - Tự nạp .env.local và email.env (nếu tồn tại) bằng --env-file-if-exists.
 * - Ghi log timestamp chuẩn Việt Nam (dd/mm/yyyy, hh:mm:ss - Asia/Ho_Chi_Minh)
 *   vào %LOCALAPPDATA%\NurseScheduler\logs để tránh xung đột đồng bộ OneDrive.
 * - Chạy tiến trình con với windowsHide: true để không bao giờ chớp cửa sổ console.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, "..");

const TASKS = {
  "daily-notify": {
    title: "Thông báo nghỉ phép buổi sáng (07:30 hằng ngày)",
    script: "scripts/notify-leaves.mjs",
    useAlias: false,
    args: [],
    extraEnv: {},
  },
  "weekly-schedule-email": {
    title: "Email lịch tuần gợi ý (09:30 Chủ Nhật)",
    script: "scripts/email-weekly-schedule.mjs",
    useAlias: true,
    args: [],
    extraEnv: {},
  },
  "generate-week": {
    title: "Tự động sinh/chốt lịch tuần mới (18:00 Chủ Nhật)",
    script: "scripts/auto-generate-week.mjs",
    useAlias: false,
    args: [],
    extraEnv: {},
  },
  "daily-leave-email": {
    title: "Email báo cáo nghỉ phép ngày mai (19:00 CN–T5)",
    script: "scripts/email-leaves.mjs",
    useAlias: false,
    args: [],
    extraEnv: {},
  },
  "monthly-timesheet": {
    title: "Email bảng chấm công tháng (08:00 ngày 1)",
    script: "scripts/email-monthly-timesheet.mjs",
    useAlias: true,
    args: [],
    extraEnv: { SMTP_PORT: "465" },
  },
  "magazine-broadcast": {
    title: "Phát hành Tập san Điều dưỡng (11:00 ngày 1 & 15)",
    script: "scripts/email-magazine-broadcast.mjs",
    useAlias: true,
    args: [],
    extraEnv: {},
  },
  "survey-pregenerate": {
    title: "Sinh sẵn & dọn CVI 100% bộ khảo sát cuối tuần (100% Strict Free 0đ — mặc định)",
    script: "scripts/pregenerate-weekend-surveys.mjs",
    useAlias: true,
    args: ["--concurrency=1"],
    extraEnv: {
      EXPERT_PANEL_SHOPAIKEY_ENABLED: "1",
      SHOPAIKEY_LOCAL_FORCE_FREE: "1",
      SHOPAIKEY_LOCAL_STRICT_FREE: "1",
    },
  },
  "survey-pregenerate-local": {
    title: "Sinh nền sớm, chấm CVI 6/6 & cấp bù bộ khảo sát cuối tuần (22:00–04:00 các đêm T4, T5, T6 → sáng T7 — 100% Strict Free 0đ)",
    script: "scripts/pregenerate-weekend-surveys.mjs",
    useAlias: true,
    args: ["--concurrency=1"],
    extraEnv: {
      EXPERT_PANEL_SHOPAIKEY_ENABLED: "1",
      SHOPAIKEY_LOCAL_FORCE_FREE: "1",
      SHOPAIKEY_LOCAL_STRICT_FREE: "1",
    },
  },
  "survey-pregenerate-fallback": {
    title: "Nhịp vét chót CVI 100% bộ khảo sát cuối tuần (02:00 & 05:00 Thứ Bảy — 100% Strict Free 0đ, cấm rơi sang trả phí)",
    script: "scripts/pregenerate-weekend-surveys.mjs",
    useAlias: true,
    args: ["--concurrency=1"],
    extraEnv: {
      EXPERT_PANEL_SHOPAIKEY_ENABLED: "1",
      SHOPAIKEY_LOCAL_FORCE_FREE: "1",
      SHOPAIKEY_LOCAL_STRICT_FREE: "1",
    },
  },
  "survey-saturday-invite": {
    title: "Email mời làm khảo sát cuối tuần (07:00 Thứ Bảy — 100% Local, giãn cách 10s/email)",
    script: "scripts/email-survey-saturday-invite.mjs",
    useAlias: true,
    args: [],
    extraEnv: {},
  },
  "survey-sunday-push": {
    title: "PWA Web Push nhắc khảo sát chưa hoàn thành (20:00 Chủ Nhật, không gửi email)",
    script: "scripts/send-survey-sunday-push.mjs",
    useAlias: true,
    args: [],
    extraEnv: {},
  },
  "survey-weekend-auto-eval": {
    title: "Tự động chấm bù Hội đồng 6 Chuyên gia bài hoàn tất 100% cuối tuần (mỗi 30 phút T7–CN — 100% Local)",
    script: "scripts/evaluate-completed-surveys-local.mjs",
    useAlias: true,
    args: ["--week=all", "--only-full"],
    extraEnv: {},
  },
  "survey-weekly-eval": {
    title: "Tổng hợp & Thẩm định 6 chuyên gia 2 bảng đánh giá tuần + Tổ tư vấn 3 CG (00:15 Thứ Hai — 100% Local)",
    script: "scripts/run-survey-weekly-eval.mjs",
    useAlias: true,
    args: [],
    extraEnv: {},
  },
  "vtyt-his-sync": {
    title: "Đồng bộ VTYT tiêu hao & tồn tủ trực từ HIS PKPNT_HIS_PRO (11:30 & 16:30 T2–T6)",
    script: "scripts/sync-vtyt-from-his.mjs",
    useAlias: false,
    args: [],
    extraEnv: {},
  },
};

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
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const hour = map.hour === "24" ? "00" : map.hour;
  return `${map.day}/${map.month}/${map.year}, ${hour}:${map.minute}:${map.second}`;
}

function getLogDir() {
  const base = process.env.LOCALAPPDATA || os.tmpdir();
  const dir = path.join(base, "NurseScheduler", "logs");
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function appendLog(logDir, taskKey, content) {
  fs.appendFileSync(path.join(logDir, "auto-tasks.log"), content, "utf8");
  fs.appendFileSync(path.join(logDir, `${taskKey}.log`), content, "utf8");
}

function isHostReachable(target) {
  if (!target) return false;
  const pingRes = spawnSync("ping.exe", ["-n", "2", "-w", "2000", target], {
    encoding: "utf8",
    windowsHide: true,
    timeout: 8000,
  });
  if (pingRes.status === 0) return true;
  const tsRes = spawnSync("tailscale", ["ping", "-c", "1", "--timeout=4s", target], {
    encoding: "utf8",
    windowsHide: true,
    timeout: 8000,
  });
  return tsRes.status === 0;
}

function runCheck() {
  const envLocalExists = fs.existsSync(path.join(PROJECT_ROOT, ".env.local"));
  const emailEnvExists = fs.existsSync(path.join(PROJECT_ROOT, "email.env"));
  const aliasExists = fs.existsSync(path.join(PROJECT_ROOT, "scripts/register-alias.mjs"));
  const results = Object.entries(TASKS).map(([key, cfg]) => ({
    task: key,
    scriptExists: fs.existsSync(path.join(PROJECT_ROOT, cfg.script)),
    useAlias: cfg.useAlias,
    title: cfg.title,
  }));
  const allOk = envLocalExists && aliasExists && results.every((r) => r.scriptExists);
  console.log(
    JSON.stringify(
      {
        ok: allOk,
        timestampVn: formatVnTimestamp(),
        nodeVersion: process.version,
        logDir: getLogDir(),
        envLocalExists,
        emailEnvExists,
        aliasExists,
        tasks: results,
      },
      null,
      2,
    ),
  );
  process.exit(allOk ? 0 : 1);
}

function main() {
  const rawArgs = process.argv.slice(2);
  if (rawArgs.includes("--check") || rawArgs.includes("--list")) {
    runCheck();
    return;
  }

  const taskKey = rawArgs[0];
  const passthroughArgs = rawArgs.slice(1);
  const task = TASKS[taskKey];

  if (!task) {
    console.error(
      `[NurseFlow Runner] Không nhận diện được task "${taskKey || ""}". Hợp lệ: ${Object.keys(TASKS).join(", ")}`,
    );
    process.exit(2);
  }

  const logDir = getLogDir();
  const startAt = Date.now();
  const startStamp = formatVnTimestamp(new Date(startAt));
  const scriptPath = path.join(PROJECT_ROOT, task.script);

  // [QWEN3] Bao ve Primary + Backup failover (tranh chay trung tren cac may dong bo OneDrive)
  const ownerConfigPath = path.join(__dirname, "cron-host-owner.json");
  if (!passthroughArgs.includes("--force-host") && fs.existsSync(ownerConfigPath)) {
    try {
      const rawOwnerText = fs.readFileSync(ownerConfigPath, "utf8").replace(/^\uFEFF/, "");
      const ownerCfg = JSON.parse(rawOwnerText);
      const ownerHost = String(ownerCfg?.ownerHostname || "").trim();
      const backupHosts = Array.isArray(ownerCfg?.backupHostnames)
        ? ownerCfg.backupHostnames.map((h) => String(h || "").trim().toUpperCase()).filter(Boolean)
        : [];
      const primaryIp = String(ownerCfg?.primaryTailscaleIp || "").trim();
      const currentHost = os.hostname().trim();
      const currentUpper = currentHost.toUpperCase();
      const isPrimary = !ownerHost || currentUpper === ownerHost.toUpperCase();
      const isBackup = !isPrimary && backupHosts.includes(currentUpper);

      if (isBackup) {
        const probeTarget = primaryIp || ownerHost;
        if (isHostReachable(probeTarget)) {
          const skipLines = [
            "================================================================",
            `[SKIP_BACKUP_PRIMARY_ONLINE] ${startStamp} | task=${taskKey} | backupHost=${currentHost} | primaryHost=${ownerHost} (${probeTarget}) online -> giu nguyen task backup`,
            "",
          ].join("\n");
          appendLog(logDir, taskKey, skipLines);
          console.log(skipLines.trim());
          process.exit(0);
        }
        const failoverLines = [
          "================================================================",
          `[BACKUP_FAILOVER_ACTIVE] ${startStamp} | task=${taskKey} | primaryHost=${ownerHost} (${probeTarget}) offline -> ${currentHost} chay thay`,
          "",
        ].join("\n");
        appendLog(logDir, taskKey, failoverLines);
        console.log(failoverLines.trim());
      } else if (!isPrimary) {
        const cleanupCmd = [
          "Get-ScheduledTask -ErrorAction SilentlyContinue |",
          "Where-Object { $_.TaskName -match '^(Nusres_|NurseFlow_)' } |",
          "ForEach-Object { Unregister-ScheduledTask -TaskName $_.TaskName -Confirm:$false -ErrorAction SilentlyContinue; $_.TaskName }",
        ].join(" ");
        const cleanup = spawnSync(
          "powershell.exe",
          ["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-Command", cleanupCmd],
          { encoding: "utf8", windowsHide: true },
        );
        const removed = (cleanup.stdout || "")
          .split(/\r?\n/)
          .map((s) => s.trim())
          .filter(Boolean);
        const skipLines = [
          "================================================================",
          `[SKIP_WRONG_HOST] ${startStamp} | task=${taskKey} | currentHost=${currentHost} | ownerHost=${ownerHost}`,
          `[AUTO_CLEANUP] Da go ${removed.length} task trung tren may ${currentHost}: ${removed.join(", ") || "(khong co)"}`,
          "",
        ].join("\n");
        appendLog(logDir, taskKey, skipLines);
        console.log(skipLines.trim());
        process.exit(0);
      }
    } catch (err) {
      appendLog(
        logDir,
        taskKey,
        `[${startStamp}] [WARN] Khong doc duoc cron-host-owner.json: ${err?.message || err}\n`,
      );
    }
  }

  if (!fs.existsSync(scriptPath)) {
    const msg = `[${startStamp}] [ERROR] [${taskKey}] Không tìm thấy tệp kịch bản: ${task.script}\n`;
    appendLog(logDir, taskKey, msg);
    console.error(msg.trim());
    process.exit(1);
  }

  const nodeArgs = [];
  if (task.useAlias) {
    nodeArgs.push("--import", "./scripts/register-alias.mjs");
  }
  nodeArgs.push("--env-file-if-exists=.env.local", "--env-file-if-exists=email.env");
  nodeArgs.push(task.script, ...task.args, ...passthroughArgs);

  const mergedEnv = { ...process.env };
  for (const [k, v] of Object.entries(task.extraEnv)) {
    if (!mergedEnv[k]) mergedEnv[k] = v;
  }

  const result = spawnSync(process.execPath, nodeArgs, {
    cwd: PROJECT_ROOT,
    env: mergedEnv,
    encoding: "utf8",
    windowsHide: true,
  });

  const elapsedSec = ((Date.now() - startAt) / 1000).toFixed(2);
  const endStamp = formatVnTimestamp();
  const exitCode = typeof result.status === "number" ? result.status : 1;

  const lines = [
    "================================================================",
    `[START] ${startStamp} | task=${taskKey} | ${task.title}`,
    `[CMD]   node ${nodeArgs.join(" ")}`,
  ];
  if (result.stdout && result.stdout.trim()) {
    lines.push("[STDOUT]", result.stdout.trimEnd());
  }
  if (result.stderr && result.stderr.trim()) {
    lines.push("[STDERR]", result.stderr.trimEnd());
  }
  if (result.error) {
    lines.push(`[SPAWN_ERROR] ${result.error.message}`);
  }
  lines.push(`[END]   ${endStamp} | exitCode=${exitCode} | duration=${elapsedSec}s`, "");

  appendLog(logDir, taskKey, lines.join("\n"));

  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  process.exit(exitCode);
}

main();
