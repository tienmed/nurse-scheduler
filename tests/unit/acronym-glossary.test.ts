import { describe, it, expect } from "vitest";
import {
  FOREIGN_ACRONYM_GLOSSARY,
  tokenizeTextWithAcronyms,
  annotateAcronymsHtml,
} from "@/lib/acronym-glossary";
import { renderMagazineEmailHtml } from "@/lib/magazine-template";
import { PLANNED_ISSUES_02_TO_07 } from "@/lib/magazine-issues-2026-2027";

describe("Từ điển Tooltip từ viết tắt nước ngoài (Khảo sát Năng lực & Tập san)", () => {
  it("không trùng term và mọi mục đều có đầy đủ fullEn + meaningVi tiếng Việt", () => {
    const terms = new Set<string>();
    for (const item of FOREIGN_ACRONYM_GLOSSARY) {
      expect(terms.has(item.term)).toBe(false);
      terms.add(item.term);
      expect(item.fullEn.trim().length).toBeGreaterThan(2);
      expect(item.meaningVi.trim().length).toBeGreaterThan(8);
    }
  });

  it("tokenizeTextWithAcronyms tách chính xác các từ viết tắt nước ngoài và không match nhầm chữ thường hoặc giữa từ", () => {
    const sample =
      "Áp dụng mô hình AIDET, Teach-Back và HIS/EMR khi ai đó hỏi về chỉ số I-CVI hoặc 5S tại phòng khám (KHNV/BHYT).";
    const tokens = tokenizeTextWithAcronyms(sample);
    const acronyms = tokens.filter((t) => t.type === "acronym").map((t) => t.value);

    expect(acronyms).toEqual(["AIDET", "Teach-Back", "HIS", "EMR", "I-CVI", "5S"]);
    // Đảm bảo không match nhầm từ "ai" (chữ thường) thành "AI" và không giải thích từ viết tắt tiếng Việt KHNV/BHYT
    expect(acronyms).not.toContain("AI");
    expect(acronyms).not.toContain("KHNV");
    expect(acronyms).not.toContain("BHYT");

    // Ghép lại phải ra đúng nguyên văn chuỗi ban đầu
    expect(tokens.map((t) => t.value).join("")).toBe(sample);
  });

  it("tokenizeTextWithAcronyms tách đúng cụm dài EBP Education, EBP Mentor trước EBP và nhận diện TSAM", () => {
    const sample = "Chương trình EBP Education kết hợp EBP Mentor, mô hình TSAM và chuẩn EBP tại phòng khám.";
    const tokens = tokenizeTextWithAcronyms(sample);
    const acronyms = tokens.filter((t) => t.type === "acronym").map((t) => t.value);

    expect(acronyms).toEqual(["EBP Education", "EBP Mentor", "TSAM", "EBP"]);
    expect(tokens.map((t) => t.value).join("")).toBe(sample);
  });

  it("annotateAcronymsHtml bọc đúng thẻ <abbr title=...> mà không làm hỏng HTML entities", () => {
    const escaped = "Hệ thống HIS &amp; EMR chuẩn IPSG (&quot;Teach-Back&quot;)";
    const annotated = annotateAcronymsHtml(escaped);
    expect(annotated).toContain("&amp;");
    expect(annotated).toContain("&quot;");
    expect(annotated).toContain('<abbr title="Hospital Information System');
    expect(annotated).toContain('<abbr title="Electronic Medical Record');
    expect(annotated).toContain('<abbr title="International Patient Safety Goals');
    expect(annotated).toContain('<abbr title="Teach-Back Method');
  });

  it("renderMagazineEmailHtml chèn <abbr title=...> giải thích từ viết tắt nước ngoài trong Tập san", () => {
    const issue2 = PLANNED_ISSUES_02_TO_07.find((i) => i.issueNumber === 2)!;
    const html = renderMagazineEmailHtml(issue2, {
      appBaseUrl: "https://nurse-scheduler-flax.vercel.app",
    });
    expect(html).toContain("<abbr title=");
    expect(html).toContain("Acknowledge");
  });
});
