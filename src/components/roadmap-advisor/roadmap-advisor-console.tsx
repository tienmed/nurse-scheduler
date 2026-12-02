"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  EyeOff,
  Loader2,
  Mail,
  Plus,
  Save,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
} from "lucide-react";
import type {
  RoadmapAdvisorAnalysis,
  RoadmapEmailLog,
  RoadmapEmailMode,
  RoadmapProfileView,
  RoadmapTrackGroup,
} from "@/lib/roadmap-types";

interface StaffOption {
  id: string;
  name: string;
  email: string;
  code: string;
  active: boolean;
}

interface Props {
  initialProfiles: RoadmapProfileView[];
  staffList: StaffOption[];
  ownerEmail: string;
  senderEmail: string;
}

const GLOBAL_LEAK_WORDS = [
  "quy hoạch quản lý",
  "kế hoạch ẩn",
  "kế hoạch nội bộ",
  "lộ trình 2027",
  "lộ trình kín",
  "kế thừa",
  "bàn giao trước nghỉ hưu",
  "cố vấn không lương",
  "không có ngân sách",
  "xoay tua bắt buộc",
  "ép đa vị trí",
  "hạt nhân đào tạo",
  "lọc ngầm",
  "đọc tín hiệu",
];

const TRACK_LABELS: Record<RoadmapTrackGroup, string> = {
  "senior-advisor": "Thâm niên sắp nghỉ hưu (< 90 ngày)",
  "management-bhyt": "Quản lý — Trụ cột BHYT",
  "management-vtyt": "Quản lý 2027 — Trụ cột VTYT",
  "floor2-multiskill": "Đa vị trí Lầu 2 / KSK",
  custom: "Lộ trình riêng",
};

const READINESS_BADGE: Record<
  RoadmapAdvisorAnalysis["readiness"],
  { label: string; className: string }
> = {
  cao: { label: "Sẵn sàng cao", className: "bg-emerald-100 text-emerald-800 border-emerald-200" },
  trung_binh: {
    label: "Sẵn sàng trung bình",
    className: "bg-amber-100 text-amber-800 border-amber-200",
  },
  thap: { label: "Cần làm ấm thêm", className: "bg-slate-100 text-slate-700 border-slate-200" },
};

export function RoadmapAdvisorConsole({
  initialProfiles,
  staffList,
  ownerEmail,
  senderEmail,
}: Props) {
  const [profiles, setProfiles] = useState<RoadmapProfileView[]>(initialProfiles);
  const [selectedId, setSelectedId] = useState<string>(initialProfiles[0]?.id ?? "");

  const selectedProfile = useMemo(
    () => profiles.find((p) => p.id === selectedId) ?? profiles[0] ?? null,
    [profiles, selectedId],
  );

  // State biểu mẫu hồ sơ lộ trình ẩn
  const [staffEmail, setStaffEmail] = useState(selectedProfile?.staffEmail ?? "");
  const [trackGroup, setTrackGroup] = useState<RoadmapTrackGroup>(
    selectedProfile?.trackGroup ?? "floor2-multiskill",
  );
  const [trackLabel, setTrackLabel] = useState(selectedProfile?.trackLabel ?? "");
  const [hiddenGoal, setHiddenGoal] = useState(selectedProfile?.hiddenGoal ?? "");
  const [currentStage, setCurrentStage] = useState(selectedProfile?.currentStage ?? "");
  const [nextStepHint, setNextStepHint] = useState(selectedProfile?.nextStepHint ?? "");
  const [forbiddenText, setForbiddenText] = useState(
    (selectedProfile?.forbiddenKeywords ?? []).join(", "),
  );
  const [latestSurveyNotes, setLatestSurveyNotes] = useState(
    selectedProfile?.latestSurveyNotes ?? "",
  );
  const [progressNotes, setProgressNotes] = useState(selectedProfile?.progressNotes ?? "");

  // State AI & Kiểm duyệt Email
  const [emailMode, setEmailMode] = useState<RoadmapEmailMode>("followup-guidance");
  const [customInstruction, setCustomInstruction] = useState("");
  const [draftId, setDraftId] = useState<string>("");
  const [draftSubject, setDraftSubject] = useState("");
  const [draftBody, setDraftBody] = useState("");
  const [advisorAnalysis, setAdvisorAnalysis] = useState<RoadmapAdvisorAnalysis | null>(null);
  const [reviewedChecked, setReviewedChecked] = useState(false);

  // State thêm nhân sự mới
  const [showAddForm, setShowAddForm] = useState(false);
  const [newStaffId, setNewStaffId] = useState("");
  const [newTrackGroup, setNewTrackGroup] = useState<RoadmapTrackGroup>("floor2-multiskill");

  // Trạng thái thao tác
  const [savingProfile, setSavingProfile] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "warning" | "error";
    text: string;
  } | null>(null);

  function loadProfileIntoForm(p: RoadmapProfileView) {
    setSelectedId(p.id);
    setStaffEmail(p.staffEmail);
    setTrackGroup(p.trackGroup);
    setTrackLabel(p.trackLabel);
    setHiddenGoal(p.hiddenGoal);
    setCurrentStage(p.currentStage);
    setNextStepHint(p.nextStepHint);
    setForbiddenText(p.forbiddenKeywords.join(", "));
    setLatestSurveyNotes(p.latestSurveyNotes);
    setProgressNotes(p.progressNotes);

    const latestDraft = p.recentLogs.find((l) => l.status === "draft");
    if (latestDraft) {
      setDraftId(latestDraft.id);
      setDraftSubject(latestDraft.subject);
      setDraftBody(latestDraft.bodyText);
      setAdvisorAnalysis(latestDraft.advisorAnalysis);
      setEmailMode(latestDraft.mode);
    } else {
      setDraftId("");
      setDraftSubject("");
      setDraftBody("");
      setAdvisorAnalysis(null);
    }
    setReviewedChecked(false);
    setFeedback(null);
  }

  // Quét Leak Guard trực tiếp khi Chủ trì gõ sửa
  const liveLeakWarnings = useMemo(() => {
    if (!draftSubject && !draftBody) return [];
    const combined = `${draftSubject}\n${draftBody}`.toLowerCase();
    const extra = forbiddenText
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter((s) => s.length >= 2);
    const all = Array.from(new Set([...GLOBAL_LEAK_WORDS, ...extra]));
    return all.filter((kw) => combined.includes(kw));
  }, [draftSubject, draftBody, forbiddenText]);

  async function refreshDashboard(keepSelectedId?: string) {
    const res = await fetch("/api/roadmap-advisor", { cache: "no-store" });
    const data = await res.json();
    if (data.ok && Array.isArray(data.profiles)) {
      setProfiles(data.profiles);
      const targetId = keepSelectedId || selectedId;
      const updated = data.profiles.find((p: RoadmapProfileView) => p.id === targetId);
      if (updated && keepSelectedId) {
        loadProfileIntoForm(updated);
      }
    }
  }

  async function handleSaveProfile() {
    if (!selectedProfile) return;
    setSavingProfile(true);
    setFeedback(null);
    try {
      const forbiddenKeywords = forbiddenText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await fetch("/api/roadmap-advisor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: selectedProfile.id,
          staffId: selectedProfile.staffId,
          staffName: selectedProfile.staffName,
          staffEmail,
          trackGroup,
          trackLabel,
          hiddenGoal,
          currentStage,
          nextStepHint,
          forbiddenKeywords,
          latestSurveyNotes,
          progressNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Không thể lưu hồ sơ.");
      }
      await refreshDashboard(selectedProfile.id);
      setFeedback({ type: "success", text: "Đã lưu hồ sơ lộ trình ẩn và ghi chú khảo sát." });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Lỗi khi lưu hồ sơ.",
      });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleAddStaffProfile() {
    const staff = staffList.find((s) => s.id === newStaffId);
    if (!staff) return;
    setSavingProfile(true);
    setFeedback(null);
    try {
      const isFloor2 = newTrackGroup === "floor2-multiskill";
      const res = await fetch("/api/roadmap-advisor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          staffId: staff.id,
          staffName: staff.name,
          staffEmail: staff.email,
          trackGroup: newTrackGroup,
          trackLabel: TRACK_LABELS[newTrackGroup],
          hiddenGoal: isFloor2
            ? "Xây dựng năng lực đa vị trí 6 khu vực Lầu 2/KSK (Mắt đo thị lực, Răng sơ đồ 32 răng FDI trên FPT HIS, Sản Phụ khoa PARA/phết TB CTC/HPV, Đo ECG tế nhị chống nhiễu, Đo Sinh hiệu nghỉ ngơi/tránh căng bàng quang/áo choàng trắng, Điều phối luồng KSK)."
            : "Theo dõi định hướng phát triển chuyên môn & phối hợp vận hành.",
          currentStage: "Chặng 1: Khảo sát cá nhân hóa ban đầu",
          nextStepHint: "Đọc tín hiệu sẵn sàng từ phản hồi khảo sát để dẫn dắt bước tiếp theo.",
          forbiddenKeywords: ["ép xoay tua", "lộ trình kín", "quy hoạch"],
          latestSurveyNotes: "",
          progressNotes: "",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Không thể thêm hồ sơ.");
      }
      setShowAddForm(false);
      setNewStaffId("");
      await refreshDashboard(data.profile.id);
      setFeedback({ type: "success", text: `Đã thêm hồ sơ theo dõi kín cho ${staff.name}.` });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Lỗi khi thêm nhân sự.",
      });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleAnalyzeWithAI() {
    if (!selectedProfile) return;
    setAnalyzing(true);
    setFeedback(null);
    setReviewedChecked(false);
    try {
      const res = await fetch("/api/roadmap-advisor/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profileId: selectedProfile.id,
          mode: emailMode,
          latestSurveyNotes,
          progressNotes,
          customInstruction,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Không thể chạy Cố vấn AI.");
      }
      const draft: RoadmapEmailLog = data.draft;
      setDraftId(draft.id);
      setDraftSubject(draft.subject);
      setDraftBody(draft.bodyText);
      setAdvisorAnalysis(draft.advisorAnalysis);
      await refreshDashboard();
      setFeedback({
        type: draft.leakWarnings.length > 0 ? "warning" : "success",
        text:
          draft.leakWarnings.length > 0
            ? `AI đã soạn xong nháp (${draft.advisorAnalysis?.generatedBy}), nhưng Leak Guard phát hiện từ khóa nhạy cảm cần sửa trước khi gửi.`
            : `AI Nội viện (${draft.advisorAnalysis?.generatedBy}) đã phân tích & soạn nháp xong. Mời Chủ trì kiểm duyệt nội dung bên dưới.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Lỗi khi gọi AI Nội viện.",
      });
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleSendEmail(testToOwner: boolean) {
    if (!selectedProfile) return;
    const recipient = testToOwner ? ownerEmail : staffEmail.trim();
    if (!recipient) {
      setFeedback({ type: "error", text: "Vui lòng nhập địa chỉ email người nhận trước khi gửi." });
      return;
    }
    if (!draftSubject.trim() || !draftBody.trim()) {
      setFeedback({ type: "error", text: "Tiêu đề và nội dung email không được để trống." });
      return;
    }
    if (!testToOwner && !reviewedChecked) {
      setFeedback({
        type: "warning",
        text: "Vui lòng đánh dấu xác nhận đã kiểm duyệt nội dung trước khi gửi thật.",
      });
      return;
    }
    if (!testToOwner && liveLeakWarnings.length > 0) {
      setFeedback({
        type: "error",
        text: `Không thể gửi thật vì còn từ khóa nhạy cảm: ${liveLeakWarnings.join(", ")}. Hãy sửa lại nội dung cho tự nhiên.`,
      });
      return;
    }

    const confirmMsg = testToOwner
      ? `Gửi email KIỂM THỬ tới chính hộp thư Chủ trì (${ownerEmail}) qua ${senderEmail} và tự động xóa bản lưu trong Sent?`
      : `Xác nhận gửi email cá nhân hóa tới ${selectedProfile.staffName} (${recipient}) bằng tài khoản ${senderEmail} và TỰ ĐỘNG XÓA NGAY khỏi hộp thư Sent/Trash?`;
    if (!window.confirm(confirmMsg)) return;

    setSending(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/roadmap-advisor/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profileId: selectedProfile.id,
          draftId: draftId || undefined,
          mode: emailMode,
          toEmail: recipient,
          subject: draftSubject,
          bodyText: draftBody,
          testToOwner,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Không thể gửi email.");
      }

      await refreshDashboard();
      if (data.sentDeletedFromMailbox) {
        setFeedback({
          type: "success",
          text: `${testToOwner ? "[Kiểm thử] " : ""}Đã gửi thành công tới ${recipient} và ĐÃ XÓA SẠCH bản lưu khỏi hộp thư ${senderEmail} (${data.mailboxPurgeNote})`,
        });
      } else {
        setFeedback({
          type: "warning",
          text: `Đã gửi thành công tới ${recipient}, NHƯNG chưa xóa tự động được trong Sent: ${data.mailboxPurgeNote}`,
        });
      }
      if (!testToOwner) {
        setReviewedChecked(false);
      }
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Lỗi khi gửi email.",
      });
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header kín */}
      <header className="glass-card rounded-2xl p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-teal-200/70">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-mono text-teal-700">
            <EyeOff className="h-3.5 w-3.5" />
            <span>MODULE QUẢN TRỊ KÍN • CHỈ CHỦ TRÌ DỰ ÁN ({ownerEmail})</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            Cố Vấn Lộ Trình Ẩn &amp; Email Cá Nhân Hóa AI
          </h1>
          <p className="text-xs sm:text-sm text-slate-600">
            AI Nội viện Tầng 1 phân tích khảo sát → Kiểm duyệt thủ công (Leak Guard) → Gửi qua{" "}
            <span className="font-mono text-teal-700 font-medium">{senderEmail}</span> &amp; xóa
            ngay bản lưu Sent/Trash.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white/80 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Về trang chính
          </Link>
        </div>
      </header>

      {/* Thông báo trạng thái */}
      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm flex items-start gap-2.5 ${
            feedback.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : feedback.type === "warning"
                ? "bg-amber-50 border-amber-200 text-amber-900"
                : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" />
          ) : (
            <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* CỘT TRÁI: Danh sách nhân sự theo dõi kín */}
        <aside className="lg:col-span-4 space-y-3">
          <div className="glass-card rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-800">
                Danh sách theo dõi ({profiles.length})
              </h2>
              <button
                type="button"
                onClick={() => setShowAddForm((v) => !v)}
                className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-teal-700 transition"
              >
                <Plus className="h-3.5 w-3.5" />
                Thêm ĐD
              </button>
            </div>

            {showAddForm && (
              <div className="rounded-xl border border-teal-200 bg-teal-50/60 p-3 space-y-2.5">
                <label className="block text-xs font-medium text-slate-700">
                  Chọn điều dưỡng từ danh sách NurseFlow
                </label>
                <select
                  value={newStaffId}
                  onChange={(e) => setNewStaffId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                >
                  <option value="">-- Chọn nhân sự --</option>
                  {staffList.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} {s.email ? `(${s.email})` : "(chưa có email)"}
                    </option>
                  ))}
                </select>
                <select
                  value={newTrackGroup}
                  onChange={(e) => setNewTrackGroup(e.target.value as RoadmapTrackGroup)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                >
                  {Object.entries(TRACK_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddForm(false)}
                    className="rounded-lg px-2.5 py-1 text-xs text-slate-600 hover:bg-white"
                  >
                    Hủy
                  </button>
                  <button
                    type="button"
                    disabled={!newStaffId || savingProfile}
                    onClick={handleAddStaffProfile}
                    className="rounded-lg bg-teal-600 px-3 py-1 text-xs font-medium text-white hover:bg-teal-700 disabled:opacity-50"
                  >
                    Tạo hồ sơ
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-2">
              {profiles.map((p) => {
                const isActive = p.id === selectedProfile?.id;
                const sentCount = p.recentLogs.filter((l) => l.status === "sent").length;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => loadProfileIntoForm(p)}
                    className={`w-full text-left rounded-xl border p-3 transition ${
                      isActive
                        ? "border-teal-500 bg-teal-50/80 shadow-sm"
                        : "border-slate-200/80 bg-white/70 hover:border-teal-300"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-semibold text-sm text-slate-900 leading-snug">
                        {p.staffName}
                      </span>
                      <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-mono text-slate-600">
                        {sentCount} mail
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-teal-700 font-medium line-clamp-1">
                      {p.trackLabel}
                    </p>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500">
                      <span className="truncate font-mono">
                        {p.staffEmail || "Chưa nhập email"}
                      </span>
                      <span className="shrink-0">
                        KS: {p.surveyDigest.completedSurveysCount}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        {/* CỘT PHẢI: Chi tiết hồ sơ, AI phân tích, kiểm duyệt & gửi */}
        <section className="lg:col-span-8 space-y-5">
          {selectedProfile && (
            <>
              {/* 1. Hồ sơ lộ trình ẩn & ngữ cảnh khảo sát */}
              <div className="glass-card rounded-2xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 pb-3">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                      <UserCheck className="h-4 w-4 text-teal-600" />
                      Hồ sơ lộ trình ẩn: {selectedProfile.staffName}
                    </h2>
                    <p className="text-xs text-slate-500">
                      Thông tin ở khung này tuyệt đối không hiển thị cho điều dưỡng, chỉ làm ngữ cảnh
                      để AI Nội viện phân tích.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={savingProfile}
                    onClick={handleSaveProfile}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 transition"
                  >
                    {savingProfile ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Save className="h-3.5 w-3.5" />
                    )}
                    Lưu hồ sơ
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Email cá nhân của điều dưỡng
                    </label>
                    <input
                      type="email"
                      value={staffEmail}
                      onChange={(e) => setStaffEmail(e.target.value)}
                      placeholder="vd: ten@pnt.edu.vn"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Nhóm lộ trình
                    </label>
                    <select
                      value={trackGroup}
                      onChange={(e) => {
                        const val = e.target.value as RoadmapTrackGroup;
                        setTrackGroup(val);
                        setTrackLabel(TRACK_LABELS[val]);
                      }}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
                    >
                      {Object.entries(TRACK_LABELS).map(([k, label]) => (
                        <option key={k} value={k}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Mục tiêu lộ trình ẩn
                    </label>
                    <textarea
                      rows={3}
                      value={hiddenGoal}
                      onChange={(e) => setHiddenGoal(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Giai đoạn hiện tại &amp; Bước đệm kế tiếp
                    </label>
                    <input
                      type="text"
                      value={currentStage}
                      onChange={(e) => setCurrentStage(e.target.value)}
                      placeholder="Giai đoạn hiện tại..."
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 mb-2"
                    />
                    <textarea
                      rows={2}
                      value={nextStepHint}
                      onChange={(e) => setNextStepHint(e.target.value)}
                      placeholder="Bước đệm nhỏ muốn dẫn dắt khéo qua email..."
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Nội dung trả lời khảo sát / Email phản hồi mới nhất (dán vào đây)
                    </label>
                    <textarea
                      rows={3}
                      value={latestSurveyNotes}
                      onChange={(e) => setLatestSurveyNotes(e.target.value)}
                      placeholder="Dán nội dung điều dưỡng vừa Reply email khảo sát để AI phân tích tín hiệu..."
                      className="w-full rounded-xl border border-teal-300 bg-teal-50/30 px-3 py-2 text-xs text-slate-800"
                    />
                  </div>
                  <div className="space-y-2">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Tiến trình theo dõi thực tế của Chủ trì
                      </label>
                      <textarea
                        rows={2}
                        value={progressNotes}
                        onChange={(e) => setProgressNotes(e.target.value)}
                        placeholder="Ghi chú tiến trình, quan sát thực tế..."
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Từ khóa cấm riêng (phân tách bằng dấu phẩy)
                      </label>
                      <input
                        type="text"
                        value={forbiddenText}
                        onChange={(e) => setForbiddenText(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-mono text-slate-700"
                      />
                    </div>
                  </div>
                </div>

                {/* Tóm tắt tự động từ hệ thống khảo sát năng lực NurseFlow */}
                <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 text-xs text-slate-600">
                  <div className="font-semibold text-slate-700 mb-1">
                    Dữ liệu tự động từ Kho Khảo sát Năng lực NurseFlow:
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1">
                    <span>
                      Đã hoàn thành:{" "}
                      <strong className="font-mono text-slate-900">
                        {selectedProfile.surveyDigest.completedSurveysCount} đợt
                      </strong>
                    </span>
                    {selectedProfile.surveyDigest.latestWeekKey && (
                      <span>
                        Tuần gần nhất:{" "}
                        <strong className="font-mono text-slate-900">
                          {selectedProfile.surveyDigest.latestWeekKey}
                        </strong>
                      </span>
                    )}
                    {selectedProfile.surveyDigest.weakDomains.length > 0 && (
                      <span>
                        Mảng cần bồi dưỡng:{" "}
                        <strong className="text-teal-700">
                          {selectedProfile.surveyDigest.weakDomains.join(", ")}
                        </strong>
                      </span>
                    )}
                  </div>
                  {selectedProfile.surveyDigest.aiInsightManager && (
                    <p className="mt-1.5 text-slate-600 line-clamp-2">
                      Nhận định gần nhất: {selectedProfile.surveyDigest.aiInsightManager}
                    </p>
                  )}
                </div>
              </div>

              {/* 2. Cố vấn AI Nội viện & Cổng Kiểm duyệt Email */}
              <div className="glass-card rounded-2xl p-5 space-y-4 border-teal-200/80">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-teal-600" />
                      Cố Vấn AI Nội Viện &amp; Kiểm Duyệt Email
                    </h2>
                    <p className="text-xs text-slate-500">
                      100% chạy AI Local nội viện (Qwen3/Gemma4) — tuyệt đối không tự gửi khi chưa
                      bấm duyệt.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={emailMode}
                      onChange={(e) => setEmailMode(e.target.value as RoadmapEmailMode)}
                      className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800"
                    >
                      <option value="initial-survey">Email Khảo sát ban đầu</option>
                      <option value="followup-guidance">
                        Email Phản hồi định hướng sau khảo sát
                      </option>
                    </select>
                    <button
                      type="button"
                      disabled={analyzing}
                      onClick={handleAnalyzeWithAI}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50 transition"
                    >
                      {analyzing ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" />
                      )}
                      AI phân tích &amp; soạn nháp
                    </button>
                  </div>
                </div>

                <div>
                  <input
                    type="text"
                    value={customInstruction}
                    onChange={(e) => setCustomInstruction(e.target.value)}
                    placeholder="Chỉ dẫn thêm cho AI lần này (tùy chọn — vd: mời uống trà chiều thứ 5 lúc 15h30, giọng thật nhẹ nhàng...)"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
                  />
                </div>

                {/* Khối Nhận định Cố vấn AI (CHỈ CHỦ TRÌ THẤY) */}
                {advisorAnalysis && (
                  <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-4 space-y-2.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-indigo-900">
                        Góc nhìn Cố vấn AI (Chỉ Chủ trì đọc — Không gửi kèm email)
                      </span>
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 font-medium ${READINESS_BADGE[advisorAnalysis.readiness].className}`}
                        >
                          {READINESS_BADGE[advisorAnalysis.readiness].label}
                        </span>
                        <span className="font-mono text-[10px] text-indigo-700 bg-white/80 px-2 py-0.5 rounded-full border border-indigo-200">
                          {advisorAnalysis.generatedBy}
                        </span>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <p className="font-semibold text-indigo-900 mb-1">Tín hiệu đọc được:</p>
                        <ul className="list-disc pl-4 space-y-0.5 text-slate-700">
                          {advisorAnalysis.signalsDetected.map((s, i) => (
                            <li key={i}>{s}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <p className="font-semibold text-indigo-900 mb-1">Rủi ro tâm lý cần né:</p>
                        <ul className="list-disc pl-4 space-y-0.5 text-slate-700">
                          {advisorAnalysis.psychologicalRisks.map((r, i) => (
                            <li key={i}>{r}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                    <p className="text-slate-800">
                      <strong className="text-indigo-900">Khuyến nghị bước kế tiếp:</strong>{" "}
                      {advisorAnalysis.recommendedNextStep}
                    </p>
                  </div>
                )}

                {/* Trình Kiểm duyệt & Chỉnh sửa Email */}
                <div className="space-y-3 pt-1">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                      <Mail className="h-3.5 w-3.5 text-teal-600" />
                      Nội dung Email sẽ gửi (Chủ trì kiểm duyệt &amp; sửa trực tiếp)
                    </label>
                    {liveLeakWarnings.length > 0 ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 border border-rose-200 px-2.5 py-0.5 text-[11px] font-medium text-rose-800">
                        <ShieldAlert className="h-3.5 w-3.5" />
                        Leak Guard cảnh báo: {liveLeakWarnings.join(", ")}
                      </span>
                    ) : draftBody.trim() ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Leak Guard an toàn (0 từ khóa lộ ý đồ)
                      </span>
                    ) : null}
                  </div>

                  <input
                    type="text"
                    value={draftSubject}
                    onChange={(e) => setDraftSubject(e.target.value)}
                    placeholder="Tiêu đề email cá nhân hóa..."
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-900"
                  />

                  <textarea
                    rows={11}
                    value={draftBody}
                    onChange={(e) => setDraftBody(e.target.value)}
                    placeholder="Bấm 'AI phân tích & soạn nháp' ở trên hoặc tự soạn nội dung email tại đây..."
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-800"
                  />

                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl bg-slate-50 border border-slate-200 p-3">
                    <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={reviewedChecked}
                        onChange={(e) => setReviewedChecked(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                      />
                      <span>
                        Tôi đã kiểm duyệt kỹ nội dung, xác nhận không lộ kế hoạch và đồng ý gửi qua{" "}
                        <strong className="font-mono">{senderEmail}</strong> + xóa ngay khỏi Sent.
                      </span>
                    </label>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={sending || !draftSubject.trim() || !draftBody.trim()}
                        onClick={() => handleSendEmail(true)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-teal-300 bg-white px-3 py-2 text-xs font-medium text-teal-700 hover:bg-teal-50 disabled:opacity-50 transition"
                      >
                        {sending ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Mail className="h-3.5 w-3.5" />
                        )}
                        Gửi thử tới Chủ trì
                      </button>

                      <button
                        type="button"
                        disabled={
                          sending ||
                          !reviewedChecked ||
                          liveLeakWarnings.length > 0 ||
                          !draftSubject.trim() ||
                          !draftBody.trim()
                        }
                        onClick={() => handleSendEmail(false)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50 transition"
                      >
                        {sending ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Send className="h-3.5 w-3.5" />
                        )}
                        Duyệt, Gửi &amp; Xóa ngay Sent
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* 3. Nhật ký gửi & trạng thái xóa hộp thư */}
              <div className="glass-card rounded-2xl p-5 space-y-3">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Trash2 className="h-4 w-4 text-teal-600" />
                  Nhật ký gửi &amp; Xác nhận xóa khỏi hộp thư {senderEmail}
                </h3>
                {selectedProfile.recentLogs.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Chưa có bản nháp hay email nào được gửi cho hồ sơ này.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {selectedProfile.recentLogs.map((log) => (
                      <div
                        key={log.id}
                        className="rounded-xl border border-slate-200 bg-white/80 p-3 text-xs space-y-1"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900">{log.subject}</span>
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`rounded-full px-2 py-0.5 font-medium ${
                                log.status === "sent"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : log.status === "failed"
                                    ? "bg-rose-100 text-rose-800"
                                    : "bg-slate-100 text-slate-700"
                              }`}
                            >
                              {log.status === "sent"
                                ? "Đã gửi"
                                : log.status === "failed"
                                  ? "Lỗi gửi"
                                  : "Bản nháp"}
                            </span>
                            {log.status === "sent" && (
                              <span
                                className={`rounded-full px-2 py-0.5 font-medium ${
                                  log.sentDeletedFromMailbox
                                    ? "bg-teal-100 text-teal-800"
                                    : "bg-amber-100 text-amber-900"
                                }`}
                              >
                                {log.sentDeletedFromMailbox
                                  ? "Đã xóa sạch Sent/Trash"
                                  : "Cần kiểm tra Sent"}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 text-[11px] text-slate-500 font-mono">
                          <span>Tới: {log.staffEmail || "—"}</span>
                          <span>
                            {log.sentAt
                              ? new Date(log.sentAt).toLocaleString("vi-VN")
                              : new Date(log.createdAt).toLocaleString("vi-VN")}
                          </span>
                        </div>
                        {log.mailboxPurgeNote && (
                          <p className="text-[11px] text-slate-600">{log.mailboxPurgeNote}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
