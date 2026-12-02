import assert from "node:assert/strict";
import test from "node:test";
import { detectLeakWarnings } from "./roadmap-ai";

test("Leak Guard phát hiện từ khóa nhạy cảm toàn cục và từ khóa riêng", () => {
  const warnings1 = detectLeakWarnings(
    "Trao đổi lộ trình 2027 cho em",
    "Anh muốn bàn giao công việc trước khi nghỉ hưu.",
    ["bàn giao"],
  );
  assert.ok(warnings1.includes("lộ trình 2027"));
  assert.ok(warnings1.includes("bàn giao"));

  const warnings2 = detectLeakWarnings(
    "Xin lắng nghe góc nhìn kinh nghiệm thực tế",
    "Cảm ơn chị đã chia sẻ kinh nghiệm điều phối rất quý báu cho nhóm.",
    ["nghỉ hưu", "bàn giao"],
  );
  assert.deepEqual(warnings2, []);
});
