import { NextResponse } from "next/server";
import { z } from "zod";
import { getProjectOwnerContext } from "@/lib/session";
import {
  appendRoadmapEmailLog,
  getRoadmapDashboardData,
  upsertRoadmapProfile,
} from "@/lib/roadmap-store";
import { generatePersonalizedRoadmapDraft } from "@/lib/roadmap-ai";

/**
 * [QWEN3] POST /api/roadmap-advisor/analyze
 * Chạy Cố vấn AI Nội viện Tầng 1 phân tích trả lời khảo sát + tiến trình
 * và sinh bản nháp email cá nhân hóa (chỉ tạo draft, tuyệt đối KHÔNG tự gửi).
 */

const analyzeSchema = z.object({
  profileId: z.string().min(1),
  mode: z.enum(["initial-survey", "followup-guidance"]).default("followup-guidance"),
  latestSurveyNotes: z.string().max(8000).optional(),
  progressNotes: z.string().max(4000).optional(),
  customInstruction: z.string().max(2000).optional().default(""),
});

export async function POST(request: Request) {
  const ctx = await getProjectOwnerContext();
  if (!ctx.allowed) {
    return NextResponse.json(
      { ok: false, error: "Không có quyền truy cập tài nguyên này." },
      { status: 403 },
    );
  }

  try {
    const body = await request.json();
    const parsed = analyzeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Tham số phân tích không hợp lệ." },
        { status: 400 },
      );
    }

    const { profileId, mode, latestSurveyNotes, progressNotes, customInstruction } = parsed.data;
    const dashboard = await getRoadmapDashboardData();
    const target = dashboard.profiles.find((p) => p.id === profileId);

    if (!target) {
      return NextResponse.json(
        { ok: false, error: "Không tìm thấy hồ sơ nhân sự trong danh sách theo dõi." },
        { status: 404 },
      );
    }

    // Nếu Chủ trì vừa dán thêm nội dung phản hồi khảo sát / ghi chú mới, lưu đồng bộ luôn
    let workingProfile = target;
    if (
      (typeof latestSurveyNotes === "string" && latestSurveyNotes !== target.latestSurveyNotes) ||
      (typeof progressNotes === "string" && progressNotes !== target.progressNotes)
    ) {
      const updated = await upsertRoadmapProfile({
        id: target.id,
        staffId: target.staffId,
        staffName: target.staffName,
        staffEmail: target.staffEmail,
        trackGroup: target.trackGroup,
        trackLabel: target.trackLabel,
        hiddenGoal: target.hiddenGoal,
        currentStage: target.currentStage,
        nextStepHint: target.nextStepHint,
        forbiddenKeywords: target.forbiddenKeywords,
        latestSurveyNotes: latestSurveyNotes ?? target.latestSurveyNotes,
        progressNotes: progressNotes ?? target.progressNotes,
      });
      workingProfile = { ...target, ...updated };
    }

    const draft = await generatePersonalizedRoadmapDraft({
      profile: workingProfile,
      surveyDigest: target.surveyDigest,
      mode,
      customInstruction,
    });

    const now = new Date().toISOString();
    const draftLog = await appendRoadmapEmailLog({
      id: `rm-draft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      profileId: workingProfile.id,
      staffId: workingProfile.staffId,
      staffName: workingProfile.staffName,
      staffEmail: workingProfile.staffEmail,
      mode,
      status: "draft",
      subject: draft.subject,
      bodyText: draft.bodyText,
      advisorAnalysis: draft.advisorAnalysis,
      leakWarnings: draft.leakWarnings,
      sentBy: ctx.user.email,
      messageId: "",
      sentDeletedFromMailbox: false,
      mailboxPurgeNote: "",
      createdAt: now,
      sentAt: "",
    });

    return NextResponse.json({
      ok: true,
      draft: draftLog,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Không thể chạy Cố vấn AI phân tích.",
      },
      { status: 500 },
    );
  }
}
