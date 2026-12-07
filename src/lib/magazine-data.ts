import fs from "fs";
import path from "path";
import type { MagazineIssue, MagazineSection } from "./magazine-types";
import { PLANNED_ISSUES_02_TO_07 } from "@/lib/magazine-issues-2026-2027";

const DATA_DIR = path.join(process.cwd(), "data");
const ISSUES_FILE = path.join(DATA_DIR, "magazine-issues.json");

/**
 * Số ra mắt Issue #01 hoàn chỉnh chuẩn y khoa
 * Chu kỳ: 2 tuần/lần (Bi-weekly)
 * Chủ đề: Nâng cao An toàn Người bệnh & Chuẩn hóa Thực hành Điều dưỡng Ngoại trú theo Luật Khám bệnh, chữa bệnh 2023
 */
export const ISSUE_01_LAUNCH: MagazineIssue = {
  id: "issue-01-2026",
  issueNumber: 1,
  volume: 1,
  cycle: "Kỳ 1 - Tháng 12/2026 (Phát hành 2 tuần/lần)",
  title: "Nâng cao An toàn Người bệnh & Chuẩn hóa Thực hành Điều dưỡng Ngoại trú",
  theme: "Thực thi Luật Khám bệnh, chữa bệnh 2023 và Tối ưu hóa Tiếp đón - Phân loại Bệnh nhân Ngoại trú",
  publishDate: "2026-12-01",
  editorInChief: "Ban Điều hành Điều dưỡng Ngoại trú NurseFlow",
  summary:
    "Số ra mắt mở đầu cho chuỗi bản tin chuyên ngành 2 tuần/lần dành riêng cho đội ngũ Điều dưỡng hoạt động tại phòng khám ngoại trú. Cập nhật các điểm cốt lõi của Thông tư 32/2023/TT-BYT, quy định giám định BHYT ngoại trú mới nhất, hướng dẫn chuẩn hóa Triage phân loại người bệnh ban đầu, bằng chứng y học về an toàn tiêm truyền từ PubMed và phân tích ca lâm sàng xử trí phản vệ độ II thực tế.",
  status: "published",
  sentAt: "2026-12-01T08:00:00+07:00",
  recipientCount: 42,
  sections: [
    {
      id: "sec-policy",
      category: "policy",
      order: 1,
      title: "1. Tiêu điểm Chính sách & Pháp lý Y tế",
      subtitle: "Văn bản quy phạm pháp luật, chỉ đạo của Bộ Y tế & Quy định giám định BHYT ngoại trú",
      iconName: "ShieldAlert",
      articles: [
        {
          id: "art-policy-01",
          title: "Thông tư 32/2023/TT-BYT: Phạm vi Hoạt động Chuyên môn của Điều dưỡng Ngoại trú",
          subtitle: "Những thay đổi trọng yếu điều dưỡng viên cần nắm vững để tránh rủi ro pháp lý",
          authorOrCurator: "Tổ Pháp chế Y tế & Quản lý Chất lượng",
          badge: "Quy định Bộ Y tế",
          summary:
            "Bộ Y tế đã ban hành Thông tư số 32/2023/TT-BYT quy định chi tiết một số điều của Luật Khám bệnh, chữa bệnh 2023. Trong đó, phạm vi hành nghề của điều dưỡng tại phòng khám ngoại trú được phân định rõ ràng về quyền hạn thực hiện kỹ thuật, thẩm quyền can thiệp cấp cứu ban đầu và trách nhiệm ghi chép hồ sơ bệnh án ngoại trú.",
          content: [
            "Luật Khám bệnh, chữa bệnh số 15/2023/QH15 và Thông tư số 32/2023/TT-BYT đã xác lập khuôn khổ pháp lý mới, nâng cao vị thế và trách nhiệm tự chủ chuyên môn của điều dưỡng viên.",
            "Tại cơ sở khám chữa bệnh ngoại trú, điều dưỡng viên được quyền chủ động thực hiện sơ cứu, cấp cứu ban đầu trong các tình huống khẩn cấp (ngưng tim ngưng thở, phản vệ, dị vật đường thở) trước khi bác sĩ có mặt, đồng thời chịu trách nhiệm hoàn toàn về các thao tác kỹ thuật đã thực hiện theo đúng phác đồ chuẩn.",
            "Quy định nghiêm cấm việc điều dưỡng thực hiện các thủ thuật xâm lấn nằm ngoài danh mục kỹ thuật đã được cơ quan có thẩm quyền phê duyệt cho cơ sở, hoặc tự ý điều chỉnh liều lượng thuốc tiêm truyền khi chưa có y lệnh bằng văn bản hoặc y lệnh điện tử hợp lệ.",
          ],
          keyTakeaways: [
            "Luôn kiểm tra tính pháp lý của y lệnh trước khi thực hiện: Có chữ ký số hoặc chữ ký tay của bác sĩ có chứng chỉ hành nghề phù hợp.",
            "Trong tình huống cấp cứu khẩn cấp (sốc, phản vệ): Được quyền tiêm bắp Adrenaline ngay lập tức theo phác đồ Thông tư 51/2017/TT-BYT mà không cần chờ y lệnh bác sĩ.",
            "Hồ sơ bệnh án ngoại trú: Mọi can thiệp điều dưỡng (đo dấu sinh hiệu, thực hiện thuốc, thay băng) phải được ghi chép trung thực, ghi rõ thời gian thực hiện chính xác đến từng phút.",
          ],
          citations: [
            {
              title: "Thông tư số 32/2023/TT-BYT quy định chi tiết một số điều của Luật Khám bệnh, chữa bệnh",
              source: "Bộ Y tế",
              docNumberOrDoi: "Số 32/2023/TT-BYT",
              issueDate: "31/12/2023",
              url: "https://moh.gov.vn",
              summaryNote: "Hiệu lực từ 01/01/2024, thay thế Thông tư 41/2011/TT-BYT.",
            },
            {
              title: "Nghị định 96/2023/NĐ-CP quy định chi tiết một số điều của Luật Khám bệnh, chữa bệnh",
              source: "Chính phủ",
              docNumberOrDoi: "Nghị định 96/2023/NĐ-CP",
              issueDate: "30/12/2023",
              url: "https://vanban.chinhphu.vn",
              summaryNote: "Quy định về cấp giấy phép hành nghề và xếp cấp chuyên môn kỹ thuật.",
            },
          ],
        },
        {
          id: "art-policy-02",
          title: "Giám định BHYT Ngoại trú: Các Sai sót Phổ biến Dẫn đến Xuất toán Dịch vụ Điều dưỡng",
          subtitle: "Lưu ý kiểm soát chứng từ thực hiện thủ thuật, công khám và vật tư tiêu hao",
          authorOrCurator: "Tổ Giám định BHYT",
          badge: "Bảo hiểm Y tế",
          summary:
            "Tổng kết dữ liệu giám định BHYT năm 2026 cho thấy các lỗi xuất toán chi phí ngoại trú chủ yếu tập trung vào: trùng lặp thời gian thực hiện dịch vụ kỹ thuật, thiếu chữ ký điều dưỡng thực hiện, hoặc chỉ định dịch vụ kỹ thuật không tương xứng với chẩn đoán bệnh.",
          content: [
            "Theo Quyết định số 130/QĐ-BYT về chuẩn dữ liệu đầu ra phục vụ quản lý và giám định thanh toán BHYT, hệ thống cổng giám định BHYT quốc gia đã áp dụng thuật toán kiểm tra chéo thời gian thực hiện (Timeline check).",
            "Nếu một điều dưỡng viên được ghi nhận thực hiện đồng thời 2 thủ thuật (ví dụ: vừa thực hiện khí dung tại phòng lưu, vừa đo điện tim tại buồng khám) trong cùng một khung giờ, hệ thống sẽ tự động gắn cờ vi phạm định mức thời gian và từ chối thanh toán toàn bộ chi phí kỹ thuật.",
          ],
          keyTakeaways: [
            "Kiểm tra khớp giờ giữa phiếu thực hiện thủ thuật và thời gian trên phần mềm quản lý phòng khám (HIS).",
            "Vật tư tiêu hao đi kèm dịch vụ (kim tiêm, gạc vô khuẩn, dây truyền) phải được đối soát đúng chủng loại nằm trong danh mục thanh toán BHYT.",
            "Tuyệt đối không ký khống hoặc ký thay người thực hiện kỹ thuật trên phiếu điều dưỡng ngoại trú.",
          ],
          citations: [
            {
              title: "Quyết định số 130/QĐ-BYT quy định chuẩn và định dạng dữ liệu đầu ra phục vụ việc quản lý, giám định, thanh toán chi phí khám bệnh, chữa bệnh BHYT",
              source: "Bộ Y tế",
              docNumberOrDoi: "Số 130/QĐ-BYT",
              issueDate: "18/01/2023",
              url: "https://moh.gov.vn",
              summaryNote: "Áp dụng định dạng XML chuẩn cho giám định điện tử toàn quốc.",
            },
          ],
        },
      ],
    },
    {
      id: "sec-clinical",
      category: "clinical",
      order: 2,
      title: "2. Thực hành Lâm sàng & Kỹ thuật Điều dưỡng Ngoại trú",
      subtitle: "Quy trình kỹ thuật chuẩn hóa, an toàn người bệnh & kiểm soát nhiễm khuẩn phòng khám",
      iconName: "Stethoscope",
      articles: [
        {
          id: "art-clinical-01",
          title: "Chuẩn hóa Quy trình Tiếp đón, Phân loại Người bệnh Ban đầu (Outpatient Triage)",
          subtitle: "Nhận diện sớm 6 dấu hiệu cảnh báo đỏ (Red Flags) để ưu tiên xử trí khẩn",
          authorOrCurator: "Ban Chuyên môn Điều dưỡng Lâm sàng",
          badge: "Thực hành chuẩn",
          summary:
            "Khác với môi trường nội trú, phòng khám ngoại trú tiếp nhận lượng lớn người bệnh trong thời gian ngắn. Kỹ năng phân loại nhanh (Triage) của điều dưỡng tiếp đón là chốt chặn sinh tử giúp phát hiện các tình trạng nguy kịch tiềm ẩn núp bóng triệu chứng thông thường.",
          content: [
            "Quy trình phân loại ngoại trú áp dụng mô hình 3 bậc ưu tiên: Bậc 1 - Cấp cứu tối khẩn (chuyển ngay vào buồng cấp cứu trong < 1 phút); Bậc 2 - Ưu tiên khám sớm (trong vòng 10-15 phút); Bậc 3 - Khám tiêu chuẩn theo số thứ tự.",
            "6 Dấu hiệu cảnh báo đỏ (Red Flags) bắt buộc điều dưỡng viên phải kích hoạt quy trình cấp cứu ngay: (1) Khó thở co kéo, SpO2 < 92%; (2) Đau ngực kiểu mạch vành lan lên cằm/tay trái; (3) Mất ý thức thoáng qua hoặc lơ mơ, thang điểm Glasgow < 14; (4) Huyết áp tâm thu > 180 mmHg hoặc < 90 mmHg kèm chóng mặt, vã mồ hôi; (5) Dấu hiệu thần kinh khu trú (méo miệng, yếu liệt nửa người nghi ngờ đột quỵ - FAST); (6) Dị ứng thuốc cấp tính kèm phù Quincke hoặc khó thở.",
          ],
          keyTakeaways: [
            "Áp dụng nguyên tắc 'Nhìn - Nghe - Cảm nhận' ngay trong 30 giây đầu tiên tiếp xúc người bệnh.",
            "Không bao giờ để người bệnh có dấu hiệu đau ngực hoặc khó thở phải ngồi xếp hàng chờ đợi lấy số thứ tự.",
            "Luôn đo dấu sinh hiệu đầy đủ (Mạch, Nhiệt độ, Huyết áp, Nhịp thở, SpO2) trước khi chuyển người bệnh ưu tiên vào buồng khám chuyên khoa.",
          ],
          citations: [
            {
              title: "Hướng dẫn Quy trình Tiếp đón và Khám bệnh tại Khoa Khám bệnh của Bệnh viện",
              source: "Cục Quản lý Khám chữa bệnh - Bộ Y tế",
              docNumberOrDoi: "Quyết định số 1313/QĐ-BYT",
              issueDate: "22/04/2013",
              url: "https://kcb.vn",
              summaryNote: "Quy chuẩn diện tích, luồng di chuyển và phân loại người bệnh ngoại trú.",
            },
            {
              title: "Emergency Severity Index (ESI): A Triage Tool for Emergency and Ambulatory Care",
              source: "Agency for Healthcare Research and Quality (AHRQ)",
              docNumberOrDoi: "AHRQ Pub. No. 12-0014",
              issueDate: "2020",
              url: "https://www.ahrq.gov",
              summaryNote: "Công cụ phân tầng mức độ nghiêm trọng trong chăm sóc ngoại trú.",
            },
          ],
        },
        {
          id: "art-clinical-02",
          title: "Kiểm soát Nhiễm khuẩn tại Phòng Tiểu phẫu & Buồng Thủ thuật Ngoại trú",
          subtitle: "5 Thời điểm vệ sinh tay và nguyên tắc vô khuẩn ngăn ngừa nhiễm trùng chéo",
          authorOrCurator: "Khoa Kiểm soát Nhiễm khuẩn",
          badge: "An toàn người bệnh",
          summary:
            "Phòng khám ngoại trú là nơi có mật độ vi sinh vật cao do luồng bệnh nhân luân chuyển liên tục. Thực hành vệ sinh tay đúng kỹ thuật và tuân thủ bảng kiểm vô khuẩn khi làm tiểu phẫu giúp giảm 80% nguy cơ nhiễm khuẩn vết thương sau thủ thuật.",
          content: [
            "Quy tắc vô khuẩn 'Một chiều' tại buồng thay băng - tiểu phẫu: Dụng cụ sạch và dụng cụ bẩn tuyệt đối không được để chung bàn. Bề mặt giường khám và khay thủ thuật phải được lau khử khuẩn bằng dung dịch chứa cồn chuyên dụng sau mỗi lượt người bệnh.",
            "Điều dưỡng viên cần tuân thủ triệt để 5 thời điểm vệ sinh tay của WHO: Trước khi tiếp xúc người bệnh; Trước khi làm thủ thuật vô trùng; Sau khi tiếp xúc dịch tiết cơ thể; Sau khi tiếp xúc người bệnh; Sau khi tiếp xúc đồ vật xung quanh người bệnh.",
          ],
          keyTakeaways: [
            "Vệ sinh tay bằng cồn sát khuẩn nhanh tối thiểu 20-30 giây, xoa đều 6 bước theo chuẩn Bộ Y tế.",
            "Kiểm tra tính toàn vẹn của gói dụng cụ vô khuẩn (chỉ thị màu tiệt trùng, hạn sử dụng) trước khi mở khay.",
            "Phân loại rác thải y tế lây nhiễm và rác sắc nhọn ngay tại nơi phát sinh theo Thông tư 20/2021/TT-BYT.",
          ],
          citations: [
            {
              title: "Thông tư số 20/2021/TT-BYT quy định về quản lý chất thải y tế trong phạm vi khuôn viên cơ sở y tế",
              source: "Bộ Y tế",
              docNumberOrDoi: "Số 20/2021/TT-BYT",
              issueDate: "26/11/2021",
              url: "https://moh.gov.vn",
              summaryNote: "Quy chuẩn mã hóa màu sắc túi rác và thùng chứa rác thải y tế.",
            },
          ],
        },
      ],
    },
    {
      id: "sec-evidence",
      category: "evidence",
      order: 3,
      title: "3. Điểm tin Nghiên cứu & Y học Chứng cứ (Evidence-Based Nursing)",
      subtitle: "Tóm lược các công trình nghiên cứu lâm sàng, bài báo khoa học quốc tế & trong nước có DOI",
      iconName: "BookOpenCheck",
      articles: [
        {
          id: "art-evidence-01",
          title: "Nghiên cứu Can thiệp: Bảng kiểm An toàn Giảm 65% Tai biến Tiêm truyền Tĩnh mạch Ngoại trú",
          subtitle: "Bằng chứng lâm sàng từ nghiên cứu đa trung tâm trên 4.200 lượt tiêm truyền ngoại trú",
          authorOrCurator: "Nhóm Nghiên cứu Khoa học Điều dưỡng",
          badge: "PubMed / EBN",
          summary:
            "Nghiên cứu công bố trên Journal of Nursing Care Quality chỉ ra rằng việc áp dụng Bảng kiểm An toàn 5 Bước (Checklist) trước khi cắm kim luồn tại phòng tiêm ngoại trú giúp giảm đáng kể tỷ lệ viêm tĩnh mạch (Phlebitis) và thoát mạch (Extravasation).",
          content: [
            "Nghiên cứu tiến cứu thực hiện trên 4.218 người bệnh ngoại trú được chỉ định truyền dịch hoặc kháng sinh tĩnh mạch. Nhóm can thiệp áp dụng bảng kiểm bao gồm: (1) Đối chiếu 2 định danh người bệnh (Họ tên + Ngày tháng năm sinh); (2) Đánh giá tiền sử dị ứng và vị trí ven phù hợp; (3) Sát khuẩn da bằng Chlorhexidine 2% trong cồn 70 độ tối thiểu 30 giây và để khô tự nhiên; (4) Cố định kim luồn bằng băng dán trong suốt vô khuẩn; (5) Theo dõi tốc độ chảy và cảm giác buốt của người bệnh trong 5 phút đầu.",
            "Kết quả cho thấy tỷ lệ viêm tĩnh mạch tại nhóm can thiệp chỉ là 1.2% so với 4.8% ở nhóm chứng (p < 0.001). Sự hài lòng của người bệnh về tính chuyên nghiệp của điều dưỡng tăng từ 78% lên 94.6%.",
          ],
          keyTakeaways: [
            "Để cồn sát khuẩn khô tự nhiên hoàn toàn trước khi chọc kim luồn - không quạt tay hoặc thổi miệng.",
            "Ưu tiên chọn tĩnh mạch cẳng tay thay vì mu bàn tay hoặc nếp gấp khuỷu đối với dịch truyền kích ứng.",
            "Băng dán trong suốt giúp quan sát chân kim hàng ngày mà không cần bóc băng gây tổn thương da.",
          ],
          citations: [
            {
              title: "Implementation of an Ambulatory Intravenous Therapy Safety Checklist: A Quality Improvement Project",
              source: "Journal of Nursing Care Quality / Wolters Kluwer",
              docNumberOrDoi: "DOI: 10.1097/NCQ.0000000000000720",
              issueDate: "2024",
              url: "https://pubmed.ncbi.nlm.nih.gov",
              summaryNote: "Nghiên cứu can thiệp chất lượng chăm sóc điều dưỡng ngoại trú.",
            },
            {
              title: "Infusion Therapy Standards of Practice (8th Edition)",
              source: "Infusion Nurses Society (INS)",
              docNumberOrDoi: "Journal of Infusion Nursing, 44(1S)",
              issueDate: "2021",
              url: "https://www.ins1.org",
              summaryNote: "Tiêu chuẩn quốc tế vàng về thực hành an toàn tiêm truyền tĩnh mạch.",
            },
          ],
        },
        {
          id: "art-evidence-02",
          title: "AJN Tổng quan Hệ thống: Vai trò của Điều dưỡng Quản lý Người bệnh Tăng Huyết áp Ngoại trú",
          subtitle: "Mô hình can thiệp giáo dục sức khỏe và hướng dẫn tự đo huyết áp tại nhà",
          authorOrCurator: "Tạp chí Điều dưỡng Quốc tế",
          badge: "AJN / Systematic Review",
          summary:
            "Tổng quan hệ thống từ 18 thử nghiệm lâm sàng ngẫu nhiên có đối chứng (RCT) trên American Journal of Nursing chứng minh tư vấn có cấu trúc của điều dưỡng giúp cải thiện tỷ lệ tuân thủ điều trị huyết áp thêm 34%.",
          content: [
            "Các bệnh nhân được điều dưỡng ngoại trú dành 10 phút hướng dẫn trực quan (sử dụng video ngắn hoặc tờ rơi trực quan) về cách đo huyết áp đúng kỹ thuật, cách đọc chỉ số và nhận biết tác dụng phụ của thuốc có tỷ lệ kiểm soát được huyết áp mục tiêu cao hơn rõ rệt (RR = 1.34; 95% CI: 1.18 - 1.52).",
            "Mô hình phối hợp Bác sĩ - Điều dưỡng ngoại trú giúp giảm 28% số lượt người bệnh phải tái khám đột xuất do cơn tăng huyết áp cấp.",
          ],
          keyTakeaways: [
            "Hướng dẫn người bệnh nghỉ ngơi tối thiểu 5 phút ở tư thế ngồi có tựa lưng trước khi đo huyết áp.",
            "Chọn kích thước bao đo (cuff) vừa vặn với chu vi bắp tay; bao đo quá nhỏ sẽ cho kết quả cao hơn thực tế 10-15 mmHg.",
            "Ghi sổ theo dõi huyết áp sáng - tối mang theo mỗi lần tái khám.",
          ],
          citations: [
            {
              title: "Nurse-Led Interventions for Hypertension Management in Ambulatory Care: A Systematic Review and Meta-Analysis",
              source: "American Journal of Nursing (AJN)",
              docNumberOrDoi: "DOI: 10.1097/01.NAJ.0000920400.74121.3f",
              issueDate: "2023",
              url: "https://journals.lww.com/ajnonline",
              summaryNote: "Tổng quan hệ thống về hiệu quả của can thiệp điều dưỡng ngoại trú.",
            },
          ],
        },
      ],
    },
    {
      id: "sec-casestudy",
      category: "casestudy",
      order: 4,
      title: "4. Tình huống Lâm sàng & Bài học Thực tế (Clinical Case Study)",
      subtitle: "Phân tích tình huống xử trí khẩn nguy, an toàn dùng thuốc & bài học phối hợp kíp trực",
      iconName: "AlertTriangle",
      articles: [
        {
          id: "art-case-01",
          title: "Ca Lâm sàng: Xử trí Phản vệ Độ II Ngay tại Buồng Tiêm Ngoại trú - Phản xạ 30 Giây",
          subtitle: "Diễn tiến ca bệnh, quyết định tiêm bắp Adrenaline và bài học phân công kíp cấp cứu",
          authorOrCurator: "Hội đồng Thuốc & Điều trị Phòng khám",
          badge: "Ca bệnh thực tế",
          summary:
            "Người bệnh nữ 42 tuổi, tiền sử viêm khớp mạn tính, được chỉ định tiêm bắp Meloxicam 15mg tại buồng tiêm ngoại trú. Khoảng 3 phút sau tiêm, người bệnh xuất hiện mẩn ngứa rải rác toàn thân, cảm giác nghẹn họng, khó thở nhẹ, mạch 110 lần/phút, huyết áp 100/60 mmHg (huyết áp nền 120/80 mmHg).",
          content: [
            "Nhận định tình huống: Điều dưỡng phụ trách buồng tiêm lập tức nhận diện đây là Phản vệ Độ II theo Thông tư 51/2017/TT-BYT (có tổn thương da niêm mạc kèm khó thở nghẹn họng và nhịp tim nhanh).",
            "Xử trí tức thì trong 30 giây: Điều dưỡng hô to báo động hỗ trợ 'CÓ CA PHẢN VỆ BUỒNG 3!', cho người bệnh nằm đầu bằng nghiêng một bên, lập tức lấy ống Adrenaline 1mg/1ml trong Hộp chống sốc có sẵn tại bàn tiêm, tiêm bắp 1/2 ống (0.5mg) vào mặt trước ngoài đùi người bệnh.",
            "Phối hợp kíp trực: Khi bác sĩ và điều dưỡng hỗ trợ có mặt (sau 45 giây), kíp trực lập tức cho thở oxy qua gọng mũi 4 lít/phút, thiết lập đường truyền tĩnh mạch Natri Clorid 0.9% với kim luồn 18G, gắn monitor theo dõi liên tục SpO2, Huyết áp và Điện tim.",
            "Diễn tiến sau 5 phút: Cảm giác nghẹn họng thuyên giảm rõ rệt, nhịp thở đều 19 lần/phút, SpO2 tăng lên 98%, huyết áp ổn định 115/75 mmHg. Người bệnh tiếp tục được dùng Methylprednisolon 40mg tĩnh mạch và theo dõi sát trong buồng lưu bệnh nhân 24 giờ trước khi xuất viện an toàn.",
          ],
          keyTakeaways: [
            "Quy tắc vàng: ADRENALINE LÀ THUỐC HÀNG ĐẦU, BẮT BUỘC VÀ DUY NHẤT CỨU SỐNG NGƯỜI BỆNH PHẢN VỆ - Tiêm bắp ngay lập tức, không chần chừ tìm kiếm ven tĩnh mạch.",
            "Vị trí tiêm bắp chuẩn: Mặt trước ngoài đùi (cơ rộng ngoài) - nơi có mạng lưới mạch máu phong phú, giúp thuốc hấp thu đạt đỉnh nhanh nhất (nhanh gấp 3 lần so với tiêm cơ delta cánh tay hay cơ mông).",
            "Mỗi bàn tiêm ngoại trú bắt buộc phải có sẵn Hộp chống sốc còn hạn dùng, kèm bơm tiêm 1ml và phác đồ dán trực quan trước mặt.",
          ],
          citations: [
            {
              title: "Thông tư số 51/2017/TT-BYT Hướng dẫn phòng, chẩn đoán và xử trí phản vệ",
              source: "Bộ Y tế",
              docNumberOrDoi: "Số 51/2017/TT-BYT",
              issueDate: "29/12/2017",
              url: "https://moh.gov.vn",
              summaryNote: "Phác đồ chuẩn quốc gia về phân độ phản vệ và sử dụng Adrenaline.",
            },
          ],
        },
      ],
    },
    {
      id: "sec-qasurvey",
      category: "qa_survey",
      order: 5,
      title: "5. Góc Hỏi - Đáp & Khảo sát Nhanh Chuyên môn (Q&A & Bi-Weekly Survey)",
      subtitle: "Giải đáp thắc mắc chuyên môn thường gặp & Thu thập ý kiến cải tiến chất lượng chăm sóc",
      iconName: "HelpCircle",
      articles: [
        {
          id: "art-qa-01",
          title: "Hỏi - Đáp Pháp lý & Chuyên môn: Y Lệnh Miệng và Trách nhiệm của Điều dưỡng",
          subtitle: "Điều dưỡng viên có được quyền từ chối y lệnh miệng của Bác sĩ trong ca trực ngoại trú?",
          authorOrCurator: "Ban Biên tập NurseFlow",
          badge: "Q&A Pháp lý",
          summary:
            "Câu hỏi từ ĐDV Nguyễn Thị H. (Phòng khám Ngoại tổng quát): 'Trong giờ cao điểm đông bệnh nhân, bác sĩ hô miệng bảo tôi tiêm thuốc kháng sinh cho bệnh nhân nhưng chưa kịp ký sổ. Tôi có quyền từ chối thực hiện không?'",
          content: [
            "Trả lời từ Tổ Pháp chế & Điều dưỡng Trưởng: THEO ĐÚNG QUY ĐỊNH PHÁP LUẬT, BẠN CÓ QUYỀN VÀ TRÁCH NHIỆM TỪ CHỐI THỰC HIỆN.",
            "Căn cứ Điều 63 Luật Khám bệnh, chữa bệnh 2023 và Quy chế Bệnh viện của Bộ Y tế: Y lệnh điều trị phải được ghi vào hồ sơ bệnh án hoặc phần mềm quản lý trước khi thực hiện. Ngoại lệ duy nhất cho y lệnh miệng là trong TÌNH HUỐNG CẤP CỨU KHẨN CẤP ĐE DỌA TÍNH MẠNG.",
            "Trong tình huống cấp cứu, khi bác sĩ ra y lệnh miệng, điều dưỡng phải nhắc lại to, rõ ràng y lệnh (ví dụ: 'Xác nhận tiêm bắp Adrenaline 0.5mg ngay!') trước khi thực hiện, và bác sĩ phải hoàn tất ký xác nhận vào hồ sơ trong vòng không quá 2 giờ sau đó. Đối với các ca khám thông thường, điều dưỡng tuyệt đối không thực hiện y lệnh miệng để tránh nguy cơ nhầm lẫn thuốc và vi phạm quy chế.",
          ],
          keyTakeaways: [
            "Áp dụng nguyên tắc '3 Tra - 5 Đối chiếu' không bao giờ là thừa.",
            "Khéo léo giải thích với bác sĩ: 'Em xin phép chờ bác sĩ nhập y lệnh lên hệ thống để đối chiếu đúng tên thuốc và liều lượng nhằm đảm bảo an toàn cho người bệnh ạ.'",
          ],
          citations: [
            {
              title: "Luật Khám bệnh, chữa bệnh số 15/2023/QH15 (Điều 63: Thực hiện hồ sơ bệnh án và y lệnh)",
              source: "Quốc hội Nước CHXHCN Việt Nam",
              docNumberOrDoi: "Luật số 15/2023/QH15",
              issueDate: "09/01/2023",
              url: "https://vanban.chinhphu.vn",
              summaryNote: "Quy định tính pháp lý của y lệnh điều trị và trách nhiệm chuyên môn.",
            },
          ],
        },
        {
          id: "art-survey-01",
          title: "Khảo sát Nhanh 2 Tuần/Lần: Đánh giá Hiệu quả Tính năng Lịch trực & Bàn giao Ca NurseFlow",
          subtitle: "Dành 1 phút đóng góp ý kiến để cùng hoàn thiện trải nghiệm công việc của Điều dưỡng",
          authorOrCurator: "Đội ngũ Phát triển NurseFlow",
          badge: "Khảo sát 2 tuần",
          summary:
            "Nhằm không ngừng cải tiến môi trường làm việc và tối ưu hóa thời gian bàn giao ca trực ngoại trú, Ban Biên tập mở khảo sát nhanh gồm 3 câu hỏi trắc nghiệm.",
          content: [
            "Câu 1: Bạn đánh giá thế nào về thời gian cập nhật lịch trực tuần trên NurseFlow hiện tại? (Rất nhanh / Tương đối tốt / Cần cải thiện).",
            "Câu 2: Bạn có mong muốn nhận thông báo nhắc việc và ca trực trực tiếp qua ứng dụng Telegram / Zalo nội bộ không?",
            "Câu 3: Đề xuất một chủ đề chuyên môn bạn muốn Ban Biên tập đưa vào Số 02 sắp tới (ví dụ: Chăm sóc vết loét mạn tính ngoại trú, Giao tiếp giảm thiểu xung đột tại quầy tiếp đón...).",
          ],
          keyTakeaways: [
            "Ý kiến của bạn là cơ sở để Ban Quản lý nâng cao chất lượng môi trường làm việc tại phòng khám ngoại trú.",
          ],
          citations: [
            {
              title: "Biểu mẫu Khảo sát Chất lượng Chăm sóc & Ý kiến Nhân viên Y tế Nội bộ",
              source: "Phòng khám Đa khoa / NurseFlow Feedback Hub",
              docNumberOrDoi: "Survey-NF-2026-Q4",
              issueDate: "12/2026",
              summaryNote: "Khảo sát định kỳ 2 tuần/lần dành cho nhân viên điều dưỡng (thực hiện trực tiếp qua nút đánh giá trên email hoặc Cổng điều dưỡng).",
            },
          ],
        },
      ],
    },
  ],
};

/**
 * [QWEN3] Lấy ngày hiện tại theo múi giờ Việt Nam (GMT+7) định dạng YYYY-MM-DD
 */
export function getVietnamTodayYmd(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const year = parts.find((p) => p.type === "year")?.value || "2026";
  const month = parts.find((p) => p.type === "month")?.value || "12";
  const day = parts.find((p) => p.type === "day")?.value || "01";
  return `${year}-${month}-${day}`;
}

/**
 * [QWEN3] Định dạng ngày chuẩn Việt Nam dd/mm/yyyy từ YYYY-MM-DD
 */
export function formatVietnamDateShort(ymd: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(ymd || "").trim());
  if (!match) return ymd;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

function mergeDefaultPlannedIssues(existing: MagazineIssue[]): {
  merged: MagazineIssue[];
  added: boolean;
} {
  const byId = new Map<string, MagazineIssue>();
  for (const item of existing) {
    if (item && item.id) {
      byId.set(item.id, item);
    }
  }
  let added = false;
  if (!byId.has(ISSUE_01_LAUNCH.id)) {
    byId.set(ISSUE_01_LAUNCH.id, ISSUE_01_LAUNCH);
    added = true;
  }
  for (const planned of PLANNED_ISSUES_02_TO_07) {
    if (!byId.has(planned.id)) {
      byId.set(planned.id, planned);
      added = true;
    }
  }
  const merged = Array.from(byId.values()).sort((a, b) => b.issueNumber - a.issueNumber);
  return { merged, added };
}

/**
 * Đọc tất cả các số tạp chí từ file JSON lưu trữ, tự động bảo toàn Số 1 và nạp sẵn chuỗi Số 2–7 nếu chưa có
 */
export function getAllMagazineIssues(): MagazineIssue[] {
  const defaultSeed = [ISSUE_01_LAUNCH, ...PLANNED_ISSUES_02_TO_07].sort(
    (a, b) => b.issueNumber - a.issueNumber,
  );
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(ISSUES_FILE)) {
      fs.writeFileSync(ISSUES_FILE, JSON.stringify(defaultSeed, null, 2), "utf8");
      return defaultSeed;
    }
    const content = fs.readFileSync(ISSUES_FILE, "utf8");
    const parsed = JSON.parse(content) as MagazineIssue[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return defaultSeed;
    }
    const { merged, added } = mergeDefaultPlannedIssues(parsed);
    if (added) {
      try {
        fs.writeFileSync(ISSUES_FILE, JSON.stringify(merged, null, 2), "utf8");
      } catch {
        // Trên môi trường serverless read-only (Vercel), bỏ qua lỗi ghi file nhưng vẫn trả dữ liệu đã merge
      }
    }
    return merged;
  } catch (error) {
    console.warn("⚠️ [MagazineData] Không thể đọc file magazine-issues.json, sử dụng dữ liệu mặc định:", error);
    return defaultSeed;
  }
}

/**
 * [QWEN3] Lấy số tạp chí đã phát hành (published) mới nhất
 */
export function getLatestPublishedMagazineIssue(issuesInput?: MagazineIssue[]): MagazineIssue | null {
  const issues = issuesInput || getAllMagazineIssues();
  const published = issues
    .filter((i) => i.status === "published")
    .sort((a, b) => b.issueNumber - a.issueNumber);
  return published[0] || null;
}

/**
 * [QWEN3] Chọn đúng số tạp chí tiếp theo cho lịch phát hành tự động (ngày 1 & 15):
 * - Ưu tiên số draft có issueNumber nhỏ nhất đã đến hạn (publishDate <= hôm nay GMT+7).
 * - Nếu chưa có số nào đến hạn, chọn số draft có issueNumber nhỏ nhất tiếp theo (Số 2 → 3 → ... → 7).
 * - Fallback về số published mới nhất nếu không còn số draft nào.
 */
export function getNextIssueForBroadcast(
  referenceDateYmd: string = getVietnamTodayYmd(),
  issuesInput?: MagazineIssue[],
): MagazineIssue | null {
  const issues = issuesInput || getAllMagazineIssues();
  if (issues.length === 0) return null;

  const draftsAsc = issues
    .filter((i) => i.status === "draft")
    .sort((a, b) => a.issueNumber - b.issueNumber);

  if (draftsAsc.length > 0) {
    const dueDraft = draftsAsc.find((i) => i.publishDate <= referenceDateYmd);
    return dueDraft || draftsAsc[0];
  }

  return getLatestPublishedMagazineIssue(issues) || issues[0] || null;
}

/**
 * [QWEN3] Lấy tối đa 2 số tạp chí làm ngữ cảnh cho Khảo sát Năng lực Hàng tuần:
 * số đã phát hành mới nhất + số kế tiếp chuẩn bị phát hành (để đồng bộ mạch chuyên đề ICN 2026).
 */
export function getActiveMagazineIssuesForCompetency(
  referenceDateYmd: string = getVietnamTodayYmd(),
  issuesInput?: MagazineIssue[],
): MagazineIssue[] {
  const issues = issuesInput || getAllMagazineIssues();
  const selected: MagazineIssue[] = [];
  const seen = new Set<string>();

  const latestPublished = getLatestPublishedMagazineIssue(issues);
  if (latestPublished) {
    selected.push(latestPublished);
    seen.add(latestPublished.id);
  }

  const nextScheduled = getNextIssueForBroadcast(referenceDateYmd, issues);
  if (nextScheduled && !seen.has(nextScheduled.id)) {
    selected.push(nextScheduled);
    seen.add(nextScheduled.id);
  }

  if (selected.length === 0 && issues[0]) {
    selected.push(issues[0]);
  }
  return selected;
}

/**
 * Lấy một số tạp chí theo ID
 */
export function getMagazineIssueById(id: string): MagazineIssue | null {
  const issues = getAllMagazineIssues();
  const found = issues.find((issue) => issue.id === id);
  return found || null;
}

/**
 * Lưu hoặc cập nhật một số tạp chí
 */
export function saveMagazineIssue(issueToSave: MagazineIssue): { success: boolean; issue: MagazineIssue } {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const issues = getAllMagazineIssues();
    const index = issues.findIndex((i) => i.id === issueToSave.id);

    if (index >= 0) {
      issues[index] = issueToSave;
    } else {
      issues.unshift(issueToSave); // Đưa số mới lên đầu
    }

    fs.writeFileSync(ISSUES_FILE, JSON.stringify(issues, null, 2), "utf8");
    return { success: true, issue: issueToSave };
  } catch (error) {
    console.error("❌ [MagazineData] Lỗi khi lưu số tạp chí:", error);
    return { success: false, issue: issueToSave };
  }
}

/**
 * Tạo một khung mẫu số mới rỗng (Issue Template) để ban biên tập soạn thảo
 */
export function createEmptyIssueTemplate(nextNumber: number): MagazineIssue {
  const now = new Date();
  const dateStr = now.toISOString().split("T")[0];
  const year = now.getFullYear();

  return {
    id: `issue-${String(nextNumber).padStart(2, "0")}-${year}`,
    issueNumber: nextNumber,
    volume: 1,
    cycle: `Kỳ ${nextNumber} - Năm ${year} (Phát hành 2 tuần/lần)`,
    title: `Tiêu đề Tạp chí Số ${nextNumber}`,
    theme: "Chủ đề trọng tâm của số này",
    publishDate: dateStr,
    editorInChief: "Ban Điều hành Điều dưỡng Ngoại trú NurseFlow",
    summary: "Tóm tắt nội dung chính và thông điệp gửi tới đội ngũ điều dưỡng ngoại trú kỳ này...",
    status: "draft",
    sections: [
      {
        id: "sec-policy",
        category: "policy",
        order: 1,
        title: "1. Tiêu điểm Chính sách & Pháp lý Y tế",
        subtitle: "Văn bản quy phạm pháp luật, chỉ đạo của Bộ Y tế & Quy định BHYT ngoại trú",
        iconName: "ShieldAlert",
        articles: [
          {
            id: `art-policy-${nextNumber}`,
            title: "Tiêu đề bài viết chính sách mới",
            subtitle: "Điểm cốt lõi cho phòng khám ngoại trú",
            badge: "Chính sách BYT",
            summary: "Tóm tắt thông tư hoặc hướng dẫn mới của Bộ Y tế...",
            content: ["Đoạn 1 phân tích bối cảnh quy định...", "Đoạn 2 hướng dẫn triển khai thực tế..."],
            keyTakeaways: ["Lưu ý 1 cho điều dưỡng...", "Lưu ý 2 tránh sai sót giám định..."],
            citations: [
              {
                title: "Tên văn bản hoặc thông tư hướng dẫn",
                source: "Bộ Y tế",
                docNumberOrDoi: "Số hiệu văn bản",
                issueDate: dateStr,
                url: "https://moh.gov.vn",
              },
            ],
          },
        ],
      },
      {
        id: "sec-clinical",
        category: "clinical",
        order: 2,
        title: "2. Thực hành Lâm sàng & Kỹ thuật Điều dưỡng Ngoại trú",
        subtitle: "Quy trình kỹ thuật chuẩn hóa, an toàn người bệnh & kiểm soát nhiễm khuẩn",
        iconName: "Stethoscope",
        articles: [
          {
            id: `art-clinical-${nextNumber}`,
            title: "Tiêu đề hướng dẫn thực hành kỹ thuật",
            subtitle: "Quy trình an toàn trong chăm sóc ngoại trú",
            badge: "Thực hành chuẩn",
            summary: "Mô tả quy trình kỹ thuật hoặc biện pháp giảm thiểu sự cố...",
            content: ["Nội dung các bước thực hiện chuẩn..."],
            keyTakeaways: ["Điểm kiểm soát cốt lõi..."],
            citations: [
              {
                title: "Tài liệu hướng dẫn chuyên môn",
                source: "Cục Quản lý Khám chữa bệnh",
                docNumberOrDoi: "Quyết định chuẩn",
                issueDate: dateStr,
              },
            ],
          },
        ],
      },
      {
        id: "sec-evidence",
        category: "evidence",
        order: 3,
        title: "3. Điểm tin Nghiên cứu & Y học Chứng cứ (EBN)",
        subtitle: "Tóm lược nghiên cứu lâm sàng, bài báo khoa học trong & ngoài nước có DOI",
        iconName: "BookOpenCheck",
        articles: [
          {
            id: `art-evidence-${nextNumber}`,
            title: "Tiêu đề nghiên cứu can thiệp hoặc tổng quan hệ thống",
            subtitle: "Bằng chứng y học nâng cao chất lượng chăm sóc",
            badge: "EBN / PubMed",
            summary: "Tóm lược thiết kế nghiên cứu, cỡ mẫu và kết quả nổi bật...",
            content: ["Bằng chứng khoa học và khuyến nghị ứng dụng lâm sàng..."],
            keyTakeaways: ["Ứng dụng vào thực tế phòng khám ngoại trú..."],
            citations: [
              {
                title: "Tên bài báo khoa học gốc",
                source: "PubMed / Journal of Nursing Care Quality",
                docNumberOrDoi: "DOI: 10.xxxx/...",
                issueDate: dateStr,
                url: "https://pubmed.ncbi.nlm.nih.gov",
              },
            ],
          },
        ],
      },
      {
        id: "sec-casestudy",
        category: "casestudy",
        order: 4,
        title: "4. Tình huống Lâm sàng Hay gặp & Kỹ năng Giao tiếp Ứng xử",
        subtitle:
          "Xử lý tình huống lâm sàng phổ biến tại phòng khám ngoại trú & Ứng xử, giao tiếp với khách hàng/người bệnh",
        iconName: "AlertTriangle",
        articles: [
          {
            id: `art-casestudy-${nextNumber}-1`,
            title: "Xử lý tình huống lâm sàng hay gặp tại phòng khám ngoại trú",
            subtitle: "Nhận diện sớm, bước xử trí chuẩn và bài học kinh nghiệm thực tế",
            badge: "Tình huống hay gặp",
            summary:
              "Phân tích một tình huống lâm sàng thường gặp trong ca trực ngoại trú (VD: hạ đường huyết khi chờ xét nghiệm, ngất do sợ kim tiêm, tăng huyết áp đột ngột, nhầm lẫn hồ sơ/thuốc)...",
            content: [
              "Bối cảnh tình huống thường gặp tại phòng khám và các dấu hiệu cảnh báo sớm...",
              "Quy trình xử trí từng bước của điều dưỡng và cách phối hợp nhanh với bác sĩ...",
            ],
            keyTakeaways: [
              "Nhận diện sớm yếu tố nguy cơ ngay từ khâu tiếp đón và đo sinh hiệu.",
              "Chuẩn hóa bước xử trí ban đầu và ghi nhận đầy đủ diễn biến vào hồ sơ.",
            ],
            citations: [
              {
                title: "Phác đồ hoặc hướng dẫn chuyên môn liên quan",
                source: "Hội đồng Khoa học Phòng khám",
                docNumberOrDoi: "Quy trình nội bộ",
                issueDate: dateStr,
              },
            ],
          },
          {
            id: `art-casestudy-${nextNumber}-2`,
            title: "Kỹ năng Giao tiếp & Ứng xử với Khách hàng / Người bệnh Ngoại trú",
            subtitle: "Hạ nhiệt bức xúc, giải thích rõ ràng và tạo sự tin tưởng ngay tại sảnh tiếp đón & buồng khám",
            badge: "Kỹ năng mềm / Giao tiếp",
            summary:
              "Tình huống giao tiếp thực tế giữa điều dưỡng với khách hàng/người bệnh (VD: chờ khám lâu, thắc mắc chi phí BHYT, lo lắng trước thủ thuật) và cách ứng xử chuyên nghiệp theo mô hình AIDET.",
            content: [
              "Phân tích tâm lý người bệnh ngoại trú khi chờ đợi hoặc gặp vướng mắc quy trình khám chữa bệnh...",
              "Nguyên tắc giao tiếp thấu cảm 5 bước AIDET (Acknowledge - Introduce - Duration - Explanation - Thank you) giúp giảm khiếu nại và tăng hài lòng khách hàng...",
            ],
            communicationScripts: [
              {
                situation: "Khách hàng bức xúc vì phải chờ lâu hơn dự kiến tại khu vực khám / cận lâm sàng",
                avoidPhrase: "Cô/chú chịu khó ngồi chờ đi, hôm nay đông lắm, ai cũng phải đợi hết.",
                suggestedScript:
                  "Dạ em xin lỗi anh/chị vì để mình chờ lâu. Hiện bác sĩ đang xử trí một ca cần theo dõi kỹ hơn một chút, dự kiến khoảng 10–15 phút nữa sẽ tới lượt anh/chị. Trong lúc chờ, anh/chị có cần em hỗ trợ kiểm tra lại phiếu hay lấy nước ấm không ạ?",
                note: "Áp dụng AIDET: giữ ánh mắt thân thiện, hạ tông giọng bình tĩnh, chủ động báo mốc thời gian ước lượng (Duration) và cảm ơn sự hợp tác.",
              },
            ],
            keyTakeaways: [
              "Luôn lắng nghe trọn vẹn, gọi tên/xưng hô tôn trọng và ghi nhận cảm xúc của người bệnh trước khi giải thích quy trình.",
              "Chủ động thông báo thời gian chờ ước lượng để khách hàng cảm thấy được quan tâm thay vì bị bỏ quên.",
            ],
            citations: [
              {
                title: "Thông tư 07/2014/TT-BYT quy định về Quy tắc ứng xử của công chức, viên chức, người lao động làm việc tại các cơ sở y tế",
                source: "Bộ Y tế",
                docNumberOrDoi: "Số 07/2014/TT-BYT",
                issueDate: "25/02/2014",
                url: "https://moh.gov.vn",
              },
            ],
          },
        ],
      },
      {
        id: "sec-qasurvey",
        category: "qa_survey",
        order: 5,
        title: "5. Góc Hỏi - Đáp, Phối hợp Liên đơn vị & Khảo sát Nhanh",
        subtitle:
          "Giao tiếp giữa các đồng nghiệp, phối hợp liên bộ phận trong phòng khám & Giải đáp thắc mắc chuyên môn",
        iconName: "HelpCircle",
        articles: [
          {
            id: `art-qasurvey-${nextNumber}`,
            title: "Giao tiếp Đồng nghiệp & Phối hợp Liên đơn vị Hiệu quả trong Phòng khám",
            subtitle: "Phối hợp nhịp nhàng giữa Tiếp nhận – Lâm sàng – Cận lâm sàng – Dược/Thu ngân & Giải đáp Q&A",
            badge: "Phối hợp Liên đơn vị",
            summary:
              "Chia sẻ kinh nghiệm giao tiếp nội bộ, bàn giao thông tin ngắn gọn – chính xác giữa các điều dưỡng và giữa các phòng/bộ phận khác trong phòng khám nhằm giảm trễ quy trình và sai sót.",
            content: [
              "Những điểm nghẽn giao tiếp thường gặp giữa các bộ phận trong phòng khám (ví dụ: bổ sung chỉ định cận lâm sàng, ưu tiên ca cấp cứu, bàn giao người bệnh có dấu hiệu bất thường)...",
              "Áp dụng cấu trúc SBAR (Tình huống – Bối cảnh – Đánh giá – Đề xuất) khi trao đổi với bác sĩ, kỹ thuật viên xét nghiệm/chẩn đoán hình ảnh hoặc bộ phận tiếp nhận...",
            ],
            communicationScripts: [
              {
                situation: "Báo phối hợp nhanh với bộ phận Cận lâm sàng / Bác sĩ khi có người bệnh cần ưu tiên",
                avoidPhrase: "Phòng này gửi qua ca gấp nha, làm liền giùm đi đang đông lắm!",
                suggestedScript:
                  "Chào anh/chị [Tên bộ phận], em là [Tên] ở [Phòng khám]. Em xin gửi ca chú Nguyễn Văn A (68 tuổi, mã BN...) vừa đo HA 175/100 mmHg, có chóng mặt nhẹ; bác sĩ đã chỉ định đo ECG ưu tiên. Nhờ anh/chị hỗ trợ tiếp nhận trước giúp em, em đã dặn người bệnh ngồi nghỉ tại ghế ưu tiên ạ.",
                note: "Áp dụng SBAR + thái độ tôn trọng đồng nghiệp: nêu rõ định danh người bệnh, lý do ưu tiên cụ thể và xác nhận lại thông tin đã tiếp nhận.",
              },
            ],
            keyTakeaways: [
              "Giao tiếp nội bộ rõ ràng theo chuẩn SBAR giúp tránh hiểu nhầm và tiết kiệm thời gian cho cả hai bộ phận.",
              "Luôn phản hồi xác nhận (closed-loop communication) với các yêu cầu khẩn hoặc thay đổi y lệnh/quy trình.",
            ],
            citations: [],
          },
        ],
      },
    ],
  };
}
