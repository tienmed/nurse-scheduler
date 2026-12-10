/**
 * [QWEN3] ActorResolver — Deep module thuần in-process giải quyết danh tính Actor & Ma trận Phân quyền Đa kênh.
 *
 * Ẩn hoàn toàn sau 1 interface duy nhất:
 * - Thứ tự ưu tiên 3 kênh xác thực: ?t= HMAC token -> OTP cookie -> Google OAuth session (hoặc Demo local)
 * - Đối chiếu nhân sự nội bộ (staff) vs điều dưỡng ngoài PK (externalSubscribers)
 * - Phân tách tuyệt đối quyền Quản lý Khảo sát (isManager) vs Chủ trì Dự án (isProjectOwner)
 * - Kiểm soát quyền sở hữu thiết bị Web Push (canAccessPushSubscription)
 *
 * Không phụ thuộc next/headers, cookies() hay auth() -> 100% test trực tiếp in-process.
 */

import type {
  ExternalSubscriber,
  Role,
  SessionUser,
  StaffMember,
  WebPushSubscriptionRecord,
} from "@/lib/types";

export interface ActorOtpSession {
  staffId?: string;
  staffName?: string;
  email?: string;
  isExternal?: boolean;
}

export interface ActorAccessToken {
  staffId?: string;
  email?: string;
}

export type ActorAuthSource = "token" | "otp" | "oauth" | "demo";
export type ActorCohort = "internal" | "external";

export interface ActorCapabilities {
  isManager: boolean;
  isProjectOwner: boolean;
  canViewAllVtyt: boolean;
  isExternalOnly: boolean;
}

export interface ResolvedActor {
  source: ActorAuthSource;
  staffId: string;
  staffName: string;
  email: string;
  cohort: ActorCohort;
  role: Role;
  staffMember: StaffMember | null;
  externalSubscriber: ExternalSubscriber | null;
  capabilities: ActorCapabilities;
}

export interface ResolveActorInput {
  authEnabled: boolean;
  oauthUser: SessionUser | null;
  otpSession?: ActorOtpSession | null;
  tokenPayload?: ActorAccessToken | null;
  staff: readonly StaffMember[];
  externalSubscribers?: readonly ExternalSubscriber[];
  managerEmails?: readonly string[];
  projectOwnerEmails?: readonly string[];
}

export const DEFAULT_PROJECT_OWNER_EMAILS: readonly string[] = [
  "tienmed@gmail.com",
  "bstien@pnt.edu.vn",
];

export const DEFAULT_COMPETENCY_MANAGER_EMAILS: readonly string[] = [
  "tienmed@gmail.com",
  "bstien@pnt.edu.vn",
  "nghiadn.pk@pnt.edu.vn",
  "admin@nurseflow.local",
];

function parseEmailList(raw: string | undefined, fallback: readonly string[]): string[] {
  const fromEnv = (raw || "")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
  return fromEnv.length > 0 ? fromEnv : [...fallback];
}

export function getProjectOwnerEmails(envOverride?: string): string[] {
  return parseEmailList(
    envOverride !== undefined ? envOverride : process.env.PROJECT_OWNER_EMAILS,
    DEFAULT_PROJECT_OWNER_EMAILS,
  );
}

export function getCompetencyManagerEmails(envOverride?: string): string[] {
  return parseEmailList(
    envOverride !== undefined ? envOverride : process.env.COMPETENCY_MANAGER_EMAILS,
    DEFAULT_COMPETENCY_MANAGER_EMAILS,
  );
}

export function normalizeActorEmail(email: string | null | undefined): string {
  return (email ?? "").trim().toLowerCase();
}

export function isProjectOwnerEmailPure(
  email: string | null | undefined,
  options?: { authEnabled?: boolean; allowDemoLocal?: boolean; projectOwnerEmails?: readonly string[] },
): boolean {
  const normalized = normalizeActorEmail(email);
  if (!normalized) return false;
  if (
    options?.allowDemoLocal &&
    normalized === "admin@nurseflow.local" &&
    options.authEnabled === false
  ) {
    return true;
  }
  const allowList = options?.projectOwnerEmails ?? getProjectOwnerEmails();
  return allowList.map((e) => e.trim().toLowerCase()).includes(normalized);
}

export function isManagerUserPure(
  authEnabled: boolean,
  user: Pick<SessionUser, "email" | "role"> | null,
  options?: {
    staffMember?: Pick<StaffMember, "role"> | null;
    isExternalOnly?: boolean;
    managerEmails?: readonly string[];
  },
): boolean {
  if (options?.isExternalOnly) return false;
  if (!authEnabled) return true;
  if (!user && !options?.staffMember) return false;

  const email = normalizeActorEmail(user?.email);
  const managerSet = new Set(
    (options?.managerEmails ?? getCompetencyManagerEmails()).map((e) => e.trim().toLowerCase()),
  );

  return (
    user?.role === "admin" ||
    user?.role === "coordinator" ||
    options?.staffMember?.role === "admin" ||
    options?.staffMember?.role === "coordinator" ||
    (Boolean(email) && managerSet.has(email))
  );
}

/**
 * Giải quyết danh tính Actor thống nhất từ toàn bộ kênh xác thực đang có.
 */
export function resolveActorFromCredentials(input: ResolveActorInput): ResolvedActor | null {
  const { authEnabled, oauthUser, otpSession, tokenPayload, staff } = input;
  const externalSubscribers = input.externalSubscribers || [];

  if (authEnabled && !oauthUser && !tokenPayload && !otpSession) {
    return null;
  }

  const source: ActorAuthSource = tokenPayload
    ? "token"
    : otpSession
      ? "otp"
      : oauthUser
        ? authEnabled
          ? "oauth"
          : "demo"
        : "demo";

  const candidateEmail = normalizeActorEmail(
    tokenPayload?.email || otpSession?.email || oauthUser?.email,
  );
  const candidateStaffId = (tokenPayload?.staffId || otpSession?.staffId || "").trim();

  let matchedStaff: StaffMember | null = null;
  let matchedExternal: ExternalSubscriber | null = null;

  if (candidateStaffId) {
    matchedStaff = staff.find((s) => s.id === candidateStaffId) || null;
    if (!matchedStaff) {
      matchedExternal = externalSubscribers.find((e) => e.id === candidateStaffId) || null;
    }
  }

  if (!matchedStaff && !matchedExternal && candidateEmail) {
    matchedStaff =
      staff.find((s) => normalizeActorEmail(s.email) === candidateEmail) || null;
    if (!matchedStaff) {
      matchedExternal =
        externalSubscribers.find(
          (e) => e.active !== false && normalizeActorEmail(e.email) === candidateEmail,
        ) ||
        externalSubscribers.find((e) => normalizeActorEmail(e.email) === candidateEmail) ||
        null;
    }
  }

  const email =
    normalizeActorEmail(matchedStaff?.email) ||
    normalizeActorEmail(matchedExternal?.email) ||
    candidateEmail;

  const isAdminDemo = email === "admin@nurseflow.local";
  const isExternalOnly =
    !isAdminDemo &&
    !matchedStaff &&
    (Boolean(matchedExternal) || Boolean(otpSession?.isExternal));

  const cohort: ActorCohort = isExternalOnly ? "external" : "internal";
  const role: Role = isExternalOnly
    ? "viewer"
    : isAdminDemo
      ? "admin"
      : oauthUser?.role || matchedStaff?.role || (authEnabled ? "viewer" : "admin");

  const staffId =
    matchedStaff?.id ||
    matchedExternal?.id ||
    candidateStaffId ||
    email ||
    "current-user";

  const staffName =
    matchedStaff?.name ||
    matchedExternal?.name ||
    otpSession?.staffName ||
    oauthUser?.name ||
    email ||
    "Người dùng NurseFlow";

  // Quyền quản lý chỉ xét từ OAuth session / hồ sơ nội bộ (không cấp từ token/OTP ẩn danh)
  const effectiveUserForRole: Pick<SessionUser, "email" | "role"> | null = oauthUser
    ? oauthUser
    : !authEnabled
      ? { email: email || "admin@nurseflow.local", role: "admin" }
      : null;

  const isManager = isManagerUserPure(authEnabled, effectiveUserForRole, {
    staffMember: matchedStaff,
    isExternalOnly,
    managerEmails: input.managerEmails,
  });

  const isProjectOwner =
    !isExternalOnly &&
    isProjectOwnerEmailPure(effectiveUserForRole?.email || email, {
      authEnabled,
      allowDemoLocal: !authEnabled,
      projectOwnerEmails: input.projectOwnerEmails,
    });

  const canViewAllVtyt =
    !isExternalOnly &&
    (!authEnabled ||
      oauthUser?.role === "admin" ||
      oauthUser?.role === "coordinator" ||
      matchedStaff?.role === "admin" ||
      matchedStaff?.role === "coordinator");

  return {
    source,
    staffId,
    staffName,
    email,
    cohort,
    role,
    staffMember: matchedStaff,
    externalSubscriber: matchedExternal,
    capabilities: {
      isManager,
      isProjectOwner,
      canViewAllVtyt,
      isExternalOnly,
    },
  };
}

/**
 * Kiểm tra quyền thao tác / gửi thử trên một PushSubscription cụ thể.
 * Ngăn người dùng gửi thử tới endpoint của người khác (trừ quản lý).
 */
export function canAccessPushSubscription(
  actor: Pick<ResolvedActor, "staffId" | "email" | "capabilities">,
  subscription: Pick<WebPushSubscriptionRecord, "staffId" | "email">,
): boolean {
  if (actor.capabilities.isManager) return true;
  if (subscription.staffId && actor.staffId && subscription.staffId === actor.staffId) {
    return true;
  }
  const actorEmail = normalizeActorEmail(actor.email);
  const subEmail = normalizeActorEmail(subscription.email);
  return Boolean(actorEmail && subEmail && actorEmail === subEmail);
}
