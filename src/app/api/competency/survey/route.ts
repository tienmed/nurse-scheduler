import { NextResponse } from "next/server";
import { getAppData } from "@/lib/repository";
import { getUserContext } from "@/lib/session";
import { verifyCompetencyAccessToken } from "@/lib/competency-token";
import { readCompetencySessionFromCookies } from "@/lib/competency-otp";
import { confirmProjectConsentByEmail } from "@/lib/project-consent-store";
import {
  classifyPositionGroup,
  COMPETENCY_DOMAIN_CODES,
  computeAdaptivePlan,
  computeRadarCoverageFromResponses,
  encodeStrategicSourceRef,
  isWeekendSurveyWindowOpen,
  resolveExternalNurseProfile,
  resolveStaffPositionMatrix,
  stripBennerLevels,
} from "@/lib/competency-framework";
import {
  addAnonymousFeedback,
  loadCompetencySnapshot,
  loadCompetencyStore,
  saveCompetencyResponse,
  saveCompetencySummary,
  saveCompetencySurvey,
} from "@/lib/competency-store";
import {
  buildPersonalReportInsights,
  generateLongitudinalNarrativeWithAI,
  generatePersonalizedSurveyQuestions,
  type PersonalReportSummary,
} from "@/lib/competency-ai";
import type {
  CompetencyDomainCode,
  CompetencyResponse,
  CompetencySummary,
  CompetencySurvey,
} from "@/lib/types";

export const dynamic = "force-dynamic";

function resolveCurrentParticipant(
  appData: Awaited<ReturnType<typeof getAppData>>,
  email: string,
) {
  const lower = email.trim().toLowerCase();
  const matchedStaff = appData.staff.find((s) => s.email?.trim().toLowerCase() === lower);
  if (matchedStaff) {
    return {
      id: matchedStaff.id,
      name: matchedStaff.name,
      email: matchedStaff.email?.trim().toLowerCase() || lower,
      isExternal: false,
      profile: resolveStaffPositionMatrix(
        matchedStaff,
        appData.positions,
        appData.weeklySchedule,
      ),
    };
  }

  const matchedExternal = (appData.externalSubscribers || []).find(
    (e) =>
      e.active !== false &&
      e.email.trim().toLowerCase() === lower &&
      Array.isArray(e.channels) &&
      e.channels.map((c) => c.toLowerCase()).includes("competency"),
  );
  if (matchedExternal) {
    return {
      id: matchedExternal.id,
      name: matchedExternal.name,
      email: matchedExternal.email.trim().toLowerCase(),
      isExternal: true,
      profile: resolveExternalNurseProfile(matchedExternal),
    };
  }

  if (!lower || lower === "admin@nurseflow.local") {
    const fallbackStaff =
      appData.staff.find((s) => s.active && s.positionIds.length > 0) ||
      appData.staff[0] ||
      null;
    if (fallbackStaff) {
      return {
        id: fallbackStaff.id,
        name: fallbackStaff.name,
        email: fallbackStaff.email?.trim().toLowerCase() || "",
        isExternal: false,
        profile: resolveStaffPositionMatrix(
          fallbackStaff,
          appData.positions,
          appData.weeklySchedule,
        ),
      };
    }
  }

  return null;
}

/**
 * [QWEN3] GET /api/competency/survey
 * Lấy phiên khảo sát cuối tuần cá nhân (đã loại bỏ hoàn toàn `bennerLevel` khỏi payload)
 * kèm lịch sử Biểu đồ Radar diễn tiến và nhận xét AI nội viện.
 */
export async function GET(request: Request) {
  try {
    const reqUrl = new URL(request.url);
    const tokenPayload = verifyCompetencyAccessToken(reqUrl.searchParams.get("t"));
    const otpSession = await readCompetencySessionFromCookies();
    const { authEnabled, user } = await getUserContext({ required: false });
    if (authEnabled && !user && !tokenPayload && !otpSession) {
      return NextResponse.json({ ok: false, error: "Chưa đăng nhập." }, { status: 401 });
    }

    const windowStatus = isWeekendSurveyWindowOpen();
    const [appData, snapshot] = await Promise.all([
      getAppData({ ignoreHorizon: true }),
      loadCompetencySnapshot(),
    ]);
    const store = snapshot;
    const weeklyHotspots = snapshot.getWeeklyHotspots(windowStatus.weekKey);
    const crossTrainingTargets = snapshot.crossTrainingTargets;
    const projectDirection = snapshot.projectDirection;

    const currentParticipant = resolveCurrentParticipant(
      appData,
      tokenPayload?.email || otpSession?.email || user?.email || "",
    );
    if (!currentParticipant) {
      return NextResponse.json(
        { ok: false, error: "Tài khoản chưa được kích hoạt tham gia Chương trình Phát triển bản thân." },
        { status: 404 },
      );
    }

    const profile = currentParticipant.profile;
    if (!currentParticipant.isExternal) {
      const ct = crossTrainingTargets[currentParticipant.id];
      profile.bhytFocus = ct ? ct.bhytFocus : true;
      if (ct) {
        const mapTargets = (items: Array<{ positionId: string; positionName: string }> | undefined) =>
          (items || [])
            .map((t) => {
              const targetPos = appData.positions.find((p) => p.id === t.positionId);
              if (!targetPos) return null;
              const targetHours = profile.accumulatedHours[targetPos.id] ?? 0;
              return {
                positionId: targetPos.id,
                positionName: targetPos.name,
                group: classifyPositionGroup(targetPos),
                bennerLevel:
                  targetHours >= 120 ? 3.5 : targetHours >= 40 ? 2.5 : targetHours > 0 ? 2 : 1.5,
              };
            })
            .filter((x): x is NonNullable<typeof x> => Boolean(x));

        profile.crossTrainingTargetPositionId = ct.positionId;
        profile.crossTrainingTargetPositionName = ct.positionName;
        profile.orientationMode = ct.mode;
        profile.cskhFocus = ct.cskhFocus;
        profile.adaptabilityTargets = mapTargets(ct.adaptabilityTargets);
        profile.sustainabilityTargets = mapTargets(ct.sustainabilityTargets);
        profile.orientationTargets = mapTargets(ct.targets);
        const firstTarget =
          profile.adaptabilityTargets[0] ||
          profile.sustainabilityTargets[0] ||
          profile.orientationTargets[0];
        if (firstTarget) {
          profile.crossTrainingTargetGroup = firstTarget.group;
          profile.crossTrainingBennerLevel = firstTarget.bennerLevel;
        }
      }
    }

    const historySummaries = store.summaries
      .filter((sm) => sm.staffId === currentParticipant.id)
      .sort((a, b) => (b.completedAt || "").localeCompare(a.completedAt || ""));

    let survey = store.surveys.find(
      (s) => s.staffId === currentParticipant.id && s.weekKey === windowStatus.weekKey,
    );

    // Nếu cổng đang mở (T7-CN) mà chưa kịp pre-generate tối T6, sinh ngay tự động (có fallback < 1s)
    if (!survey && windowStatus.isOpen) {
      const plan = computeAdaptivePlan(historySummaries, 24);
      const { questions, generatedBy } = await generatePersonalizedSurveyQuestions(
        profile,
        plan,
        windowStatus.weekKey,
        currentParticipant.isExternal ? [] : weeklyHotspots,
      );
      const nowIso = new Date().toISOString();
      survey = {
        id: `cs-${windowStatus.weekKey}-${currentParticipant.id}`,
        weekKey: windowStatus.weekKey,
        staffId: currentParticipant.id,
        staffName: currentParticipant.name,
        primaryPositionId: profile.primaryPositionId,
        primaryPositionName: profile.primaryPositionName,
        adjacentPositionIds: profile.adjacentPositionIds,
        accumulatedHours: profile.accumulatedHours,
        focusDomains: plan.weakDomains,
        questions,
        status: "ready",
        generatedBy,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      await saveCompetencySurvey(survey);
    }

    const draftResponses = survey
      ? store.responses.filter((r) => r.surveyId === survey!.id)
      : [];

    const savedAnswers: Record<number, string> = {};
    for (const r of draftResponses) {
      savedAnswers[r.questionIndex] = r.selectedOptionId;
    }

    const latestSummary = historySummaries[0] || null;

    // [QWEN3] Dựng Báo cáo cá nhân & Radar từ dữ liệu hiện có (kể cả làm dở chưa bấm Hoàn tất hoặc hoàn tất bán phần)
    let personalReport: PersonalReportSummary | null = null;
    if (tokenPayload?.mode !== "trial") {
      if (survey && draftResponses.length > 0) {
        const prevBeforeCurrent =
          historySummaries.find((sm) => sm.weekKey !== survey!.weekKey) || null;
        const thisWeekSummary =
          historySummaries.find((sm) => sm.weekKey === survey!.weekKey) || null;
        const coverage = computeRadarCoverageFromResponses(
          draftResponses,
          prevBeforeCurrent?.radar || null,
        );
        const totalQuestions = survey.questions.length || 24;
        const isPartial =
          coverage.answeredTotalCount < totalQuestions || coverage.missingDomains.length > 0;
        const isDraft = !thisWeekSummary;
        const insights = buildPersonalReportInsights({
          staffName: currentParticipant.name,
          primaryPositionName: profile.primaryPositionName,
          currentRadar: coverage.radar,
          prevRadar: prevBeforeCurrent?.radar || null,
          coveredDomains: coverage.coveredDomains,
          missingDomains: coverage.missingDomains,
          answeredCount: coverage.answeredTotalCount,
          totalQuestions,
          isDraft,
        });
        personalReport = {
          weekKey: survey.weekKey,
          radar: coverage.radar,
          prevRadar: prevBeforeCurrent?.radar || null,
          coveredDomains: coverage.coveredDomains,
          missingDomains: coverage.missingDomains,
          answeredCount: coverage.answeredTotalCount,
          totalQuestions,
          isPartial,
          isDraft,
          aiNarrativeNurse: thisWeekSummary
            ? thisWeekSummary.aiNarrativeNurse
            : insights.instantNarrativeNurse,
          highlights: insights.highlights,
          completionBenefitNote: insights.completionBenefitNote,
          completedAt:
            thisWeekSummary?.completedAt ||
            draftResponses[draftResponses.length - 1]?.answeredAt ||
            survey.updatedAt,
        };
      } else if (latestSummary) {
        const latestWeekResponses = store.responses.filter(
          (r) => r.staffId === currentParticipant.id && r.weekKey === latestSummary.weekKey,
        );
        const latestWeekSurvey = store.surveys.find(
          (s) => s.staffId === currentParticipant.id && s.weekKey === latestSummary.weekKey,
        );
        const totalQuestions = latestWeekSurvey?.questions.length || 24;
        const coverage =
          latestWeekResponses.length > 0
            ? computeRadarCoverageFromResponses(latestWeekResponses, latestSummary.prevRadar)
            : null;
        const coveredDomains = coverage
          ? coverage.coveredDomains
          : [...COMPETENCY_DOMAIN_CODES];
        const missingDomains = coverage ? coverage.missingDomains : [];
        const answeredCount = coverage ? coverage.answeredTotalCount : totalQuestions;
        const isPartial = answeredCount < totalQuestions || missingDomains.length > 0;
        const insights = buildPersonalReportInsights({
          staffName: currentParticipant.name,
          primaryPositionName: profile.primaryPositionName,
          currentRadar: latestSummary.radar,
          prevRadar: latestSummary.prevRadar,
          coveredDomains,
          missingDomains,
          answeredCount,
          totalQuestions,
          isDraft: false,
        });
        personalReport = {
          weekKey: latestSummary.weekKey,
          radar: latestSummary.radar,
          prevRadar: latestSummary.prevRadar,
          coveredDomains,
          missingDomains,
          answeredCount,
          totalQuestions,
          isPartial,
          isDraft: false,
          aiNarrativeNurse: latestSummary.aiNarrativeNurse,
          highlights: insights.highlights,
          completionBenefitNote: insights.completionBenefitNote,
          completedAt: latestSummary.completedAt,
        };
      } else {
        // Trường hợp chưa có summary nào nhưng từng trả lời dở ở một kỳ trước đó
        const allStaffResponses = store.responses.filter(
          (r) => r.staffId === currentParticipant.id,
        );
        if (allStaffResponses.length > 0) {
          const latestDraftWeekKey = [...new Set(allStaffResponses.map((r) => r.weekKey))]
            .sort((a, b) => b.localeCompare(a))[0];
          const weekResponses = allStaffResponses.filter(
            (r) => r.weekKey === latestDraftWeekKey,
          );
          const weekSurvey = store.surveys.find(
            (s) => s.staffId === currentParticipant.id && s.weekKey === latestDraftWeekKey,
          );
          const totalQuestions = weekSurvey?.questions.length || 24;
          const coverage = computeRadarCoverageFromResponses(weekResponses, null);
          const isPartial =
            coverage.answeredTotalCount < totalQuestions || coverage.missingDomains.length > 0;
          const insights = buildPersonalReportInsights({
            staffName: currentParticipant.name,
            primaryPositionName: profile.primaryPositionName,
            currentRadar: coverage.radar,
            prevRadar: null,
            coveredDomains: coverage.coveredDomains,
            missingDomains: coverage.missingDomains,
            answeredCount: coverage.answeredTotalCount,
            totalQuestions,
            isDraft: true,
          });
          personalReport = {
            weekKey: latestDraftWeekKey,
            radar: coverage.radar,
            prevRadar: null,
            coveredDomains: coverage.coveredDomains,
            missingDomains: coverage.missingDomains,
            answeredCount: coverage.answeredTotalCount,
            totalQuestions,
            isPartial,
            isDraft: true,
            aiNarrativeNurse: insights.instantNarrativeNurse,
            highlights: insights.highlights,
            completionBenefitNote: insights.completionBenefitNote,
            completedAt:
              weekResponses[weekResponses.length - 1]?.answeredAt ||
              weekSurvey?.updatedAt ||
              new Date().toISOString(),
          };
        }
      }
    }

    return NextResponse.json({
      ok: true,
      windowStatus,
      staff: {
        id: currentParticipant.id,
        name: currentParticipant.name,
        primaryPositionName: profile.primaryPositionName,
        adjacentPositionNames: profile.adjacentPositionNames,
        totalHours: profile.totalHours,
        isExternal: currentParticipant.isExternal,
      },
      survey: survey
        ? {
            id: survey.id,
            weekKey: survey.weekKey,
            status: survey.status,
            totalQuestions: survey.questions.length,
            questions: stripBennerLevels(survey.questions),
          }
        : null,
      savedAnswers: tokenPayload?.mode === "trial" ? {} : savedAnswers,
      accessMode: tokenPayload?.mode || "official",
      consentGroup: tokenPayload?.consentGroup || "accepted",
      latestSummary: personalReport
        ? {
            weekKey: personalReport.weekKey,
            radar: personalReport.radar,
            prevRadar: personalReport.prevRadar,
            aiNarrativeNurse: personalReport.aiNarrativeNurse,
            completedAt: personalReport.completedAt,
          }
        : latestSummary
          ? {
              weekKey: latestSummary.weekKey,
              radar: latestSummary.radar,
              prevRadar: latestSummary.prevRadar,
              aiNarrativeNurse: latestSummary.aiNarrativeNurse,
              completedAt: latestSummary.completedAt,
            }
          : null,
      personalReport,
      completedWeeksCount: historySummaries.length,
      authSource: tokenPayload
        ? "token"
        : otpSession
          ? "otp"
          : user?.demo
            ? "demo"
            : "google",
      personalRoadmap: (() => {
        const allProjectWeeks = Array.from(
          new Set([
            ...store.surveys
              .map((s) => s.weekKey)
              .filter((wk) => /^\d{4}-\d{2}-\d{2}$/.test(wk)),
            ...store.summaries
              .map((sm) => sm.weekKey)
              .filter((wk) => /^\d{4}-\d{2}-\d{2}$/.test(wk)),
            windowStatus.weekKey,
          ]),
        ).sort();
        const projectWeekNumber = Math.max(1, allProjectWeeks.indexOf(windowStatus.weekKey) + 1);

        const staffSurveys = store.surveys
          .filter(
            (s) =>
              s.staffId === currentParticipant.id &&
              /^\d{4}-\d{2}-\d{2}$/.test(s.weekKey),
          )
          .sort((a, b) => b.weekKey.localeCompare(a.weekKey));

        const summaryByWeek = new Map(historySummaries.map((sm) => [sm.weekKey, sm]));
        const responseCountByWeek = new Map<string, Set<number>>();
        for (const resp of store.responses) {
          if (resp.staffId !== currentParticipant.id) continue;
          const set = responseCountByWeek.get(resp.weekKey) || new Set<number>();
          set.add(resp.questionIndex);
          responseCountByWeek.set(resp.weekKey, set);
        }

        const weekKeysMerged = Array.from(
          new Set([
            ...staffSurveys.map((s) => s.weekKey),
            ...historySummaries.map((sm) => sm.weekKey),
          ]),
        )
          .sort((a, b) => b.localeCompare(a))
          .slice(0, 8);

        const weeklyTimeline = weekKeysMerged.map((wk) => {
          const sv = staffSurveys.find((s) => s.weekKey === wk);
          const sm = summaryByWeek.get(wk);
          const answeredCount = responseCountByWeek.get(wk)?.size ?? (sm ? sv?.questions.length || 24 : 0);
          const totalQuestions = sv?.questions.length || 24;
          const status: "completed" | "in_progress" | "ready" =
            sm || sv?.status === "completed"
              ? "completed"
              : answeredCount > 0 || sv?.status === "in_progress"
                ? "in_progress"
                : "ready";
          return {
            weekKey: wk,
            status,
            answeredCount,
            totalQuestions,
            completedAt: sm?.completedAt || null,
          };
        });

        const completedCount = historySummaries.length;
        const inProgressCount = weeklyTimeline.filter((w) => w.status === "in_progress").length;

        const activeStageIndex =
          completedCount === 0
            ? 0
            : completedCount <= 2
              ? 1
              : completedCount <= 5
                ? 2
                : 3;

        const stages = [
          {
            key: "kickoff",
            title: "Giai đoạn 1: Khởi động & Bản đồ năng lực ban đầu",
            description: "Làm quen nhịp khảo sát nhẹ nhàng và thiết lập biểu đồ Radar 6 trục đầu tiên.",
          },
          {
            key: "foundation",
            title: "Giai đoạn 2: Củng cố nền tảng & Tự phản chiếu",
            description: "Theo dõi diễn tiến qua từng tuần với các tình huống sát thực tế vị trí.",
          },
          {
            key: "expand",
            title: "Giai đoạn 3: Mở rộng định hướng & Nâng tầm nghề nghiệp",
            description: "Tập trung trọng tâm phát triển riêng theo định hướng của Chủ dự án.",
          },
          {
            key: "mastery",
            title: "Giai đoạn 4: Phát triển bền vững dài hạn",
            description: "Duy trì phong độ chuyên môn và sẵn sàng cho các mục tiêu nghề nghiệp mới.",
          },
        ].map((st, idx) => ({
          ...st,
          status:
            idx < activeStageIndex
              ? ("completed" as const)
              : idx === activeStageIndex
                ? ("active" as const)
                : ("upcoming" as const),
        }));

        const orientation = crossTrainingTargets[currentParticipant.id] || null;

        return {
          projectWeekNumber,
          completedWeeksCount: completedCount,
          inProgressWeeksCount: inProgressCount,
          currentStageTitle: stages[activeStageIndex].title,
          stages,
          projectDirection: {
            endGoal: projectDirection.endGoal,
            phaseFocus: projectDirection.phaseFocus,
            updatedAt: projectDirection.updatedAt || null,
          },
          personalFocus: {
            // Ẩn hoàn toàn 2 mảng Đánh giá đa vị trí & Chuyên sâu ở payload gửi xuống Điều dưỡng
            cskhFocus: Boolean(orientation?.cskhFocus),
            bhytFocus: currentParticipant.isExternal
              ? Boolean(orientation?.bhytFocus)
              : orientation?.bhytFocus !== false,
          },
          weeklyTimeline,
        };
      })(),
    });
  } catch (error) {
    console.error("❌ [API competency/survey GET] Lỗi:", error);
    return NextResponse.json(
      { ok: false, error: "Không thể tải dữ liệu khảo sát lúc này." },
      { status: 500 },
    );
  }
}

/**
 * [QWEN3] POST /api/competency/survey
 * - action: "save_answer" -> Lưu nháp tức thì khi điều dưỡng chạm nút khối
 * - action: "submit" -> Hoàn tất khảo sát, tính Radar 6 trục & sinh nhận xét diễn tiến AI nội viện
 */
export async function POST(request: Request) {
  try {
    const reqUrl = new URL(request.url);
    const body = await request.json();
    const tokenPayload = verifyCompetencyAccessToken(
      typeof body?.accessToken === "string" ? body.accessToken : reqUrl.searchParams.get("t"),
    );
    const otpSession = await readCompetencySessionFromCookies();
    const { authEnabled, user } = await getUserContext({ required: false });
    if (authEnabled && !user && !tokenPayload && !otpSession) {
      return NextResponse.json({ ok: false, error: "Chưa đăng nhập." }, { status: 401 });
    }

    const windowStatus = isWeekendSurveyWindowOpen();
    if (!windowStatus.isOpen) {
      return NextResponse.json(
        {
          ok: false,
          error: `Cổng khảo sát chỉ mở trong khung ${windowStatus.windowLabel}.`,
        },
        { status: 403 },
      );
    }

    const action = body?.action as "save_answer" | "submit";
    const surveyId = String(body?.surveyId || "");
    const isTrialMode = tokenPayload?.mode === "trial" && !Boolean(body?.optInOfficial);

    const [appData, store] = await Promise.all([
      getAppData({ ignoreHorizon: true }),
      loadCompetencyStore(),
    ]);

    const currentParticipant = resolveCurrentParticipant(
      appData,
      tokenPayload?.email || otpSession?.email || user?.email || "",
    );
    if (!currentParticipant) {
      return NextResponse.json({ ok: false, error: "Không tìm thấy hồ sơ điều dưỡng." }, { status: 404 });
    }

    const survey = store.surveys.find(
      (s) => s.id === surveyId && s.staffId === currentParticipant.id,
    );
    if (!survey) {
      return NextResponse.json({ ok: false, error: "Không tìm thấy phiên khảo sát." }, { status: 404 });
    }

    if (action === "save_answer") {
      const questionIndex = Number(body?.questionIndex);
      const selectedOptionId = String(body?.selectedOptionId || "");
      const question = survey.questions.find((q) => q.index === questionIndex);
      if (!question) {
        return NextResponse.json({ ok: false, error: "Câu hỏi không hợp lệ." }, { status: 400 });
      }
      const chosenOpt = question.options.find((o) => o.id === selectedOptionId);
      if (!chosenOpt) {
        return NextResponse.json({ ok: false, error: "Lựa chọn không hợp lệ." }, { status: 400 });
      }

      if (isTrialMode) {
        return NextResponse.json({ ok: true, saved: false, trialMode: true });
      }

      const responseRecord: CompetencyResponse = {
        id: `cr-${survey.id}-q${questionIndex}`,
        surveyId: survey.id,
        weekKey: survey.weekKey,
        staffId: currentParticipant.id,
        questionIndex,
        domainCode: question.domainCode,
        positionScope: question.positionScope,
        selectedOptionId: chosenOpt.id,
        bennerLevel: chosenOpt.readinessLevel || chosenOpt.bennerLevel,
        sourceRef: encodeStrategicSourceRef(question, chosenOpt),
        answeredAt: new Date().toISOString(),
      };

      await saveCompetencyResponse(responseRecord);

      if (survey.status === "ready") {
        await saveCompetencySurvey({
          ...survey,
          status: "in_progress",
          updatedAt: new Date().toISOString(),
        });
      }

      return NextResponse.json({ ok: true, saved: true });
    }

    if (action === "submit") {
      const answersMap = (body?.answers || {}) as Record<string, string>;
      const nowIso = new Date().toISOString();

      // Đảm bảo lưu toàn bộ các câu đã chọn & thu thập bằng chứng hành vi thô (ẩn bậc Benner) cho Hội đồng 6 Chuyên gia
      const finalResponses: CompetencyResponse[] = [];
      const rawEvidence: Array<{
        positionName: string;
        domain: string;
        scenario: string;
        chosenOptionText: string;
      }> = [];
      for (const q of survey.questions) {
        const optId = answersMap[String(q.index)];
        const existingResp = store.responses.find(
          (r) => r.surveyId === survey.id && r.questionIndex === q.index,
        );
        const chosenId = optId || existingResp?.selectedOptionId;
        if (!chosenId) continue;

        const chosenOpt = q.options.find((o) => o.id === chosenId);
        if (!chosenOpt) continue;

        rawEvidence.push({
          positionName: q.positionName || currentParticipant.profile.primaryPositionName,
          domain: q.domainCode,
          scenario: q.scenario,
          chosenOptionText: chosenOpt.text,
        });

        const encodedSourceRef = encodeStrategicSourceRef(q, chosenOpt);
        const rec: CompetencyResponse = {
          id: `cr-${survey.id}-q${q.index}`,
          surveyId: survey.id,
          weekKey: survey.weekKey,
          staffId: currentParticipant.id,
          questionIndex: q.index,
          domainCode: q.domainCode,
          positionScope: q.positionScope,
          selectedOptionId: chosenOpt.id,
          bennerLevel: chosenOpt.readinessLevel || chosenOpt.bennerLevel,
          sourceRef: encodedSourceRef,
          answeredAt: nowIso,
        };
        finalResponses.push(rec);
        if (
          !isTrialMode &&
          (!existingResp ||
            existingResp.selectedOptionId !== chosenOpt.id ||
            existingResp.sourceRef !== encodedSourceRef)
        ) {
          await saveCompetencyResponse(rec);
        }
      }

      if (finalResponses.length === 0) {
        return NextResponse.json(
          {
            ok: false,
            error: "Bạn chưa chọn câu trả lời nào. Hãy chọn ít nhất 1 câu trước khi hoàn tất nhé!",
          },
          { status: 400 },
        );
      }

      const prevSummaries = store.summaries
        .filter((sm) => sm.staffId === currentParticipant.id && sm.weekKey !== survey.weekKey)
        .sort((a, b) => (b.completedAt || "").localeCompare(a.completedAt || ""));
      const prevRadar = prevSummaries[0]?.radar || null;
      // Tính năng lực dựa trên đúng những câu có trả lời; miền chưa trả lời giữ mốc kỳ trước (nếu có)
      const coverage = computeRadarCoverageFromResponses(finalResponses, prevRadar);
      const currentRadar = coverage.radar;

      // Xác định 2 miền thấp nhất để thúc đẩy tuần kế tiếp
      const weakDomains: CompetencyDomainCode[] = [...COMPETENCY_DOMAIN_CODES]
        .sort((a, b) => currentRadar[a] - currentRadar[b])
        .slice(0, 2);

      const profile = currentParticipant.profile;

      const { aiNarrativeNurse, aiInsightManager } =
        await generateLongitudinalNarrativeWithAI({
          staffName: currentParticipant.name,
          staffId: currentParticipant.id,
          weekKey: survey.weekKey,
          primaryPositionName: profile.primaryPositionName,
          adjacentPositionNames: profile.adjacentPositionNames,
          currentRadar,
          prevRadar,
          weakDomains,
          completedWeeksCount: prevSummaries.length + 1,
          answeredCount: coverage.answeredTotalCount,
          totalQuestions: survey.questions.length,
          coveredDomains: coverage.coveredDomains,
          missingDomains: coverage.missingDomains,
          rawEvidence,
          skipAuditLog: isTrialMode,
        });

      const isPartial =
        coverage.answeredTotalCount < survey.questions.length ||
        coverage.missingDomains.length > 0;
      const personalInsights = buildPersonalReportInsights({
        staffName: currentParticipant.name,
        primaryPositionName: profile.primaryPositionName,
        currentRadar,
        prevRadar,
        coveredDomains: coverage.coveredDomains,
        missingDomains: coverage.missingDomains,
        answeredCount: coverage.answeredTotalCount,
        totalQuestions: survey.questions.length,
        isDraft: false,
      });

      const summary: CompetencySummary = {
        id: `sum-${survey.weekKey}-${currentParticipant.id}`,
        weekKey: survey.weekKey,
        staffId: currentParticipant.id,
        staffName: currentParticipant.name,
        radar: currentRadar,
        prevRadar,
        weakDomains,
        aiNarrativeNurse,
        aiInsightManager,
        completedAt: nowIso,
      };

      const personalReport: PersonalReportSummary = {
        weekKey: summary.weekKey,
        radar: summary.radar,
        prevRadar: summary.prevRadar,
        coveredDomains: coverage.coveredDomains,
        missingDomains: coverage.missingDomains,
        answeredCount: coverage.answeredTotalCount,
        totalQuestions: survey.questions.length,
        isPartial,
        isDraft: false,
        aiNarrativeNurse: summary.aiNarrativeNurse,
        highlights: personalInsights.highlights,
        completionBenefitNote: personalInsights.completionBenefitNote,
        completedAt: summary.completedAt,
      };

      const anonymousFeedback =
        typeof body?.anonymousFeedback === "string" ? body.anonymousFeedback.trim() : "";

      if (!isTrialMode) {
        const shouldConfirmConsent =
          Boolean(body?.optInOfficial) ||
          (tokenPayload?.consentGroup && tokenPayload.consentGroup !== "accepted");
        await Promise.all([
          saveCompetencySummary(summary),
          saveCompetencySurvey({
            ...survey,
            status: "completed",
            updatedAt: nowIso,
          }),
          ...(anonymousFeedback ? [addAnonymousFeedback(survey.weekKey, anonymousFeedback)] : []),
          ...(shouldConfirmConsent && currentParticipant.email
            ? [
                confirmProjectConsentByEmail({
                  email: currentParticipant.email,
                  positionLabel: profile.primaryPositionName,
                }).catch(() => null),
              ]
            : []),
        ]);
      }

      return NextResponse.json({
        ok: true,
        trialNotRecorded: isTrialMode,
        summary: {
          weekKey: summary.weekKey,
          radar: summary.radar,
          prevRadar: summary.prevRadar,
          aiNarrativeNurse: summary.aiNarrativeNurse,
          completedAt: summary.completedAt,
        },
        personalReport,
        completedWeeksCount: prevSummaries.length + (isTrialMode ? 0 : 1),
      });
    }

    return NextResponse.json({ ok: false, error: "Hành động không hợp lệ." }, { status: 400 });
  } catch (error) {
    console.error("❌ [API competency/survey POST] Lỗi:", error);
    return NextResponse.json(
      { ok: false, error: "Không thể lưu kết quả khảo sát lúc này." },
      { status: 500 },
    );
  }
}
