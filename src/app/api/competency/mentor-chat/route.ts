import { NextResponse } from "next/server";
import { getAppData } from "@/lib/repository";
import { getUserContext } from "@/lib/session";
import { verifyCompetencyAccessToken } from "@/lib/competency-token";
import { readCompetencySessionFromCookies } from "@/lib/competency-otp";
import {
  COMPETENCY_DOMAIN_CODES,
  computeRadarCoverageFromResponses,
  resolveExternalNurseProfile,
  resolveStaffPositionMatrix,
} from "@/lib/competency-framework";
import { loadCompetencySnapshot } from "@/lib/competency-store";
import { callLocalTier1Gateway } from "@/lib/local-tier1-ai-gateway";
import {
  buildMentorChatPrompts,
  generateMentorChatFallbackReply,
  resolveMentorChatTarget,
  sanitizeMentorTextForNurse,
  type MentorChatHistoryItem,
} from "@/lib/competency-mentor-guidance";
import type { AppData, CompetencyDomainCode } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

function resolveParticipantByEmail(appData: AppData, email: string) {
  const lower = email.trim().toLowerCase();
  if (lower) {
    const matchedStaff = appData.staff.find(
      (s) => s.email?.trim().toLowerCase() === lower,
    );
    if (matchedStaff) {
      return {
        id: matchedStaff.id,
        name: matchedStaff.name,
        email: lower,
        isExternal: false,
        profile: resolveStaffPositionMatrix(
          matchedStaff,
          appData.positions,
          appData.weeklySchedule,
        ),
      };
    }

    const matchedExternal = (appData.externalSubscribers || []).find(
      (ext) => ext.active && ext.email.trim().toLowerCase() === lower,
    );
    if (matchedExternal) {
      return {
        id: matchedExternal.id,
        name: matchedExternal.name || matchedExternal.email.split("@")[0],
        email: matchedExternal.email.trim().toLowerCase(),
        isExternal: true,
        profile: resolveExternalNurseProfile(matchedExternal),
      };
    }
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
 * [QWEN3] POST /api/competency/mentor-chat
 * Kênh trao đổi cá nhân giữa điều dưỡng và 6 Chuyên gia Mentor đồng hành phát triển bản thân.
 * - Hỗ trợ xác thực bằng token cá nhân HMAC-SHA256 (`token` / `?t=...`), OTP cookie hoặc session đăng nhập.
 * - Tuyệt đối không lộ điểm số, bậc Benner, hay cấu hình định hướng nội bộ Quản lý.
 * - Ưu tiên AI Tầng 1 Local (0đ, timeout ngắn); tự động fallback deterministic tức thì nếu AI Local offline.
 */
export async function POST(request: Request) {
  try {
    const reqUrl = new URL(request.url);
    const body = (await request.json().catch(() => null)) as {
      mentorId?: string;
      message?: string;
      history?: MentorChatHistoryItem[];
      token?: string;
      weekKey?: string;
    } | null;

    const rawToken = body?.token || reqUrl.searchParams.get("t");
    const tokenPayload = verifyCompetencyAccessToken(rawToken);
    const otpSession = await readCompetencySessionFromCookies();
    const { authEnabled, user } = await getUserContext({ required: false });

    if (authEnabled && !user && !tokenPayload && !otpSession) {
      return NextResponse.json(
        { ok: false, error: "Phiên truy cập không hợp lệ hoặc đã hết hạn." },
        { status: 401 },
      );
    }

    const message = typeof body?.message === "string" ? body.message.trim() : "";
    if (!message) {
      return NextResponse.json(
        { ok: false, error: "Vui lòng nhập nội dung bạn muốn trao đổi cùng Mentor." },
        { status: 400 },
      );
    }
    if (message.length > 1000) {
      return NextResponse.json(
        { ok: false, error: "Nội dung trao đổi tối đa 1.000 ký tự để Mentor phản hồi súc tích." },
        { status: 400 },
      );
    }

    const [appData, snapshot] = await Promise.all([
      getAppData({ ignoreHorizon: true }),
      loadCompetencySnapshot(),
    ]);

    const email = tokenPayload?.email || otpSession?.email || user?.email || "";
    const participant = resolveParticipantByEmail(appData, email);
    if (!participant) {
      return NextResponse.json(
        { ok: false, error: "Tài khoản chưa nằm trong danh sách tham gia chương trình." },
        { status: 404 },
      );
    }

    const target = resolveMentorChatTarget(body?.mentorId);
    const staffResponses = snapshot.responses.filter(
      (r) => r.staffId === participant.id,
    );
    const targetWeekKey =
      body?.weekKey ||
      [...new Set(staffResponses.map((r) => r.weekKey))].sort((a, b) =>
        b.localeCompare(a),
      )[0] ||
      "";
    const weekResponses = targetWeekKey
      ? staffResponses.filter((r) => r.weekKey === targetWeekKey)
      : [];

    let coveredDomains: CompetencyDomainCode[] = [];
    let missingDomains: CompetencyDomainCode[] = [...COMPETENCY_DOMAIN_CODES];
    if (weekResponses.length > 0) {
      const coverage = computeRadarCoverageFromResponses(weekResponses, null);
      coveredDomains = coverage.coveredDomains;
      missingDomains = coverage.missingDomains;
    }

    const safeHistory: MentorChatHistoryItem[] = Array.isArray(body?.history)
      ? body.history
          .filter(
            (item): item is MentorChatHistoryItem =>
              Boolean(item) &&
              (item.role === "user" || item.role === "mentor") &&
              typeof item.content === "string" &&
              item.content.trim().length > 0,
          )
          .slice(-6)
      : [];

    const { systemPrompt, userPrompt, stripInternalClinicTerms } =
      buildMentorChatPrompts({
        target,
        staffName: participant.name,
        primaryPositionName: participant.profile.primaryPositionName,
        primaryGroup: participant.profile.primaryGroup,
        isExternal: participant.isExternal,
        coveredDomains,
        missingDomains,
        projectDirection: snapshot.projectDirection,
        message,
        history: safeHistory,
      });

    let reply = "";
    let source: "ai" | "fallback" = "fallback";

    try {
      const aiRes = await callLocalTier1Gateway({
        systemPrompt,
        userPrompt,
        preferredModel: "qwen3",
        fallbackModels: ["gemma4"],
        temperature: 0.5,
        maxTokens: 512,
        timeoutMs: 12_000,
        fallbackTimeoutMs: 8_000,
      });
      if (aiRes?.text) {
        const sanitized = sanitizeMentorTextForNurse(aiRes.text, {
          stripInternalClinicTerms,
          preserveParagraphs: true,
          redactPositions: [
            participant.profile.primaryPositionName,
            ...participant.profile.adjacentPositionNames,
          ],
        });
        if (sanitized.length >= 20) {
          reply = sanitized;
          source = "ai";
        }
      }
    } catch {
      // Fallback tức thì bên dưới nếu AI Tầng 1 Local không khả dụng
    }

    if (!reply) {
      reply = generateMentorChatFallbackReply({
        target,
        staffName: participant.name,
        primaryPositionName: participant.profile.primaryPositionName,
        primaryGroup: participant.profile.primaryGroup,
        missingDomains,
        message,
      });
      source = "fallback";
    }

    return NextResponse.json({
      ok: true,
      reply,
      mentorId: target.mentorId,
      mentorName: target.mentorName,
      mentorRole: target.mentorRole,
      source,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[competency/mentor-chat] POST error:", error);
    return NextResponse.json(
      { ok: false, error: "Không thể kết nối kênh trao đổi Mentor lúc này." },
      { status: 500 },
    );
  }
}
