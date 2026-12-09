import type {
  MagazineIssue,
  MagazineArticle,
  Citation,
  CommunicationScript,
  MagazineSection,
} from "./magazine-types";
import { annotateAcronymsHtml } from "./acronym-glossary";

function escapeHtml(str: string): string {
  return (str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export function isPublicReferenceUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    if (
      !host ||
      !host.includes(".") ||
      host === "localhost" ||
      host === "127.0.0.1" ||
      host.endsWith(".internal") ||
      host.endsWith(".local") ||
      host.endsWith(".invalid") ||
      host === "example.com" ||
      host.endsWith(".example.com")
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function renderCitationHtml(c: Citation): string {
  const urlLink = isPublicReferenceUrl(c.url)
    ? `<a href="${escapeHtml(c.url!)}" target="_blank" style="color: #0d9488; text-decoration: underline; font-weight: 500;">Xem tài liệu gốc &rarr;</a>`
    : "";

  return `
    <div style="background-color: #f8fafc; border-left: 3px solid #0d9488; padding: 10px 14px; margin-top: 10px; border-radius: 4px; font-size: 13px; color: #334155;">
      <div style="font-weight: 600; color: #0f172a; margin-bottom: 2px;">
        📖 ${escapeHtml(c.title)}
      </div>
      <div style="color: #64748b; font-size: 12px; margin-bottom: 4px;">
        <span style="font-weight: 500; color: #0f766e;">Nguồn:</span> ${escapeHtml(c.source)} 
        ${c.docNumberOrDoi ? `&bull; <span style="font-weight: 500; color: #0f766e;">Số hiệu/DOI:</span> <strong>${escapeHtml(c.docNumberOrDoi)}</strong>` : ""}
        ${c.issueDate ? `&bull; Ngày ban hành: ${escapeHtml(c.issueDate)}` : ""}
      </div>
      ${c.summaryNote ? `<div style="font-style: italic; color: #475569; font-size: 12px; margin-bottom: 4px;">&ldquo;${escapeHtml(c.summaryNote)}&rdquo;</div>` : ""}
      ${urlLink ? `<div style="font-size: 12px; margin-top: 4px;">${urlLink}</div>` : ""}
    </div>
  `;
}

function renderFeedbackBlockHtml(
  art: MagazineArticle,
  issue: MagazineIssue,
  baseUrl: string,
  recipientEmail?: string
): string {
  const emailParam = recipientEmail ? `&email=${encodeURIComponent(recipientEmail)}` : "";
  const encodedTitle = encodeURIComponent(art.title);
  const makeUrl = (rating: number, type: string) =>
    `${baseUrl}/api/magazine/feedback?issueId=${issue.id}&issueNum=${issue.issueNumber}&articleId=${art.id}&title=${encodedTitle}&rating=${rating}&type=${type}${emailParam}`;

  return `
    <div style="margin-top: 18px; padding-top: 14px; border-top: 1px dashed #cbd5e1; background-color: #f8fafc; border-radius: 8px; padding: 12px 14px;">
      <div style="font-size: 12px; font-weight: 700; color: #0f766e; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 8px; display: flex; align-items: center; justify-content: space-between;">
        <span>⭐ ĐÁNH GIÁ NHANH BÀI BÁO (1-CHẠM TRÊN EMAIL)</span>
      </div>
      
      <div style="font-size: 12px; color: #475569; margin-bottom: 10px;">
        Bài viết này có hữu ích với thực hành ngoại trú của bạn không? Chạm để chấm điểm &amp; gửi phản hồi:
      </div>

      <!-- Quick 1-Click Interactive Buttons (Touch Target >= 44px on Mobile) -->
      <table border="0" cellpadding="0" cellspacing="0" width="100%" style="margin-bottom: 10px;">
        <tr>
          <td style="padding: 2px;">
            <a href="${makeUrl(5, "helpful")}" target="_blank" class="feedback-btn" style="display: block; background-color: #ecfdf5; border: 1px solid #a7f3d0; color: #065f46; text-decoration: none; font-size: 12px; font-weight: 700; padding: 8px 10px; border-radius: 6px; text-align: center; min-height: 24px;">
              👍 Rất hữu ích
            </a>
          </td>
          <td style="padding: 2px;">
            <a href="${makeUrl(5, "applied")}" target="_blank" class="feedback-btn" style="display: block; background-color: #f0fdfa; border: 1px solid #99f6e4; color: #0f766e; text-decoration: none; font-size: 12px; font-weight: 700; padding: 8px 10px; border-radius: 6px; text-align: center; min-height: 24px;">
              💡 Đã áp dụng
            </a>
          </td>
          <td style="padding: 2px;">
            <a href="${makeUrl(3, "needs_more")}" target="_blank" class="feedback-btn" style="display: block; background-color: #fefce8; border: 1px solid #fef08a; color: #854d0e; text-decoration: none; font-size: 12px; font-weight: 700; padding: 8px 10px; border-radius: 6px; text-align: center; min-height: 24px;">
              📝 Cần thêm ý
            </a>
          </td>
        </tr>
      </table>

      <!-- 5-Star Interactive Rating -->
      <div style="text-align: center; padding-top: 6px; border-top: 1px solid #e2e8f0;">
        <span style="font-size: 11px; color: #64748b; margin-right: 6px;">Thang điểm sao:</span>
        <a href="${makeUrl(1, "quick_star")}" target="_blank" style="text-decoration: none; font-size: 18px; color: #f59e0b; padding: 0 3px;" title="1 sao">★</a>
        <a href="${makeUrl(2, "quick_star")}" target="_blank" style="text-decoration: none; font-size: 18px; color: #f59e0b; padding: 0 3px;" title="2 sao">★</a>
        <a href="${makeUrl(3, "quick_star")}" target="_blank" style="text-decoration: none; font-size: 18px; color: #f59e0b; padding: 0 3px;" title="3 sao">★</a>
        <a href="${makeUrl(4, "quick_star")}" target="_blank" style="text-decoration: none; font-size: 18px; color: #f59e0b; padding: 0 3px;" title="4 sao">★</a>
        <a href="${makeUrl(5, "quick_star")}" target="_blank" style="text-decoration: none; font-size: 18px; color: #f59e0b; padding: 0 3px;" title="5 sao">★</a>
      </div>
    </div>
  `;
}

function isSoftSkillBadge(badge?: string): boolean {
  if (!badge) return false;
  const normalized = badge.toLowerCase();
  return (
    normalized.includes("kỹ năng mềm") ||
    normalized.includes("giao tiếp") ||
    normalized.includes("ứng xử") ||
    normalized.includes("phối hợp") ||
    normalized.includes("tình huống hay gặp")
  );
}

function renderCommunicationScriptsHtml(scripts?: CommunicationScript[]): string {
  if (!scripts || scripts.length === 0) return "";

  const itemsHtml = scripts
    .map(
      (item) => `
      <div style="background-color: #ffffff; border: 1px solid #bae6fd; border-left: 3px solid #0284c7; border-radius: 6px; padding: 12px 14px; margin-top: 10px;">
        <div style="font-size: 13px; font-weight: 700; color: #0f172a; margin-bottom: 6px;">
          🎯 Tình huống: ${annotateAcronymsHtml(escapeHtml(item.situation))}
        </div>
        ${
          item.avoidPhrase
            ? `<div style="background-color: #fff1f2; border: 1px solid #fecdd3; border-radius: 5px; padding: 7px 10px; margin-bottom: 8px; font-size: 12.5px; color: #9f1239; line-height: 1.5;">
                <strong>❌ Nên tránh:</strong> &ldquo;${annotateAcronymsHtml(escapeHtml(item.avoidPhrase))}&rdquo;
              </div>`
            : ""
        }
        <div style="background-color: #f0fdfa; border: 1px solid #99f6e4; border-radius: 5px; padding: 8px 10px; font-size: 13px; color: #134e4a; line-height: 1.55;">
          <strong>✅ Mẫu câu / Cách xử lý gợi ý:</strong> &ldquo;${annotateAcronymsHtml(escapeHtml(item.suggestedScript))}&rdquo;
        </div>
        ${
          item.note
            ? `<div style="margin-top: 6px; font-size: 12px; color: #475569; font-style: italic; line-height: 1.45;">
                💡 Lưu ý thực hành: ${annotateAcronymsHtml(escapeHtml(item.note))}
              </div>`
            : ""
        }
      </div>
    `
    )
    .join("");

  return `
    <div style="background: linear-gradient(135deg, #f0f9ff 0%, #f0fdfa 100%); border: 1px solid #bae6fd; border-radius: 8px; padding: 14px 16px; margin: 16px 0;">
      <div style="font-size: 12px; font-weight: 700; color: #0369a1; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 4px;">
        💬 MẪU CÂU &amp; KỊCH BẢN ỨNG XỬ GỢI Ý
      </div>
      ${itemsHtml}
    </div>
  `;
}

function renderArticleHtml(
  art: MagazineArticle,
  issue: MagazineIssue,
  baseUrl: string,
  recipientEmail?: string
): string {
  const softSkill = isSoftSkillBadge(art.badge);
  const badgeStyle = softSkill
    ? "display: inline-block; background-color: #e0f2fe; color: #0369a1; border: 1px solid #bae6fd; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; padding: 3px 9px; border-radius: 12px; margin-bottom: 8px;"
    : "display: inline-block; background-color: #ccfbf1; color: #0f766e; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; padding: 3px 8px; border-radius: 12px; margin-bottom: 8px;";

  const badgeHtml = art.badge
    ? `<span style="${badgeStyle}">${escapeHtml(art.badge)}</span>`
    : "";

  const paragraphsHtml = art.content
    .map(
      (p) =>
        `<p style="margin: 0 0 12px 0; font-size: 14px; line-height: 1.65; color: #334155;">${annotateAcronymsHtml(escapeHtml(p))}</p>`
    )
    .join("");

  const communicationScriptsHtml = renderCommunicationScriptsHtml(art.communicationScripts);

  const takeawaysHtml =
    art.keyTakeaways && art.keyTakeaways.length > 0
      ? `
      <div style="background: linear-gradient(135deg, #f0fdfa 0%, #ecfdf5 100%); border: 1px solid #99f6e4; border-radius: 8px; padding: 14px 16px; margin: 16px 0;">
        <div style="font-size: 12px; font-weight: 700; color: #0f766e; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 8px; display: flex; align-items: center;">
          ⚡ ĐIỂM CỐT LÕI CHO ĐIỀU DƯỠNG NGOẠI TRÚ
        </div>
        <ul style="margin: 0; padding-left: 20px; color: #134e4a; font-size: 13px; line-height: 1.55;">
          ${art.keyTakeaways
            .map(
              (item) =>
                `<li style="margin-bottom: 6px;"><strong>${annotateAcronymsHtml(escapeHtml(item))}</strong></li>`
            )
            .join("")}
        </ul>
      </div>
    `
      : "";

  const citationsHtml =
    art.citations && art.citations.length > 0
      ? `
      <div style="margin-top: 14px; border-top: 1px dashed #cbd5e1; padding-top: 12px;">
        <div style="font-size: 11px; font-weight: 700; color: #64748b; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 6px;">
          📚 CĂN CỨ PHÁP LÝ &amp; TRÍCH DẪN KHOA HỌC CHÍNH THỐNG
        </div>
        ${art.citations.map(renderCitationHtml).join("")}
      </div>
    `
      : "";

  const feedbackBlockHtml = renderFeedbackBlockHtml(art, issue, baseUrl, recipientEmail);

  return `
    <div class="article-card" style="background-color: #ffffff; border-radius: 10px; border: 1px solid #e2e8f0; padding: 20px 22px; margin-bottom: 20px; box-shadow: 0 2px 4px rgba(0,0,0,0.02);">
      ${badgeHtml}
      <h3 style="margin: 0 0 6px 0; font-size: 17px; font-weight: 700; color: #0f172a; line-height: 1.35;">
        ${escapeHtml(art.title)}
      </h3>
      ${art.subtitle ? `<div style="font-size: 13px; color: #64748b; margin-bottom: 12px; font-style: italic;">${escapeHtml(art.subtitle)}</div>` : ""}
      
      <div style="background-color: #f8fafc; border-left: 3px solid #64748b; padding: 8px 12px; margin-bottom: 14px; font-size: 13px; color: #475569; line-height: 1.5;">
        <strong>Tóm tắt:</strong> ${annotateAcronymsHtml(escapeHtml(art.summary))}
      </div>

      <div style="margin-top: 10px;">
        ${paragraphsHtml}
      </div>

      ${communicationScriptsHtml}
      ${takeawaysHtml}
      ${citationsHtml}
      ${feedbackBlockHtml}
    </div>
  `;
}

function renderSectionHtml(
  section: MagazineSection,
  issue: MagazineIssue,
  baseUrl: string,
  recipientEmail?: string
): string {
  const articlesHtml = section.articles
    .map((art) => renderArticleHtml(art, issue, baseUrl, recipientEmail))
    .join("");

  return `
    <div style="margin-bottom: 30px;">
      <!-- Section Header -->
      <div style="background: linear-gradient(90deg, #0f766e 0%, #14b8a6 100%); border-radius: 8px; padding: 12px 18px; margin-bottom: 16px; color: #ffffff;">
        <h2 style="margin: 0; font-size: 16px; font-weight: 700; letter-spacing: 0.3px;">
          ${escapeHtml(section.title)}
        </h2>
        ${section.subtitle ? `<div style="margin-top: 3px; font-size: 12px; color: #ccfbf1; opacity: 0.95;">${escapeHtml(section.subtitle)}</div>` : ""}
      </div>

      <!-- Articles List -->
      ${articlesHtml}
    </div>
  `;
}

/**
 * Tạo mã HTML Email Responsive hoàn chỉnh, tối ưu chuẩn Mobile First
 */
export function renderMagazineEmailHtml(
  issue: MagazineIssue,
  options?: { appBaseUrl?: string; preview?: boolean; recipientName?: string; recipientEmail?: string }
): string {
  const baseUrl = options?.appBaseUrl || "http://localhost:3000";
  const portalUrl = `${baseUrl}/magazine/${issue.id}`;
  const sectionsHtml = issue.sections
    .map((sec) => renderSectionHtml(sec, issue, baseUrl, options?.recipientEmail))
    .join("");

  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(issue.title)} - NurseFlow Bulletin</title>
  <style>
    /* Client-specific resets */
    body, table, td, a { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
    table, td { mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
    img { -ms-interpolation-mode: bicubic; border: 0; height: auto; line-height: 100%; outline: none; text-decoration: none; }
    body { height: 100% !important; margin: 0 !important; padding: 0 !important; width: 100% !important; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f1f5f9; color: #1e293b; }
    
    /* Mobile-first Responsive Rules */
    @media screen and (max-width: 620px) {
      .email-container { width: 100% !important; border-radius: 0 !important; }
      .header-padding { padding: 22px 16px !important; }
      .header-title { font-size: 20px !important; line-height: 1.3 !important; }
      .content-padding { padding: 16px 14px !important; }
      .article-card { padding: 14px 14px !important; margin-bottom: 16px !important; border-radius: 8px !important; }
      .feedback-btn { padding: 10px 4px !important; font-size: 11px !important; min-height: 38px !important; display: flex !important; align-items: center !important; justify-content: center !important; }
    }
  </style>
</head>
<body style="margin: 0; padding: 0; background-color: #f1f5f9;">
  <!-- Wrapper table -->
  <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #f1f5f9;">
    <tr>
      <td align="center" style="padding: 16px 8px;">
        
        <!-- Main Email Container (Max 660px for optimal readability) -->
        <table border="0" cellpadding="0" cellspacing="0" width="100%" class="email-container" style="max-width: 660px; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 12px rgba(15, 23, 42, 0.08); border: 1px solid #e2e8f0;">
          
          <!-- Top Accent Banner -->
          <tr>
            <td style="height: 6px; background: linear-gradient(90deg, #0d9488, #14b8a6, #2dd4bf);"></td>
          </tr>

          <!-- Header Section -->
          <tr>
            <td class="header-padding" style="background: linear-gradient(135deg, #042f2e 0%, #0f766e 100%); padding: 30px 24px; text-align: left; color: #ffffff;">
              <table border="0" cellpadding="0" cellspacing="0" width="100%">
                <tr>
                  <td>
                    <!-- Sub-badge -->
                    <div style="display: inline-block; background-color: rgba(20, 184, 166, 0.25); border: 1px solid #14b8a6; color: #5eead4; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.8px; padding: 4px 10px; border-radius: 20px; margin-bottom: 12px;">
                      🏥 BẢN TIN ĐIỀU DƯỠNG NGOẠI TRÚ &bull; 2 TUẦN/LẦN
                    </div>
                    
                    <h1 class="header-title" style="margin: 0 0 8px 0; font-size: 22px; font-weight: 800; line-height: 1.35; color: #ffffff;">
                      ${escapeHtml(issue.title)}
                    </h1>
                    
                    <div style="font-size: 13px; color: #99f6e4; font-weight: 500; margin-bottom: 14px;">
                      Số ${issue.issueNumber} (Năm ${issue.volume}) &bull; ${escapeHtml(issue.cycle)} &bull; Ngày xuất bản: ${escapeHtml(issue.publishDate)}
                    </div>

                    <div style="border-top: 1px solid rgba(255, 255, 255, 0.15); padding-top: 12px; font-size: 13px; color: #e2e8f0; line-height: 1.55;">
                      <strong>Trọng tâm kỳ này:</strong> ${escapeHtml(issue.theme)}
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Welcome / Editorial Message -->
          <tr>
            <td class="content-padding" style="padding: 20px 24px; background-color: #f8fafc; border-bottom: 1px solid #e2e8f0;">
              ${options?.recipientName ? `<div style="font-size: 14px; font-weight: 600; color: #0f766e; margin-bottom: 8px;">Kính gửi Đồng nghiệp ${escapeHtml(options.recipientName)},</div>` : ""}
              <div style="font-size: 14px; line-height: 1.6; color: #334155;">
                ${escapeHtml(issue.summary)}
              </div>
              <div style="margin-top: 12px; font-size: 12px; color: #64748b; font-weight: 500;">
                ✍️ Biên tập: <strong>${escapeHtml(issue.editorInChief)}</strong>
              </div>
            </td>
          </tr>

          <!-- Quick Navigation / TOC -->
          <tr>
            <td class="content-padding" style="padding: 14px 24px; background-color: #ffffff; border-bottom: 1px solid #f1f5f9;">
              <div style="font-size: 11px; font-weight: 700; color: #64748b; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 6px;">
                📑 5 CHUYÊN MỤC TRỌNG TÂM KỲ NÀY:
              </div>
              <div style="font-size: 13px; color: #0f766e; line-height: 1.6;">
                1. Tiêu điểm Chính sách &amp; Pháp lý (Thông tư 32 &amp; BHYT)<br>
                2. Thực hành Lâm sàng Ngoại trú (Triage &amp; Kiểm soát nhiễm khuẩn)<br>
                3. Điểm tin Nghiên cứu &amp; Y học chứng cứ (PubMed DOI &amp; AJN)<br>
                4. Tình huống Lâm sàng Thực tế (Xử trí Phản vệ buồng tiêm)<br>
                5. Góc Hỏi - Đáp &amp; Đánh giá chất lượng bài báo 2 tuần/lần
              </div>
            </td>
          </tr>

          <!-- Main Body: Sections and Articles -->
          <tr>
            <td class="content-padding" style="padding: 24px 24px 8px 24px; background-color: #ffffff;">
              ${sectionsHtml}
            </td>
          </tr>

          <!-- Call to Action Banner -->
          <tr>
            <td class="content-padding" style="padding: 22px 24px; background: linear-gradient(135deg, #f0fdfa 0%, #ccfbf1 100%); border-top: 1px solid #99f6e4; text-align: center;">
              <h3 style="margin: 0 0 6px 0; font-size: 16px; font-weight: 700; color: #0f766e;">
                Báo cáo Tổng hợp &amp; Đánh giá Bài báo
              </h3>
              <p style="margin: 0 0 14px 0; font-size: 13px; color: #134e4a;">
                Toàn bộ tương tác và đánh giá của bạn được tự động tổng hợp trên Google Sheets để báo cáo chất lượng đào tạo nội bộ.
              </p>
              <a href="${portalUrl}" target="_blank" style="display: inline-block; background-color: #0d9488; color: #ffffff; text-decoration: none; font-size: 13px; font-weight: 700; padding: 10px 22px; border-radius: 6px; box-shadow: 0 2px 4px rgba(13, 148, 136, 0.3);">
                Mở Cổng Tạp chí NurseFlow &rarr;
              </a>
            </td>
          </tr>

          <!-- Footer Section -->
          <tr>
            <td class="content-padding" style="padding: 20px 24px; background-color: #0f172a; color: #94a3b8; font-size: 11px; line-height: 1.6; text-align: center;">
              <div style="font-weight: 600; color: #e2e8f0; margin-bottom: 4px;">
                NURSEFLOW &bull; HỆ THỐNG QUẢN LÝ ĐIỀU DƯỠNG &amp; BẢN TIN CHUYÊN MÔN NGOẠI TRÚ
              </div>
              <div style="margin-bottom: 10px; color: #64748b;">
                Tạp chí phát hành định kỳ 2 tuần/lần &bull; Hỗ trợ tương tác đánh giá 1-chạm &bull; Đồng bộ dữ liệu Google Sheets tự động.
              </div>
              <div style="border-top: 1px solid #1e293b; padding-top: 10px; font-size: 10px; color: #64748b;">
                Tài liệu lưu hành nội bộ y tế &bull; Căn cứ pháp lý Bộ Y tế (moh.gov.vn) &bull; Dữ liệu nghiên cứu y học chứng cứ PubMed
              </div>
            </td>
          </tr>

        </table>
        <!-- End Email Container -->

      </td>
    </tr>
  </table>
</body>
</html>`;
}
