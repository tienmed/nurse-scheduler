"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Plus,
  Save,
  Trash2,
  AlertCircle,
  Loader2,
  BookOpen,
} from "lucide-react";
import type {
  MagazineIssue,
  MagazineSection,
  MagazineArticle,
  Citation,
  CommunicationScript,
} from "@/lib/magazine-types";
import { VnDatePicker } from "@/components/ui/vn-date-picker";

interface IssueEditorProps {
  initialIssue: MagazineIssue;
}

export function IssueEditor({ initialIssue }: IssueEditorProps) {
  const router = useRouter();
  const [issue, setIssue] = useState<MagazineIssue>(initialIssue);
  const [isSaving, setIsSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const handleBasicChange = (field: keyof MagazineIssue, value: any) => {
    setIssue((prev) => ({ ...prev, [field]: value }));
  };

  const handleArticleChange = (
    secIdx: number,
    artIdx: number,
    field: keyof MagazineArticle,
    value: any
  ) => {
    setIssue((prev) => {
      const newSections = [...prev.sections];
      const newArticles = [...newSections[secIdx].articles];
      newArticles[artIdx] = { ...newArticles[artIdx], [field]: value };
      newSections[secIdx] = { ...newSections[secIdx], articles: newArticles };
      return { ...prev, sections: newSections };
    });
  };

  const handleAddArticle = (secIdx: number) => {
    setIssue((prev) => {
      const newSections = [...prev.sections];
      const sec = newSections[secIdx];
      const nextIdx = sec.articles.length + 1;
      const isSoftSection = sec.category === "casestudy" || sec.category === "qa_survey";
      const newArticle: MagazineArticle = {
        id: `art-${sec.category}-${prev.issueNumber}-${Date.now()}-${nextIdx}`,
        title: isSoftSection
          ? "Tiêu đề bài viết tình huống / kỹ năng giao tiếp mới"
          : "Tiêu đề bài viết mới",
        subtitle: isSoftSection
          ? "Ứng xử với khách hàng hoặc phối hợp đồng nghiệp trong phòng khám"
          : "",
        badge: isSoftSection ? "Kỹ năng mềm / Giao tiếp" : "Chuyên môn",
        summary: "Tóm tắt nội dung chính của bài viết...",
        content: ["Đoạn nội dung chi tiết..."],
        communicationScripts: isSoftSection
          ? [
              {
                situation: "Mô tả tình huống giao tiếp hoặc xử lý thường gặp...",
                avoidPhrase: "",
                suggestedScript: "Mẫu câu hoặc cách ứng xử gợi ý...",
                note: "",
              },
            ]
          : [],
        keyTakeaways: ["Điểm ghi nhớ áp dụng ngay..."],
        citations: [],
      };
      newSections[secIdx] = { ...sec, articles: [...sec.articles, newArticle] };
      return { ...prev, sections: newSections };
    });
  };

  const handleRemoveArticle = (secIdx: number, artIdx: number) => {
    setIssue((prev) => {
      const newSections = [...prev.sections];
      const sec = newSections[secIdx];
      if (sec.articles.length <= 1) return prev;
      newSections[secIdx] = {
        ...sec,
        articles: sec.articles.filter((_, idx) => idx !== artIdx),
      };
      return { ...prev, sections: newSections };
    });
  };

  const handleAddScript = (secIdx: number, artIdx: number) => {
    setIssue((prev) => {
      const newSections = [...prev.sections];
      const newArticles = [...newSections[secIdx].articles];
      const currentScripts = newArticles[artIdx].communicationScripts || [];
      newArticles[artIdx] = {
        ...newArticles[artIdx],
        communicationScripts: [
          ...currentScripts,
          {
            situation: "Bối cảnh tình huống giao tiếp / xử lý hay gặp",
            avoidPhrase: "",
            suggestedScript: "Mẫu câu / kịch bản ứng xử gợi ý",
            note: "",
          },
        ],
      };
      newSections[secIdx] = { ...newSections[secIdx], articles: newArticles };
      return { ...prev, sections: newSections };
    });
  };

  const handleRemoveScript = (secIdx: number, artIdx: number, sIdx: number) => {
    setIssue((prev) => {
      const newSections = [...prev.sections];
      const newArticles = [...newSections[secIdx].articles];
      const currentScripts = newArticles[artIdx].communicationScripts || [];
      newArticles[artIdx] = {
        ...newArticles[artIdx],
        communicationScripts: currentScripts.filter((_, idx) => idx !== sIdx),
      };
      newSections[secIdx] = { ...newSections[secIdx], articles: newArticles };
      return { ...prev, sections: newSections };
    });
  };

  const handleScriptChange = (
    secIdx: number,
    artIdx: number,
    sIdx: number,
    field: keyof CommunicationScript,
    value: string
  ) => {
    setIssue((prev) => {
      const newSections = [...prev.sections];
      const newArticles = [...newSections[secIdx].articles];
      const nextScripts = [...(newArticles[artIdx].communicationScripts || [])];
      nextScripts[sIdx] = { ...nextScripts[sIdx], [field]: value };
      newArticles[artIdx] = { ...newArticles[artIdx], communicationScripts: nextScripts };
      newSections[secIdx] = { ...newSections[secIdx], articles: newArticles };
      return { ...prev, sections: newSections };
    });
  };

  const handleAddCitation = (secIdx: number, artIdx: number) => {
    setIssue((prev) => {
      const newSections = [...prev.sections];
      const newArticles = [...newSections[secIdx].articles];
      const newCitations = [
        ...newArticles[artIdx].citations,
        {
          title: "Tên văn bản hoặc bài báo khoa học",
          source: "Bộ Y tế / PubMed",
          docNumberOrDoi: "Số hiệu / DOI",
          issueDate: new Date().toISOString().split("T")[0],
          url: "",
        },
      ];
      newArticles[artIdx] = { ...newArticles[artIdx], citations: newCitations };
      newSections[secIdx] = { ...newSections[secIdx], articles: newArticles };
      return { ...prev, sections: newSections };
    });
  };

  const handleRemoveCitation = (secIdx: number, artIdx: number, cIdx: number) => {
    setIssue((prev) => {
      const newSections = [...prev.sections];
      const newArticles = [...newSections[secIdx].articles];
      const newCitations = newArticles[artIdx].citations.filter((_, idx) => idx !== cIdx);
      newArticles[artIdx] = { ...newArticles[artIdx], citations: newCitations };
      newSections[secIdx] = { ...newSections[secIdx], articles: newArticles };
      return { ...prev, sections: newSections };
    });
  };

  const handleCitationChange = (
    secIdx: number,
    artIdx: number,
    cIdx: number,
    field: keyof Citation,
    value: string
  ) => {
    setIssue((prev) => {
      const newSections = [...prev.sections];
      const newArticles = [...newSections[secIdx].articles];
      const newCitations = [...newArticles[artIdx].citations];
      newCitations[cIdx] = { ...newCitations[cIdx], [field]: value };
      newArticles[artIdx] = { ...newArticles[artIdx], citations: newCitations };
      newSections[secIdx] = { ...newSections[secIdx], articles: newArticles };
      return { ...prev, sections: newSections };
    });
  };

  const handleSave = async (publishImmediate = false) => {
    setIsSaving(true);
    setStatusMessage(null);

    const issueToSave: MagazineIssue = {
      ...issue,
      status: publishImmediate ? "published" : issue.status,
      sentAt: publishImmediate ? new Date().toISOString() : issue.sentAt,
    };

    try {
      const res = await fetch("/api/magazine/issues", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ issue: issueToSave }),
      });
      const data = await res.json();
      if (data.success) {
        setStatusMessage({
          type: "success",
          text: "Đã lưu số tạp chí thành công! Đang chuyển hướng...",
        });
        setTimeout(() => {
          router.push(`/magazine/${issue.id}`);
        }, 1000);
      } else {
        setStatusMessage({
          type: "error",
          text: data.error || "Không thể lưu số tạp chí.",
        });
      }
    } catch (err: any) {
      setStatusMessage({
        type: "error",
        text: err?.message || "Lỗi kết nối máy chủ.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <Link
            href="/magazine"
            className="inline-flex items-center justify-center h-9 w-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 shadow-sm"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-xl md:text-2xl font-bold text-slate-900 dark:text-white">
              Biên Tập Số Tạp Chí Mới (Issue #{issue.issueNumber})
            </h1>
            <p className="text-xs text-slate-500">
              Nhập nội dung 5 chuyên mục chuẩn hóa và kiểm tra nguồn trích dẫn y khoa chính thống
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isSaving}
            onClick={() => handleSave(false)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 shadow-sm hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50"
          >
            {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            Lưu Bản Nháp
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={() => handleSave(false)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-xs font-bold text-white shadow hover:bg-teal-500 disabled:opacity-50"
          >
            Lưu & Xem Trước &rarr;
          </button>
        </div>
      </div>

      {statusMessage && (
        <div
          className={`p-3 rounded-lg text-xs font-medium flex items-center gap-2 ${
            statusMessage.type === "success"
              ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200"
              : "bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border border-rose-200"
          }`}
        >
          {statusMessage.type === "success" ? <CheckCircle2 className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
          {statusMessage.text}
        </div>
      )}

      {/* Thông tin Chung */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm space-y-4">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider text-teal-600">
          Thông Tin Chung Của Ấn Phẩm
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Tiêu đề Số Tạp chí:
            </label>
            <input
              type="text"
              value={issue.title}
              onChange={(e) => handleBasicChange("title", e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Chủ đề Trọng tâm:
            </label>
            <input
              type="text"
              value={issue.theme}
              onChange={(e) => handleBasicChange("theme", e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Chu kỳ phát hành:
            </label>
            <input
              type="text"
              value={issue.cycle}
              onChange={(e) => handleBasicChange("cycle", e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Ngày xuất bản dự kiến (dd/mm/yyyy):
            </span>
            <VnDatePicker
              value={issue.publishDate}
              onChange={(iso) => handleBasicChange("publishDate", iso)}
              accent="teal"
              ariaLabel="Ngày xuất bản dự kiến (dd/mm/yyyy)"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-teal-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
            Tóm tắt lời ngỏ của Ban Biên tập (Gửi tới toàn thể Điều dưỡng):
          </label>
          <textarea
            rows={3}
            value={issue.summary}
            onChange={(e) => handleBasicChange("summary", e.target.value)}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-teal-500 leading-relaxed"
          />
        </div>
      </div>

      {/* 5 Chuyên Mục Chuẩn Y Khoa */}
      <div className="space-y-6">
        {issue.sections.map((section, secIdx) => (
          <div
            key={section.id}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm space-y-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-teal-500" />
                  {section.title}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">{section.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => handleAddArticle(secIdx)}
                className="inline-flex items-center gap-1 rounded-lg border border-teal-200 dark:border-teal-800 bg-teal-50/70 dark:bg-teal-950/40 px-2.5 py-1 text-xs font-semibold text-teal-700 dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-teal-900/60"
              >
                <Plus className="h-3.5 w-3.5" /> Thêm bài viết
              </button>
            </div>

            {section.articles.map((article, artIdx) => (
              <div
                key={article.id}
                className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 space-y-4 bg-slate-50/40 dark:bg-slate-800/20"
              >
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span className="font-mono font-semibold uppercase tracking-wider">
                    Bài #{artIdx + 1}
                  </span>
                  {section.articles.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveArticle(secIdx, artIdx)}
                      className="inline-flex items-center gap-1 text-rose-500 hover:text-rose-600 font-semibold"
                    >
                      <Trash2 className="h-3 w-3" /> Xóa bài viết
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="md:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                      Tiêu đề bài viết:
                    </label>
                    <input
                      type="text"
                      value={article.title}
                      onChange={(e) => handleArticleChange(secIdx, artIdx, "title", e.target.value)}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                      Nhãn nổi bật (Badge):
                    </label>
                    <input
                      type="text"
                      placeholder="VD: Kỹ năng mềm / Giao tiếp, Phối hợp Liên đơn vị, Tình huống hay gặp..."
                      value={article.badge || ""}
                      onChange={(e) => handleArticleChange(secIdx, artIdx, "badge", e.target.value)}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Tóm tắt nội dung:
                  </label>
                  <textarea
                    rows={2}
                    value={article.summary}
                    onChange={(e) => handleArticleChange(secIdx, artIdx, "summary", e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Nội dung chi tiết (Mỗi đoạn cách nhau bởi dòng trống):
                  </label>
                  <textarea
                    rows={4}
                    value={article.content.join("\n\n")}
                    onChange={(e) =>
                      handleArticleChange(
                        secIdx,
                        artIdx,
                        "content",
                        e.target.value.split("\n\n").filter((p) => p.trim().length > 0)
                      )
                    }
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Điểm cốt lõi cho điều dưỡng (Mỗi dòng một gạch đầu dòng):
                  </label>
                  <textarea
                    rows={3}
                    value={article.keyTakeaways.join("\n")}
                    onChange={(e) =>
                      handleArticleChange(
                        secIdx,
                        artIdx,
                        "keyTakeaways",
                        e.target.value.split("\n").filter((t) => t.trim().length > 0)
                      )
                    }
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-white font-mono"
                  />
                </div>

                {/* Mẫu câu & Kịch bản ứng xử gợi ý (Kỹ năng mềm / Giao tiếp) */}
                <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-700">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-sky-700 dark:text-sky-300 uppercase tracking-wider">
                      💬 Mẫu câu & Kịch bản Ứng xử Gợi ý ({article.communicationScripts?.length || 0})
                    </span>
                    <button
                      type="button"
                      onClick={() => handleAddScript(secIdx, artIdx)}
                      className="inline-flex items-center gap-1 text-xs text-sky-600 hover:text-sky-700 dark:text-sky-400 font-semibold"
                    >
                      <Plus className="h-3 w-3" /> Thêm Kịch Bản
                    </button>
                  </div>

                  {(article.communicationScripts || []).map((script, sIdx) => (
                    <div
                      key={sIdx}
                      className="space-y-2 bg-sky-50/50 dark:bg-sky-950/20 p-3 rounded-lg border border-sky-200 dark:border-sky-900 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <input
                          type="text"
                          placeholder="🎯 Bối cảnh tình huống (VD: Khách hàng chờ lâu / Phối hợp Cận lâm sàng...)"
                          value={script.situation}
                          onChange={(e) =>
                            handleScriptChange(secIdx, artIdx, sIdx, "situation", e.target.value)
                          }
                          className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-medium"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveScript(secIdx, artIdx, sIdx)}
                          className="text-slate-400 hover:text-rose-500 shrink-0"
                          title="Xóa kịch bản"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <input
                        type="text"
                        placeholder="❌ Cách nói / phản ứng nên tránh (tùy chọn)"
                        value={script.avoidPhrase || ""}
                        onChange={(e) =>
                          handleScriptChange(secIdx, artIdx, sIdx, "avoidPhrase", e.target.value)
                        }
                        className="w-full rounded border border-rose-200 dark:border-rose-900/60 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs"
                      />
                      <textarea
                        rows={2}
                        placeholder="✅ Mẫu câu giao tiếp / Kịch bản xử lý gợi ý áp dụng ngay..."
                        value={script.suggestedScript}
                        onChange={(e) =>
                          handleScriptChange(secIdx, artIdx, sIdx, "suggestedScript", e.target.value)
                        }
                        className="w-full rounded border border-teal-200 dark:border-teal-900/60 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                      />
                      <input
                        type="text"
                        placeholder="💡 Lưu ý thái độ, ngôn ngữ cơ thể hoặc nguyên tắc phối hợp (AIDET / SBAR)..."
                        value={script.note || ""}
                        onChange={(e) =>
                          handleScriptChange(secIdx, artIdx, sIdx, "note", e.target.value)
                        }
                        className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs"
                      />
                    </div>
                  ))}
                </div>

                {/* Danh sách trích dẫn chính thống */}
                <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-700">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                      📚 Căn cứ Pháp lý & Trích dẫn Khoa học ({article.citations.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => handleAddCitation(secIdx, artIdx)}
                      className="inline-flex items-center gap-1 text-xs text-teal-600 hover:text-teal-700 font-semibold"
                    >
                      <Plus className="h-3 w-3" /> Thêm Trích Dẫn
                    </button>
                  </div>

                  {article.citations.map((citation, cIdx) => (
                    <div
                      key={cIdx}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-2 bg-white dark:bg-slate-900 p-3 rounded-lg border border-slate-200 dark:border-slate-800 items-center text-xs"
                    >
                      <div className="sm:col-span-4">
                        <input
                          type="text"
                          placeholder="Tên văn bản / Bài báo"
                          value={citation.title}
                          onChange={(e) =>
                            handleCitationChange(secIdx, artIdx, cIdx, "title", e.target.value)
                          }
                          className="w-full rounded border border-slate-300 dark:border-slate-700 px-2 py-1 text-xs"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <input
                          type="text"
                          placeholder="Cơ quan / Nguồn (Bộ Y tế, PubMed...)"
                          value={citation.source}
                          onChange={(e) =>
                            handleCitationChange(secIdx, artIdx, cIdx, "source", e.target.value)
                          }
                          className="w-full rounded border border-slate-300 dark:border-slate-700 px-2 py-1 text-xs"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <input
                          type="text"
                          placeholder="Số hiệu / DOI"
                          value={citation.docNumberOrDoi}
                          onChange={(e) =>
                            handleCitationChange(secIdx, artIdx, cIdx, "docNumberOrDoi", e.target.value)
                          }
                          className="w-full rounded border border-slate-300 dark:border-slate-700 px-2 py-1 text-xs font-mono"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <input
                          type="text"
                          placeholder="Link URL gốc (nếu có)"
                          value={citation.url || ""}
                          onChange={(e) =>
                            handleCitationChange(secIdx, artIdx, cIdx, "url", e.target.value)
                          }
                          className="w-full rounded border border-slate-300 dark:border-slate-700 px-2 py-1 text-xs"
                        />
                      </div>
                      <div className="sm:col-span-1 text-right">
                        <button
                          type="button"
                          onClick={() => handleRemoveCitation(secIdx, artIdx, cIdx)}
                          className="text-slate-400 hover:text-rose-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
