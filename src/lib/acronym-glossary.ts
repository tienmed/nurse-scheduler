/**
 * [QWEN3] Từ điển chuẩn các từ viết tắt / thuật ngữ nước ngoài dùng trên
 * Khảo sát Năng lực (/phat-trien) và Tập san Điều dưỡng (Web & Email).
 *
 * Quy tắc: .agents/rules/ui_acronym_tooltip_rule.md
 */

export interface AcronymEntry {
  term: string;
  fullEn: string;
  meaningVi: string;
}

export const FOREIGN_ACRONYM_GLOSSARY: AcronymEntry[] = [
  // Chú ý: đặt các cụm dài hơn trước cụm ngắn hơn (VD: I-CVI trước CVI, Teach-Back trước các từ ngắn)
  {
    term: "EBP Education",
    fullEn: "Evidence-Based Practice Education",
    meaningVi: "Đào tạo và ứng dụng thực hành dựa trên bằng chứng khoa học vào chăm sóc điều dưỡng hằng ngày",
  },
  {
    term: "EBP Mentor",
    fullEn: "Evidence-Based Practice Mentor",
    meaningVi: "Điều dưỡng cố vấn hỗ trợ đồng nghiệp đa vị trí tra cứu và áp dụng thực hành dựa trên bằng chứng",
  },
  {
    term: "TeamSTEPPS",
    fullEn: "Team Strategies and Tools to Enhance Performance and Patient Safety",
    meaningVi: "Bộ chiến lược và công cụ làm việc nhóm y khoa nâng cao hiệu quả phối hợp và an toàn người bệnh",
  },
  {
    term: "Teach-Back",
    fullEn: "Teach-Back Method",
    meaningVi: "Kỹ thuật kiểm tra mức độ hiểu bằng cách mời người bệnh nhắc lại hướng dẫn chăm sóc bằng lời của mình",
  },
  {
    term: "Mentorship",
    fullEn: "Clinical Mentorship",
    meaningVi: "Kèm cặp và dẫn dắt nghề nghiệp có cấu trúc giữa điều dưỡng giàu kinh nghiệm với điều dưỡng mới",
  },
  {
    term: "Preceptor",
    fullEn: "Clinical Preceptor",
    meaningVi: "Điều dưỡng hướng dẫn thực hành lâm sàng trực tiếp tại phòng khám cho đồng nghiệp mới",
  },
  {
    term: "Triage",
    fullEn: "Clinical Triage",
    meaningVi: "Phân loại mức độ ưu tiên người bệnh theo tình trạng lâm sàng để xử trí kịp thời",
  },
  {
    term: "I-CVI",
    fullEn: "Item-level Content Validity Index",
    meaningVi: "Chỉ số giá trị nội dung theo từng câu hỏi (thước đo mức độ đồng thuận của hội đồng chuyên gia)",
  },
  {
    term: "AIDET",
    fullEn: "Acknowledge – Introduce – Duration – Explanation – Thank you",
    meaningVi: "Mô hình 5 bước giao tiếp y khoa: Chào hỏi – Giới thiệu – Thông báo thời gian – Giải thích – Cảm ơn",
  },
  {
    term: "HEART",
    fullEn: "Hear – Empathize – Apologize – Resolve – Thank",
    meaningVi: "Mô hình 5 bước xử lý bức xúc người bệnh: Lắng nghe – Đồng cảm – Xin lỗi – Giải quyết – Cảm ơn",
  },
  {
    term: "SBAR",
    fullEn: "Situation – Background – Assessment – Recommendation",
    meaningVi: "Khung bàn giao thông tin y khoa chuẩn: Tình huống – Bối cảnh – Đánh giá – Đề xuất",
  },
  {
    term: "IPSG",
    fullEn: "International Patient Safety Goals",
    meaningVi: "6 Mục tiêu An toàn Người bệnh Quốc tế (nhận diện đúng người bệnh, giao tiếp hiệu quả, an toàn thuốc...)",
  },
  {
    term: "PDCA",
    fullEn: "Plan – Do – Check – Act",
    meaningVi: "Chu trình cải tiến chất lượng liên tục: Lập kế hoạch – Thực hiện – Kiểm tra – Điều chỉnh",
  },
  {
    term: "HIS",
    fullEn: "Hospital Information System",
    meaningVi: "Hệ thống phần mềm quản lý thông tin bệnh viện / phòng khám",
  },
  {
    term: "EMR",
    fullEn: "Electronic Medical Record",
    meaningVi: "Hồ sơ bệnh án điện tử lưu trữ thông tin khám chữa bệnh trên hệ thống số",
  },
  {
    term: "ECG",
    fullEn: "Electrocardiogram",
    meaningVi: "Điện tâm đồ (kỹ thuật ghi lại hoạt động điện học của tim)",
  },
  {
    term: "CME",
    fullEn: "Continuing Medical Education",
    meaningVi: "Đào tạo / cập nhật kiến thức y khoa liên tục để duy trì giấy phép hành nghề",
  },
  {
    term: "CBE",
    fullEn: "Competency-Based Education",
    meaningVi: "Đào tạo dựa trên năng lực — chú trọng khả năng làm chủ thực hành thay vì chỉ học thuộc lý thuyết",
  },
  {
    term: "SJT",
    fullEn: "Situational Judgment Test",
    meaningVi: "Phương pháp đánh giá năng lực qua tình huống thực tế nghề nghiệp (không phải thi học thuộc)",
  },
  {
    term: "TSAM",
    fullEn: "Tiered Skills Acquisition Model",
    meaningVi: "Mô hình định hướng và đào tạo kỹ năng phân tầng theo từng nấc độ khó cho nhân sự mới hoặc luân chuyển vị trí",
  },
  {
    term: "EBN",
    fullEn: "Evidence-Based Nursing",
    meaningVi: "Thực hành điều dưỡng dựa trên bằng chứng khoa học cập nhật kết hợp kinh nghiệm lâm sàng",
  },
  {
    term: "EBP",
    fullEn: "Evidence-Based Practice",
    meaningVi: "Thực hành dựa trên bằng chứng — kết hợp nghiên cứu khoa học cập nhật, kinh nghiệm chuyên môn và mong muốn người bệnh",
  },
  {
    term: "ICN",
    fullEn: "International Council of Nurses",
    meaningVi: "Hội đồng Điều dưỡng Quốc tế — tổ chức đại diện toàn cầu của ngành điều dưỡng",
  },
  {
    term: "WHO",
    fullEn: "World Health Organization",
    meaningVi: "Tổ chức Y tế Thế giới",
  },
  {
    term: "NLN",
    fullEn: "National League for Nursing",
    meaningVi: "Liên đoàn Điều dưỡng Quốc gia Hoa Kỳ (đơn vị ban hành chuẩn năng lực người hướng dẫn điều dưỡng)",
  },
  {
    term: "JCI",
    fullEn: "Joint Commission International",
    meaningVi: "Tổ chức thẩm định chất lượng và an toàn người bệnh y tế chuẩn quốc tế",
  },
  {
    term: "MCQ",
    fullEn: "Multiple-Choice Question",
    meaningVi: "Câu hỏi trắc nghiệm nhiều lựa chọn",
  },
  {
    term: "SOP",
    fullEn: "Standard Operating Procedure",
    meaningVi: "Quy trình thao tác chuẩn tại cơ sở y tế",
  },
  {
    term: "PWA",
    fullEn: "Progressive Web App",
    meaningVi: "Ứng dụng web có thể cài trực tiếp lên màn hình điện thoại và nhận thông báo nhắc việc",
  },
  {
    term: "DOI",
    fullEn: "Digital Object Identifier",
    meaningVi: "Mã định danh số duy nhất dùng để tra cứu bài báo hoặc tài liệu khoa học quốc tế chính thống",
  },
  {
    term: "5S",
    fullEn: "Sort – Set in order – Shine – Standardize – Sustain",
    meaningVi: "Phương pháp quản lý không gian làm việc gọn gàng, sạch đẹp: Sàng lọc – Sắp xếp – Sạch sẽ – Săn sóc – Sẵn sàng",
  },
  {
    term: "NANDA-I",
    fullEn: "NANDA International Nursing Diagnoses",
    meaningVi: "Hệ thống phân loại Chẩn đoán điều dưỡng quốc tế (gọi tên đáp ứng của người bệnh trước vấn đề sức khỏe để điều dưỡng lập kế hoạch chăm sóc)",
  },
  {
    term: "NOC",
    fullEn: "Nursing Outcomes Classification",
    meaningVi: "Hệ thống Phân loại Kết quả Điều dưỡng (đo lường tiến triển của người bệnh theo thang điểm Likert 5 mức trước và sau chăm sóc)",
  },
  {
    term: "NIC",
    fullEn: "Nursing Interventions Classification",
    meaningVi: "Hệ thống Phân loại Can thiệp Điều dưỡng (chuẩn hóa các hành động và biện pháp chăm sóc do điều dưỡng thực hiện)",
  },
  {
    term: "NNN",
    fullEn: "NANDA-I, NOC, and NIC Linkages",
    meaningVi: "Bộ ba ngôn ngữ điều dưỡng chuẩn hóa quốc tế liên kết Chẩn đoán (NANDA-I) – Kết quả (NOC) – Can thiệp (NIC)",
  },
  // [QWEN3] Thuật ngữ chuyên ngành Khử khuẩn – Tiệt khuẩn (QĐ 4079/QĐ-BYT)
  {
    term: "TKTT",
    fullEn: "Central Sterile Services Department (Tiêu chuẩn Việt Nam)",
    meaningVi: "Đơn vị Tiệt khuẩn tập trung — bộ phận tiếp nhận, làm sạch, đóng gói, khử khuẩn/tiệt khuẩn và cấp phát dụng cụ vô khuẩn cho toàn cơ sở",
  },
  {
    term: "CSSD",
    fullEn: "Central Sterile Services Department",
    meaningVi: "Đơn vị Tiệt khuẩn tập trung (khu Thanh trùng) thực hiện tái xử lý dụng cụ, thiết bị y tế theo quy trình một chiều",
  },
  {
    term: "IUSS",
    fullEn: "Immediate-Use Steam Sterilization",
    meaningVi: "Tiệt khuẩn hơi nước sử dụng ngay — chỉ áp dụng trong tình huống khẩn cấp đặc biệt khi không có dụng cụ thay thế, không thay thế quy trình đóng gói chuẩn",
  },
  {
    term: "PCD",
    fullEn: "Process Challenge Device",
    meaningVi: "Thiết bị thử thách quy trình tiệt khuẩn — mô phỏng điều kiện khó thấm hơi/khí nhất để đánh giá hiệu quả thực sự của mẻ tiệt khuẩn",
  },
  {
    term: "MEC",
    fullEn: "Minimum Effective Concentration",
    meaningVi: "Nồng độ hiệu lực tối thiểu của dung dịch hóa chất khử khuẩn mức độ cao (cần kiểm tra bằng que thử trước mỗi ca/ngày sử dụng)",
  },
  {
    term: "IFU",
    fullEn: "Instructions for Use",
    meaningVi: "Hướng dẫn sử dụng, làm sạch, khử khuẩn và tiệt khuẩn chính thức từ nhà sản xuất cho từng dụng cụ/thiết bị y tế",
  },
  {
    term: "ACH",
    fullEn: "Air Changes per Hour",
    meaningVi: "Số lần trao đổi không khí mỗi giờ — chỉ số kiểm soát thông khí và áp suất phòng sạch tại các phân khu của Đơn vị TKTT",
  },
  {
    term: "BI",
    fullEn: "Biological Indicator",
    meaningVi: "Chỉ thị sinh học (ống bào tử vi khuẩn chuẩn) dùng để kiểm định khả năng tiêu diệt vi sinh vật của chu trình tiệt khuẩn",
  },
  {
    term: "CI",
    fullEn: "Chemical Indicator",
    meaningVi: "Chỉ thị hóa học (băng/thẻ đổi màu) dùng để theo dõi sự phơi nhiễm với các thông số tiệt khuẩn ở bên ngoài và bên trong từng gói dụng cụ",
  },
  {
    term: "AI",
    fullEn: "Artificial Intelligence",
    meaningVi: "Trí tuệ nhân tạo hỗ trợ gợi ý, tổng hợp thông tin (không thay thế quyết định chuyên môn của nhân viên y tế)",
  },
];

const GLOSSARY_MAP = new Map<string, AcronymEntry>(
  FOREIGN_ACRONYM_GLOSSARY.map((entry) => [entry.term, entry]),
);

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Sắp xếp theo độ dài giảm dần để luôn khớp cụm dài trước
const SORTED_TERMS = [...FOREIGN_ACRONYM_GLOSSARY]
  .map((e) => e.term)
  .sort((a, b) => b.length - a.length);

// Ranh giới Unicode chuẩn (không khớp khi nằm giữa một từ khác)
const ACRONYM_REGEX = new RegExp(
  `(?<![\\p{L}\\p{N}_-])(${SORTED_TERMS.map(escapeRegex).join("|")})(?![\\p{L}\\p{N}_-])`,
  "gu",
);

export type AcronymToken =
  | { type: "text"; value: string }
  | { type: "acronym"; value: string; entry: AcronymEntry };

/**
 * Tách chuỗi văn bản thành các phần text thường và từ viết tắt nước ngoài có giải thích.
 */
export function tokenizeTextWithAcronyms(text: string): AcronymToken[] {
  if (!text) return [];
  const tokens: AcronymToken[] = [];
  let lastIndex = 0;
  ACRONYM_REGEX.lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = ACRONYM_REGEX.exec(text)) !== null) {
    const start = match.index;
    const matchedTerm = match[1];
    const entry = GLOSSARY_MAP.get(matchedTerm);
    if (!entry) continue;

    if (start > lastIndex) {
      tokens.push({ type: "text", value: text.slice(lastIndex, start) });
    }
    tokens.push({ type: "acronym", value: matchedTerm, entry });
    lastIndex = start + matchedTerm.length;
  }

  if (lastIndex < text.length) {
    tokens.push({ type: "text", value: text.slice(lastIndex) });
  }
  return tokens;
}

function escapeAttr(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * Bọc các từ viết tắt nước ngoài trong chuỗi đã escapeHtml bằng thẻ <abbr title="...">
 * dùng cho Email HTML Tập san Điều dưỡng (an toàn với HTML entities như &amp; / &quot;).
 */
export function annotateAcronymsHtml(escapedHtml: string): string {
  if (!escapedHtml) return "";
  // Tách các HTML entity (&...;) để không bao giờ match bên trong entity
  return escapedHtml
    .split(/(&[a-zA-Z0-9#]+;)/g)
    .map((part) => {
      if (!part || (part.startsWith("&") && part.endsWith(";"))) {
        return part;
      }
      ACRONYM_REGEX.lastIndex = 0;
      return part.replace(ACRONYM_REGEX, (fullMatch) => {
        const entry = GLOSSARY_MAP.get(fullMatch);
        if (!entry) return fullMatch;
        const tooltip = escapeAttr(`${entry.fullEn} — ${entry.meaningVi}`);
        return `<abbr title="${tooltip}" style="text-decoration: underline dotted #0d9488; text-underline-offset: 2px; cursor: help;">${fullMatch}</abbr>`;
      });
    })
    .join("");
}
