/**
 * [QWEN3] Helper thuần phục vụ chế độ "Chủ dự án xem dưới góc nhìn người tham gia" (/phat-trien).
 *
 * Bảo đảm:
 * - Chỉ trả danh sách người tham gia hợp lệ (nội bộ đang hoạt động + điều dưỡng ngoài PK có kênh competency).
 * - Tách bạch 100% logic chọn đối tượng & mô phỏng cổng mở để unit test in-process.
 * - Không chạm Google Sheets, không thay đổi dữ liệu thật.
 */

import {
  resolveExternalNurseProfile,
  resolveStaffPositionMatrix,
  type StaffPositionMatrix,
  type WeekendWindowStatus,
} from "@/lib/competency-framework";
import type { AppData } from "@/lib/types";

export interface OwnerPreviewParticipantOption {
  staffId: string;
  name: string;
  email: string;
  primaryPositionName: string;
  isExternal: boolean;
}

export interface ResolvedPreviewParticipant {
  id: string;
  name: string;
  email: string;
  isExternal: boolean;
  profile: StaffPositionMatrix;
}

/**
 * Xây dựng danh sách toàn bộ người tham gia khảo sát (nội bộ + ngoài PK)
 * để Chủ dự án chọn xem dưới góc nhìn người tham gia.
 */
export function buildOwnerPreviewParticipantList(
  appData: Pick<AppData, "staff" | "positions" | "weeklySchedule" | "externalSubscribers">,
): OwnerPreviewParticipantOption[] {
  const internalOptions: OwnerPreviewParticipantOption[] = appData.staff
    .filter((s) => s.active !== false)
    .map((s) => {
      const profile = resolveStaffPositionMatrix(s, appData.positions, appData.weeklySchedule);
      return {
        staffId: s.id,
        name: s.name,
        email: (s.email || "").trim().toLowerCase(),
        primaryPositionName: profile.primaryPositionName,
        isExternal: false,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, "vi"));

  const externalOptions: OwnerPreviewParticipantOption[] = (appData.externalSubscribers || [])
    .filter(
      (e) =>
        e.active !== false &&
        Array.isArray(e.channels) &&
        e.channels.map((c) => c.toLowerCase()).includes("competency"),
    )
    .map((e) => {
      const profile = resolveExternalNurseProfile(e);
      return {
        staffId: e.id,
        name: e.name,
        email: (e.email || "").trim().toLowerCase(),
        primaryPositionName: profile.primaryPositionName,
        isExternal: true,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, "vi"));

  return [...internalOptions, ...externalOptions];
}

/**
 * Tìm đúng 1 người tham gia (nội bộ hoặc ngoài PK) theo staffId phục vụ chế độ Chủ dự án xem thử.
 */
export function resolveParticipantByStaffId(
  appData: Pick<AppData, "staff" | "positions" | "weeklySchedule" | "externalSubscribers">,
  staffId: string | null | undefined,
): ResolvedPreviewParticipant | null {
  const normalizedId = (staffId || "").trim();
  if (!normalizedId) return null;

  const matchedStaff = appData.staff.find((s) => s.id === normalizedId);
  if (matchedStaff) {
    return {
      id: matchedStaff.id,
      name: matchedStaff.name,
      email: (matchedStaff.email || "").trim().toLowerCase(),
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
      e.id === normalizedId &&
      e.active !== false &&
      Array.isArray(e.channels) &&
      e.channels.map((c) => c.toLowerCase()).includes("competency"),
  );
  if (matchedExternal) {
    return {
      id: matchedExternal.id,
      name: matchedExternal.name,
      email: (matchedExternal.email || "").trim().toLowerCase(),
      isExternal: true,
      profile: resolveExternalNurseProfile(matchedExternal),
    };
  }

  return null;
}

/**
 * Áp dụng cờ mô phỏng cổng mở cho Chủ dự án (chỉ thay đổi bản sao trả về UI, không chạm khung giờ thật).
 */
export function applySimulatedOpenWindow(
  windowStatus: WeekendWindowStatus,
  simulateOpen: boolean,
): {
  effectiveWindowStatus: WeekendWindowStatus;
  simulatedOpen: boolean;
  realWindowIsOpen: boolean;
} {
  const realWindowIsOpen = windowStatus.isOpen;
  if (!simulateOpen || realWindowIsOpen) {
    return {
      effectiveWindowStatus: windowStatus,
      simulatedOpen: false,
      realWindowIsOpen,
    };
  }

  return {
    effectiveWindowStatus: {
      ...windowStatus,
      isOpen: true,
    },
    simulatedOpen: true,
    realWindowIsOpen,
  };
}
