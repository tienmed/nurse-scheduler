/**
 * [QWEN3] Kịch bản tự động 07:00 sáng Thứ Bảy hằng tuần (100% Local Windows Task Scheduler):
 * Gửi email cá nhân hóa theo 3 nhóm đồng thuận kèm link HMAC-SHA256 (?t=...) trực tiếp từ máy local,
 * dùng SMTP pool tuần tự và giãn cách mặc định 10 giây/email để tránh bị bộ lọc spam Google Workspace (@pnt.edu.vn).
 *
 * Hỗ trợ:
 *   --dry-run             Chỉ xem danh sách, không gửi thật
 *   --week=YYYY-MM-DD     Chỉ định tuần mục tiêu
 *   --domain=pnt.edu.vn   Chỉ lọc các email thuộc tên miền này
 *   --resend-incomplete   Gửi lại cho người chưa làm bài (bỏ qua nhật ký đã gửi trước đó trong tuần)
 *   --delay-ms=10000      Khoảng cách giữa mỗi email (ms, mặc định 10000 = 10 giây)
 *   --exclude-declined    Bỏ qua nhóm Không đồng ý
 */
import fs from "node:fs";
import path from "node:path";
import { isWeekendSurveyWindowOpen } from "../src/lib/competency-framework.ts";
import {
  buildInviteBreakdown,
  computePriorParticipationMap,
  computeProgramWeekNumber,
} from "../src/lib/competency-invite-logic.ts";
import {
  hasAlreadySentWeeklyInvite,
  loadCompetencySnapshot,
  recordWeeklyInviteSent,
} from "../src/lib/competency-store.ts";
import { createCompetencyAccessToken } from "../src/lib/competency-token.ts";
import { sendWeekendSurveyInviteEmail } from "../src/lib/email-service.ts";
import { listProjectConsents } from "../src/lib/project-consent-store.ts";
import { getAppData } from "../src/lib/repository.ts";
import { isAssignableNursingStaff } from "../src/lib/schedule.ts";

function loadEnvFiles() {
  for (const filename of [".env.local", "email.env"]) {
    const envPath = path.join(process.cwd(), filename);
    if (!fs.existsSync(envPath)) continue;
    const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eqIdx = trimmed.indexOf("=");
      if (eqIdx <= 0) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]) process.env[key] = val;
    }
  }
}

async function main() {
  loadEnvFiles();
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const excludeDeclined = args.includes("--exclude-declined");
  const resendIncomplete = args.includes("--resend-incomplete");
  const weekArg = args.find((a) => a.startsWith("--week="))?.split("=")[1]?.trim();
  const domainArg = args
    .find((a) => a.startsWith("--domain="))
    ?.split("=")[1]
    ?.trim()
    .toLowerCase()
    .replace(/^@/, "");
  const delayArg = args.find((a) => a.startsWith("--delay-ms="))?.split("=")[1]?.trim();
  const delayMs =
    delayArg && Number.isFinite(Number(delayArg)) && Number(delayArg) >= 0
      ? Number(delayArg)
      : 10_000;

  const baseUrl = (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.APP_URL ||
    process.env.AUTH_URL ||
    process.env.NEXTAUTH_URL ||
    "https://nurse-scheduler-flax.vercel.app"
  ).replace(/\/+$/, "");

  const windowInfo = isWeekendSurveyWindowOpen();
  const weekKey = weekArg || windowInfo.weekKey;
  const programWeekNumber = computeProgramWeekNumber(weekKey);
  const includeDeclined = !excludeDeclined;

  const [appData, snapshot, consents] = await Promise.all([
    getAppData({ ignoreHorizon: true }),
    loadCompetencySnapshot(),
    listProjectConsents().catch(() => []),
  ]);

  const weeklyInviteLogs = snapshot.getWeeklyInviteLogs(weekKey);
  const priorParticipationMap = computePriorParticipationMap({
    currentWeekKey: weekKey,
    surveys: snapshot.surveys,
    responses: snapshot.responses,
    summaries: snapshot.summaries,
  });

  const consentStatusByEmail = new Map();
  for (const item of consents) {
    const email = (item.email || "").trim().toLowerCase();
    if (!email) continue;
    if (item.status === "confirmed") {
      consentStatusByEmail.set(email, "accepted");
    } else if (item.status === "withdrawn") {
      consentStatusByEmail.set(email, "declined");
    } else {
      consentStatusByEmail.set(email, "pending");
    }
  }

  // Người đã hoàn thành hoặc đang làm bài không cần gửi lại lời mời
  const startedOrCompletedStaffIds = new Set(
    snapshot.surveys
      .filter(
        (s) =>
          s.weekKey === weekKey &&
          (s.status === "completed" || (resendIncomplete && s.status === "in_progress")),
      )
      .map((s) => s.staffId),
  );

  const personalizedRecipients = [];
  const seenEmails = new Set();
  let skippedAlreadySentCount = 0;

  const addParticipant = (staffId, name, rawEmail) => {
    const email = rawEmail?.trim().toLowerCase() || "";
    if (!email || !email.includes("@") || seenEmails.has(email)) return;
    if (domainArg && !email.endsWith(`@${domainArg}`)) return;
    if (startedOrCompletedStaffIds.has(staffId)) return;

    if (!resendIncomplete && hasAlreadySentWeeklyInvite(weeklyInviteLogs, { staffId, email })) {
      skippedAlreadySentCount += 1;
      seenEmails.add(email);
      return;
    }

    const consentGroup = consentStatusByEmail.get(email) ?? "pending";
    if (consentGroup === "declined" && !includeDeclined) return;

    seenEmails.add(email);
    const priorInfo = priorParticipationMap.get(staffId);
    const token = createCompetencyAccessToken({
      staffId,
      email,
      weekKey,
      consentGroup,
      mode: consentGroup === "declined" ? "trial" : "official",
      ttlDays: 10,
    });
    personalizedRecipients.push({
      staffId,
      email,
      name,
      consentGroup,
      surveyUrl: `${baseUrl}/phat-trien?t=${encodeURIComponent(token)}`,
      hasParticipatedBefore: priorInfo?.hasParticipatedBefore ?? false,
      priorWeeksCount: priorInfo?.priorWeeksCount ?? 0,
      priorStatus: priorInfo?.priorStatus ?? "none",
      participatedLastWeek: priorInfo?.participatedLastWeek ?? false,
    });
  };

  for (const member of appData.staff.filter(isAssignableNursingStaff)) {
    addParticipant(member.id, member.name, member.email);
  }

  for (const ext of appData.externalSubscribers || []) {
    const hasCompetency =
      Array.isArray(ext.channels) &&
      ext.channels.map((c) => c.toLowerCase()).includes("competency");
    if (ext.active === false || !hasCompetency) continue;
    addParticipant(ext.id, ext.name, ext.email);
  }

  const breakdown = buildInviteBreakdown(personalizedRecipients);
  console.log(
    `[SurveySaturdayInvite] Local mode | week=${weekKey} (Tuần ${programWeekNumber}) | dryRun=${dryRun} | domain=${domainArg || "ALL"} | resendIncomplete=${resendIncomplete} | delayMs=${delayMs} | recipients=${personalizedRecipients.length}`,
  );

  if (personalizedRecipients.length === 0) {
    console.log(
      "[SurveySaturdayInvite] Hoàn tất (không có người cần gửi):",
      JSON.stringify({ weekKey, skippedAlreadySentCount, breakdown }),
    );
    return;
  }

  if (dryRun) {
    console.log(
      "[SurveySaturdayInvite] [DRY RUN] Danh sách sẽ gửi:",
      JSON.stringify(
        personalizedRecipients.map((r, idx) => ({
          stt: idx + 1,
          name: r.name,
          email: r.email,
          consentGroup: r.consentGroup,
        })),
        null,
        2,
      ),
    );
    return;
  }

  const result = await sendWeekendSurveyInviteEmail({
    weekKey,
    programWeekNumber,
    personalizedRecipients,
    isTest: false,
    delayMs,
  });

  if (result.sentEmails.length > 0) {
    const sentSet = new Set(result.sentEmails.map((e) => e.toLowerCase()));
    const nowIso = new Date().toISOString();
    const source = resendIncomplete ? "manual_bulk" : "cron_saturday";
    const recordsToSave = personalizedRecipients
      .filter((r) => sentSet.has(r.email.toLowerCase()))
      .map((r) => ({
        staffId: r.staffId,
        email: r.email.toLowerCase(),
        name: r.name,
        sentAt: nowIso,
        source,
      }));
    if (recordsToSave.length > 0) {
      await recordWeeklyInviteSent(weekKey, recordsToSave);
    }
  }

  console.log(
    "[SurveySaturdayInvite] Hoàn tất:",
    JSON.stringify({
      success: result.success,
      weekKey,
      programWeekNumber,
      domain: domainArg || "ALL",
      resendIncomplete,
      delayMs,
      recipientCount: personalizedRecipients.length,
      skippedAlreadySentCount,
      breakdown,
      sentCount: result.sentCount,
      failedCount: result.failedCount,
      errors: result.errors,
    }),
  );

  if (!result.success || result.failedCount > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error("[SurveySaturdayInvite] Lỗi:", err instanceof Error ? err.message : err);
  process.exit(1);
});
