import { redirect } from "next/navigation";
import { auth } from "@/auth";
import {
  canAccessPushSubscription,
  getCompetencyManagerEmails,
  getProjectOwnerEmails,
  isManagerUserPure,
  isProjectOwnerEmailPure,
  resolveActorFromCredentials,
  type ActorCapabilities,
  type ResolvedActor,
} from "@/lib/actor-resolver";
import { isAuthConfigured } from "@/lib/env";
import { getAppData } from "@/lib/repository";
import {
  isExternalOnlyParticipant,
  readCompetencySessionFromCookies,
} from "@/lib/competency-otp";
import {
  verifyCompetencyAccessToken,
  type CompetencyAccessTokenPayload,
} from "@/lib/competency-token";
import type { AppData, Role, SessionUser } from "@/lib/types";

type OtpSessionValue = Awaited<ReturnType<typeof readCompetencySessionFromCookies>>;

export {
  canAccessPushSubscription,
  getCompetencyManagerEmails,
  getProjectOwnerEmails,
  type ActorCapabilities,
  type ResolvedActor,
};

interface RequiredUserContext {
  authEnabled: boolean;
  user: SessionUser;
}

interface OptionalUserContext {
  authEnabled: boolean;
  user: SessionUser | null;
}

export async function getUserContext(options?: {
  required?: true;
  callbackUrl?: string;
  allowExternalOnly?: boolean;
}): Promise<RequiredUserContext>;
export async function getUserContext(options: {
  required: false;
  callbackUrl?: string;
  allowExternalOnly?: boolean;
}): Promise<OptionalUserContext>;
export async function getUserContext(
  options: { required?: boolean; callbackUrl?: string; allowExternalOnly?: boolean } = {},
) {
  // Nếu chưa cấu hình Google OAuth trong biến môi trường, dùng tài khoản admin@nurseflow.local mặc định để phát triển
  if (!isAuthConfigured()) {
    return {
      authEnabled: false,
      user: {
        name: "Quản trị viên NurseFlow",
        email: "admin@nurseflow.local",
        role: "admin" as Role,
        image: null,
        demo: true,
      },
    };
  }

  const session = await auth();
  if (!session?.user) {
    if (options.required ?? true) {
      const signInUrl = options.callbackUrl
        ? `/sign-in?callbackUrl=${encodeURIComponent(options.callbackUrl)}`
        : "/sign-in";
      redirect(signInUrl);
    }

    return {
      authEnabled: true,
      user: null,
    };
  }

  const email = (session.user.email ?? "").trim().toLowerCase();
  const isAdminSpecial = email === "admin@nurseflow.local";

  // [QWEN3] Cách ly tuyệt đối Điều dưỡng ngoài PK: mọi trang nội bộ (required !== false) tự động chuyển về /phat-trien
  if ((options.required ?? true) && !options.allowExternalOnly && email && !isAdminSpecial) {
    const appData = await getAppData({ ignoreHorizon: true });
    if (isExternalOnlyParticipant(appData, email)) {
      redirect("/phat-trien");
    }
  }

  const user: SessionUser = {
    name: session.user.name ?? session.user.email ?? "Người dùng",
    email: session.user.email ?? "",
    role: isAdminSpecial ? "admin" : (session.user.role ?? "viewer"),
    image: session.user.image,
    demo: false,
  };

  return {
    authEnabled: true,
    user,
  };
}

export function canEdit(role: Role) {
  return role === "admin" || role === "coordinator";
}

/**
 * [QWEN3] Kiểm tra email có phải điều dưỡng ngoài PK thuần túy không.
 */
export async function isExternalOnlyEmail(email: string | null | undefined): Promise<boolean> {
  const normalized = (email ?? "").trim().toLowerCase();
  if (!normalized || normalized === "admin@nurseflow.local") return false;
  const appData = await getAppData({ ignoreHorizon: true });
  return isExternalOnlyParticipant(appData, normalized);
}

/**
 * [QWEN3] Tự động chuyển hướng điều dưỡng ngoài PK về /phat-trien nếu mở trang nội bộ
 * (lịch làm việc, đăng ký nghỉ phép, app cá nhân PK).
 */
export async function redirectIfExternalOnly(email: string | null | undefined): Promise<void> {
  if (await isExternalOnlyEmail(email)) {
    redirect("/phat-trien");
  }
}

/**
 * [QWEN3] Danh sách email Chủ trì dự án được phép truy cập module Lộ trình kín (/lo-trinh-kin).
 * Tuyệt đối tách biệt khỏi danh sách admin/coordinator chung (chặn cả nghiadn.pk@pnt.edu.vn và mọi ĐD khác).
 */
export function isProjectOwnerEmail(
  email: string | null | undefined,
  options?: { allowDemoLocal?: boolean },
): boolean {
  return isProjectOwnerEmailPure(email, {
    authEnabled: isAuthConfigured(),
    allowDemoLocal: options?.allowDemoLocal,
  });
}

export async function getProjectOwnerContext(): Promise<
  | { allowed: true; user: SessionUser }
  | { allowed: false; user: SessionUser | null }
> {
  const ctx = await getUserContext({ required: false });
  if (!ctx.user) {
    return { allowed: false, user: null };
  }
  const allowed = isProjectOwnerEmail(ctx.user.email, { allowDemoLocal: !ctx.authEnabled });
  return allowed ? { allowed: true, user: ctx.user } : { allowed: false, user: ctx.user };
}

/**
 * [QWEN3] Thin Next.js adapter kiểm tra quyền Quản lý/Điều phối Khảo sát Năng lực
 * (dùng chung 1 nguồn COMPETENCY_MANAGER_EMAILS duy nhất).
 */
export async function checkCompetencyManagerAccess(): Promise<{
  allowed: boolean;
  user: SessionUser | null;
}> {
  const { authEnabled, user } = await getUserContext({ required: false, allowExternalOnly: true });
  const allowed = isManagerUserPure(authEnabled, user);
  return { allowed, user };
}

/**
 * [QWEN3] Thin Next.js adapter giải quyết Actor thống nhất từ ?t= HMAC token, OTP cookie, hoặc OAuth session.
 */
export async function resolveRequestActor(options?: {
  request?: Request;
  token?: string | null;
  appData?: AppData;
}): Promise<{
  actor: ResolvedActor | null;
  authEnabled: boolean;
  oauthUser: SessionUser | null;
  otpSession: OtpSessionValue;
  tokenPayload: CompetencyAccessTokenPayload | null;
  appData: AppData | null;
}> {
  const tokenRaw =
    options?.token !== undefined
      ? options.token
      : options?.request
        ? new URL(options.request.url).searchParams.get("t")
        : null;
  const tokenPayload = verifyCompetencyAccessToken(tokenRaw);
  const otpSession = await readCompetencySessionFromCookies();
  const { authEnabled, user: oauthUser } = await getUserContext({
    required: false,
    allowExternalOnly: true,
  });

  if (authEnabled && !oauthUser && !tokenPayload && !otpSession) {
    return {
      actor: null,
      authEnabled,
      oauthUser,
      otpSession,
      tokenPayload,
      appData: options?.appData ?? null,
    };
  }

  const appData = options?.appData ?? (await getAppData({ ignoreHorizon: true }));
  const actor = resolveActorFromCredentials({
    authEnabled,
    oauthUser,
    otpSession,
    tokenPayload,
    staff: appData.staff,
    externalSubscribers: appData.externalSubscribers || [],
  });

  return {
    actor,
    authEnabled,
    oauthUser,
    otpSession,
    tokenPayload,
    appData,
  };
}
