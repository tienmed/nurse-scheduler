import { NextResponse } from "next/server";
import { resolveRequestActor } from "@/lib/session";
import { resolveParticipantByStaffId } from "@/lib/competency-owner-preview";
import {
  applyGardenAction,
  createEmptyPersonalGarden,
  formatVnDateShort,
  getMatchPoolForStaff,
  getSwipeDeckForStaff,
  getVnDateIso,
  isValidGardenDomain,
  type GardenActionInput,
} from "@/lib/relax-garden";
import {
  buildQuickLookupCatalog,
  pickDailyLookupSuggestion,
} from "@/lib/relax-garden-catalog";
import {
  getStaffGardenSnapshot,
  recordStaffGardenActions,
} from "@/lib/relax-garden-store";

export const dynamic = "force-dynamic";

function sanitizeActions(raw: unknown): GardenActionInput[] {
  if (!Array.isArray(raw)) return [];
  const out: GardenActionInput[] = [];
  for (const item of raw.slice(0, 20)) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    if (obj.kind === "swipe" && isValidGardenDomain(obj.domainCode)) {
      out.push({
        kind: "swipe",
        domainCode: obj.domainCode,
        cardId: typeof obj.cardId === "string" ? obj.cardId.slice(0, 64) : undefined,
      });
    } else if (obj.kind === "match" && Array.isArray(obj.domainCodes)) {
      const codes = obj.domainCodes.filter(isValidGardenDomain).slice(0, 4);
      if (codes.length > 0) {
        out.push({ kind: "match", domainCodes: codes });
      }
    } else if (obj.kind === "daily_lookup" && isValidGardenDomain(obj.domainCode)) {
      out.push({
        kind: "daily_lookup",
        domainCode: obj.domainCode,
        lookupId: typeof obj.lookupId === "string" ? obj.lookupId.slice(0, 80) : undefined,
      });
    }
  }
  return out;
}

async function resolveGardenTarget(request: Request) {
  const url = new URL(request.url);
  const asStaffId = (url.searchParams.get("as") || "").trim();
  const { actor, tokenPayload, appData } = await resolveRequestActor({ request });
  if (!actor || !appData) {
    return null;
  }

  const isTrialMode = tokenPayload?.mode === "trial";
  if (actor.capabilities.isProjectOwner && asStaffId) {
    const preview = resolveParticipantByStaffId(appData, asStaffId);
    if (preview) {
      return {
        staffId: preview.id,
        staffName: preview.name,
        isExternalOnly: preview.isExternal,
        readOnlyPreview: true,
        isTrialMode: false,
      };
    }
  }

  return {
    staffId: actor.staffId || actor.email || "guest",
    staffName: actor.staffName || "Điều dưỡng",
    isExternalOnly: actor.capabilities.isExternalOnly,
    readOnlyPreview: false,
    isTrialMode,
  };
}

export async function GET(request: Request) {
  try {
    const target = await resolveGardenTarget(request);
    if (!target) {
      return NextResponse.json(
        { error: "Vui lòng đăng nhập để mở Góc Giải Lao." },
        { status: 401 },
      );
    }

    const vnDateIso = getVnDateIso();
    const { personal, collective } = await getStaffGardenSnapshot(target.staffId);
    const swipeDeck = getSwipeDeckForStaff(target.isExternalOnly, personal.dropsByDomain);
    const matchPool = getMatchPoolForStaff(target.isExternalOnly);
    const lookupCatalog = buildQuickLookupCatalog(target.isExternalOnly);
    const dailyLookup = pickDailyLookupSuggestion(vnDateIso, target.isExternalOnly);
    const dailyLookupClaimed = personal.claimedDailyLookupDates.includes(vnDateIso);

    return NextResponse.json({
      staff: {
        id: target.staffId,
        name: target.staffName,
        isExternalOnly: target.isExternalOnly,
      },
      vnDateIso,
      vnDateLabel: formatVnDateShort(vnDateIso),
      readOnlyPreview: target.readOnlyPreview,
      isTrialMode: target.isTrialMode,
      personal,
      collective,
      dailyLookup,
      dailyLookupClaimed,
      swipeDeck,
      matchPool,
      lookupCatalog,
    });
  } catch (err) {
    console.error("[GET /api/competency/garden] error:", err);
    return NextResponse.json(
      { error: "Không thể tải Góc Giải Lao lúc này. Vui lòng thử lại sau." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const target = await resolveGardenTarget(request);
    if (!target) {
      return NextResponse.json(
        { error: "Vui lòng đăng nhập để lưu tiến độ Vườn Năng Lực." },
        { status: 401 },
      );
    }

    const body = (await request.json().catch(() => null)) as { actions?: unknown } | null;
    const actions = sanitizeActions(body?.actions);
    if (actions.length === 0) {
      return NextResponse.json(
        { error: "Không có hoạt động hợp lệ để ghi nhận." },
        { status: 400 },
      );
    }

    // Bảo toàn tuyệt đối chế độ xem thử của Chủ dự án & chế độ trải nghiệm thử (trial)
    if (target.readOnlyPreview || target.isTrialMode) {
      const { personal, collective } = await getStaffGardenSnapshot(target.staffId);
      let sim = personal || createEmptyPersonalGarden(target.staffId);
      let dropsAdded = 0;
      for (const act of actions) {
        const res = applyGardenAction(sim, act);
        sim = res.next;
        dropsAdded += res.dropsAdded;
      }
      return NextResponse.json({
        persisted: false,
        readOnlyPreview: target.readOnlyPreview,
        isTrialMode: target.isTrialMode,
        totalDropsAdded: dropsAdded,
        personal: sim,
        collective,
      });
    }

    const result = await recordStaffGardenActions(target.staffId, actions);
    return NextResponse.json({
      persisted: true,
      readOnlyPreview: false,
      isTrialMode: false,
      totalDropsAdded: result.totalDropsAdded,
      personal: result.personal,
      collective: result.collective,
    });
  } catch (err) {
    console.error("[POST /api/competency/garden] error:", err);
    return NextResponse.json(
      { error: "Không thể đồng bộ Vườn Năng Lực lúc này." },
      { status: 500 },
    );
  }
}
