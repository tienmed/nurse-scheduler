/**
 * [QWEN3] Xuất Minh Chứng Nhật Ký Đề Án Theo Tuần & Sổ Nhật Ký Tổng Hợp Nhiều Tuần.
 *
 * Hỗ trợ:
 * - Markdown (.md) lưu trữ chính thức trong hồ sơ Đề án (`docs/detai-dieuduong-2027/nhat-ky-tuan/`)
 * - Microsoft Word (.doc — Word HTML UTF-8 BOM, khổ A4, font Times New Roman 12pt chuẩn hành chính y tế)
 * - In / Lưu PDF khổ A4 trực tiếp từ trình duyệt
 */

import type { WeeklyProjectJournal } from "@/lib/types";
import { formatVnDateTime } from "@/lib/project-journal";

function escapeHtml(raw: string | number | undefined | null): string {
  return String(raw ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatStatusLabel(status: WeeklyProjectJournal["status"]): string {
  return status === "finalized" ? "ĐÃ CHỐT MINH CHỨNG" : "BẢN NHÁP (CHỜ CHỦ DỰ ÁN RÀ SOÁT)";
}

/**
 * Xuất 1 tuần Nhật ký Đề án ra chuẩn Markdown lưu trữ hồ sơ minh chứng.
 */
export function buildProjectJournalMarkdown(journal: WeeklyProjectJournal): string {
  const lines: string[] = [];
  const m = journal.metrics;

  lines.push(`# NHẬT KÝ TRIỂN KHAI ĐỀ ÁN — TUẦN ${journal.projectWeekNumber} (TUẦN ${journal.weekNumber} NĂM ${journal.weekKey.slice(0, 4)})`);
  lines.push("");
  lines.push(`> **Đề án:** Phát triển Đội ngũ Điều dưỡng Hướng tới Mô hình Bệnh viện 2030`);
  lines.push(`> **Thời gian:** ${journal.dateRangeLabel}`);
  lines.push(`> **Giai đoạn:** ${journal.projectPhase}`);
  lines.push(`> **Trạng thái hồ sơ:** ${formatStatusLabel(journal.status)}`);
  lines.push(`> **Kiểm toán ẩn danh nhân sự:** ${journal.privacyAudit.passed ? "ĐẠT 100% ẨN DANH (An toàn nộp Ban Giám đốc / Hội đồng / Sở Y tế)" : "CẦN RÀ SOÁT"}`);
  if (journal.finalizedAt) {
    lines.push(`> **Thời điểm chốt minh chứng:** ${formatVnDateTime(journal.finalizedAt)}`);
  }
  lines.push("");
  lines.push(`## Chủ đề trọng tâm tuần`);
  lines.push("");
  lines.push(`**${journal.title}**`);
  lines.push("");

  lines.push(`## 1. Mục tiêu trọng tâm của tuần`);
  lines.push("");
  for (const obj of journal.objectives) {
    lines.push(`- ${obj}`);
  }
  lines.push("");

  lines.push(`## 2. Các hoạt động Đề án đã triển khai trong tuần`);
  lines.push("");
  for (const group of journal.activities) {
    lines.push(`### ${group.category}`);
    lines.push("");
    for (const item of group.items) {
      lines.push(`- ${item}`);
    }
    lines.push("");
  }

  lines.push(`## 3. Kết quả & Minh chứng định lượng (100% ẩn danh nhân sự)`);
  lines.push("");
  lines.push(`| Chỉ số minh chứng Đề án | Kết quả ghi nhận |`);
  lines.push(`| :--- | :--- |`);
  if (m.consentTotalInvited > 0) {
    lines.push(`| Đồng thuận tham gia tự nguyện | ${m.consentConfirmedCount}/${m.consentTotalInvited} (${m.consentRatePercent ?? 0}%) |`);
  }
  lines.push(`| Tập thể Điều dưỡng Nội bộ phòng khám | ${m.internalParticipated}/${m.internalTotal} tham gia (${m.internalRatePercent}%), hoàn tất trọn vẹn: ${m.internalCompleted} |`);
  if (m.externalTotal > 0) {
    lines.push(`| Tập thể Điều dưỡng Ngoài phòng khám | ${m.externalParticipated}/${m.externalTotal} tham gia (${m.externalRatePercent}%), hoàn tất trọn vẹn: ${m.externalCompleted} |`);
  }
  if (m.cviTotalQuestions > 0) {
    lines.push(`| Chất lượng tình huống qua Hội đồng 6 Chuyên gia (I-CVI) | ${m.cviPassedQuestions}/${m.cviTotalQuestions} câu đạt chuẩn (${m.cviPassRatePercent ?? 0}%) |`);
  }
  if (m.expertEvaluatedCount > 0) {
    lines.push(`| Đồng thuận đánh giá độc lập 6/6 Chuyên gia | ${m.expertConsensusCount}/${m.expertEvaluatedCount} hồ sơ đạt đồng thuận cao (${m.expertConsensusRatePercent ?? 0}%) |`);
  }
  if (m.highConfidenceCount + m.mediumConfidenceCount + m.lowConfidenceCount > 0) {
    lines.push(`| Phân tầng độ tin cậy khảo sát | Cao: ${m.highConfidenceCount} · Trung bình: ${m.mediumConfidenceCount} · Thấp: ${m.lowConfidenceCount} |`);
  }
  lines.push(`| Bài học thực tiễn PDCA | ${m.practicalLessonsActiveCount} đang áp dụng (${m.practicalLessonsNewCount} mới/cập nhật trong tuần) · ${m.practicalLessonsResolvedCount} đã khép vòng |`);
  if (m.magazineIssuesInWeek.length > 0) {
    lines.push(`| Tập san Điều dưỡng phát hành trong tuần | ${m.magazineIssuesInWeek.join("; ")} |`);
  }
  lines.push("");

  if (journal.quantitativeHighlights.length > 0) {
    lines.push(`### Điểm nhấn kết quả nổi bật`);
    lines.push("");
    for (const h of journal.quantitativeHighlights) {
      lines.push(`- ${h}`);
    }
    lines.push("");
  }

  lines.push(`## 4. Khó khăn, vướng mắc thực tiễn & Điều chỉnh nghiệp vụ (PDCA)`);
  lines.push("");
  for (const c of journal.challengesAndAdjustments) {
    lines.push(`- ${c}`);
  }
  lines.push("");

  lines.push(`## 5. Bài học kinh nghiệm & Kế hoạch trọng tâm tuần kế tiếp`);
  lines.push("");
  for (const l of journal.lessonsAndNextWeekPlan) {
    lines.push(`- ${l}`);
  }
  lines.push("");

  lines.push(`## 6. Ghi nhận thực tế của Chủ dự án`);
  lines.push("");
  if (journal.ownerFieldNotes.trim()) {
    lines.push(journal.ownerFieldNotes.trim());
  } else {
    lines.push(`*(Chưa có ghi nhận bổ sung ngoài hệ thống trong tuần này.)*`);
  }
  lines.push("");
  lines.push(`---`);
  lines.push(`*Hồ sơ minh chứng Đề án Phát triển Đội ngũ Điều dưỡng — Cập nhật lần cuối: ${formatVnDateTime(journal.updatedAt)} (100% ẩn danh nhân sự).*`);

  return lines.join("\n");
}

/**
 * Xuất Sổ Nhật ký Tổng hợp nhiều tuần ra Markdown.
 */
export function buildConsolidatedProjectJournalMarkdown(journals: WeeklyProjectJournal[]): string {
  const sorted = [...journals].sort((a, b) => a.weekKey.localeCompare(b.weekKey));
  const lines: string[] = [];

  lines.push(`# SỔ NHẬT KÝ TIẾN TRÌNH ĐỀ ÁN PHÁT TRIỂN ĐỘI NGŨ ĐIỀU DƯỠNG (TỔNG HỢP THEO TUẦN)`);
  lines.push("");
  lines.push(`> **Đề án:** Phát triển Đội ngũ Điều dưỡng Hướng tới Mô hình Bệnh viện 2030`);
  lines.push(`> **Phạm vi hồ sơ:** ${sorted.length} tuần triển khai (${sorted[0]?.dateRangeLabel || "—"} đến ${sorted[sorted.length - 1]?.dateRangeLabel || "—"})`);
  lines.push(`> **Nguyên tắc minh chứng:** 100% phi kỹ thuật, 100% ẩn danh thông tin cá nhân nhân sự.`);
  lines.push(`> **Ngày xuất sổ tổng hợp:** ${formatVnDateTime(new Date())}`);
  lines.push("");
  lines.push(`## Mục lục chuỗi tuần triển khai`);
  lines.push("");
  lines.push(`| Tuần Đề án | Thời gian | Trạng thái | Tập thể Nội bộ | Tập thể Ngoài PK | Trọng tâm tuần |`);
  lines.push(`| :---: | :---: | :---: | :---: | :---: | :--- |`);
  for (const j of sorted) {
    lines.push(
      `| Tuần ${j.projectWeekNumber} (W${j.weekNumber}) | ${j.dateRangeLabel} | ${j.status === "finalized" ? "Đã chốt" : "Bản nháp"} | ${j.metrics.internalParticipated}/${j.metrics.internalTotal} (${j.metrics.internalRatePercent}%) | ${j.metrics.externalParticipated}/${j.metrics.externalTotal} (${j.metrics.externalRatePercent}%) | ${j.title} |`,
    );
  }
  lines.push("");
  lines.push(`---`);
  lines.push("");

  for (const j of sorted) {
    lines.push(buildProjectJournalMarkdown(j));
    lines.push("");
    lines.push(`---`);
    lines.push("");
  }

  return lines.join("\n");
}

function renderSingleJournalSectionHtml(journal: WeeklyProjectJournal, includeSignature: boolean): string {
  const m = journal.metrics;
  const rows: Array<[string, string]> = [];
  if (m.consentTotalInvited > 0) {
    rows.push([
      "Đồng thuận tham gia tự nguyện",
      `${m.consentConfirmedCount}/${m.consentTotalInvited} điều dưỡng (${m.consentRatePercent ?? 0}%)`,
    ]);
  }
  rows.push([
    "Tập thể Điều dưỡng Nội bộ phòng khám",
    `${m.internalParticipated}/${m.internalTotal} tham gia (${m.internalRatePercent}%) — Hoàn tất trọn vẹn: ${m.internalCompleted}`,
  ]);
  if (m.externalTotal > 0) {
    rows.push([
      "Tập thể Điều dưỡng Ngoài phòng khám",
      `${m.externalParticipated}/${m.externalTotal} tham gia (${m.externalRatePercent}%) — Hoàn tất trọn vẹn: ${m.externalCompleted}`,
    ]);
  }
  if (m.cviTotalQuestions > 0) {
    rows.push([
      "Chất lượng tình huống qua Hội đồng 6 Chuyên gia (I-CVI)",
      `${m.cviPassedQuestions}/${m.cviTotalQuestions} câu đạt chuẩn (${m.cviPassRatePercent ?? 0}%)`,
    ]);
  }
  if (m.expertEvaluatedCount > 0) {
    rows.push([
      "Đồng thuận đánh giá độc lập 6/6 Chuyên gia",
      `${m.expertConsensusCount}/${m.expertEvaluatedCount} hồ sơ đạt đồng thuận cao (${m.expertConsensusRatePercent ?? 0}%)`,
    ]);
  }
  if (m.highConfidenceCount + m.mediumConfidenceCount + m.lowConfidenceCount > 0) {
    rows.push([
      "Phân tầng độ tin cậy dữ liệu khảo sát",
      `Cao: ${m.highConfidenceCount} | Trung bình: ${m.mediumConfidenceCount} | Thấp: ${m.lowConfidenceCount}`,
    ]);
  }
  rows.push([
    "Kho bài học thực tiễn PDCA",
    `${m.practicalLessonsActiveCount} bài đang áp dụng (${m.practicalLessonsNewCount} cập nhật trong tuần) | ${m.practicalLessonsResolvedCount} bài đã khép vòng`,
  ]);
  if (m.magazineIssuesInWeek.length > 0) {
    rows.push(["Tập san Điều dưỡng trong tuần", m.magazineIssuesInWeek.join("; ")]);
  }

  const metricsRowsHtml = rows
    .map(
      ([label, val]) => `
      <tr>
        <td style="width:42%;font-weight:bold;background:#f8fafc;">${escapeHtml(label)}</td>
        <td>${escapeHtml(val)}</td>
      </tr>`,
    )
    .join("");

  const activitiesHtml = journal.activities
    .map(
      (g) => `
      <p class="sub-heading">${escapeHtml(g.category)}</p>
      <ul>
        ${g.items.map((it) => `<li>${escapeHtml(it)}</li>`).join("")}
      </ul>`,
    )
    .join("");

  const signatureHtml = includeSignature
    ? `
    <table class="sig-table">
      <tr>
        <td style="width:50%;text-align:center;vertical-align:top;">
          <p style="margin:0;font-weight:bold;">NGƯỜI LẬP NHẬT KÝ / CHỦ DỰ ÁN</p>
          <p style="margin:2pt 0 42pt 0;font-style:italic;font-size:10.5pt;">(Ký, ghi rõ họ tên)</p>
        </td>
        <td style="width:50%;text-align:center;vertical-align:top;">
          <p style="margin:0;font-weight:bold;">XÁC NHẬN BAN GIÁM ĐỐC / HỘI ĐỒNG ĐỀ ÁN</p>
          <p style="margin:2pt 0 42pt 0;font-style:italic;font-size:10.5pt;">(Ký, ghi rõ họ tên)</p>
        </td>
      </tr>
    </table>`
    : "";

  return `
  <section class="journal-section">
    <div class="doc-header">
      <div class="org-title">ĐỀ ÁN PHÁT TRIỂN ĐỘI NGŨ ĐIỀU DƯỠNG HƯỚNG TỚI MÔ HÌNH BỆNH VIỆN 2030</div>
      <h1 class="main-title">NHẬT KÝ TRIỂN KHAI ĐỀ ÁN — TUẦN ${journal.projectWeekNumber}</h1>
      <div class="meta-line">
        Thời gian: <strong>${escapeHtml(journal.dateRangeLabel)}</strong> (Tuần ${journal.weekNumber}/${escapeHtml(journal.weekKey.slice(0, 4))})
        &nbsp;|&nbsp; Trạng thái: <strong>${escapeHtml(formatStatusLabel(journal.status))}</strong>
      </div>
      <div class="meta-line">Giai đoạn: ${escapeHtml(journal.projectPhase)}</div>
      <div class="privacy-badge">
        ${journal.privacyAudit.passed ? "✓ ĐÃ KIỂM TOÁN 100% ẨN DANH NHÂN SỰ — PHÙ HỢP LƯU TRỮ & NỘP MINH CHỨNG CHÍNH THỨC" : "⚠ CẦN RÀ SOÁT ẨN DANH"}
      </div>
    </div>

    <div class="topic-box">
      <strong>Trọng tâm tuần:</strong> ${escapeHtml(journal.title)}
    </div>

    <h2>1. Mục tiêu trọng tâm của tuần</h2>
    <ul>
      ${journal.objectives.map((obj) => `<li>${escapeHtml(obj)}</li>`).join("")}
    </ul>

    <h2>2. Các hoạt động Đề án đã triển khai trong tuần</h2>
    ${activitiesHtml}

    <h2>3. Kết quả &amp; Minh chứng định lượng (100% ẩn danh)</h2>
    <table class="data-table">
      <thead>
        <tr>
          <th style="width:42%;text-align:left;">Chỉ số minh chứng</th>
          <th style="text-align:left;">Kết quả ghi nhận</th>
        </tr>
      </thead>
      <tbody>
        ${metricsRowsHtml}
      </tbody>
    </table>
    ${
      journal.quantitativeHighlights.length > 0
        ? `
      <p class="sub-heading">Điểm nhấn kết quả nổi bật</p>
      <ul>
        ${journal.quantitativeHighlights.map((h) => `<li>${escapeHtml(h)}</li>`).join("")}
      </ul>`
        : ""
    }

    <h2>4. Khó khăn, vướng mắc thực tiễn &amp; Điều chỉnh nghiệp vụ (PDCA)</h2>
    <ul>
      ${journal.challengesAndAdjustments.map((c) => `<li>${escapeHtml(c)}</li>`).join("")}
    </ul>

    <h2>5. Bài học kinh nghiệm &amp; Kế hoạch trọng tâm tuần kế tiếp</h2>
    <ul>
      ${journal.lessonsAndNextWeekPlan.map((l) => `<li>${escapeHtml(l)}</li>`).join("")}
    </ul>

    <h2>6. Ghi nhận thực tế của Chủ dự án</h2>
    <div class="notes-box">
      ${
        journal.ownerFieldNotes.trim()
          ? escapeHtml(journal.ownerFieldNotes.trim()).replace(/\n/g, "<br/>")
          : "<em>Chưa có ghi nhận bổ sung ngoài hệ thống trong tuần này.</em>"
      }
    </div>

    <p class="footer-note">
      Cập nhật lần cuối: ${escapeHtml(formatVnDateTime(journal.updatedAt))}
      ${journal.finalizedAt ? ` · Chốt minh chứng: ${escapeHtml(formatVnDateTime(journal.finalizedAt))}` : ""}
    </p>
    ${signatureHtml}
  </section>`;
}

function wrapA4DocumentHtml(title: string, bodyHtml: string, autoPrint = false): string {
  return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" lang="vi">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    @page { size: A4; margin: 20mm 18mm 20mm 22mm; }
    body {
      font-family: "Times New Roman", Times, serif;
      font-size: 12pt;
      line-height: 1.45;
      color: #0f172a;
      margin: 0;
      padding: 0;
    }
    .doc-header {
      text-align: center;
      border-bottom: 1.5pt solid #0d9488;
      padding-bottom: 10pt;
      margin-bottom: 12pt;
    }
    .org-title {
      font-size: 11pt;
      font-weight: bold;
      text-transform: uppercase;
      color: #0f766e;
      letter-spacing: 0.3pt;
    }
    .main-title {
      font-size: 15pt;
      font-weight: bold;
      margin: 6pt 0 4pt 0;
      color: #0f172a;
    }
    .meta-line {
      font-size: 11pt;
      color: #334155;
      margin: 2pt 0;
    }
    .privacy-badge {
      display: inline-block;
      margin-top: 6pt;
      padding: 3pt 8pt;
      border: 0.75pt solid #0d9488;
      background: #f0fdfa;
      color: #115e59;
      font-size: 9.5pt;
      font-weight: bold;
    }
    .topic-box {
      background: #f8fafc;
      border-left: 3pt solid #0d9488;
      padding: 7pt 10pt;
      margin: 10pt 0 12pt 0;
      font-size: 12pt;
    }
    h2 {
      font-size: 12.5pt;
      font-weight: bold;
      color: #0f766e;
      margin: 12pt 0 5pt 0;
      text-transform: uppercase;
    }
    .sub-heading {
      font-size: 11.5pt;
      font-weight: bold;
      color: #1e293b;
      margin: 7pt 0 3pt 0;
    }
    ul {
      margin: 3pt 0 8pt 18pt;
      padding: 0;
    }
    li {
      margin-bottom: 3.5pt;
      text-align: justify;
    }
    .data-table {
      width: 100%;
      border-collapse: collapse;
      margin: 6pt 0 10pt 0;
      font-size: 11pt;
    }
    .data-table th, .data-table td {
      border: 0.75pt solid #cbd5e1;
      padding: 5pt 7pt;
      vertical-align: top;
    }
    .data-table th {
      background: #0f766e;
      color: #ffffff;
      font-weight: bold;
    }
    .notes-box {
      border: 0.75pt solid #cbd5e1;
      background: #fcfcfd;
      padding: 8pt 10pt;
      min-height: 36pt;
      text-align: justify;
    }
    .footer-note {
      font-size: 10pt;
      font-style: italic;
      color: #64748b;
      margin-top: 8pt;
    }
    .sig-table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 16pt;
      page-break-inside: avoid;
    }
    .page-break {
      page-break-before: always;
    }
    .cover-summary {
      margin-bottom: 14pt;
    }
    @media print {
      .no-print { display: none !important; }
    }
  </style>
</head>
<body>
  ${
    autoPrint
      ? `<div class="no-print" style="background:#f0fdfa;border-bottom:1px solid #99f6e4;padding:10px 16px;margin-bottom:16px;font-family:sans-serif;font-size:13px;display:flex;justify-content:space-between;align-items:center;">
          <span><strong>Bản xem trước in / Lưu PDF khổ A4</strong> — Bấm Ctrl+P hoặc nút bên phải để lưu file PDF minh chứng.</span>
          <button onclick="window.print()" style="background:#0d9488;color:#fff;border:none;border-radius:8px;padding:7px 14px;font-weight:600;cursor:pointer;">In / Lưu PDF</button>
        </div>`
      : ""
  }
  ${bodyHtml}
</body>
</html>`;
}

export function buildProjectJournalWordHtml(journal: WeeklyProjectJournal, autoPrint = false): string {
  const title = `Nhat_ky_De_an_Tuan_${journal.projectWeekNumber}_${journal.weekKey}`;
  return wrapA4DocumentHtml(title, renderSingleJournalSectionHtml(journal, true), autoPrint);
}

export function buildConsolidatedProjectJournalWordHtml(
  journals: WeeklyProjectJournal[],
  autoPrint = false,
): string {
  const sorted = [...journals].sort((a, b) => a.weekKey.localeCompare(b.weekKey));
  const summaryRows = sorted
    .map(
      (j) => `
      <tr>
        <td style="text-align:center;font-weight:bold;">Tuần ${j.projectWeekNumber} (W${j.weekNumber})</td>
        <td style="text-align:center;">${escapeHtml(j.dateRangeLabel)}</td>
        <td style="text-align:center;">${j.status === "finalized" ? "Đã chốt" : "Bản nháp"}</td>
        <td style="text-align:center;">${j.metrics.internalParticipated}/${j.metrics.internalTotal} (${j.metrics.internalRatePercent}%)</td>
        <td style="text-align:center;">${j.metrics.externalParticipated}/${j.metrics.externalTotal} (${j.metrics.externalRatePercent}%)</td>
        <td>${escapeHtml(j.title)}</td>
      </tr>`,
    )
    .join("");

  const coverHtml = `
    <div class="cover-summary">
      <div class="doc-header">
        <div class="org-title">ĐỀ ÁN PHÁT TRIỂN ĐỘI NGŨ ĐIỀU DƯỠNG HƯỚNG TỚI MÔ HÌNH BỆNH VIỆN 2030</div>
        <h1 class="main-title">SỔ NHẬT KÝ TIẾN TRÌNH ĐỀ ÁN (TỔNG HỢP THEO TUẦN)</h1>
        <div class="meta-line">
          Chuỗi minh chứng gồm <strong>${sorted.length} tuần</strong>
          (${escapeHtml(sorted[0]?.dateRangeLabel || "—")} đến ${escapeHtml(sorted[sorted.length - 1]?.dateRangeLabel || "—")})
        </div>
        <div class="meta-line">Ngày xuất sổ tổng hợp: ${escapeHtml(formatVnDateTime(new Date()))}</div>
        <div class="privacy-badge">✓ 100% PHI KỸ THUẬT · 100% ẨN DANH THÔNG TIN CÁ NHÂN NHÂN SỰ</div>
      </div>
      <h2>Tổng hợp chuỗi tuần triển khai</h2>
      <table class="data-table">
        <thead>
          <tr>
            <th style="width:13%;">Tuần Đề án</th>
            <th style="width:19%;">Thời gian</th>
            <th style="width:11%;">Trạng thái</th>
            <th style="width:13%;">Nội bộ</th>
            <th style="width:13%;">Ngoài PK</th>
            <th>Trọng tâm triển khai</th>
          </tr>
        </thead>
        <tbody>
          ${summaryRows}
        </tbody>
      </table>
    </div>`;

  const sectionsHtml = sorted
    .map(
      (j, idx) =>
        `<div class="page-break"></div>${renderSingleJournalSectionHtml(j, idx === sorted.length - 1)}`,
    )
    .join("");

  return wrapA4DocumentHtml(
    `So_Nhat_Ky_De_An_Dieu_Duong_${sorted.length}_Tuan`,
    `${coverHtml}${sectionsHtml}`,
    autoPrint,
  );
}

function triggerBrowserDownload(content: string, filename: string, mimeType: string) {
  if (typeof window === "undefined") return;
  const blob = new Blob(["\ufeff", content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadProjectJournalWord(journal: WeeklyProjectJournal) {
  const html = buildProjectJournalWordHtml(journal, false);
  const filename = `Nhat_ky_De_an_Tuan_${String(journal.projectWeekNumber).padStart(2, "0")}_${journal.weekKey}.doc`;
  triggerBrowserDownload(html, filename, "application/msword;charset=utf-8");
}

export function downloadConsolidatedProjectJournalWord(journals: WeeklyProjectJournal[]) {
  const html = buildConsolidatedProjectJournalWordHtml(journals, false);
  const filename = `So_Nhat_Ky_De_An_Dieu_Duong_Tong_Hop_${journals.length}_Tuan.doc`;
  triggerBrowserDownload(html, filename, "application/msword;charset=utf-8");
}

export function downloadProjectJournalMarkdown(journal: WeeklyProjectJournal) {
  const md = buildProjectJournalMarkdown(journal);
  const filename = `Nhat_ky_De_an_Tuan_${String(journal.projectWeekNumber).padStart(2, "0")}_${journal.weekKey}.md`;
  triggerBrowserDownload(md, filename, "text/markdown;charset=utf-8");
}

export function downloadConsolidatedProjectJournalMarkdown(journals: WeeklyProjectJournal[]) {
  const md = buildConsolidatedProjectJournalMarkdown(journals);
  const filename = `So_Nhat_Ky_De_An_Dieu_Duong_Tong_Hop_${journals.length}_Tuan.md`;
  triggerBrowserDownload(md, filename, "text/markdown;charset=utf-8");
}

export function openProjectJournalPrintWindow(journal: WeeklyProjectJournal) {
  if (typeof window === "undefined") return;
  const html = buildProjectJournalWordHtml(journal, true);
  const win = window.open("", "_blank", "width=960,height=780");
  if (!win) return;
  win.document.open();
  win.document.write(html);
  win.document.close();
}

export function openConsolidatedProjectJournalPrintWindow(journals: WeeklyProjectJournal[]) {
  if (typeof window === "undefined") return;
  const html = buildConsolidatedProjectJournalWordHtml(journals, true);
  const win = window.open("", "_blank", "width=960,height=780");
  if (!win) return;
  win.document.open();
  win.document.write(html);
  win.document.close();
}
