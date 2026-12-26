/**
 * [QWEN3] Kịch bản tự động sinh sẵn & dọn CVI 100% (đủ 6/6 chuyên gia) bộ khảo sát cuối tuần — 100% LOCAL & 0đ:
 * - Khung chuẩn (Strict Free 0đ, --concurrency=1, fallback AI nội viện pnt.badt.vn):
 *   + Đợt 1 (Thứ Năm 18:00 & 22:00): sinh nền sớm & chấm CVI 6/6.
 *   + Đợt 2 (Thứ Sáu 12:00, 17:00, 22:00): dọn CVI & cấp bù đến đủ 25/25 câu.
 *   + Đợt 3 (Thứ Bảy 02:00 & 05:00): vét chót 0đ trước giờ gửi email 07:00 T7.
 * - Tận dụng CVI Content-Hash Cache + tự động nạp câu đạt 6/6 vào data/cvi-verified-question-bank.json.
 *
 * Cách chạy:
 *   node --import ./scripts/register-alias.mjs --env-file-if-exists=.env.local scripts/pregenerate-weekend-surveys.mjs [--week=YYYY-MM-DD] [--local-only] [--concurrency=1] [--force] [--dry-run] [--staff="Tên"]
 */
delete process.env.VERCEL;
delete process.env.VERCEL_ENV;

import fs from "node:fs";
import path from "node:path";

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

async function runWithConcurrency(items, limit, worker) {
  const safeLimit = Math.max(1, Math.min(5, Math.floor(limit || 3)));
  let nextIdx = 0;
  const runners = Array.from({ length: Math.min(safeLimit, items.length) }, async () => {
    while (true) {
      const idx = nextIdx;
      nextIdx += 1;
      if (idx >= items.length) break;
      await worker(items[idx], idx);
    }
  });
  await Promise.all(runners);
}

async function main() {
  loadEnvFiles();
  delete process.env.VERCEL;
  delete process.env.VERCEL_ENV;

  const args = process.argv.slice(2);
  const isDryRun = args.includes("--dry-run");
  const force = args.includes("--force");
  const localOnly =
    args.includes("--local-only") ||
    ["0", "false", "off"].includes(
      (process.env.EXPERT_PANEL_SHOPAIKEY_ENABLED || "").trim().toLowerCase(),
    );
  if (localOnly) {
    process.env.EXPERT_PANEL_SHOPAIKEY_ENABLED = "0";
  }
  const forceFreeRaw = (process.env.SHOPAIKEY_LOCAL_FORCE_FREE || "").trim().toLowerCase();
  const forceFreeUpstream = !["0", "false", "off"].includes(forceFreeRaw);
  const strictFreeRaw = (process.env.SHOPAIKEY_LOCAL_STRICT_FREE || "").trim().toLowerCase();
  const strictFreeOnly = forceFreeUpstream && !["0", "false", "off"].includes(strictFreeRaw);
  const aiMode = localOnly
    ? "local-only-pnt"
    : strictFreeOnly
      ? "shopaikey-strict-free-0d"
      : forceFreeUpstream
        ? "shopaikey-free-0d"
        : "hybrid-shopaikey-fallback";
  const weekArg = args.find((a) => a.startsWith("--week="))?.slice("--week=".length).trim() || "";
  const staffFilter = (args.find((a) => a.startsWith("--staff="))?.slice("--staff=".length) || "")
    .trim()
    .toLowerCase();
  const concArg = args.find((a) => a.startsWith("--concurrency="))?.slice("--concurrency=".length);
  const defaultConcurrency = 1;
  const concRaw = concArg !== undefined ? Number(concArg) : defaultConcurrency;
  const concurrency = Number.isFinite(concRaw)
    ? Math.max(1, Math.min(5, Math.floor(concRaw)))
    : defaultConcurrency;

  const [
    { getAppData },
    {
      computeAdaptivePlan,
      computeCurrentBennerLevel,
      computeSurveyCviSummary,
      EXPECTED_WEEKLY_SURVEY_QUESTION_COUNT,
      isWeekendSurveyWindowOpen,
    },
    {
      getStaffPreviousScenarios,
      loadCompetencySnapshot,
      markPracticalLessonsAppliedForWeek,
      saveCompetencySurvey,
    },
    {
      auditAndReplenishExistingSurvey,
      warmCviCacheFromSurveys,
      getCviCacheStats,
    },
    {
      assembleWeeklySurveyForParticipant,
      listWeeklySurveyParticipants,
    },
    {
      saveVerifiedQuestionToBank,
    },
  ] = await Promise.all([
    import("@/lib/repository"),
    import("@/lib/competency-framework"),
    import("@/lib/competency-store"),
    import("@/lib/competency-ai"),
    import("@/lib/competency-survey-assembler"),
    import("@/lib/cvi-verified-bank"),
  ]);

  const windowInfo = isWeekendSurveyWindowOpen();
  const weekKey = weekArg || windowInfo.weekKey;

  console.log(
    `[CompetencyPregenLocal] Bắt đầu sinh & dọn CVI 100% LOCAL tuần ${weekKey} (aiMode=${aiMode}, concurrency=${concurrency}, force=${force}, dryRun=${isDryRun})...`,
  );

  const [appData, snapshot] = await Promise.all([
    getAppData({ ignoreHorizon: true }),
    loadCompetencySnapshot(),
  ]);

  const warmedCount = warmCviCacheFromSurveys(snapshot.surveys);
  console.log(`[CompetencyPregenLocal] Đã pre-warm ${warmedCount} câu đạt chuẩn vào CVI Cache từ lịch sử Google Sheets.`);

  const weeklyHotspots = snapshot.getWeeklyHotspots(weekKey);
  const crossTrainingTargets = snapshot.crossTrainingTargets;
  const projectDirection = snapshot.projectDirection;
  const practicalLessons = snapshot.practicalLessons;

  let participants = listWeeklySurveyParticipants(
    appData,
    crossTrainingTargets,
    snapshot.expertConsultations,
    weekKey,
  );
  if (staffFilter) {
    participants = participants.filter(
      (p) =>
        p.id.toLowerCase().includes(staffFilter) ||
        p.name.toLowerCase().includes(staffFilter),
    );
  }

  let needsCreate = 0;
  let needsAudit = 0;
  let alreadyReady = 0;
  for (const p of participants) {
    const existing = snapshot.surveys.find((s) => s.staffId === p.id && s.weekKey === weekKey);
    if (!existing) {
      needsCreate += 1;
      continue;
    }
    if (existing.status === "in_progress" || existing.status === "completed") {
      alreadyReady += 1;
      continue;
    }
    const cvi = computeSurveyCviSummary(existing.questions);
    const needsWork =
      force ||
      existing.status === "pending_cvi" ||
      !cvi.meetsOfficialThreshold ||
      cvi.failedCount > 0 ||
      (cvi.manualReviewCount ?? 0) > 0 ||
      cvi.passedCount < EXPECTED_WEEKLY_SURVEY_QUESTION_COUNT ||
      existing.questions.length < EXPECTED_WEEKLY_SURVEY_QUESTION_COUNT;
    if (needsWork) needsAudit += 1;
    else alreadyReady += 1;
  }

  if (isDryRun) {
    console.log(
      JSON.stringify(
        {
          ok: true,
          mode: "local-100%",
          aiMode,
          dryRun: true,
          weekKey,
          concurrency,
          warmedCacheCount: warmedCount,
          totalParticipants: participants.length,
          needsCreate,
          needsAudit,
          alreadyReady,
        },
        null,
        2,
      ),
    );
    return;
  }

  let writeChain = Promise.resolve();
  let verifiedBankAddedCount = 0;
  const persistPassedToVerifiedBank = (primaryGroup, questions) => {
    if (!primaryGroup || !Array.isArray(questions)) return;
    for (const q of questions) {
      const res = saveVerifiedQuestionToBank(primaryGroup, q, "manual_draft");
      if (res.saved && !res.replaced) verifiedBankAddedCount += 1;
    }
  };
  const enqueueSaveSurvey = (survey, primaryGroup) => {
    const task = writeChain.then(async () => {
      await saveCompetencySurvey(survey);
      persistPassedToVerifiedBank(primaryGroup, survey.questions);
    });
    writeChain = task.catch(() => {});
    return task;
  };

  const appliedPracticalLessonIds = new Set();
  const results = [];

  await runWithConcurrency(participants, concurrency, async (participant, idx) => {
    const existing = snapshot.surveys.find(
      (s) => s.staffId === participant.id && s.weekKey === weekKey,
    );
    const existingCvi = existing ? computeSurveyCviSummary(existing.questions) : null;
    const isInProgressOrCompleted =
      existing?.status === "in_progress" || existing?.status === "completed";

    if (existing && isInProgressOrCompleted && !force) {
      results.push({
        staffId: participant.id,
        staffName: participant.name,
        action: "skipped_active",
        surveyStatus: existing.status,
        passedCount: existingCvi?.passedCount ?? 0,
        totalQuestions: existing.questions.length,
      });
      return;
    }

    const existingNeedsCviAudit = Boolean(
      existing &&
        !isInProgressOrCompleted &&
        (existing.status === "pending_cvi" ||
          !existingCvi?.meetsOfficialThreshold ||
          (existingCvi?.failedCount ?? 0) > 0 ||
          (existingCvi?.manualReviewCount ?? 0) > 0 ||
          (existingCvi?.passedCount ?? 0) < EXPECTED_WEEKLY_SURVEY_QUESTION_COUNT ||
          existing.questions.length < EXPECTED_WEEKLY_SURVEY_QUESTION_COUNT),
    );

    if (existing && !force && !existingNeedsCviAudit) {
      results.push({
        staffId: participant.id,
        staffName: participant.name,
        action: "already_ready",
        surveyStatus: existing.status,
        passedCount: existingCvi?.passedCount ?? 0,
        totalQuestions: existing.questions.length,
      });
      return;
    }

    try {
      if (existing && !force && existingNeedsCviAudit) {
        const historySummaries = snapshot.summaries.filter((sm) => sm.staffId === participant.id);
        participant.profile.currentBennerLevel = computeCurrentBennerLevel(
          historySummaries,
          participant.profile.anchorBennerLevel,
        );
        const plan = computeAdaptivePlan(historySummaries, 24);
        const previousScenarios = getStaffPreviousScenarios(
          snapshot.surveys,
          participant.id,
          weekKey,
          {
            responses: snapshot.responses,
            skipMetaBySurveyKey: snapshot.skipMetaBySurveyKey,
            excludedBankScenarios: snapshot.excludedBankScenarios,
          },
        );
        const reaudited = await auditAndReplenishExistingSurvey(
          existing.questions,
          participant.profile,
          plan,
          weekKey,
          {
            previousScenarios,
            targetTotalQuestions: EXPECTED_WEEKLY_SURVEY_QUESTION_COUNT,
            allowBorrowReplenish: true,
            allowAiReplenish: true,
            maxRewriteAttempts: 3,
            maxReplenishRounds: 5,
          },
        );
        const updatedSurvey = {
          ...existing,
          questions: reaudited.questions,
          generatedBy: reaudited.generatedBy,
          status: reaudited.recommendedStatus,
          updatedAt: new Date().toISOString(),
        };
        await enqueueSaveSurvey(updatedSurvey, participant.profile.primaryGroup);
        console.log(
          `  [${idx + 1}/${participants.length}] ${participant.name}: dọn CVI -> ${updatedSurvey.status} (${reaudited.cviSummary.passedCount}/${reaudited.cviSummary.totalQuestions} đạt)`,
        );
        results.push({
          staffId: participant.id,
          staffName: participant.name,
          action: "audited",
          surveyStatus: updatedSurvey.status,
          passedCount: reaudited.cviSummary.passedCount,
          totalQuestions: reaudited.cviSummary.totalQuestions,
        });
        return;
      }

      const survey = await assembleWeeklySurveyForParticipant({
        participant,
        weekKey,
        existingSurvey: existing,
        allSurveys: snapshot.surveys,
        allSummaries: snapshot.summaries,
        allResponses: snapshot.responses,
        skipMetaBySurveyKey: snapshot.skipMetaBySurveyKey,
        excludedBankScenarios: snapshot.excludedBankScenarios,
        weeklyHotspots,
        projectDirection,
        practicalLessons,
      });

      const summary = computeSurveyCviSummary(survey.questions);
      if (
        existing &&
        isInProgressOrCompleted &&
        survey.status === "pending_cvi"
      ) {
        results.push({
          staffId: participant.id,
          staffName: participant.name,
          action: "kept_existing_cvi_failed",
          surveyStatus: existing.status,
          passedCount: summary.passedCount,
          totalQuestions: summary.totalQuestions,
        });
        return;
      }

      await enqueueSaveSurvey(survey, participant.profile.primaryGroup);
      for (const q of survey.questions) {
        if (Array.isArray(q.practicalLessonIds)) {
          for (const lid of q.practicalLessonIds) appliedPracticalLessonIds.add(lid);
        }
      }
      console.log(
        `  [${idx + 1}/${participants.length}] ${participant.name}: tạo mới -> ${survey.status} (${summary.passedCount}/${summary.totalQuestions} đạt)`,
      );
      results.push({
        staffId: participant.id,
        staffName: participant.name,
        action: "created",
        surveyStatus: survey.status,
        passedCount: summary.passedCount,
        totalQuestions: summary.totalQuestions,
      });
    } catch (err) {
      console.error(
        `  [${idx + 1}/${participants.length}] Lỗi xử lý ${participant.name}:`,
        err instanceof Error ? err.message : err,
      );
      results.push({
        staffId: participant.id,
        staffName: participant.name,
        action: "error",
        surveyStatus: existing?.status || "error",
        passedCount: 0,
        totalQuestions: existing?.questions.length || 0,
      });
    }
  });

  if (appliedPracticalLessonIds.size > 0) {
    await markPracticalLessonsAppliedForWeek(
      Array.from(appliedPracticalLessonIds),
      weekKey,
    ).catch(() => {});
  }

  const cacheStats = getCviCacheStats();
  console.log(
    JSON.stringify(
      {
        ok: true,
        mode: "local-100%",
        aiMode,
        concurrency,
        weekKey,
        totalProcessed: results.length,
        createdCount: results.filter((r) => r.action === "created").length,
        auditedCount: results.filter((r) => r.action === "audited").length,
        readyCount: results.filter(
          (r) =>
            r.surveyStatus === "ready" ||
            r.surveyStatus === "in_progress" ||
            r.surveyStatus === "completed",
        ).length,
        pendingCviCount: results.filter((r) => r.surveyStatus === "pending_cvi").length,
        errorCount: results.filter((r) => r.action === "error").length,
        verifiedBankAddedCount,
        cviCacheStats: cacheStats,
      },
      null,
      2,
    ),
  );
}

main().catch((err) => {
  console.error("[CompetencyPregenLocal] Lỗi:", err instanceof Error ? err.message : err);
  process.exit(1);
});
