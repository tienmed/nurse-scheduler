import type { FallbackScenarioTemplate } from "@/lib/competency-fallback-bank";
import khnvBank from "./khnv.json";
import tiepNhanBank from "./tiep_nhan.json";
import sinhHieuBank from "./sinh_hieu.json";
import phongKhamBank from "./phong_kham.json";
import thuThuatBank from "./thu_thuat.json";
import sieuAmBank from "./sieu_am.json";
import ecgBank from "./ecg.json";
import noiSoiTmhBank from "./noi_soi_tmh.json";
import capCuuBank from "./cap_cuu.json";
import kskBank from "./ksk.json";
import dieuDuongTongQuatBank from "./dieu_duong_tong_quat.json";
import sanPhuBank from "./san_phu.json";
import thanhTrungBank from "./thanh_trung.json";

/**
 * [QWEN3] Kho ngân hàng câu hỏi mở rộng theo từng nhóm vị trí (13 nhóm, phân tầng Tier 1..4,
 * cân bằng độ dài 5 phương án chống bẫy SJT, chuẩn SYT TP.HCM v2.0 & BYT).
 */
export const EXPANDED_POSITION_TEMPLATES: FallbackScenarioTemplate[] = [
  ...(khnvBank as unknown as FallbackScenarioTemplate[]),
  ...(tiepNhanBank as unknown as FallbackScenarioTemplate[]),
  ...(sinhHieuBank as unknown as FallbackScenarioTemplate[]),
  ...(phongKhamBank as unknown as FallbackScenarioTemplate[]),
  ...(thuThuatBank as unknown as FallbackScenarioTemplate[]),
  ...(sieuAmBank as unknown as FallbackScenarioTemplate[]),
  ...(ecgBank as unknown as FallbackScenarioTemplate[]),
  ...(noiSoiTmhBank as unknown as FallbackScenarioTemplate[]),
  ...(capCuuBank as unknown as FallbackScenarioTemplate[]),
  ...(kskBank as unknown as FallbackScenarioTemplate[]),
  ...(dieuDuongTongQuatBank as unknown as FallbackScenarioTemplate[]),
  ...(sanPhuBank as unknown as FallbackScenarioTemplate[]),
  // [QWEN3] Bổ sung nhóm Khu Thanh trùng / Tiệt khuẩn tập trung (QĐ 4079/QĐ-BYT)
  ...(thanhTrungBank as unknown as FallbackScenarioTemplate[]),
];
