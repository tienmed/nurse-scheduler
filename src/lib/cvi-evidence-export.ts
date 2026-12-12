/**
 * [QWEN3] Xuất Tài Liệu Minh Chứng Thẩm Định Hội Đồng 6 Chuyên Gia Độc Lập (Chuẩn I-CVI).
 *
 * Hỗ trợ:
 * - Xuất file Microsoft Word (.doc — Word HTML UTF-8 BOM, khổ A4, font Times New Roman 12pt)
 * - Mở bản xem trước & In / Lưu PDF khổ A4 chuẩn hành chính/nghiên cứu
 * - Bảo toàn 100% nội dung nhận xét đầy đủ của cả 6 chuyên gia, lịch sử tinh chỉnh và cờ phản biện #6
 */

import {
  COMPETENCY_DOMAINS,
  computeSurveyCviSummary,
  formatRedTeamFlagVietnamese,
} from "@/lib/competency-framework";
import { INDEPENDENT_6_EXPERT_PANEL } from "@/lib/independent-expert-panel";
import type { CompetencyQuestion } from "@/lib/types";

const EXPERT_BY_ID = new Map<string, (typeof INDEPENDENT_6_EXPERT_PANEL)[number]>(
  INDEPENDENT_6_EXPERT_PANEL.map((expert) => [expert.expertId, expert]),
);

const DOMAIN_LABEL_BY_CODE: Record<string, string> = Object.fromEntries(
  Object.values(COMPETENCY_DOMAINS).map((d) => [d.code, `${d.code} — ${d.fullLabel}`]),
);

export function resolveExpertDisplayName(expertId: string, storedName?: string): string {
  const trimmed = (storedName || "").trim();
  if (trimmed.length > 0) return trimmed;
  return EXPERT_BY_ID.get(expertId)?.expertName || expertId;
}

export function resolveExpertDisplayRole(expertId: string): string {
  return EXPERT_BY_ID.get(expertId)?.role || "";
}

function escapeHtml(raw: string | number | undefined | null): string {
  return String(raw ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatVnDateTimeString(input?: string | Date): string {
  const date = input ? new Date(input) : new Date();
  if (Number.isNaN(date.getTime())) return String(input || "");
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const hour = map.hour === "24" ? "00" : map.hour;
  return `${map.day}/${map.month}/${map.year}, ${hour}:${map.minute}:${map.second}`;
}

function formatWeekKeyVn(weekKey: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((weekKey || "").trim());
  if (!m) return weekKey || "";
  return `${m[3]}/${m[2]}/${m[1]}`;
}

function sanitizeFileSlug(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 60);
}

export interface CviEvidenceSurveyLike {
  id: string;
  weekKey: string;
  questions: CompetencyQuestion[];
}

export interface CviEvidenceExportItem {
  staffName: string;
  primaryPositionName: string;
  survey: CviEvidenceSurveyLike;
}

export interface BuildCviEvidenceHtmlOptions {
  weekKey: string;
  scopeTitle: string;
  items: CviEvidenceExportItem[];
  exportedAt?: Date;
  forWord?: boolean;
}

export function buildCviEvidenceDocumentHtml(options: BuildCviEvidenceHtmlOptions): string {
  const { weekKey, scopeTitle, items, forWord = false } = options;
  const exportedAtStr = formatVnDateTimeString(options.exportedAt || new Date());
  const weekVn = formatWeekKeyVn(weekKey);

  const summaryRowsHtml = items
    .map((item, idx) => {
      const summary = computeSurveyCviSummary(item.survey.questions || []);
      const avgICviStr =
        summary.avgICvi !== null ? summary.avgICvi.toFixed(2) : "Chưa chấm";
      const passRatePct = Math.round(summary.passRate * 100);
      return `
        <tr>
          <td class="center">${idx + 1}</td>
          <td><strong>${escapeHtml(item.staffName)}</strong></td>
          <td>${escapeHtml(item.primaryPositionName)}</td>
          <td class="center">${summary.totalQuestions}</td>
          <td class="center">${summary.passedCount}/${summary.totalQuestions} (${passRatePct}%)</td>
          <td class="center"><strong>${avgICviStr}</strong></td>
          <td class="center">${summary.rewrittenCount ?? 0}</td>
          <td class="center">${summary.meetsOfficialThreshold ? "Đạt chuẩn (>80%)" : "Cần rà soát"}</td>
        </tr>
      `;
    })
    .join("");

  const panelTableHtml = INDEPENDENT_6_EXPERT_PANEL.map(
    (expert, idx) => `
      <tr>
        <td class="center">${idx + 1}</td>
        <td><strong>${escapeHtml(expert.expertName)}</strong><br/><span class="muted">${escapeHtml(expert.role)}</span></td>
        <td class="center">${expert.isCore ? "Chuyên gia Lõi" : "Liên ngành"}</td>
        <td class="center">${escapeHtml(expert.preferredModel)}</td>
        <td>${escapeHtml(expert.focus)}</td>
      </tr>
    `,
  ).join("");

  const detailSectionsHtml = items
    .map((item, itemIdx) => {
      const summary = computeSurveyCviSummary(item.survey.questions || []);
      const questionsHtml = (item.survey.questions || [])
        .map((q) => {
          const cvi = q.cviAudit;
          const domainLabel = DOMAIN_LABEL_BY_CODE[q.domainCode] || q.domainCode;
          const optionsHtml = (q.options || [])
            .map(
              (opt, optIdx) => `
                <li><strong>Phương án ${optIdx + 1}</strong> (Bậc Benner ${opt.bennerLevel}): ${escapeHtml(opt.text)}</li>
              `,
            )
            .join("");

          const rewriteBlock = cvi?.rewrittenFromNotes
            ? `
              <div class="callout-amber">
                <strong>Lịch sử tự động tinh chỉnh câu chữ (${cvi.rewriteCount ?? 1} lần, bảo toàn tình huống lõi) theo góp ý Hội đồng:</strong><br/>
                ${escapeHtml(formatRedTeamFlagVietnamese(cvi.rewrittenFromNotes))}
              </div>
            `
            : "";

          const rtBlock = q.redTeamFlag
            ? `
              <div class="callout-rose">
                <strong>Ghi nhận phản biện độc lập từ Chuyên gia #6 (${escapeHtml(cvi?.redTeamSeverity || "advisory")}):</strong><br/>
                ${escapeHtml(formatRedTeamFlagVietnamese(q.redTeamFlag))}
              </div>
            `
            : "";

          const expertRowsHtml =
            cvi && Array.isArray(cvi.expertScores) && cvi.expertScores.length > 0
              ? cvi.expertScores
                  .map((es, esIdx) => {
                    const name = resolveExpertDisplayName(es.expertId, es.expertName);
                    const role = resolveExpertDisplayRole(es.expertId);
                    const fullEvidence = formatRedTeamFlagVietnamese(es.evidence || "");
                    return `
                      <tr>
                        <td class="center">${esIdx + 1}</td>
                        <td>
                          <strong>${escapeHtml(name)}</strong>
                          ${role ? `<br/><span class="muted">${escapeHtml(role)}</span>` : ""}
                        </td>
                        <td class="center">${es.isCore ? "Lõi" : "Liên ngành"}<br/><span class="muted">${escapeHtml(es.modelUsed)}</span></td>
                        <td class="center"><strong>${es.score}/4</strong></td>
                        <td class="evidence-cell">${escapeHtml(fullEvidence || "Không có ghi chú bổ sung.")}</td>
                      </tr>
                    `;
                  })
                  .join("")
              : `<tr><td colspan="5" class="center muted">Chưa có dữ liệu điểm chi tiết của 6 chuyên gia cho câu hỏi này.</td></tr>`;

          const statusText = cvi
            ? cvi.passed
              ? `ĐẠT CHUẨN (I-CVI = ${cvi.iCvi.toFixed(2)} • ${cvi.approvedExperts}/${cvi.totalResponded} chuyên gia chấm ≥ 3/4)`
              : `CHƯA ĐẠT (I-CVI = ${cvi.iCvi.toFixed(2)} • ${cvi.approvedExperts}/${cvi.totalResponded} chuyên gia chấm ≥ 3/4)`
            : "CHƯA THẨM ĐỊNH CVI";

          const auditedAtStr = cvi?.auditedAt ? formatVnDateTimeString(cvi.auditedAt) : "—";

          return `
            <div class="question-block">
              <div class="question-header">
                <strong>Câu ${q.index}</strong> &nbsp;|&nbsp; ${escapeHtml(domainLabel)} &nbsp;|&nbsp; Vị trí: ${escapeHtml(q.positionName || item.primaryPositionName)}
                <div class="question-meta">
                  Kết quả thẩm định: <strong>${escapeHtml(statusText)}</strong> &nbsp;|&nbsp; Thời điểm chấm mù: ${escapeHtml(auditedAtStr)}
                </div>
              </div>
              <div class="question-body">
                <p><strong>Tình huống:</strong> ${escapeHtml(q.scenario)}</p>
                <p><strong>Câu hỏi dẫn:</strong> ${escapeHtml(q.prompt)}</p>
                ${q.sourceRef ? `<p class="muted"><strong>Căn cứ chuyên môn:</strong> ${escapeHtml(q.sourceRef)}</p>` : ""}
                <ol class="options-list">${optionsHtml}</ol>
                ${rewriteBlock}
                ${rtBlock}
                <table class="data-table expert-table">
                  <thead>
                    <tr>
                      <th style="width: 36px;">STT</th>
                      <th style="width: 24%;">Chuyên gia thẩm định</th>
                      <th style="width: 12%;">Nhóm / Model</th>
                      <th style="width: 8%;">Điểm</th>
                      <th>Nội dung nhận xét thẩm định độc lập (Evidence-First)</th>
                    </tr>
                  </thead>
                  <tbody>${expertRowsHtml}</tbody>
                </table>
              </div>
            </div>
          `;
        })
        .join("");

      return `
        <section class="staff-section ${itemIdx > 0 ? "page-break" : ""}">
          <h2>PHẦN ${itemIdx + 1}. BỘ CÂU HỎI &amp; MINH CHỨNG THẨM ĐỊNH — ${escapeHtml(item.staffName)}</h2>
          <p class="staff-meta">
            <strong>Vị trí chính:</strong> ${escapeHtml(item.primaryPositionName)} &nbsp;|&nbsp;
            <strong>Mã khảo sát:</strong> ${escapeHtml(item.survey.id)} &nbsp;|&nbsp;
            <strong>Số câu đạt chuẩn I-CVI ≥ 0.83:</strong> ${summary.passedCount}/${summary.totalQuestions} (${Math.round(summary.passRate * 100)}%) &nbsp;|&nbsp;
            <strong>S-CVI/Ave:</strong> ${summary.avgICvi !== null ? summary.avgICvi.toFixed(2) : "—"}
          </p>
          ${questionsHtml}
        </section>
      `;
    })
    .join("");

  const wordNamespaces = forWord
    ? `xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"`
    : "";

  const printToolbar = forWord
    ? ""
    : `
      <div class="no-print toolbar">
        <div>
          <strong>Xem trước Tài liệu Minh chứng Thẩm định CVI</strong>
          <span> — Nhấn nút bên phải để in hoặc chọn "Save as PDF".</span>
        </div>
        <button type="button" onclick="window.print()">In / Lưu PDF</button>
      </div>
    `;

  return `<!DOCTYPE html>
<html lang="vi" ${wordNamespaces}>
<head>
  <meta charset="utf-8" />
  <title>Biên bản Minh chứng Thẩm định Hội đồng 6 Chuyên gia — Tuần ${escapeHtml(weekVn)}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 18mm 16mm 18mm 20mm;
    }
    body {
      font-family: "Times New Roman", Times, serif;
      font-size: 12pt;
      line-height: 1.45;
      color: #111827;
      margin: 0;
      padding: ${forWord ? "0" : "20px"};
      background: #ffffff;
    }
    .doc-container {
      max-width: ${forWord ? "none" : "920px"};
      margin: 0 auto;
    }
    .toolbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      padding: 12px 16px;
      margin-bottom: 18px;
      border: 1px solid #0d9488;
      border-radius: 10px;
      background: #f0fdfa;
      font-family: Arial, sans-serif;
      font-size: 13px;
    }
    .toolbar button {
      background: #0d9488;
      color: #ffffff;
      border: none;
      border-radius: 8px;
      padding: 8px 16px;
      font-weight: bold;
      cursor: pointer;
    }
    .doc-header {
      text-align: center;
      border-bottom: 2px solid #0f172a;
      padding-bottom: 10px;
      margin-bottom: 16px;
    }
    .doc-header .org {
      font-size: 11pt;
      font-weight: bold;
      text-transform: uppercase;
      letter-spacing: 0.3px;
    }
    .doc-header h1 {
      font-size: 15pt;
      margin: 8px 0 4px 0;
      text-transform: uppercase;
    }
    .doc-header .subtitle {
      font-size: 11.5pt;
      font-style: italic;
      color: #334155;
    }
    h2 {
      font-size: 13pt;
      margin: 18px 0 8px 0;
      color: #0f172a;
      border-left: 4px solid #0d9488;
      padding-left: 8px;
    }
    p {
      margin: 5px 0;
    }
    .muted {
      color: #475569;
      font-size: 10.5pt;
    }
    .data-table {
      width: 100%;
      border-collapse: collapse;
      margin: 8px 0 14px 0;
      font-size: 10.5pt;
    }
    .data-table th,
    .data-table td {
      border: 1px solid #94a3b8;
      padding: 6px 8px;
      vertical-align: top;
      text-align: left;
    }
    .data-table th {
      background: #f1f5f9;
      font-weight: bold;
      text-align: center;
    }
    .center {
      text-align: center !important;
    }
    .evidence-cell {
      white-space: pre-wrap;
      line-height: 1.45;
    }
    .question-block {
      border: 1px solid #cbd5e1;
      margin-bottom: 16px;
      page-break-inside: avoid;
    }
    .question-header {
      background: #f8fafc;
      border-bottom: 1px solid #cbd5e1;
      padding: 7px 10px;
      font-size: 11pt;
    }
    .question-meta {
      font-size: 10.5pt;
      color: #0f766e;
      margin-top: 2px;
    }
    .question-body {
      padding: 8px 10px;
    }
    .options-list {
      margin: 6px 0 10px 20px;
      padding: 0;
      font-size: 11pt;
    }
    .options-list li {
      margin-bottom: 3px;
    }
    .callout-amber {
      background: #fffbeb;
      border: 1px solid #f59e0b;
      padding: 7px 10px;
      margin: 8px 0;
      font-size: 10.5pt;
      white-space: pre-wrap;
    }
    .callout-rose {
      background: #fff1f2;
      border: 1px solid #fb7185;
      padding: 7px 10px;
      margin: 8px 0;
      font-size: 10.5pt;
      white-space: pre-wrap;
    }
    .staff-meta {
      background: #f0fdfa;
      border: 1px solid #99f6e4;
      padding: 7px 10px;
      font-size: 11pt;
      margin-bottom: 12px;
    }
    .sign-grid {
      width: 100%;
      margin-top: 26px;
      border-collapse: collapse;
    }
    .sign-grid td {
      width: 50%;
      text-align: center;
      vertical-align: top;
      padding: 8px;
    }
    .page-break {
      page-break-before: always;
    }
    @media print {
      .no-print {
        display: none !important;
      }
      body {
        padding: 0;
      }
      .question-block {
        page-break-inside: auto;
      }
      .expert-table tr {
        page-break-inside: avoid;
      }
    }
  </style>
</head>
<body>
  <div class="doc-container">
    ${printToolbar}
    <div class="doc-header">
      <div class="org">HỆ THỐNG ĐÁNH GIÁ NĂNG LỰC ĐIỀU DƯỠNG NGOẠI TRÚ — NURSEFLOW</div>
      <h1>BIÊN BẢN MINH CHỨNG THẨM ĐỊNH ĐỘC LẬP HỘI ĐỒNG 6 CHUYÊN GIA (CHUẨN I-CVI)</h1>
      <div class="subtitle">
        Phạm vi: ${escapeHtml(scopeTitle)} &nbsp;|&nbsp; Tuần khảo sát: ${escapeHtml(weekVn)} &nbsp;|&nbsp; Xuất lúc: ${escapeHtml(exportedAtStr)} (GMT+7)
      </div>
    </div>

    <h2>I. THÀNH PHẦN HỘI ĐỒNG 6 CHUYÊN GIA ĐỘC LẬP (CHẤM MÙ HOÀN TOÀN ĐỀ ÁN)</h2>
    <p>
      Toàn bộ câu hỏi khảo sát năng lực được thẩm định độc lập theo thang 4 mức chuẩn Content Validity Index
      (Lynn, 1986; Polit &amp; Beck, 2006). Ngưỡng thông qua bắt buộc: <strong>I-CVI ≥ 0.83</strong> (tối thiểu 5/6 chuyên gia chấm ≥ 3/4),
      <strong>3/3 chuyên gia lõi đạt ≥ 3/4</strong> và <strong>không bị Chuyên gia #6 chặn thiên kiến nghiêm trọng</strong>.
    </p>
    <table class="data-table">
      <thead>
        <tr>
          <th style="width: 36px;">STT</th>
          <th style="width: 28%;">Chức danh / Vai trò chuyên gia</th>
          <th style="width: 13%;">Phân nhóm</th>
          <th style="width: 10%;">Model AI nội viện</th>
          <th>Trọng tâm thẩm định độc lập</th>
        </tr>
      </thead>
      <tbody>${panelTableHtml}</tbody>
    </table>

    <h2>II. BẢNG TỔNG HỢP KẾT QUẢ THẨM ĐỊNH I-CVI</h2>
    <table class="data-table">
      <thead>
        <tr>
          <th style="width: 36px;">STT</th>
          <th>Nhân sự khảo sát</th>
          <th>Vị trí chính</th>
          <th>Tổng số câu</th>
          <th>Câu đạt I-CVI ≥ 0.83</th>
          <th>S-CVI/Ave</th>
          <th>Câu đã tinh chỉnh</th>
          <th>Kết luận</th>
        </tr>
      </thead>
      <tbody>${summaryRowsHtml}</tbody>
    </table>

    ${detailSectionsHtml}

    <table class="sign-grid">
      <tr>
        <td>
          <strong>NGƯỜI LẬP BIÊN BẢN / QUẢN LÝ CHUYÊN MÔN</strong><br/>
          <span class="muted">(Ký, ghi rõ họ tên)</span>
          <div style="height: 64px;"></div>
        </td>
        <td>
          <strong>XÁC NHẬN CHỦ ĐỀ ÁN / LÃNH ĐẠO ĐƠN VỊ</strong><br/>
          <span class="muted">(Ký, ghi rõ họ tên)</span>
          <div style="height: 64px;"></div>
        </td>
      </tr>
    </table>
  </div>
</body>
</html>`;
}

export function downloadCviEvidenceWord(options: {
  weekKey: string;
  scopeTitle: string;
  items: CviEvidenceExportItem[];
  fileNameSuffix?: string;
}): void {
  const html = buildCviEvidenceDocumentHtml({ ...options, forWord: true });
  const blob = new Blob(["\uFEFF", html], {
    type: "application/msword;charset=utf-8",
  });
  const slug = options.fileNameSuffix
    ? `_${sanitizeFileSlug(options.fileNameSuffix)}`
    : "";
  const filename = `Bien_ban_minh_chung_CVI_${options.weekKey || "tuan"}${slug}.doc`;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function printCviEvidencePdf(options: {
  weekKey: string;
  scopeTitle: string;
  items: CviEvidenceExportItem[];
}): void {
  const html = buildCviEvidenceDocumentHtml({ ...options, forWord: false });
  const win = window.open("", "_blank", "noopener,noreferrer");
  if (!win) {
    // Fallback nếu trình duyệt chặn popup: tải file HTML về để mở in
    const blob = new Blob(["\uFEFF", html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Bien_ban_minh_chung_CVI_${options.weekKey || "tuan"}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
}
