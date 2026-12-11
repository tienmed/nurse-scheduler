import { describe, expect, it } from "vitest";
import { DEFAULT_EXTERNAL_SUBSCRIBERS } from "@/lib/constants";
import {
  computeAdaptivePlan,
  isExternalWithoutInternalBhyt,
  resolveExternalNurseProfile,
  type PositionGroupKey,
} from "@/lib/competency-framework";
import { buildFallbackQuestions } from "@/lib/competency-fallback-bank";
import { buildExternalParticipant } from "@/lib/competency-survey-assembler";

describe("Nữ hộ sinh / Điều dưỡng Sản - Phụ khoa ngoại trú (san_phu)", () => {
  it("nhận diện đúng Nguyễn Thị Kiều Trang vào nhóm san_phu và tắt BHYT nội bộ PK", () => {
    const kieuTrang = DEFAULT_EXTERNAL_SUBSCRIBERS.find(
      (s) => s.id === "ext-ngoai-pk-nguyen-thi-kieu-trang",
    );
    expect(kieuTrang).toBeDefined();

    const profile = resolveExternalNurseProfile(kieuTrang!);
    expect(profile.primaryGroup).toBe("san_phu");
    expect(profile.primaryPositionId).toBe("ext-san-phu-ngoai-tru");
    expect(profile.primaryPositionName).toContain("Sản - Phụ khoa");
    expect(profile.isExternal).toBe(true);
    expect(isExternalWithoutInternalBhyt(profile.primaryGroup)).toBe(true);

    const participant = buildExternalParticipant(kieuTrang!);
    expect(participant.isExternal).toBe(true);
    expect(participant.profile.bhytFocus).toBe(false);
  });

  it("không làm ảnh hưởng các thành viên Ngoài PK khác (Tổng quát & RHM)", () => {
    const tongQuat = DEFAULT_EXTERNAL_SUBSCRIBERS.find(
      (s) => s.id === "ext-ngoai-pk-nguyen-huu-nhan",
    );
    expect(tongQuat).toBeDefined();
    expect(resolveExternalNurseProfile(tongQuat!).primaryGroup).toBe("dieu_duong_tong_quat");
    expect(buildExternalParticipant(tongQuat!).profile.bhytFocus).toBe(false);

    const rhm = DEFAULT_EXTERNAL_SUBSCRIBERS.find(
      (s) => s.id === "ext-rhm-nguyen-thi-kim-yen",
    );
    expect(rhm).toBeDefined();
    expect(resolveExternalNurseProfile(rhm!).primaryGroup).toBe("thu_thuat");
    expect(buildExternalParticipant(rhm!).profile.bhytFocus).toBe(true);
  });

  it("sinh đủ 24 câu độc nhất 100% chuyên môn Sản - Phụ ngoại trú, không dính HIS/BHYT nội bộ", () => {
    const kieuTrang = DEFAULT_EXTERNAL_SUBSCRIBERS.find(
      (s) => s.id === "ext-ngoai-pk-nguyen-thi-kieu-trang",
    )!;
    const profile = resolveExternalNurseProfile(kieuTrang);
    const plan = computeAdaptivePlan([], 24);
    const questions = buildFallbackQuestions(profile, plan, "2026-W50");

    expect(questions.length).toBe(24);

    const uniqueScenarios = new Set(questions.map((q) => q.scenario));
    expect(uniqueScenarios.size).toBe(24);

    for (const q of questions) {
      expect(q.scenario).not.toMatch(/\[Tình huống nâng cao/);
      expect(q.scenario).not.toMatch(/\b(BHYT|BHXH|QĐ 130|FPT HIS|HIS nội bộ|P1\.12)\b/i);
      expect(q.options.length).toBe(5);
    }
  });

  it("đảm bảo 12/12 nhóm vị trí đều đạt >= 24 tình huống độc nhất (0% lặp)", () => {
    const allGroups: PositionGroupKey[] = [
      "tiep_nhan",
      "sinh_hieu",
      "phong_kham",
      "thu_thuat",
      "sieu_am",
      "ecg",
      "noi_soi_tmh",
      "cap_cuu",
      "ksk",
      "khnv",
      "dieu_duong_tong_quat",
      "san_phu",
    ];
    const plan = computeAdaptivePlan([], 24);

    for (const group of allGroups) {
      const questions = buildFallbackQuestions(
        {
          staffId: `audit-${group}`,
          staffName: `Audit ${group}`,
          primaryPositionId: `pos-${group}`,
          primaryPositionName: `Vị trí ${group}`,
          primaryGroup: group,
          primaryHours: 200,
          anchorBennerLevel: 3,
          adjacentPositionIds: [],
          adjacentPositionNames: ["Đo sinh hiệu", "Phòng khám Nội"],
          supportPositionNames: ["An toàn người bệnh"],
          accumulatedHours: {},
          totalHours: 200,
          isExternal: group === "dieu_duong_tong_quat" || group === "san_phu",
        },
        plan,
        "2026-W50",
      );
      expect(questions.length, `Group ${group} count`).toBe(24);
      const uniqueScenarios = new Set(questions.map((q) => q.scenario));
      expect(uniqueScenarios.size, `Group ${group} unique scenarios`).toBe(24);
      for (const q of questions) {
        expect(q.scenario, `Group ${group} fallback duplicate`).not.toMatch(/\[Tình huống nâng cao/);
      }
    }
  });
});
