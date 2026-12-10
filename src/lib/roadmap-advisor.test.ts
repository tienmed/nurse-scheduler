import { describe, it, expect } from "vitest";
import { detectLeakWarnings } from "./roadmap-ai";

describe("Roadmap Advisor Leak Guard", () => {
  it("Leak Guard phát hiện từ khóa nhạy cảm toàn cục và từ khóa riêng", () => {
    const warnings1 = detectLeakWarnings(
      "Trao đổi lộ trình 2027 cho em",
      "Anh muốn bàn giao công việc trước khi nghỉ hưu.",
      ["bàn giao"],
    );
    expect(warnings1).toContain("lộ trình 2027");
    expect(warnings1).toContain("bàn giao");

    const warnings2 = detectLeakWarnings(
      "Xin lắng nghe góc nhìn kinh nghiệm thực tế",
      "Cảm ơn chị đã chia sẻ kinh nghiệm điều phối rất quý báu cho nhóm.",
      ["nghỉ hưu", "bàn giao"],
    );
    expect(warnings2).toEqual([]);
  });
});
