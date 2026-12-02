"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Lock, Mail, ShieldCheck, AlertCircle, PauseCircle } from "lucide-react";

interface ConsentData {
  email: string;
  unit: string;
  positionLabel: string;
  status: "invited" | "confirmed" | "withdrawn";
  confirmedAt: string;
  withdrawnAt: string;
}

function formatIsoVn(iso: string): string {
  if (!iso) return "";
  try {
    return new Intl.DateTimeFormat("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export default function ConsentVerifyClient() {
  const searchParams = useSearchParams();
  const token = (searchParams.get("token") ?? "").trim();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [data, setData] = useState<ConsentData | null>(null);
  const [positionLabel, setPositionLabel] = useState("");
  const [accepted, setAccepted] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!token) {
        setError("Đường dẫn xác thực không có mã định danh. Vui lòng mở trực tiếp từ nút trong email mời.");
        setLoading(false);
        return;
      }

      try {
        const res = await fetch(`/api/project-consent/verify?token=${encodeURIComponent(token)}`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (cancelled) return;

        if (!res.ok || !json.success) {
          setError(json.error || "Mã xác thực không hợp lệ hoặc chưa được cấp phát.");
        } else {
          setData(json.data);
          setPositionLabel(json.data.positionLabel || "");
          setAccepted(json.data.status === "confirmed");
        }
      } catch {
        if (!cancelled) {
          setError("Không thể kết nối máy chủ xác thực. Vui lòng thử lại sau ít phút.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [token]);

  async function handleSubmit(action: "confirm" | "withdraw") {
    if (!token) return;
    if (action === "confirm" && !accepted) {
      setError("Vui lòng tick vào ô xác nhận tự nguyện tham gia trước khi tiếp tục.");
      return;
    }

    setSubmitting(true);
    setError(null);
    setFeedback(null);

    try {
      const res = await fetch("/api/project-consent/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          action,
          accepted: action === "confirm" ? accepted : false,
          positionLabel: positionLabel.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || "Không thể lưu xác nhận lúc này.");
      } else {
        setData(json.data);
        setPositionLabel(json.data.positionLabel || "");
        setAccepted(json.data.status === "confirmed");
        setFeedback(json.message || "Đã cập nhật trạng thái thành công.");
      }
    } catch {
      setError("Lỗi kết nối khi lưu xác nhận. Vui lòng thử lại.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-gradient-to-b from-teal-50/70 via-slate-50 to-white px-4 py-6 sm:py-10">
      <div className="mx-auto w-full max-w-lg">
        {/* Header thương hiệu */}
        <div className="mb-5 rounded-2xl bg-teal-600 px-5 py-5 text-white shadow-sm">
          <p className="text-xs font-semibold tracking-wide text-teal-100 uppercase">
            Phòng khám Đa khoa Trường ĐHYK Phạm Ngọc Thạch
          </p>
          <h1 className="mt-1.5 text-lg font-bold leading-snug sm:text-xl">
            Xác thực tự nguyện tham gia Dự án phát triển năng lực nghề nghiệp Điều dưỡng
          </h1>
          <p className="mt-1.5 text-xs text-teal-100">
            Phòng Kế hoạch Nghiệp vụ – Đào tạo – Điều dưỡng • Triển khai năm 2027
          </p>
        </div>

        {/* Nội dung chính */}
        <div className="glass-card rounded-2xl border border-slate-200/80 bg-white/95 p-5 shadow-sm sm:p-6">
          {loading ? (
            <div className="py-10 text-center text-sm text-slate-600">
              Đang kiểm tra mã xác thực định danh...
            </div>
          ) : error && !data ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                <div>
                  <p className="font-semibold">Không thể xác thực đường dẫn</p>
                  <p className="mt-1 leading-relaxed">{error}</p>
                </div>
              </div>
              <p className="text-xs leading-relaxed text-slate-500">
                Mọi thắc mắc vui lòng liên hệ <strong>BS.CKII. Trịnh Trung Tiến</strong> qua email{" "}
                <a href="mailto:bstien@pnt.edu.vn" className="font-medium text-teal-700 underline">
                  bstien@pnt.edu.vn
                </a>
                .
              </p>
            </div>
          ) : data ? (
            <div className="space-y-5">
              {/* Trạng thái hiện tại */}
              {data.status === "confirmed" && (
                <div className="flex items-start gap-3 rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-900">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-teal-600" />
                  <div>
                    <p className="font-semibold">Đã xác nhận tự nguyện tham gia</p>
                    {data.confirmedAt && (
                      <p className="mt-0.5 text-xs text-teal-800">
                        Thời điểm ghi nhận: {formatIsoVn(data.confirmedAt)}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {data.status === "withdrawn" && (
                <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-100 p-4 text-sm text-slate-800">
                  <PauseCircle className="mt-0.5 h-5 w-5 shrink-0 text-slate-600" />
                  <div>
                    <p className="font-semibold">Đang ở trạng thái tạm ngưng / rút khỏi dự án</p>
                    <p className="mt-0.5 text-xs text-slate-600">
                      Quý Anh/Chị có thể tick xác nhận lại bên dưới bất cứ khi nào muốn tham gia trở lại.
                    </p>
                  </div>
                </div>
              )}

              {feedback && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
                  {feedback}
                </div>
              )}

              {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                  {error}
                </div>
              )}

              {/* Thông tin công việc tối thiểu */}
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-teal-700 uppercase">
                  <ShieldCheck className="h-4 w-4" />
                  Thông tin công việc tối thiểu (không thu thập đời tư)
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-500">Email công vụ định danh</label>
                  <div className="mt-1 flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-800">
                    <Mail className="h-4 w-4 shrink-0 text-teal-600" />
                    <span className="truncate">{data.email}</span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-500">Đơn vị công tác</label>
                  <div className="mt-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700">
                    {data.unit || "Trường ĐHYK Phạm Ngọc Thạch"}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="position-label"
                    className="block text-xs font-medium text-slate-600"
                  >
                    Vị trí công tác hiện tại (có thể cập nhật nếu cần)
                  </label>
                  <input
                    id="position-label"
                    type="text"
                    value={positionLabel}
                    onChange={(e) => setPositionLabel(e.target.value)}
                    placeholder="VD: Điều dưỡng phòng khám chuyên khoa / Bộ môn..."
                    maxLength={120}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-200"
                  />
                </div>
              </div>

              {/* Cam kết bảo mật ngắn gọn */}
              <div className="rounded-xl border-l-4 border-teal-600 bg-teal-50/60 px-4 py-3 text-xs leading-relaxed text-slate-700">
                <p className="flex items-center gap-1.5 font-semibold text-teal-900">
                  <Lock className="h-3.5 w-3.5" />
                  Cam kết bảo mật và tự nguyện
                </p>
                <p className="mt-1">
                  Tất cả tương tác năm 2027 thực hiện <strong>100% qua email (01 email/tuần, không hội họp)</strong>. Dữ liệu phát triển nghề nghiệp được bảo mật tuyệt đối, không chia sẻ sang khoa/phòng khác và không dùng cho đánh giá thi đua.
                </p>
              </div>

              {/* Ô tick xác nhận tự nguyện */}
              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 transition hover:border-teal-400">
                <input
                  type="checkbox"
                  checked={accepted}
                  onChange={(e) => setAccepted(e.target.checked)}
                  className="mt-0.5 h-5 w-5 shrink-0 accent-teal-600"
                />
                <span className="text-sm leading-relaxed text-slate-800">
                  Tôi đã đọc rõ các nguyên tắc bảo mật và <strong>hoàn toàn tự nguyện xác nhận tham gia</strong> với vai trò nhân tố tích cực trong Dự án phát triển năng lực nghề nghiệp Điều dưỡng năm 2027.
                </span>
              </label>

              {/* Nút hành động */}
              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  disabled={submitting || !accepted}
                  onClick={() => handleSubmit("confirm")}
                  className="w-full rounded-xl bg-teal-600 px-5 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submitting
                    ? "Đang lưu xác nhận..."
                    : data.status === "confirmed"
                      ? "Cập nhật thông tin xác nhận"
                      : "Xác nhận tự nguyện tham gia"}
                </button>

                {data.status === "confirmed" && (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleSubmit("withdraw")}
                    className="w-full rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
                  >
                    Tạm ngưng / Rút khỏi dự án
                  </button>
                )}
              </div>

              {/* Lưu ý không chia sẻ link */}
              <p className="border-t border-slate-100 pt-3 text-center text-xs leading-relaxed text-slate-500">
                Đường dẫn này gắn định danh riêng với email của Quý Anh/Chị, vui lòng không chia sẻ cho người khác. Nếu có đồng nghiệp thuộc Trường muốn tham gia, xin gửi email cho{" "}
                <strong>BS.CKII. Trịnh Trung Tiến</strong> (
                <a href="mailto:bstien@pnt.edu.vn" className="text-teal-700 underline">
                  bstien@pnt.edu.vn
                </a>
                ).
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </main>
  );
}
