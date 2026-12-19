"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Loader2,
  MessageCircleHeart,
  Send,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import type {
  MentorChatTargetId,
  SixExpertMentorGuidance,
} from "@/lib/competency-mentor-guidance";

interface StoredMentorMessage {
  id: string;
  role: "user" | "mentor";
  content: string;
  mentorId: MentorChatTargetId;
  mentorName?: string;
  mentorRole?: string;
  source?: "ai" | "fallback";
  timestamp: string;
}

interface PersonalMentorPanelProps {
  guidance: SixExpertMentorGuidance;
  staffId: string;
  weekKey: string;
  accessToken?: string;
  isOwnerPreview?: boolean;
}

const QUICK_PROMPTS = [
  "Làm sao rèn phản xạ tốt hơn ở vị trí hiện tại?",
  "Em muốn học EBP mỗi tuần 15 phút thì bắt đầu từ đâu?",
  "Em cần chuẩn bị gì để sau này hỗ trợ thêm vị trí khác?",
];

const AXIS_BADGE_STYLES: Record<string, string> = {
  hoat_dong: "bg-teal-50 text-teal-700 border-teal-200",
  chuyen_mon: "bg-sky-50 text-sky-700 border-sky-200",
  tu_duy: "bg-indigo-50 text-indigo-700 border-indigo-200",
  an_toan: "bg-emerald-50 text-emerald-700 border-emerald-200",
  giao_tiep: "bg-rose-50 text-rose-700 border-rose-200",
  lo_trinh: "bg-amber-50 text-amber-800 border-amber-200",
};

export function PersonalMentorPanel({
  guidance,
  staffId,
  weekKey,
  accessToken,
  isOwnerPreview = false,
}: PersonalMentorPanelProps) {
  const [expanded, setExpanded] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [selectedMentorId, setSelectedMentorId] = useState<MentorChatTargetId>("all");
  const [messages, setMessages] = useState<StoredMentorMessage[]>([]);
  const [inputText, setInputText] = useState("");
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const storageKey = useMemo(
    () => `nurseflow_mentor_chat_${staffId}`,
    [staffId],
  );

  useEffect(() => {
    if (isOwnerPreview) return;
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw) as StoredMentorMessage[];
      if (Array.isArray(parsed)) {
        setMessages(parsed.slice(-24));
      }
    } catch {
      // Bỏ qua lỗi đọc localStorage
    }
  }, [storageKey, isOwnerPreview]);

  useEffect(() => {
    if (isOwnerPreview) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(messages.slice(-24)));
    } catch {
      // Bỏ qua lỗi ghi localStorage
    }
  }, [messages, storageKey, isOwnerPreview]);

  const selectedMentorLabel = useMemo(() => {
    if (selectedMentorId === "all") return "Cả 6 Mentor Đồng hành";
    const found = guidance.mentors.find((m) => m.mentorId === selectedMentorId);
    return found ? `${found.mentorName} (${found.mentorRole})` : "Cả 6 Mentor Đồng hành";
  }, [selectedMentorId, guidance.mentors]);

  const handleOpenChatFor = (mentorId: MentorChatTargetId) => {
    setSelectedMentorId(mentorId);
    setChatOpen(true);
    setChatError(null);
  };

  const handleClearHistory = () => {
    setMessages([]);
    setChatError(null);
    if (!isOwnerPreview) {
      try {
        window.localStorage.removeItem(storageKey);
      } catch {
        // Ignore
      }
    }
  };

  const handleSendMessage = async (overrideText?: string) => {
    const trimmed = (overrideText ?? inputText).trim();
    if (!trimmed || sending) return;

    const userMsg: StoredMentorMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: trimmed,
      mentorId: selectedMentorId,
      timestamp: new Date().toISOString(),
    };

    const nextHistory = [...messages, userMsg].slice(-24);
    setMessages(nextHistory);
    setInputText("");
    setChatError(null);
    setSending(true);

    try {
      const res = await fetch("/api/competency/mentor-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mentorId: selectedMentorId,
          message: trimmed,
          history: nextHistory.slice(-6).map((m) => ({
            role: m.role,
            content: m.content,
          })),
          token: accessToken,
          weekKey,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok || !data?.reply) {
        throw new Error(data?.error || "Không thể nhận phản hồi từ Mentor lúc này.");
      }

      const mentorMsg: StoredMentorMessage = {
        id: `m-${Date.now()}`,
        role: "mentor",
        content: data.reply,
        mentorId: data.mentorId || selectedMentorId,
        mentorName: data.mentorName,
        mentorRole: data.mentorRole,
        source: data.source,
        timestamp: data.timestamp || new Date().toISOString(),
      };
      setMessages((prev) => [...prev, mentorMsg].slice(-24));
    } catch (err) {
      setChatError(
        err instanceof Error
          ? err.message
          : "Không thể kết nối tới Mentor lúc này. Bạn thử lại sau nhé.",
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="rounded-2xl border border-teal-200/80 bg-gradient-to-br from-teal-50/70 via-white to-emerald-50/40 p-4 space-y-3.5">
      {/* Header thu gọn/mở rộng */}
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="space-y-1 min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-teal-600 px-2.5 py-0.5 text-[11px] font-semibold text-white">
              <Users className="h-3 w-3" />6 Mentor Đồng hành
            </span>
            <span className="inline-flex items-center rounded-full bg-white/90 border border-teal-200 px-2 py-0.5 text-[10px] font-medium text-teal-800">
              {guidance.mode === "panel_enriched"
                ? `Cập nhật từ ${guidance.panelRespondedCount}/6 chuyên gia`
                : "Định hướng sớm cá nhân hóa"}
            </span>
          </div>
          <h4 className="text-sm font-bold text-slate-900 leading-snug">
            Góc nhìn Đồng hành từ 6 Chuyên gia (Mentor Lộ trình Cá nhân)
          </h4>
          <p className="text-xs leading-relaxed text-slate-600">{guidance.introNote}</p>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex items-center gap-1 rounded-xl border border-teal-200 bg-white px-3 py-1.5 text-xs font-semibold text-teal-700 hover:bg-teal-50 transition shrink-0"
        >
          {expanded ? (
            <>
              Thu gọn
              <ChevronUp className="h-3.5 w-3.5" />
            </>
          ) : (
            <>
              Xem 6 góp ý Mentor
              <ChevronDown className="h-3.5 w-3.5" />
            </>
          )}
        </button>
      </div>

      {/* Danh sách 6 Mentor (mở rộng khi người dùng bấm) */}
      {expanded && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
          {guidance.mentors.map((mentor) => (
            <div
              key={mentor.expertId}
              className="rounded-2xl border border-slate-200/80 bg-white/95 p-3.5 space-y-2 shadow-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-0.5 min-w-0">
                  <p className="text-xs font-bold text-slate-900 leading-snug">
                    {mentor.mentorName}
                  </p>
                  <span
                    className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                      AXIS_BADGE_STYLES[mentor.focusAxis] ||
                      "bg-teal-50 text-teal-700 border-teal-200"
                    }`}
                  >
                    {mentor.mentorRole}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleOpenChatFor(mentor.mentorId)}
                  className="shrink-0 rounded-lg border border-teal-200 bg-teal-50/70 px-2 py-1 text-[10px] font-semibold text-teal-700 hover:bg-teal-100 transition"
                >
                  Hỏi Mentor
                </button>
              </div>

              <div className="space-y-1">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  Điểm đang làm chắc tay
                </p>
                <p className="text-xs leading-relaxed text-slate-700">{mentor.observation}</p>
              </div>

              {mentor.selfReflection && (
                <div className="rounded-xl bg-amber-50/70 border border-amber-200/70 px-2.5 py-2 text-[11px] leading-relaxed text-amber-950">
                  <span className="font-semibold text-amber-900">Điểm nên soi lại: </span>
                  {mentor.selfReflection}
                </div>
              )}

              <div className="rounded-xl bg-teal-50/60 border border-teal-100/80 px-2.5 py-2 text-[11px] leading-relaxed text-teal-950">
                <span className="font-semibold text-teal-800">Thử ngay tuần này: </span>
                {mentor.nextStep}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Nút mở Kênh Trao đổi Cá nhân với Mentor */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-teal-100">
        <span className="text-[11px] text-slate-500">
          Kênh trao đổi riêng tư hỗ trợ phát triển bản thân — không tính điểm đánh giá.
        </span>
        <button
          type="button"
          onClick={() => setChatOpen((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-teal-700 transition"
        >
          <MessageCircleHeart className="h-3.5 w-3.5" />
          {chatOpen ? "Đóng kênh trao đổi" : "Trao đổi với Mentor"}
        </button>
      </div>

      {/* Khung Chat Cá nhân nhỏ gọn (mobile-first) */}
      {chatOpen && (
        <div className="rounded-2xl border border-teal-200 bg-white p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-teal-800">
              <Sparkles className="h-3.5 w-3.5 text-teal-600" />
              Đang trao đổi cùng: {selectedMentorLabel}
            </div>
            {messages.length > 0 && (
              <button
                type="button"
                onClick={handleClearHistory}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-700 transition"
              >
                <Trash2 className="h-3 w-3" />
                Xóa lịch sử
              </button>
            )}
          </div>

          {/* Chọn Mentor */}
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedMentorId("all")}
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                selectedMentorId === "all"
                  ? "bg-teal-600 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-teal-50 hover:text-teal-700"
              }`}
            >
              Cả 6 Mentor
            </button>
            {guidance.mentors.map((m) => (
              <button
                key={m.mentorId}
                type="button"
                onClick={() => setSelectedMentorId(m.mentorId)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                  selectedMentorId === m.mentorId
                    ? "bg-teal-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-teal-50 hover:text-teal-700"
                }`}
              >
                {m.mentorName}
              </button>
            ))}
          </div>

          {/* Câu hỏi gợi ý 1-chạm */}
          <div className="space-y-1.5">
            <p className="text-[11px] font-medium text-slate-500">Gợi ý hỏi nhanh 1 chạm:</p>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={sending}
                  onClick={() => handleSendMessage(prompt)}
                  className="text-left rounded-xl border border-teal-200/80 bg-teal-50/50 px-2.5 py-1.5 text-[11px] font-medium text-teal-800 hover:bg-teal-100/70 disabled:opacity-50 transition"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>

          {/* Lịch sử tin nhắn */}
          {messages.length > 0 && (
            <div className="max-h-64 overflow-y-auto space-y-2 rounded-xl bg-slate-50/80 p-2.5 border border-slate-100">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.role === "user" ? "items-end" : "items-start"
                  }`}
                >
                  {msg.role === "mentor" && msg.mentorName && (
                    <span className="text-[10px] font-semibold text-teal-700 mb-0.5 px-1">
                      {msg.mentorName}
                    </span>
                  )}
                  <div
                    className={`max-w-[88%] rounded-2xl px-3 py-2 text-xs leading-relaxed whitespace-pre-line ${
                      msg.role === "user"
                        ? "bg-teal-600 text-white rounded-br-sm"
                        : "bg-white border border-slate-200/80 text-slate-700 rounded-bl-sm"
                    }`}
                  >
                    {msg.content}
                  </div>
                </div>
              ))}
              {sending && (
                <div className="flex items-center gap-1.5 text-[11px] text-teal-700 px-1">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Mentor đang suy nghĩ câu trả lời dành cho bạn...
                </div>
              )}
            </div>
          )}

          {chatError && (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {chatError}
            </p>
          )}

          {/* Ô nhập tin nhắn */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              disabled={sending}
              maxLength={1000}
              placeholder="Chia sẻ điều bạn muốn rèn thêm hoặc đặt câu hỏi cho Mentor..."
              className="flex-1 min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:border-teal-500 focus:outline-none disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={sending || !inputText.trim()}
              className="inline-flex items-center justify-center gap-1 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50 transition shrink-0"
            >
              {sending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              Gửi
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
