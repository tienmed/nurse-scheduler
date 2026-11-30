import { NextResponse } from "next/server";
import { recordMagazineFeedback } from "@/lib/magazine-feedback";
import type { MagazineFeedback, FeedbackType } from "@/lib/magazine-types";

function escapeHtml(str: string): string {
  return (str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const issueId = searchParams.get("issueId") || "issue-01-2026";
    const issueNumber = Number(searchParams.get("issueNum") || 1);
    const articleId = searchParams.get("articleId") || "art-01";
    const articleTitle = searchParams.get("title") || "Bài viết chuyên ngành điều dưỡng";
    const rating = Math.min(5, Math.max(1, Number(searchParams.get("rating") || 5)));
    const feedbackType = (searchParams.get("type") as FeedbackType) || "helpful";
    const staffEmail = searchParams.get("email") || "";

    const feedbackId = `fb-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const timestamp = new Date().toISOString();

    const feedback: MagazineFeedback = {
      id: feedbackId,
      timestamp,
      issueId,
      issueNumber,
      articleId,
      articleTitle,
      rating,
      feedbackType,
      staffEmail: staffEmail || undefined,
    };

    // Ghi nhận ngay vào hệ thống và Google Sheets
    await recordMagazineFeedback(feedback);

    // Nhãn cảm nhận thân thiện
    const typeLabels: Record<FeedbackType, string> = {
      helpful: "👍 Rất hữu ích & giá trị",
      applied: "💡 Đã áp dụng vào thực tế lâm sàng",
      needs_more: "📝 Đề xuất bổ sung thêm nội dung",
      quick_star: "⭐ Đánh giá thang điểm sao",
    };
    const feedbackLabel = typeLabels[feedbackType] || "Đã ghi nhận đánh giá";

    const starsHtml = "★".repeat(rating) + "☆".repeat(5 - rating);

    // Trả về trang HTML phản hồi tối ưu hoàn hảo cho Mobile
    const htmlResponse = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Cảm ơn bạn đã đánh giá - NurseFlow</title>
  <style>
    body {
      margin: 0;
      padding: 16px;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      background-color: #f0fdfa;
      color: #0f172a;
      display: flex;
      justify-content: center;
      align-items: center;
      min-height: 100vh;
      box-sizing: border-box;
    }
    .card {
      background: #ffffff;
      max-width: 460px;
      width: 100%;
      border-radius: 16px;
      padding: 28px 24px;
      box-shadow: 0 10px 25px -5px rgba(13, 148, 136, 0.15), 0 8px 10px -6px rgba(13, 148, 136, 0.1);
      border: 1px solid #ccfbf1;
      text-align: center;
    }
    .badge {
      display: inline-block;
      background: #ccfbf1;
      color: #0f766e;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      padding: 4px 12px;
      border-radius: 20px;
      margin-bottom: 12px;
    }
    .icon-circle {
      width: 56px;
      height: 56px;
      border-radius: 50%;
      background: #f0fdf4;
      border: 2px solid #86efac;
      color: #16a34a;
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto 16px;
      font-size: 26px;
    }
    h1 {
      font-size: 20px;
      font-weight: 800;
      color: #0f766e;
      margin: 0 0 8px;
    }
    p {
      font-size: 14px;
      line-height: 1.55;
      color: #334155;
      margin: 0 0 16px;
    }
    .article-box {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 12px 14px;
      margin-bottom: 20px;
      text-align: left;
    }
    .article-title {
      font-size: 13px;
      font-weight: 700;
      color: #1e293b;
      margin-bottom: 6px;
    }
    .stars {
      color: #f59e0b;
      font-size: 20px;
      letter-spacing: 2px;
    }
    .type-tag {
      display: inline-block;
      margin-top: 4px;
      font-size: 12px;
      font-weight: 600;
      color: #0d9488;
    }
    textarea {
      width: 100%;
      box-sizing: border-box;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 10px;
      font-size: 13px;
      font-family: inherit;
      resize: vertical;
      margin-bottom: 12px;
      outline: none;
    }
    textarea:focus {
      border-color: #0d9488;
      box-shadow: 0 0 0 2px rgba(13, 148, 136, 0.2);
    }
    .btn {
      display: inline-block;
      width: 100%;
      box-sizing: border-box;
      background: #0d9488;
      color: #ffffff;
      border: none;
      padding: 12px 20px;
      border-radius: 8px;
      font-size: 14px;
      font-weight: 700;
      cursor: pointer;
      text-decoration: none;
      transition: background 0.2s;
    }
    .btn:hover {
      background: #0f766e;
    }
    .footer-note {
      font-size: 11px;
      color: #64748b;
      margin-top: 18px;
    }
  </style>
</head>
<body>
  <div class="card">
    <div class="icon-circle">✓</div>
    <div class="badge">NurseFlow Nursing Feedback</div>
    <h1>Ghi Nhận Đánh Giá Thành Công!</h1>
    <p>Cảm ơn đồng nghiệp đã dành thời gian phản hồi. Ý kiến của bạn đã được tự động lưu trữ trên hệ thống để nâng cao chất lượng các số bản tin tiếp theo.</p>

    <div class="article-box">
      <div style="font-size: 11px; color: #64748b; font-weight: 600; margin-bottom: 2px;">BÀI VIẾT BẠN VỪA ĐÁNH GIÁ:</div>
      <div class="article-title">${escapeHtml(articleTitle)}</div>
      <div style="display: flex; align-items: center; justify-content: space-between; margin-top: 8px;">
        <div class="stars">${starsHtml}</div>
        <div class="type-tag">${escapeHtml(feedbackLabel)}</div>
      </div>
    </div>

    <!-- Form gửi thêm góp ý chi tiết -->
    <form id="commentForm" action="/api/magazine/feedback" method="POST" style="text-align: left;">
      <input type="hidden" name="feedbackId" value="${feedbackId}">
      <label style="display: block; font-size: 12px; font-weight: 600; color: #334155; margin-bottom: 4px;">
        Góp ý thêm cho Ban Biên tập (Tùy chọn):
      </label>
      <textarea name="comment" rows="3" placeholder="Chia sẻ thêm kinh nghiệm thực tế của bạn hoặc đề xuất vấn đề cần giải đáp..."></textarea>
      
      <label style="display: block; font-size: 12px; font-weight: 600; color: #334155; margin-bottom: 4px;">
        Họ tên hoặc Email của bạn (Tùy chọn):
      </label>
      <input type="text" name="staffName" value="${escapeHtml(staffEmail)}" placeholder="Để lại tên nếu muốn nhận giải đáp trực tiếp" style="width: 100%; box-sizing: border-box; border: 1px solid #cbd5e1; border-radius: 8px; padding: 8px 10px; font-size: 13px; margin-bottom: 12px; outline: none;">

      <button type="submit" class="btn">Gửi Ý Kiến Đóng Góp</button>
    </form>

    <div id="thankYouMsg" style="display: none; padding: 12px; background: #ecfdf5; border-radius: 8px; color: #065f46; font-size: 13px; font-weight: 600; margin-top: 12px;">
      ✓ Đã gửi đóng góp ý kiến thành công! Cảm ơn bạn.
    </div>

    <script>
      const form = document.getElementById('commentForm');
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const formData = new FormData(form);
        const data = {
          feedbackId: formData.get('feedbackId'),
          comment: formData.get('comment'),
          staffName: formData.get('staffName'),
        };
        try {
          const res = await fetch('/api/magazine/feedback', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
          });
          if (res.ok) {
            form.style.display = 'none';
            document.getElementById('thankYouMsg').style.display = 'block';
          }
        } catch (err) {
          alert('Có lỗi xảy ra, vui lòng thử lại.');
        }
      });
    </script>

    <div class="footer-note">
      Dữ liệu được lưu trữ trực tiếp trên Google Sheet báo cáo nội bộ NurseFlow.<br>
      Bạn có thể đóng tab này an toàn.
    </div>
  </div>
</body>
</html>`;

    return new NextResponse(htmlResponse, {
      status: 200,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  } catch (error: any) {
    console.error("❌ [API Magazine Feedback GET]", error);
    return NextResponse.json({ success: false, error: error?.message || "Lỗi xử lý phản hồi" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { feedbackId, comment, staffName } = body;

    if (!feedbackId) {
      return NextResponse.json({ success: false, error: "Thiếu feedbackId" }, { status: 400 });
    }

    const feedbacks = (await import("@/lib/magazine-feedback")).getLocalFeedbacks();
    const target = feedbacks.find((f) => f.id === feedbackId);

    if (target) {
      target.comment = comment || target.comment;
      if (staffName) target.staffName = staffName;
      await (await import("@/lib/magazine-feedback")).recordMagazineFeedback(target);
    }

    return NextResponse.json({ success: true, message: "Đã cập nhật góp ý thành công" });
  } catch (error: any) {
    console.error("❌ [API Magazine Feedback POST]", error);
    return NextResponse.json({ success: false, error: error?.message || "Lỗi máy chủ" }, { status: 500 });
  }
}
