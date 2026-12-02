import { describe, expect, it } from "vitest";
import {
  createProjectConsentToken,
  normalizeConsentEmail,
  verifyProjectConsentToken,
} from "./project-consent-token";

describe("project-consent-token", () => {
  const secret = "test-secret-key-nurseflow-2027";

  it("tạo token 64 ký tự hex ổn định và không phân biệt hoa thường email", () => {
    const t1 = createProjectConsentToken("BSTien@pnt.edu.vn", secret);
    const t2 = createProjectConsentToken("  bstien@pnt.edu.vn  ", secret);

    expect(t1).toMatch(/^[0-9a-f]{64}$/);
    expect(t1).toBe(t2);
    expect(normalizeConsentEmail("  BSTien@PNT.EDU.VN ")).toBe("bstien@pnt.edu.vn");
  });

  it("xác thực đúng email sở hữu token và từ chối email khác hoặc token giả mạo", () => {
    const token = createProjectConsentToken("dieuduong1@pnt.edu.vn", secret);

    expect(verifyProjectConsentToken("dieuduong1@pnt.edu.vn", token, secret)).toBe(true);
    expect(verifyProjectConsentToken("DIEUDUONG1@PNT.EDU.VN", token.toUpperCase(), secret)).toBe(true);
    expect(verifyProjectConsentToken("dieuduong2@pnt.edu.vn", token, secret)).toBe(false);
    expect(verifyProjectConsentToken("dieuduong1@pnt.edu.vn", "a".repeat(64), secret)).toBe(false);
    expect(verifyProjectConsentToken("dieuduong1@pnt.edu.vn", "short-token", secret)).toBe(false);
  });

  it("báo lỗi khi email không hợp lệ", () => {
    expect(() => createProjectConsentToken("khong-phai-email", secret)).toThrow();
  });
});
