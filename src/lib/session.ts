import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { isAuthConfigured } from "@/lib/env";
import type { Role, SessionUser } from "@/lib/types";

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
}): Promise<RequiredUserContext>;
export async function getUserContext(options: {
  required: false;
  callbackUrl?: string;
}): Promise<OptionalUserContext>;
export async function getUserContext(
  options: { required?: boolean; callbackUrl?: string } = {},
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
 * [QWEN3] Danh sách email Chủ trì dự án được phép truy cập module Lộ trình kín (/lo-trinh-kin).
 * Tuyệt đối tách biệt khỏi danh sách admin/coordinator chung (chặn cả nghiadn.pk@pnt.edu.vn và mọi ĐD khác).
 */
const DEFAULT_PROJECT_OWNER_EMAILS = [
  "tienmed@gmail.com",
  "bstien@pnt.edu.vn",
];

export function getProjectOwnerEmails(): string[] {
  const raw = process.env.PROJECT_OWNER_EMAILS || "";
  const fromEnv = raw
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
  return fromEnv.length > 0 ? fromEnv : DEFAULT_PROJECT_OWNER_EMAILS;
}

export function isProjectOwnerEmail(
  email: string | null | undefined,
  options?: { allowDemoLocal?: boolean },
): boolean {
  const normalized = (email ?? "").trim().toLowerCase();
  if (!normalized) return false;
  if (options?.allowDemoLocal && normalized === "admin@nurseflow.local" && !isAuthConfigured()) {
    return true;
  }
  return getProjectOwnerEmails().includes(normalized);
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
