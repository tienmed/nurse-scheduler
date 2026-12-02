import { NextResponse } from "next/server";
import { z } from "zod";
import { getProjectOwnerContext } from "@/lib/session";
import { getRoadmapDashboardData, upsertRoadmapProfile } from "@/lib/roadmap-store";

/**
 * [QWEN3] GET & POST /api/roadmap-advisor
 * Chỉ duy nhất Chủ trì dự án (PROJECT_OWNER_EMAILS) mới được truy cập.
 */

const profileInputSchema = z.object({
  id: z.string().min(1).max(120).optional(),
  staffId: z.string().min(1).max(120),
  staffName: z.string().min(1).max(200),
  staffEmail: z.string().max(200).optional().default(""),
  trackGroup: z.enum([
    "senior-advisor",
    "management-bhyt",
    "management-vtyt",
    "floor2-multiskill",
    "custom",
  ]),
  trackLabel: z.string().max(240).optional().default(""),
  hiddenGoal: z.string().max(4000).optional().default(""),
  currentStage: z.string().max(500).optional().default(""),
  nextStepHint: z.string().max(2000).optional().default(""),
  forbiddenKeywords: z.array(z.string().max(120)).optional().default([]),
  latestSurveyNotes: z.string().max(8000).optional().default(""),
  progressNotes: z.string().max(4000).optional().default(""),
});

export async function GET() {
  const ctx = await getProjectOwnerContext();
  if (!ctx.allowed) {
    return NextResponse.json(
      { ok: false, error: "Không có quyền truy cập tài nguyên này." },
      { status: 403 },
    );
  }

  try {
    const data = await getRoadmapDashboardData();
    return NextResponse.json({
      ok: true,
      ownerEmail: ctx.user.email,
      senderEmail: process.env.SMTP_USER_NV || "nghiepvupk@pnt.edu.vn",
      ...data,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Không thể tải dữ liệu lộ trình kín.",
      },
      { status: 500 },
    );
  }
}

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
    const parsed = profileInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Dữ liệu hồ sơ không hợp lệ.", issues: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const input = parsed.data;
    const id = input.id?.trim() || `rm-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    const saved = await upsertRoadmapProfile({
      ...input,
      id,
      staffEmail: input.staffEmail.trim(),
      trackLabel: input.trackLabel.trim() || "Theo dõi lộ trình riêng",
    });

    return NextResponse.json({ ok: true, profile: saved });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Không thể lưu hồ sơ lộ trình.",
      },
      { status: 500 },
    );
  }
}
