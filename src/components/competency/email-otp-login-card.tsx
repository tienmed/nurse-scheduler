"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";

/**
 * [QWEN3] Form đăng nhập bằng Email tham gia Dự án Phát triển + mã OTP 6 số.
 * Dành cho điều dưỡng ngoài PK (không cần tài khoản Google) và nhân sự nội bộ muốn vào nhanh.
 * Xác thực xong cấp phiên HttpOnly 7 ngày trên thiết bị.
 */
export function EmailOtpLoginCard() {
  const router = useRouter();
  const [step, setStep] = useState<"email" | "otp">("email");
  const [email, setEmail] = useState("");
  const [staffName, setStaffName] = useState("");
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [cooldownSec, setCooldownSec] = useState(0);

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const timer = setInterval(() => {
      setCooldownSec((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownSec]);

  async function handleRequestOtp(e?: React.FormEvent) {
    if (e) e.preventDefault();
    const cleanedEmail = email.trim().toLowerCase();
    if (!cleanedEmail) {
      setError("Vui lòng nhập địa chỉ email tham gia dự án của bạn.");
      return;
    }

    setLoading(true);
    setError(null);
    setInfoMessage(null);

    try {
      const res = await fetch("/api/competency/otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleanedEmail }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        if (typeof json.waitSeconds === "number" && json.waitSeconds > 0) {
          setCooldownSec(json.waitSeconds);
        }
        setError(json.error || "Không thể gửi mã OTP. Vui lòng thử lại.");
        return;
      }

      setEmail(json.email || cleanedEmail);
      setStaffName(json.staffName || "");
      setStep("otp");
      setOtp("");
      setCooldownSec(60);
      setInfoMessage(
        json.message ||
          "Đã gửi mã xác thực 6 số về hộp thư của bạn. Vui lòng kiểm tra cả thư mục Spam/Quảng cáo nếu chưa thấy.",
      );
    } catch {
      setError("Không thể kết nối máy chủ. Vui lòng kiểm tra mạng và thử lại.");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    const cleanedOtp = otp.replace(/\D/g, "").slice(0, 6);
    if (cleanedOtp.length !== 6) {
      setError("Vui lòng nhập đủ 6 chữ số mã OTP đã gửi qua email.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/competency/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase(), otp: cleanedOtp }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error || "Mã OTP không đúng hoặc đã hết hạn.");
        return;
      }

      setInfoMessage(json.message || "Xác thực thành công! Đang mở trang cá nhân...");
      router.refresh();
      window.location.href = "/phat-trien";
    } catch {
      setError("Lỗi kết nối khi xác thực mã OTP. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4 text-left">
      <div className="rounded-2xl bg-teal-50/70 border border-teal-100 p-3.5 text-xs text-teal-900 leading-relaxed">
        <div className="font-semibold flex items-center gap-1.5 text-teal-800 mb-1">
          <ShieldCheck className="h-4 w-4 text-teal-600 shrink-0" />
          Đăng nhập bằng Email &amp; mã OTP (không cần tài khoản Google)
        </div>
        <p className="text-teal-800/90">
          Nhập email có trong danh sách tham gia dự án do Chủ dự án thiết lập để nhận mã OTP 6 số,
          xem <strong>Lộ trình cá nhân</strong>, <strong>Đánh giá cá nhân</strong> và{" "}
          <strong>Biểu đồ Radar</strong> của riêng bạn (giữ phiên 7 ngày).
        </p>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
          {error}
        </div>
      )}

      {infoMessage && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800 flex items-start gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
          <span>{infoMessage}</span>
        </div>
      )}

      {step === "email" ? (
        <form onSubmit={handleRequestOtp} className="space-y-3">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-700">Email tham gia dự án</span>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="vd: tenban@email.com"
                className="w-full rounded-2xl border border-slate-200 bg-white pl-10 pr-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </div>
          </label>
          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-teal-600 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-teal-600/20 hover:bg-teal-700 disabled:opacity-60 transition"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Đang kiểm tra &amp; gửi mã OTP...
              </>
            ) : (
              <>
                <KeyRound className="h-4 w-4" />
                Nhận mã OTP qua Email
              </>
            )}
          </button>
        </form>
      ) : (
        <form onSubmit={handleVerifyOtp} className="space-y-3">
          <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2 text-xs">
            <div className="min-w-0">
              <div className="font-semibold text-slate-800 truncate">{staffName || email}</div>
              <div className="text-slate-500 truncate">{email}</div>
            </div>
            <button
              type="button"
              onClick={() => {
                setStep("email");
                setError(null);
                setInfoMessage(null);
              }}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-teal-700 hover:bg-teal-50 shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Đổi email
            </button>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-700">Nhập mã OTP 6 chữ số</span>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              required
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="000000"
              className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-center text-2xl font-bold tracking-[0.35em] text-slate-900 font-mono placeholder:text-slate-300 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
            />
          </label>

          <button
            type="submit"
            disabled={loading || otp.length !== 6}
            className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-teal-600 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-teal-600/20 hover:bg-teal-700 disabled:opacity-60 transition"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Đang xác thực...
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4" />
                Xác nhận &amp; Vào trang cá nhân
              </>
            )}
          </button>

          <div className="flex items-center justify-between pt-1 text-xs text-slate-500">
            <span>Mã có hiệu lực trong 10 phút</span>
            <button
              type="button"
              disabled={loading || cooldownSec > 0}
              onClick={() => handleRequestOtp()}
              className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:text-teal-800 disabled:text-slate-400"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {cooldownSec > 0 ? `Gửi lại sau ${cooldownSec}s` : "Gửi lại mã mới"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

/**
 * [QWEN3] Nút đăng xuất phiên Email OTP 7 ngày gọn gàng trên header /phat-trien.
 */
export function CompetencyOtpLogoutButton() {
  const [busy, setBusy] = useState(false);

  async function handleLogout() {
    setBusy(true);
    try {
      await fetch("/api/competency/otp/logout", { method: "POST" });
    } finally {
      window.location.href = "/phat-trien";
    }
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={busy}
      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-60 transition"
    >
      {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <LogOut className="h-3.5 w-3.5" />}
      Đăng xuất
    </button>
  );
}
