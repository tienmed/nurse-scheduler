import { describe, expect, it } from "vitest";
import {
  applySimulatedOpenWindow,
  buildOwnerPreviewParticipantList,
  resolveParticipantByStaffId,
} from "@/lib/competency-owner-preview";
import type { WeekendWindowStatus } from "@/lib/competency-framework";
import type { AppData } from "@/lib/types";

const MOCK_APP_DATA: Pick<
  AppData,
  "staff" | "positions" | "weeklySchedule" | "externalSubscribers"
> = {
  positions: [
    {
      id: "pos-tn",
      name: "Tiếp nhận",
      area: "Tầng 1",
    },
    {
      id: "pos-sa",
      name: "Phòng Siêu âm",
      area: "Tầng 1",
    },
  ],
  staff: [
    {
      id: "st-2",
      name: "Trần Thị B",
      code: "DD02",
      email: "b@pnt.edu.vn",
      role: "viewer",
      positionIds: ["pos-sa"],
      active: true,
      prefersOvertime: false,
    },
    {
      id: "st-1",
      name: "Nguyễn Thị A",
      code: "DD01",
      email: "a@pnt.edu.vn",
      role: "viewer",
      positionIds: ["pos-tn"],
      active: true,
      prefersOvertime: false,
    },
    {
      id: "st-inactive",
      name: "Lê Văn C",
      code: "DD03",
      email: "c@pnt.edu.vn",
      role: "viewer",
      positionIds: ["pos-tn"],
      active: false,
      prefersOvertime: false,
    },
  ],
  weeklySchedule: [],
  externalSubscribers: [
    {
      id: "ext-1",
      name: "Phạm Thị D",
      email: "d@gmail.com",
      unit: "Phòng khám RHM",
      active: true,
      channels: ["competency", "magazine"],
      notes: "Điều dưỡng RHM",
    },
    {
      id: "ext-mag-only",
      name: "Võ Thị E",
      email: "e@gmail.com",
      unit: "Ngoài PK",
      active: true,
      channels: ["magazine"],
    },
    {
      id: "ext-inactive",
      name: "Hoàng Thị F",
      email: "f@gmail.com",
      unit: "Ngoài PK",
      active: false,
      channels: ["competency"],
    },
  ],
};

const CLOSED_WINDOW: WeekendWindowStatus = {
  isOpen: false,
  weekKey: "2026-12-07",
  windowLabel: "07:00 Thứ 7 – 23:59 Chủ nhật",
  nextOpenLabel: "Mở lại lúc 07:00 Thứ 7",
  vnDateIso: "2026-12-09",
  vnTimeLabel: "09:00",
};

const OPEN_WINDOW: WeekendWindowStatus = {
  ...CLOSED_WINDOW,
  isOpen: true,
};

describe("competency-owner-preview", () => {
  it("liệt kê đầy đủ nhân sự nội bộ active và điều dưỡng ngoài PK có kênh competency, loại người nghỉ/không thuộc kênh", () => {
    const list = buildOwnerPreviewParticipantList(MOCK_APP_DATA);
    expect(list.map((p) => p.staffId)).toEqual(["st-1", "st-2", "ext-1"]);
    expect(list[0]).toMatchObject({
      staffId: "st-1",
      name: "Nguyễn Thị A",
      isExternal: false,
    });
    expect(list[2]).toMatchObject({
      staffId: "ext-1",
      name: "Phạm Thị D",
      isExternal: true,
    });
  });

  it("tìm đúng người tham gia theo staffId cho cả nội bộ và ngoài PK, trả null nếu không hợp lệ", () => {
    const internal = resolveParticipantByStaffId(MOCK_APP_DATA, "st-2");
    expect(internal?.id).toBe("st-2");
    expect(internal?.isExternal).toBe(false);

    const external = resolveParticipantByStaffId(MOCK_APP_DATA, "ext-1");
    expect(external?.id).toBe("ext-1");
    expect(external?.isExternal).toBe(true);

    expect(resolveParticipantByStaffId(MOCK_APP_DATA, "ext-mag-only")).toBeNull();
    expect(resolveParticipantByStaffId(MOCK_APP_DATA, "unknown-id")).toBeNull();
    expect(resolveParticipantByStaffId(MOCK_APP_DATA, "")).toBeNull();
  });

  it("mô phỏng cổng mở an toàn khi thực tế đang đóng, giữ nguyên khi cổng thực tế đã mở", () => {
    const simClosed = applySimulatedOpenWindow(CLOSED_WINDOW, true);
    expect(simClosed.effectiveWindowStatus.isOpen).toBe(true);
    expect(simClosed.simulatedOpen).toBe(true);
    expect(simClosed.realWindowIsOpen).toBe(false);
    // Không mutate object gốc
    expect(CLOSED_WINDOW.isOpen).toBe(false);

    const noSimClosed = applySimulatedOpenWindow(CLOSED_WINDOW, false);
    expect(noSimClosed.effectiveWindowStatus.isOpen).toBe(false);
    expect(noSimClosed.simulatedOpen).toBe(false);

    const simAlreadyOpen = applySimulatedOpenWindow(OPEN_WINDOW, true);
    expect(simAlreadyOpen.effectiveWindowStatus.isOpen).toBe(true);
    expect(simAlreadyOpen.simulatedOpen).toBe(false);
    expect(simAlreadyOpen.realWindowIsOpen).toBe(true);
  });
});
