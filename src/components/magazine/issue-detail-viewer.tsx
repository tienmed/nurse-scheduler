"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  ExternalLink,
  Laptop,
  Loader2,
  Mail,
  Send,
  Smartphone,
  Sparkles,
  Users,
  AlertTriangle,
  FileCode,
  Eye,
  BookOpen,
} from "lucide-react";
import { isPublicReferenceUrl } from "@/lib/magazine-template";
import type { MagazineIssue } from "@/lib/magazine-types";
import { Pill } from "@/components/pill";
import { AcronymText } from "@/components/ui/acronym-text";

interface IssueDetailViewerProps {
  issue: MagazineIssue;
  rawHtml: string;
  canEdit: boolean;
}

export function IssueDetailViewer({ issue, rawHtml, canEdit }: IssueDetailViewerProps) {
  const [viewMode, setViewMode] = useState<"desktop" | "mobile">("desktop");
  const [activeTab, setActiveTab] = useState<"preview" | "structure">("preview");
  const [copied, setCopied] = useState(false);

  // State cho Modal Gửi Thử Nghiệm
  const [showTestModal, setShowTestModal] = useState(false);
  const [testEmail, setTestEmail] = useState("");
  const [isSendingTest, setIsSendingTest] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);

  // State cho Modal Phát Hành Hàng Loạt
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [additionalEmails, setAdditionalEmails] = useState("");
  const [includeStaffSheet, setIncludeStaffSheet] = useState(true);
  const [staffCount, setStaffCount] = useState<number | null>(null);
  const [recipientBreakdown, setRecipientBreakdown] = useState<{
    staffCount: number;
    externalCount: number;
    externalUnits: string[];
  } | null>(null);
  const [isLoadingStaff, setIsLoadingStaff] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishResult, setPublishResult] = useState<{ success: boolean; message: string; count?: number } | null>(null);

  // Nạp số lượng người nhận dự kiến từ Google Sheets
  useEffect(() => {
    if (showPublishModal && staffCount === null) {
      setIsLoadingStaff(true);
      fetch("/api/magazine/recipients")
        .then((res) => res.json())
        .then((data) => {
          if (data.success) {
            setStaffCount(data.totalCount);
            if (typeof data.externalCount === "number") {
              setRecipientBreakdown({
                staffCount: data.staffCount ?? data.totalCount,
                externalCount: data.externalCount,
                externalUnits: Array.isArray(data.externalUnits) ? data.externalUnits : [],
              });
            }
          }
        })
        .catch((err) => console.error(err))
        .finally(() => setIsLoadingStaff(false));
    }
  }, [showPublishModal, staffCount]);

  const handleCopyHtml = () => {
    navigator.clipboard.writeText(rawHtml);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleSendTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testEmail || !testEmail.includes("@")) return;

    setIsSendingTest(true);
    setTestResult(null);

    try {
      const res = await fetch("/api/magazine/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          issueId: issue.id,
          isTest: true,
          testEmail: testEmail.trim(),
        }),
      });
      const data = await res.json();
      if (data.success) {
        setTestResult({
          success: true,
          message: `Đã gửi bản tin thử nghiệm thành công tới ${testEmail}!`,
        });
      } else {
        setTestResult({
          success: false,
          message: data.error || data.errors?.[0] || "Không thể gửi email thử nghiệm.",
        });
      }
    } catch (err: any) {
      setTestResult({
        success: false,
        message: err?.message || "Lỗi kết nối máy chủ.",
      });
    } finally {
      setIsSendingTest(false);
    }
  };

  const handlePublish = async () => {
    setIsPublishing(true);
    setPublishResult(null);

    const extraEmails = additionalEmails
      .split(/[\n,;]+/)
      .map((e) => e.trim())
      .filter((e) => e.includes("@"));

    try {
      const res = await fetch("/api/magazine/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          issueId: issue.id,
          isTest: false,
          includeStaffSheet,
          additionalEmails: extraEmails,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setPublishResult({
          success: true,
          message: `Phát hành thành công! Bản tin đã được gửi tới ${data.sentCount} người nhận.`,
          count: data.sentCount,
        });
      } else {
        setPublishResult({
          success: false,
          message: data.error || data.errors?.[0] || "Lỗi khi phát hành email.",
        });
      }
    } catch (err: any) {
      setPublishResult({
        success: false,
        message: err?.message || "Lỗi kết nối máy chủ.",
      });
    } finally {
      setIsPublishing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Thanh Điều hướng & Hành động cấp cao */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <Link
            href="/magazine"
            className="inline-flex items-center justify-center h-9 w-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 shadow-sm transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/60 px-2 py-0.5 rounded border border-teal-200 dark:border-teal-900">
                Số {issue.issueNumber} &bull; Vol.{issue.volume}
              </span>
              <Pill tone={issue.status === "published" ? "emerald" : "amber"}>
                {issue.status === "published" ? "Đã phát hành" : "Bản nháp"}
              </Pill>
              <span className="text-xs text-slate-500">{issue.cycle}</span>
            </div>
            <h1 className="text-xl md:text-2xl font-bold text-slate-900 dark:text-white mt-1">
              {issue.title}
            </h1>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowTestModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 shadow-sm hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
          >
            <Mail className="h-3.5 w-3.5 text-teal-600" />
            Gửi Thử Nghiệm
          </button>

          {canEdit && (
            <button
              onClick={() => setShowPublishModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-bold text-white shadow-md shadow-teal-600/20 hover:bg-teal-500 transition-all hover:scale-[1.02]"
            >
              <Send className="h-3.5 w-3.5" />
              Phát Hành Số Này
            </button>
          )}

          <button
            onClick={handleCopyHtml}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
            title="Sao chép toàn bộ mã HTML Email"
          >
            {copied ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Đã chép HTML" : "Chép HTML"}
          </button>
        </div>
      </div>

      {/* Tabs & Device Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-100 dark:bg-slate-800/60 p-2 rounded-xl border border-slate-200/80 dark:border-slate-700/80">
        <div className="flex items-center gap-1">
          <button
            onClick={() => setActiveTab("preview")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
              activeTab === "preview"
                ? "bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-400 shadow-sm"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            Live Preview (Xem trước Email)
          </button>

          <button
            onClick={() => setActiveTab("structure")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
              activeTab === "structure"
                ? "bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-400 shadow-sm"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
            }`}
          >
            <FileCode className="h-3.5 w-3.5" />
            Cấu Trúc Chuyên Mục & Trích Dẫn
          </button>
        </div>

        {activeTab === "preview" && (
          <div className="flex items-center gap-1 self-end sm:self-auto bg-white dark:bg-slate-900 p-1 rounded-lg border border-slate-200 dark:border-slate-700">
            <button
              onClick={() => setViewMode("desktop")}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded ${
                viewMode === "desktop"
                  ? "bg-teal-50 dark:bg-teal-950/80 text-teal-700 dark:text-teal-300 font-bold"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <Laptop className="h-3.5 w-3.5" />
              Desktop (680px)
            </button>
            <button
              onClick={() => setViewMode("mobile")}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded ${
                viewMode === "mobile"
                  ? "bg-teal-50 dark:bg-teal-950/80 text-teal-700 dark:text-teal-300 font-bold"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              Mobile (375px)
            </button>
          </div>
        )}
      </div>

      {/* Main Content Area */}
      {activeTab === "preview" ? (
        <div className="flex justify-center p-2 sm:p-6 bg-slate-200/70 dark:bg-slate-950/80 rounded-2xl border border-slate-300/80 dark:border-slate-800 min-h-[600px] overflow-x-auto">
          <div
            className={`transition-all duration-300 shadow-2xl rounded-xl overflow-hidden bg-white border border-slate-300 ${
              viewMode === "desktop" ? "w-full max-w-[680px]" : "w-[375px] max-w-[375px] min-h-[750px]"
            }`}
          >
            <iframe
              srcDoc={rawHtml}
              title="Live HTML Email Preview"
              className="w-full h-[850px] border-0"
              sandbox="allow-popups allow-popups-to-escape-sandbox allow-same-origin"
            />
          </div>
        </div>
      ) : (
        /* Tab Cấu trúc chi tiết */
        <div className="space-y-6">
          {issue.sections.map((section) => (
            <div
              key={section.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm"
            >
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3 mb-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-teal-500" />
                    <AcronymText text={section.title} />
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    <AcronymText text={section.subtitle} />
                  </p>
                </div>
                <span className="text-xs font-mono font-medium text-slate-400">
                  {section.articles.length} bài viết
                </span>
              </div>

              <div className="space-y-4">
                {section.articles.map((article) => (
                  <div
                    key={article.id}
                    className="rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                        <AcronymText text={article.title} />
                      </h4>
                      {article.badge && (
                        <span className="text-[11px] font-bold text-teal-700 dark:text-teal-400 bg-teal-100 dark:bg-teal-950 px-2 py-0.5 rounded">
                          {article.badge}
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      <AcronymText text={article.summary} />
                    </p>

                    {/* Communication Scripts / Soft Skills */}
                    {article.communicationScripts && article.communicationScripts.length > 0 && (
                      <div className="bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-900 rounded p-3 text-xs space-y-2.5">
                        <div className="font-bold text-sky-800 dark:text-sky-300">
                          💬 Mẫu câu & Kịch bản ứng xử gợi ý:
                        </div>
                        {article.communicationScripts.map((script, sIdx) => (
                          <div
                            key={sIdx}
                            className="bg-white dark:bg-slate-900 border-l-2 border-sky-500 p-2.5 rounded space-y-1.5"
                          >
                            <div className="font-semibold text-slate-900 dark:text-white">
                              🎯 Tình huống: <AcronymText text={script.situation} />
                            </div>
                            {script.avoidPhrase && (
                              <div className="bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 px-2 py-1 rounded">
                                <span className="font-semibold">❌ Nên tránh:</span> &ldquo;<AcronymText text={script.avoidPhrase} />&rdquo;
                              </div>
                            )}
                            <div className="bg-teal-50 dark:bg-teal-950/40 text-teal-900 dark:text-teal-200 px-2 py-1.5 rounded">
                              <span className="font-semibold">✅ Mẫu câu gợi ý:</span> &ldquo;<AcronymText text={script.suggestedScript} />&rdquo;
                            </div>
                            {script.note && (
                              <div className="text-[11px] italic text-slate-500 dark:text-slate-400">
                                💡 Lưu ý thực hành: <AcronymText text={script.note} />
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Key Takeaways */}
                    {article.keyTakeaways.length > 0 && (
                      <div className="bg-emerald-50/60 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 rounded p-3 text-xs">
                        <div className="font-bold text-emerald-800 dark:text-emerald-300 mb-1">
                          ⚡ Điểm cốt lõi cho điều dưỡng:
                        </div>
                        <ul className="list-disc pl-4 space-y-0.5 text-emerald-900 dark:text-emerald-200">
                          {article.keyTakeaways.map((item, idx) => (
                            <li key={idx}>
                              <AcronymText text={item} />
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Citations List */}
                    {article.citations.length > 0 && (
                      <div className="space-y-2 pt-2 border-t border-slate-200/60 dark:border-slate-700/60">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          📚 Nguồn trích dẫn:
                        </div>
                        {article.citations.map((c, cIdx) => (
                          <div
                            key={cIdx}
                            className="bg-white dark:bg-slate-900 border-l-2 border-teal-500 p-2 rounded text-xs text-slate-700 dark:text-slate-300"
                          >
                            <div className="font-semibold">{c.title}</div>
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              <span>Nguồn: {c.source}</span>
                              {c.docNumberOrDoi && <span> &bull; Số hiệu/DOI: {c.docNumberOrDoi}</span>}
                              {c.issueDate && <span> &bull; Ngày: {c.issueDate}</span>}
                            </div>
                            {isPublicReferenceUrl(c.url) && (
                              <a
                                href={c.url}
                                target="_blank"
                                rel="noreferrer"
                                className="text-[11px] text-teal-600 dark:text-teal-400 underline inline-flex items-center gap-1 mt-1"
                              >
                                Xem nguồn <ExternalLink className="h-2.5 w-2.5" />
                              </a>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* MODAL GỬI THỬ NGHIỆM */}
      {showTestModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Mail className="h-4 w-4 text-teal-600" />
                Gửi Thử Nghiệm (Test Email)
              </h3>
              <button
                onClick={() => {
                  setShowTestModal(false);
                  setTestResult(null);
                }}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-sm font-semibold"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300">
              Nhập email cá nhân của bạn hoặc người kiểm duyệt để kiểm tra hiển thị thực tế trên hộp thư (Gmail, Outlook, Điện thoại) trước khi phát hành chính thức.
            </p>

            <form onSubmit={handleSendTest} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Địa chỉ Email nhận thử nghiệm:
                </label>
                <input
                  type="email"
                  required
                  placeholder="vidu: nguyenvana@pnt.edu.vn"
                  value={testEmail}
                  onChange={(e) => setTestEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-teal-500"
                />
              </div>

              {testResult && (
                <div
                  className={`p-3 rounded-lg text-xs font-medium ${
                    testResult.success
                      ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200"
                      : "bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border border-rose-200"
                  }`}
                >
                  {testResult.message}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowTestModal(false);
                    setTestResult(null);
                  }}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Đóng
                </button>
                <button
                  type="submit"
                  disabled={isSendingTest}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-xs font-bold text-white shadow hover:bg-teal-500 disabled:opacity-50"
                >
                  {isSendingTest ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                  {isSendingTest ? "Đang gửi..." : "Gửi Thử Ngay"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL PHÁT HÀNH CHÍNH THỨC */}
      {showPublishModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Send className="h-4 w-4 text-teal-600" />
                Phát Hành Bản Tin Tạp Chí (Broadcast)
              </h3>
              <button
                onClick={() => {
                  setShowPublishModal(false);
                  setPublishResult(null);
                }}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-sm font-semibold"
              >
                ✕
              </button>
            </div>

            <div className="bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 rounded-xl p-3 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <strong>Lưu ý quan trọng:</strong> Hành động này sẽ gửi email bản tin chính thức của <strong>Số {issue.issueNumber} ({issue.title})</strong> tới danh sách người nhận được chọn.
              </div>
            </div>

            <div className="space-y-3">
              {/* Checkbox nguồn từ Google Sheets */}
              <label className="flex items-start gap-2 text-xs cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeStaffSheet}
                  onChange={(e) => setIncludeStaffSheet(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                />
                <div>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    Gửi tự động tới danh sách Điều dưỡng từ Google Sheets của NurseFlow
                  </span>
                  <div className="text-slate-500 mt-0.5">
                    {isLoadingStaff ? (
                      <span className="inline-flex items-center gap-1 text-teal-600">
                        <Loader2 className="h-3 w-3 animate-spin" /> Đang kiểm tra danh bạ...
                      </span>
                    ) : staffCount !== null ? (
                      <span className="text-teal-600 dark:text-teal-400 font-medium">
                        ✓ Đã tìm thấy {staffCount} người nhận đang hoạt động
                        {recipientBreakdown && recipientBreakdown.externalCount > 0
                          ? ` (${recipientBreakdown.staffCount} ĐD phòng khám + ${recipientBreakdown.externalCount} ĐD đơn vị ${recipientBreakdown.externalUnits.join(", ") || "liên kết"})`
                          : ""}
                      </span>
                    ) : (
                      "Tự động đồng bộ với danh sách nhân sự active"
                    )}
                  </div>
                </div>
              </label>

              {/* Nhập thêm email tùy chọn */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Thêm địa chỉ Email người nhận tùy chọn (Bác sĩ, Ban Giám đốc, Đối tác):
                </label>
                <textarea
                  rows={3}
                  placeholder="Nhập các email cách nhau bởi dấu phẩy, dấu chấm phẩy hoặc xuống dòng..."
                  value={additionalEmails}
                  onChange={(e) => setAdditionalEmails(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-teal-500 font-mono"
                />
              </div>
            </div>

            {publishResult && (
              <div
                className={`p-3 rounded-lg text-xs font-medium ${
                  publishResult.success
                    ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200"
                    : "bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border border-rose-200"
                }`}
              >
                {publishResult.message}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setShowPublishModal(false);
                  setPublishResult(null);
                }}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                disabled={isPublishing}
                onClick={handlePublish}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-xs font-bold text-white shadow hover:bg-teal-500 disabled:opacity-50"
              >
                {isPublishing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                {isPublishing ? "Đang gửi hàng loạt..." : "Xác Nhận Phát Hành"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
