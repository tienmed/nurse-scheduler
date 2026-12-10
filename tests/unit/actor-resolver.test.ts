import { describe, expect, it } from "vitest";
import {
  canAccessPushSubscription,
  resolveActorFromCredentials,
} from "@/lib/actor-resolver";
import type { ExternalSubscriber, StaffMember } from "@/lib/types";

const STAFF_FIXTURE: StaffMember[] = [
  {
    id: "staff-admin",
    name: "BS. Tiến",
    shortName: "Tiến",
    email: "bstien@pnt.edu.vn",
    role: "admin",
    active: true,
    isNursing: false,
  } as unknown as StaffMember,
  {
    id: "staff-coord",
    name: "ĐD. Nghĩa",
    shortName: "Nghĩa",
    email: "nghiadn.pk@pnt.edu.vn",
    role: "coordinator",
    active: true,
    isNursing: true,
  } as unknown as StaffMember,
  {
    id: "staff-nurse-1",
    name: "Nguyễn Thị An",
    shortName: "An",
    email: "an@pnt.edu.vn",
    role: "viewer",
    active: true,
    isNursing: true,
  } as unknown as StaffMember,
];

const EXTERNAL_FIXTURE: ExternalSubscriber[] = [
  {
    id: "ext:rhm-han",
    name: "ĐD. Hân (RHM)",
    email: "han.rhm@pnt.edu.vn",
    unit: "Phòng khám RHM",
    active: true,
    channels: ["competency", "magazine"],
  } as ExternalSubscriber,
];

describe("ActorResolver — giải quyết danh tính & ma trận phân quyền in-process", () => {
  it("trả về null khi authEnabled=true và không có bất kỳ credential nào", () => {
    const actor = resolveActorFromCredentials({
      authEnabled: true,
      oauthUser: null,
      otpSession: null,
      tokenPayload: null,
      staff: STAFF_FIXTURE,
      externalSubscribers: EXTERNAL_FIXTURE,
    });
    expect(actor).toBeNull();
  });

  it("ưu tiên thứ tự nguồn xác thực: ?t= HMAC token > OTP cookie > OAuth session", () => {
    const actor = resolveActorFromCredentials({
      authEnabled: true,
      oauthUser: {
        name: "BS. Tiến",
        email: "bstien@pnt.edu.vn",
        role: "admin",
        image: null,
        demo: false,
      },
      otpSession: {
        staffId: "ext:rhm-han",
        staffName: "ĐD. Hân (RHM)",
        email: "han.rhm@pnt.edu.vn",
        isExternal: true,
      },
      tokenPayload: {
        staffId: "staff-nurse-1",
        email: "an@pnt.edu.vn",
      },
      staff: STAFF_FIXTURE,
      externalSubscribers: EXTERNAL_FIXTURE,
    });

    expect(actor).not.toBeNull();
    expect(actor?.source).toBe("token");
    expect(actor?.staffId).toBe("staff-nurse-1");
    expect(actor?.cohort).toBe("internal");
    expect(actor?.capabilities.isExternalOnly).toBe(false);
  });

  it("cô lập điều dưỡng ngoài PK (external) khỏi toàn bộ quyền quản lý & VTYT", () => {
    const actor = resolveActorFromCredentials({
      authEnabled: true,
      oauthUser: null,
      otpSession: {
        staffId: "ext:rhm-han",
        staffName: "ĐD. Hân (RHM)",
        email: "han.rhm@pnt.edu.vn",
        isExternal: true,
      },
      staff: STAFF_FIXTURE,
      externalSubscribers: EXTERNAL_FIXTURE,
    });

    expect(actor).not.toBeNull();
    expect(actor?.source).toBe("otp");
    expect(actor?.cohort).toBe("external");
    expect(actor?.capabilities).toEqual({
      isManager: false,
      isProjectOwner: false,
      canViewAllVtyt: false,
      isExternalOnly: true,
    });
  });

  it("tách biệt tuyệt đối quyền Quản lý (nghiadn.pk) và Chủ trì dự án (bstien)", () => {
    const owner = resolveActorFromCredentials({
      authEnabled: true,
      oauthUser: {
        name: "BS. Tiến",
        email: "bstien@pnt.edu.vn",
        role: "admin",
        image: null,
        demo: false,
      },
      staff: STAFF_FIXTURE,
      externalSubscribers: EXTERNAL_FIXTURE,
    });
    expect(owner?.capabilities.isManager).toBe(true);
    expect(owner?.capabilities.isProjectOwner).toBe(true);
    expect(owner?.capabilities.canViewAllVtyt).toBe(true);

    const coordinator = resolveActorFromCredentials({
      authEnabled: true,
      oauthUser: {
        name: "ĐD. Nghĩa",
        email: "nghiadn.pk@pnt.edu.vn",
        role: "coordinator",
        image: null,
        demo: false,
      },
      staff: STAFF_FIXTURE,
      externalSubscribers: EXTERNAL_FIXTURE,
    });
    expect(coordinator?.capabilities.isManager).toBe(true);
    expect(coordinator?.capabilities.isProjectOwner).toBe(false);
    expect(coordinator?.capabilities.canViewAllVtyt).toBe(true);

    const nurse = resolveActorFromCredentials({
      authEnabled: true,
      oauthUser: {
        name: "Nguyễn Thị An",
        email: "an@pnt.edu.vn",
        role: "viewer",
        image: null,
        demo: false,
      },
      staff: STAFF_FIXTURE,
      externalSubscribers: EXTERNAL_FIXTURE,
    });
    expect(nurse?.capabilities).toEqual({
      isManager: false,
      isProjectOwner: false,
      canViewAllVtyt: false,
      isExternalOnly: false,
    });
  });

  it("chặn điều dưỡng gửi thử Web Push tới endpoint của tài khoản khác nhưng cho phép chính chủ & quản lý", () => {
    const nurse = resolveActorFromCredentials({
      authEnabled: true,
      oauthUser: {
        name: "Nguyễn Thị An",
        email: "an@pnt.edu.vn",
        role: "viewer",
        image: null,
        demo: false,
      },
      staff: STAFF_FIXTURE,
    })!;

    const manager = resolveActorFromCredentials({
      authEnabled: true,
      oauthUser: {
        name: "BS. Tiến",
        email: "bstien@pnt.edu.vn",
        role: "admin",
        image: null,
        demo: false,
      },
      staff: STAFF_FIXTURE,
    })!;

    const ownSub = { staffId: "staff-nurse-1", email: "an@pnt.edu.vn" };
    const otherSub = { staffId: "staff-coord", email: "nghiadn.pk@pnt.edu.vn" };

    expect(canAccessPushSubscription(nurse, ownSub)).toBe(true);
    expect(canAccessPushSubscription(nurse, otherSub)).toBe(false);
    expect(canAccessPushSubscription(manager, otherSub)).toBe(true);
  });

  it("hỗ trợ chế độ demo local khi authEnabled=false", () => {
    const demoActor = resolveActorFromCredentials({
      authEnabled: false,
      oauthUser: {
        name: "Quản trị viên NurseFlow",
        email: "admin@nurseflow.local",
        role: "admin",
        image: null,
        demo: true,
      },
      staff: STAFF_FIXTURE,
    });

    expect(demoActor?.source).toBe("demo");
    expect(demoActor?.capabilities).toEqual({
      isManager: true,
      isProjectOwner: true,
      canViewAllVtyt: true,
      isExternalOnly: false,
    });
  });
});
