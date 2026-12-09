import type { MagazineIssue } from "./magazine-types";

/**
 * [QWEN3] Chuỗi 6 số Tập san Điều dưỡng Ngoại trú tiếp theo (Số 2 → Số 7, 15/12/2026 → 01/03/2027).
 * Giữ nguyên cấu trúc 5 chuyên mục chuẩn [P0-MAGAZINE-01] (BYT/BHYT, Lâm sàng ngoại trú, EBN, Tình huống + AIDET, Q&A + SBAR)
 * và lồng ghép trọn vẹn:
 * - Thông tư 46/2026/TT-BYT (ban hành 15/11/2026, hiệu lực 01/01/2027) về Tiêu chuẩn chất lượng cơ bản đối với cơ sở KCB không phải bệnh viện (tiêu điểm chính Số 3, điểm tin chuẩn bị Số 2 và lồng ghép 4 nhóm tiêu chuẩn ở Số 4–7)
 * - 2 tài liệu ICN Policy Brief 2026:
 *   + Số 2, 3, 4: Advancing Competency-Based Education in Nursing (ICN, Nov 2026)
 *   + Số 5, 6, 7: Nursing Education Faculty Shortage (ICN, Jul 2026)
 */
export const PLANNED_ISSUES_02_TO_07: MagazineIssue[] = [
  // ==================== SỐ 2: 15/12/2026 ====================
  {
    id: "issue-02-2026",
    issueNumber: 2,
    volume: 1,
    cycle: "Kỳ 2 - Tháng 12/2026 (Phát hành 2 tuần/lần)",
    title: "Chuẩn Hóa Hồ Sơ Ngoại Trú & Tư Duy Làm Chủ Năng Lực (CBE)",
    theme: "Áp dụng Thông tư 25/2026/TT-BYT về KSK định kỳ, Triage sinh hiệu an toàn & Chuyển dịch từ 'Biết' sang 'Làm chủ năng lực'",
    publishDate: "2026-12-15",
    editorInChief: "Ban Điều hành Điều dưỡng Ngoại trú NurseFlow",
    summary:
      "Số 2 cập nhật quy định mới về Khám sức khỏe định kỳ theo Thông tư 25/2026/TT-BYT và giảm sai sót giấy nghỉ hưởng BHXH (TT 18/2022/TT-BYT); chuẩn hóa nhận định sớm dấu hiệu cảnh báo đỏ tại khu vực Đo sinh hiệu; đồng thời mở đầu chuyên đề quốc tế ICN (11/2026) về Giáo dục dựa trên Năng lực (CBE) kèm kịch bản giao tiếp AIDET & phối hợp SBAR thực chiến.",
    status: "draft",
    sections: [
      {
        id: "sec-policy",
        category: "policy",
        order: 1,
        title: "1. Tiêu điểm Chính sách & Pháp lý Y tế",
        subtitle: "Văn bản quy phạm pháp luật, chỉ đạo của Bộ Y tế & Quy định BHYT/BHXH ngoại trú",
        iconName: "ShieldAlert",
        articles: [
          {
            id: "art-policy-02-1",
            title: "Thông tư 25/2026/TT-BYT về Khám Sức Khỏe Định Kỳ & Chuẩn Hóa Giấy Nghỉ Hưởng BHXH",
            subtitle: "Những điểm mới điều dưỡng tiếp nhận, KSK và Phòng KHNV cần phối hợp chặt chẽ",
            authorOrCurator: "Phòng Kế hoạch Nghiệp vụ & Tổ Pháp chế Y tế",
            badge: "Quy định mới",
            summary:
              "Thông tư 25/2026/TT-BYT thay thế quy định cũ về danh mục và quy trình khám sức khỏe định kỳ; song song đó, việc chuẩn hóa quy trình rà soát thông tin trước khi lập Giấy chứng nhận nghỉ việc hưởng BHXH theo Thông tư 18/2022/TT-BYT giúp giảm thiểu tối đa lỗi phải nhập và in lại.",
            content: [
              "Trong hoạt động khám sức khỏe định kỳ cho cơ quan, doanh nghiệp, việc cập nhật đúng biểu mẫu, danh mục khám và phân loại sức khỏe theo Thông tư 25/2026/TT-BYT là yêu cầu bắt buộc nhằm bảo đảm tính pháp lý cho hồ sơ người lao động và uy tín phòng khám.",
              "Đối với Giấy chứng nhận nghỉ việc hưởng BHXH (TT 18/2022/TT-BYT), các sai sót thường gặp nhất gồm: lệch mã số BHXH/CCCD, sai tên đơn vị công tác, ghi số ngày nghỉ vượt thẩm quyền hoặc không khớp chẩn đoán trên HIS. Rà soát hai bước ngay tại quầy tiếp nhận và buồng khám giúp hạn chế tối đa tình trạng người bệnh phải quay lại chỉnh sửa.",
              "Điểm tin chuẩn bị cho 01/01/2027: Bộ Y tế đã ban hành Thông tư 46/2026/TT-BYT (ngày 15/11/2026) quy định Tiêu chuẩn chất lượng cơ bản đối với cơ sở khám bệnh, chữa bệnh không phải bệnh viện (gồm 4 nhóm: Cơ sở vật chất, Nhân sự, Thiết bị y tế và Chuyên môn). Các bộ phận cần chủ động rà soát biển chỉ dẫn khu đón tiếp, hạn kiểm định thiết bị và hồ sơ CME ngay từ tháng 12/2026 — Tập san Số 3 (01/01/2027) sẽ phân tích chi tiết trọn bộ 25 tiêu chuẩn.",
            ],
            keyTakeaways: [
              "Cập nhật biểu mẫu và danh mục KSK định kỳ theo Thông tư 25/2026/TT-BYT (không áp dụng biểu mẫu cũ đã hết hiệu lực).",
              "Đối chiếu kỹ họ tên, ngày sinh, mã BHXH/CCCD và tên đơn vị công tác trước khi trình ký Giấy nghỉ hưởng BHXH.",
              "Chủ động rà soát sớm biển chỉ dẫn, tem kiểm định thiết bị và hồ sơ CME để sẵn sàng áp dụng Thông tư 46/2026/TT-BYT từ 01/01/2027.",
            ],
            citations: [
              {
                title: "Thông tư số 25/2026/TT-BYT quy định về khám sức khỏe định kỳ",
                source: "Bộ Y tế",
                docNumberOrDoi: "Số 25/2026/TT-BYT",
                issueDate: "2026",
                url: "https://moh.gov.vn",
                summaryNote: "Quy định mới áp dụng cho công tác tổ chức và kết luận KSK định kỳ.",
              },
              {
                title: "Thông tư số 46/2026/TT-BYT quy định tiêu chuẩn chất lượng cơ bản đối với cơ sở khám bệnh, chữa bệnh có hình thức tổ chức không phải là bệnh viện",
                source: "Bộ Y tế (Cổng TTĐT Chính phủ)",
                docNumberOrDoi: "Số 46/2026/TT-BYT",
                issueDate: "15/11/2026",
                url: "https://chinhphu.vn/?pageid=27160&docid=220297",
                summaryNote: "Hiệu lực từ 01/01/2027; quy định 4 nhóm / 25 tiêu chuẩn chất lượng cơ bản phòng khám.",
              },
              {
                title: "Thông tư số 18/2022/TT-BYT sửa đổi, bổ sung một số điều của Thông tư 56/2017/TT-BYT về hồ sơ hưởng BHXH",
                source: "Bộ Y tế",
                docNumberOrDoi: "Số 18/2022/TT-BYT",
                issueDate: "31/12/2022",
                url: "https://moh.gov.vn",
                summaryNote: "Quy chuẩn lập, cấp và quản lý Giấy chứng nhận nghỉ việc hưởng BHXH.",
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
            id: "art-clinical-02-1",
            title: "Chuẩn Hóa Đo Dấu Sinh Hiệu & Phản Xạ Điều Phối Sớm Tại Sảnh Ngoại Trú",
            subtitle: "Không chỉ ghi con số — biến bước đo sinh hiệu thành chốt chặn an toàn đầu tiên",
            authorOrCurator: "Ban Chuyên môn Điều dưỡng Lâm sàng",
            badge: "Thực hành chuẩn",
            summary:
              "Đo dấu hiệu sinh tồn tại phòng khám ngoại trú không phải thao tác máy móc để điền đủ hồ sơ. Sự nhạy bén lâm sàng giúp điều dưỡng phát hiện sớm cơn tăng huyết áp cấp, loạn nhịp tim hoặc suy hô hấp tiềm ẩn để điều phối ngay sang Phòng Cấp cứu hoặc Đo ECG.",
            content: [
              "Trước khi đo huyết áp, người bệnh cần ngồi nghỉ tối thiểu 5 phút, tựa lưng, đặt chân phẳng trên sàn và chọn bao đo phù hợp chu vi bắp tay. Mọi chỉ số bất thường (HA tâm thu >= 180 mmHg hoặc < 90 mmHg, mạch < 50 hoặc > 120 lần/phút, SpO2 < 94%) cần được đo lại xác nhận và đánh giá triệu chứng đi kèm ngay lập tức.",
              "Do đặc thù mặt bằng khu Đo sinh hiệu ở gần Phòng Cấp cứu và Đo ECG (cách xa khu Tiếp nhận), điều dưỡng Đo sinh hiệu cần chủ động kích hoạt hỗ trợ trực tiếp với Phòng Cấp cứu/ECG khi có dấu hiệu cảnh báo đỏ, đồng thời báo điện thoại nội bộ cho Tiếp nhận/Phòng khám điều phối hồ sơ song song.",
            ],
            keyTakeaways: [
              "Ghi chép thời gian thực chỉ số sinh hiệu lên HIS ngay sau khi đo; không cộng dồn cuối buổi.",
              "Khi phát hiện dấu hiệu cảnh báo đỏ, ưu tiên an toàn tính mạng (chuyển ngay Phòng Cấp cứu), hồ sơ hành chính xử lý song song.",
              "Hướng dẫn người bệnh rõ ràng luồng di chuyển sang khu khám chuyên khoa hoặc khu lấy máu/X-quang/siêu âm.",
            ],
            citations: [
              {
                title: "Quyết định số 1313/QĐ-BYT hướng dẫn quy trình khám bệnh tại Khoa Khám bệnh",
                source: "Cục Quản lý Khám chữa bệnh - Bộ Y tế",
                docNumberOrDoi: "Số 1313/QĐ-BYT",
                issueDate: "22/04/2013",
                url: "https://kcb.vn",
                summaryNote: "Chuẩn hóa quy trình tiếp đón, đo sinh hiệu và phân luồng người bệnh ngoại trú.",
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
        subtitle: "Cập nhật khuyến cáo quốc tế ICN/WHO & bằng chứng khoa học ứng dụng tại phòng khám",
        iconName: "BookOpenCheck",
        articles: [
          {
            id: "art-evidence-02-1",
            title: "Khuyến Cáo ICN (11/2026): Chuyển Dịch Từ 'Học Theo Giờ' Sang 'Làm Chủ Năng Lực' (CBE)",
            subtitle: "Kỳ 1/3 chuyên đề CBE: Vì sao tư duy phản biện & ra quyết định lâm sàng quyết định an toàn người bệnh",
            authorOrCurator: "Nhóm Nghiên cứu & Phát triển Năng lực Điều dưỡng",
            badge: "ICN Policy Brief 2026",
            summary:
              "Bản tin chính sách tháng 11/2026 của Hội đồng Điều dưỡng Quốc tế (ICN) nhấn mạnh: mô hình đào tạo dựa trên thời gian ngồi lớp không còn đủ trước thực tế y tế phức tạp. Giáo dục dựa trên Năng lực (Competency-Based Education — CBE) chuyển trọng tâm từ 'biết lý thuyết' sang 'làm chủ hành vi thực hành' (from knowing to doing).",
            content: [
              "Theo Gruppen et al. (2012) và báo cáo ICN (2026), đào tạo truyền thống thường chú trọng việc người học đã học đủ bao nhiêu tiết thay vì kiểm chứng xem họ có thực sự giải quyết được vấn đề, thực hiện kỹ thuật an toàn, giao tiếp thấu cảm và đưa ra quyết định lâm sàng đúng hay không.",
              "Trong bối cảnh phòng khám ngoại trú tiếp nhận ngày càng nhiều người bệnh cao tuổi, đa bệnh lý mạn tính và yêu cầu trải nghiệm cao, CBE nhấn mạnh sự tích hợp 3 trụ cột có thể quan sát được: Kiến thức – Kỹ năng – Thái độ. Mỗi tình huống thực tế hằng ngày (nhận định dấu hiệu bất thường, rà soát toa thuốc, điều phối giờ cao điểm) chính là cơ hội rèn luyện năng lực thực chất thay vì làm việc theo thói quen máy móc.",
            ],
            keyTakeaways: [
              "Năng lực thực hành (Competency) không đo bằng số năm thâm niên hay số giờ học, mà đo bằng khả năng xử lý an toàn, đúng chuẩn trong ca bệnh thực tế.",
              "Rèn thói quen tự đặt câu hỏi 'Tại sao?' trước mỗi thao tác (tư duy phản biện lâm sàng) thay vì chỉ thực hiện theo lối mòn.",
              "Kết nối trực tiếp với Khảo sát Năng lực hàng tuần trên NurseFlow: mỗi tình huống SJT là dịp tự soi chiếu khả năng ra quyết định của chính mình.",
            ],
            citations: [
              {
                title: "Advancing Competency-Based Education in Nursing: Preparing a Future-Ready Workforce (Policy Brief)",
                source: "International Council of Nurses (ICN)",
                docNumberOrDoi: "ICN Policy Brief — November 2026",
                issueDate: "11/2026",
                url: "https://www.icn.ch",
                summaryNote: "Khung chính sách toàn cầu của ICN về chuyển đổi giáo dục và phát triển năng lực điều dưỡng theo CBE.",
              },
              {
                title: "State of the World's Nursing 2025: Investing in education, jobs, leadership and service delivery",
                source: "World Health Organization (WHO)",
                docNumberOrDoi: "ISBN 9789240110236",
                issueDate: "2025",
                url: "https://www.who.int/publications/i/item/9789240110236",
                summaryNote: "Định hướng chiến lược toàn cầu về đào tạo dựa trên năng lực và sẵn sàng thực hành.",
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
        subtitle: "Xử lý tình huống lâm sàng phổ biến tại phòng khám ngoại trú & Ứng xử AIDET với khách hàng",
        iconName: "AlertTriangle",
        articles: [
          {
            id: "art-casestudy-02-1",
            title: "Tình Huống Hay Gặp: Người Bệnh Nhịn Đói Chờ Lấy Máu Bỗng Vã Mồ Hôi, Choáng Váng",
            subtitle: "Vận dụng tư duy phản biện CBE để nhận định nhanh hạ đường huyết tại sảnh chờ",
            authorOrCurator: "Ban Chuyên môn Điều dưỡng Lâm sàng",
            badge: "Tình huống hay gặp",
            summary:
              "Sáng sớm thứ Hai, một người bệnh đái tháo đường 62 tuổi nhịn ăn từ tối hôm trước để làm xét nghiệm máu, đang ngồi chờ gọi tên thì than hoa mắt, run tay và vã mồ hôi lạnh. Đây là tình huống kinh điển đòi hỏi phản xạ nhận định nhanh ngay tại khu vực chờ.",
            content: [
              "Bước 1 — Đánh giá nhanh an toàn: Đỡ người bệnh ngồi tựa vững hoặc chuyển sang giường nằm gần nhất; kiểm tra ý thức, mạch, huyết áp và hỏi nhanh tiền sử đái tháo đường/thuốc hạ đường huyết đã uống sáng nay.",
              "Bước 2 — Xử trí ưu tiên & báo bác sĩ: Nếu người bệnh còn tỉnh táo, nuốt tốt và đường huyết mao mạch < 3,9 mmol/L (70 mg/dL), áp dụng quy tắc 15/15 (cho uống 15g đường hấp thu nhanh như nước đường/nước trái cây, kiểm tra lại sau 15 phút) đồng thời báo bác sĩ trực đánh giá; tuyệt đối không ép uống khi người bệnh lơ mơ.",
            ],
            keyTakeaways: [
              "Chủ động quan sát người cao tuổi, người bệnh đái tháo đường nhịn đói tại sảnh chờ đầu giờ sáng để ưu tiên lấy mẫu sớm.",
              "Luôn kiểm tra ý thức trước khi cho uống nước đường; nếu lơ mơ phải chuyển ngay Phòng Cấp cứu thiết lập đường truyền.",
            ],
            citations: [
              {
                title: "Hướng dẫn chẩn đoán và điều trị Đái tháo đường típ 2 (Xử trí hạ đường huyết)",
                source: "Bộ Y tế",
                docNumberOrDoi: "Quyết định số 5481/QĐ-BYT",
                issueDate: "30/12/2020",
                url: "https://moh.gov.vn",
                summaryNote: "Quy chuẩn nhận diện và xử trí hạ đường huyết an toàn.",
              },
            ],
          },
          {
            id: "art-casestudy-02-2",
            title: "Kỹ Năng Giao Tiếp AIDET Khi Khách Hàng Thắc Mắc Quy Trình KSK & Thời Gian Chờ",
            subtitle: "Biến sự sốt ruột thành sự an tâm bằng thông tin minh bạch và thái độ tôn trọng",
            authorOrCurator: "Tổ Chăm sóc Khách hàng & Trải nghiệm Người bệnh",
            badge: "Kỹ năng mềm / Giao tiếp",
            summary:
              "Người bệnh ngoại trú thường lo âu nhất khi không biết mình phải chờ bao lâu hoặc vì sao phải làm thêm thủ tục đối chiếu BHYT/KSK. Áp dụng 5 bước AIDET giúp giải tỏa căng thẳng chỉ trong 30 giây.",
            content: [
              "Mô hình AIDET (Acknowledge – Chào hỏi, Introduce – Giới thiệu, Duration – Thông báo thời gian, Explanation – Giải thích rõ ràng, Thank you – Cảm ơn) là chuẩn vàng trong giao tiếp y khoa giúp người bệnh cảm nhận sự tôn trọng và chủ động.",
              "Thay vì trả lời ngắn gọn mang tính hành chính, việc nêu rõ lý do quy trình vì quyền lợi và an toàn của chính người bệnh sẽ giảm rõ rệt các phản ánh không đáng có — đồng thời cụ thể hóa tinh thần Kế hoạch số 2009/KH-BYT (ban hành 28/10/2026) về xây dựng văn hóa phục vụ nhân văn và giảm phiền hà trong thủ tục khám chữa bệnh, BHYT.",
            ],
            communicationScripts: [
              {
                situation: "Khách hàng sốt ruột hỏi vì sao phải chờ xác nhận thông tin BHYT / KSK lâu hơn người bên cạnh",
                avoidPhrase: "Hệ thống đang kiểm tra, anh/chị cứ ngồi đợi đi, tới lượt em gọi!",
                suggestedScript:
                  "Dạ em chào anh/chị, em là [Tên] ở khu Tiếp nhận. Em rất xin lỗi vì để mình chờ thêm ít phút. Em đang đối chiếu kỹ mã thẻ BHYT để đảm bảo hồ sơ của anh/chị được hưởng đầy đủ quyền lợi mà không bị trục trặc lúc thanh toán. Dự kiến khoảng 5 phút nữa sẽ hoàn tất, anh/chị ngồi nghỉ ở ghế phía trước giúp em nhé. Em cảm ơn anh/chị đã thông cảm ạ!",
                note: "Giữ ánh mắt thân thiện, giọng nhẹ nhàng, nói rõ mốc thời gian (Duration) và lợi ích dành cho người bệnh.",
              },
            ],
            keyTakeaways: [
              "Công nhận cảm xúc chờ đợi trước khi giải thích quy trình kỹ thuật.",
              "Luôn cung cấp mốc thời gian ước lượng cụ thể và hướng dẫn vị trí ngồi chờ thoải mái.",
            ],
            citations: [
              {
                title: "Thông tư 07/2014/TT-BYT quy định về Quy tắc ứng xử tại cơ sở y tế",
                source: "Bộ Y tế",
                docNumberOrDoi: "Số 07/2014/TT-BYT",
                issueDate: "25/02/2014",
                url: "https://moh.gov.vn",
              },
              {
                title: "Kế hoạch số 2009/KH-BYT triển khai đồng bộ hệ giá trị quốc gia, văn hóa, gia đình và chuẩn mực con người Việt Nam trong ngành Y tế",
                source: "Bộ Y tế (Trung tâm Truyền thông - GDSK Trung ương)",
                docNumberOrDoi: "Số 2009/KH-BYT",
                issueDate: "28/10/2026",
                url: "https://t5g.org.vn/bo-y-te-ban-hanh-ke-hoach-trien-khai-dong-bo-cac-he-gia-tri-quoc-gia-van-hoa-gia-dinh-va-chuan-muc-con-nguoi-viet-nam",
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
        subtitle: "Phối hợp SBAR giữa các bộ phận ở cách xa nhau & Gợi mở tự phản tư năng lực tuần này",
        iconName: "HelpCircle",
        articles: [
          {
            id: "art-qasurvey-02-1",
            title: "Phối Hợp Nhịp Nhàng Giữa Tiếp Nhận – Đo Sinh Hiệu – Phòng Khám Khi Mặt Bằng Cách Xa Nhau",
            subtitle: "Chuẩn giao tiếp SBAR qua điện thoại nội bộ & Xác nhận hai chiều (Closed-loop)",
            authorOrCurator: "Ban Điều hành Điều dưỡng Ngoại trú",
            badge: "Phối hợp Liên đơn vị",
            summary:
              "Vì khu Tiếp nhận và khu Đo sinh hiệu ở cách xa nhau, việc trao đổi ngắn gọn, chính xác qua điện thoại nội bộ theo chuẩn SBAR giúp người bệnh ưu tiên được đón tiếp liền mạch mà không phải đi lại nhiều lần.",
            content: [
              "Khi Tiếp nhận tiếp đón người bệnh cao tuổi yếu sức, phụ nữ mang thai mệt mỏi hoặc có chỉ định từ bác sĩ đối tác cần ưu tiên, việc gọi báo trước cho Đo sinh hiệu giúp đồng nghiệp chuẩn bị sẵn ghế/xe lăn và đo ưu tiên ngay khi người bệnh tới nơi.",
              "Ngược lại, khi Đo sinh hiệu phát hiện chỉ số bất thường cần chuyển Phòng Cấp cứu, một cuộc gọi SBAR 15 giây về Tiếp nhận/Phòng khám sẽ giúp hồ sơ được ưu tiên cập nhật song song.",
            ],
            communicationScripts: [
              {
                situation: "Tiếp nhận gọi điện thoại nội bộ báo khu Đo sinh hiệu đón người bệnh lớn tuổi mệt mỏi",
                avoidPhrase: "Ê dưới đó có ông già mệt lắm sắp đi xuống đó, coi giùm nha!",
                suggestedScript:
                  "Chào chị [Tên] ở Đo sinh hiệu, em là [Tên] ở Tiếp nhận. Em vừa đăng ký cho bác Trần Văn B (74 tuổi, khám Nội, mã BN...) trông hơi mệt và đi chậm. Em đã nhờ người nhà dìu bác sang khu Đo sinh hiệu ngay bây giờ. Nhờ chị ưu tiên mời bác ngồi nghỉ và đo sinh hiệu sớm giúp em, có bất thường báo lại em hỗ trợ hồ sơ ngay ạ.",
                note: "Đủ 4 ý SBAR + yêu cầu đồng nghiệp xác nhận lại ('Chị nắm rồi, chị đón bác ngay').",
              },
            ],
            keyTakeaways: [
              "Thông tin bàn giao qua điện thoại nội bộ luôn có đủ: Tên/tuổi người bệnh, lý do ưu tiên và hành động đề xuất.",
              "Cuối tuần này, hãy dành 5 phút làm Khảo sát Năng lực trên NurseFlow để tự đánh giá phản xạ xử lý tình huống của bản thân nhé!",
            ],
            citations: [
              {
                title: "TeamSTEPPS 3.0 — Communication & SBAR Pocket Guide",
                source: "Agency for Healthcare Research and Quality (AHRQ)",
                docNumberOrDoi: "AHRQ Pub. No. 23-0035",
                issueDate: "2023",
                url: "https://www.ahrq.gov/teamstepps-program",
              },
            ],
          },
        ],
      },
    ],
  },

  // ==================== SỐ 3: 01/01/2027 ====================
  {
    id: "issue-03-2027",
    issueNumber: 3,
    volume: 2,
    cycle: "Kỳ 1 - Tháng 01/2027 (Phát hành 2 tuần/lần)",
    title: "Thông Tư 46/2026/TT-BYT Chất Lượng Phòng Khám, An Toàn Thuốc & Đánh Giá Định Hình",
    theme: "Áp dụng Thông tư 46/2026/TT-BYT (hiệu lực 01/01/2027) song hành 23 Tiêu chí SYT TP.HCM v2.0, Kỹ thuật Teach-Back dùng thuốc & Đánh giá định hình (CBE — Phần 2)",
    publishDate: "2027-01-01",
    editorInChief: "Ban Điều hành Điều dưỡng Ngoại trú NurseFlow",
    summary:
      "Số đầu năm 2027 ra mắt đúng ngày Thông tư 46/2026/TT-BYT chính thức có hiệu lực (01/01/2027), hệ thống hóa trọn vẹn 4 nhóm / 25 tiêu chuẩn chất lượng cơ bản phòng khám song hành 23 Tiêu chí SYT TP.HCM v2.0; hướng dẫn tư vấn dùng thuốc ngoại trú bằng Teach-Back; tiếp nối chuyên đề ICN (11/2026) về Đánh giá định hình & mô phỏng lâm sàng.",
    status: "draft",
    sections: [
      {
        id: "sec-policy",
        category: "policy",
        order: 1,
        title: "1. Tiêu điểm Chính sách & Pháp lý Y tế",
        subtitle: "Thông tư 46/2026/TT-BYT (hiệu lực 01/01/2027) song hành Tiêu chí chất lượng SYT TP.HCM v2.0",
        iconName: "ShieldAlert",
        articles: [
          {
            id: "art-policy-03-1",
            title: "Thông Tư 46/2026/TT-BYT Có Hiệu Lực Từ 01/01/2027: 4 Nhóm Tiêu Chuẩn Chất Lượng Cơ Bản Phòng Khám",
            subtitle: "25 tiêu chuẩn bắt buộc đánh giá 'Có/Không' song hành Bộ 23 tiêu chí SYT TP.HCM v2.0 — Điều dưỡng cần làm gì mỗi ca?",
            authorOrCurator: "Tổ Quản lý Chất lượng & Phòng KHNV",
            badge: "Hiệu lực 01/01/2027",
            summary:
              "Từ ngày 01/01/2027, Thông tư 46/2026/TT-BYT (ban hành ngày 15/11/2026) chính thức thiết lập hành lang pháp lý quốc gia về tiêu chuẩn chất lượng cơ bản đối với mọi phòng khám và cơ sở khám bệnh, chữa bệnh không phải bệnh viện. Để đạt chuẩn, cơ sở phải đáp ứng đầy đủ các tiêu chuẩn áp dụng (mức 'Có') trên cả 4 trụ cột: Cơ sở vật chất, Nhân sự, Thiết bị y tế và Chuyên môn.",
            content: [
              "Bốn nhóm tiêu chuẩn cơ bản theo Phụ lục Thông tư 46/2026/TT-BYT (25 tiêu chuẩn) gắn chặt với thực hành điều dưỡng hằng ngày: (I) Cơ sở vật chất (9 tiêu chuẩn): địa điểm đúng GPHĐ, khu đón tiếp bài bản, biển hiệu đầy đủ thông tin, sơ đồ/biển chỉ dẫn rõ ràng, vệ sinh môi trường & quản lý chất thải y tế, an toàn bức xạ (giấy phép, chứng chỉ, liều kế cá nhân); (II) Nhân sự (3 tiêu chuẩn): đủ chức danh đúng phạm vi hành nghề, người chịu trách nhiệm CMKT đủ điều kiện, cập nhật kiến thức y khoa liên tục (CME).",
              "(III) Thiết bị y tế (3 tiêu chuẩn): đủ thiết bị kèm hồ sơ quản lý theo danh mục kỹ thuật, thực hiện nghiêm quy trình vận hành/bảo dưỡng/bảo trì, đảm bảo tem kiểm định và hiệu chuẩn còn hiệu lực (theo NĐ 96/2023/NĐ-CP); (IV) Chuyên môn (10 tiêu chuẩn): quy trình khám chữa bệnh khoa học, tuân thủ phác đồ kỹ thuật, kê đơn và sử dụng thuốc an toàn, lập/cập nhật hồ sơ bệnh án đầy đủ, KSNK & phòng ngừa tai biến, ứng phó cấp cứu tại chỗ/sự cố y khoa, hội chẩn/chuyển tuyến, báo cáo y tế và bảo đảm quyền cùng bảo mật thông tin người bệnh.",
              "Khi vận hành song hành Thông tư 46/2026/TT-BYT với Bộ 23 tiêu chí chất lượng phòng khám đa khoa SYT TP.HCM v2.0 (CV 3120/SYT-NVY), việc duy trì bảng kiểm nhanh 2 phút đầu ca (tem hiệu chuẩn máy đo HA/ECG/siêu âm, cơ số hộp chống sốc, nhãn thùng rác và bảng chỉ dẫn khu chờ) giúp chất lượng trở thành thói quen tự nhiên thay vì áp lực kiểm tra.",
            ],
            keyTakeaways: [
              "Thông tư 46/2026/TT-BYT đánh giá theo chuẩn 'Có/Không' bắt buộc đạt toàn bộ tiêu chuẩn áp dụng — chỉ một khâu lỏng lẻo (như thiết bị hết hạn kiểm định) có thể ảnh hưởng kết quả chung.",
              "Đầu mỗi ca trực: kiểm tra nhanh hạn dùng hộp chống sốc, tem hiệu chuẩn thiết bị đo lường, nhật ký vệ sinh bề mặt và biển chỉ dẫn khu vực phụ trách.",
              "Khi phát hiện thiết bị có dấu hiệu sai số, sắp hết hạn kiểm định hoặc bảng chỉ dẫn/hồ sơ thiếu chuẩn, báo ngay Phòng KHNV/Kỹ thuật để xử lý chủ động.",
            ],
            citations: [
              {
                title: "Thông tư số 46/2026/TT-BYT quy định tiêu chuẩn chất lượng cơ bản đối với cơ sở khám bệnh, chữa bệnh có hình thức tổ chức không phải là bệnh viện",
                source: "Bộ Y tế (Cổng TTĐT Chính phủ)",
                docNumberOrDoi: "Số 46/2026/TT-BYT",
                issueDate: "15/11/2026",
                url: "https://chinhphu.vn/?pageid=27160&docid=220297",
                summaryNote: "Toàn văn và thông tin hiệu lực từ 01/01/2027 (bản PDF ký số: datafiles.chinhphu.vn/cpp/files/vbpq/2026/11/46-byt.signed.pdf).",
              },
              {
                title: "Bộ Y tế ban hành tiêu chuẩn chất lượng cơ bản đối với cơ sở khám bệnh, chữa bệnh không phải bệnh viện",
                source: "Cục Quản lý Khám, chữa bệnh - Bộ Y tế",
                docNumberOrDoi: "Tin chuyên môn KCB — TT 46/2026/TT-BYT",
                issueDate: "11/2026",
                url: "https://kcb.vn/tin-tuc/bo-y-te-ban-hanh-tieu-chuan-chat-luong-co-ban-doi-voi-co-so-kham-benh-chua-benh-khong-phai-benh-vien.html",
                summaryNote: "Tổng quan 4 nhóm tiêu chuẩn chất lượng cơ bản (Cơ sở vật chất, Nhân sự, Thiết bị y tế, Chuyên môn).",
              },
              {
                title: "Công văn 3120/SYT-NVY ban hành Bộ tiêu chí đánh giá chất lượng phòng khám đa khoa Phiên bản 2.0",
                source: "Sở Y tế TP.HCM",
                docNumberOrDoi: "CV 3120/SYT-NVY",
                issueDate: "2024",
                url: "https://medinet.hochiminhcity.gov.vn",
                summaryNote: "Gồm 23 tiêu chí và 297 tiểu mục áp dụng đánh giá định kỳ phòng khám đa khoa.",
              },
              {
                title: "Nghị định 96/2023/NĐ-CP quy định chi tiết một số điều của Luật Khám bệnh, chữa bệnh",
                source: "Chính phủ",
                docNumberOrDoi: "Nghị định 96/2023/NĐ-CP",
                issueDate: "30/12/2023",
                url: "https://vanban.chinhphu.vn",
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
        subtitle: "An toàn dùng thuốc & Tư vấn giáo dục sức khỏe hiệu quả tại phòng khám chuyên khoa",
        iconName: "Stethoscope",
        articles: [
          {
            id: "art-clinical-03-1",
            title: "Tư Vấn Thuốc Ngoại Trú Bằng Kỹ Thuật Teach-Back: Ngăn Ngừa Uống Nhầm Liều Tại Nhà",
            subtitle: "3 câu hỏi kiểm chứng nhanh dành cho điều dưỡng phòng khám chuyên khoa",
            authorOrCurator: "Ban Chuyên môn Điều dưỡng Lâm sàng",
            badge: "An toàn người bệnh",
            summary:
              "Nghiên cứu cho thấy 40–80% thông tin y khoa người bệnh nghe tại phòng khám bị quên ngay khi về đến nhà. Kỹ thuật Teach-Back (mời người bệnh nhắc lại bằng lời của họ) là phương pháp đơn giản nhất để xác nhận họ thực sự hiểu đúng toa thuốc.",
            content: [
              "Tại các phòng khám chuyên khoa (Nội, Nhi, Sản, Tai Mũi Họng, Da liễu...), trước khi bàn giao toa thuốc, điều dưỡng cần rà soát lại tiền sử dị ứng, khoanh rõ giờ uống (trước/sau ăn) và đặc biệt lưu ý các thuốc có nguy cơ cao (thuốc hạ đường huyết, chống đông, kháng sinh, thuốc nhỏ/xịt).",
              "Khi dùng Teach-Back, hãy đặt trách nhiệm giải thích rõ ràng về phía mình ('Để chắc chắn em đã hướng dẫn dễ hiểu, bác nhắc lại giúp em viên màu trắng này bác sẽ uống vào lúc nào ạ?') thay vì hỏi kiểu kiểm tra ('Bác có hiểu không?').",
            ],
            keyTakeaways: [
              "Không hỏi câu đóng 'Bác có hiểu không?' — hầu hết người bệnh sẽ gật đầu vì ngại.",
              "Luôn kiểm tra lại tiền sử dị ứng và các thuốc đang dùng tại nhà để kịp thời báo bác sĩ nếu nghi ngờ tương tác/trùng nhóm.",
            ],
            citations: [
              {
                title: "Health Literacy Universal Precautions Toolkit (3rd Edition) — Use the Teach-Back Method",
                source: "Agency for Healthcare Research and Quality (AHRQ)",
                docNumberOrDoi: "AHRQ Pub. No. 23-0075",
                issueDate: "2024",
                url: "https://www.ahrq.gov/health-literacy",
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
        subtitle: "Cập nhật khuyến cáo quốc tế ICN/WHO & bằng chứng khoa học ứng dụng tại phòng khám",
        iconName: "BookOpenCheck",
        articles: [
          {
            id: "art-evidence-03-1",
            title: "Đánh Giá Định Hình (Formative Assessment) & Mô Phỏng Lâm Sàng: Trái Tim Của CBE",
            subtitle: "Kỳ 2/3 chuyên đề CBE (ICN 11/2026): Đánh giá để phát triển, không phải để chấm điểm bắt lỗi",
            authorOrCurator: "Nhóm Nghiên cứu & Phát triển Năng lực Điều dưỡng",
            badge: "ICN Policy Brief 2026",
            summary:
              "ICN Policy Brief (11/2026) chỉ rõ 3 khái niệm cần phân biệt: Khung năng lực, Đánh giá dựa trên năng lực và Giáo dục dựa trên năng lực. Trong đó, Đánh giá định hình (Formative Evaluation) gắn liền với phản hồi liên tục và tự đánh giá là đòn bẩy giúp điều dưỡng tiến bộ bền vững nhất.",
            content: [
              "Theo Lockyer et al. (2017) và NLN (2023), đánh giá năng lực không chỉ là kỳ thi một lần rồi kết thúc, mà là quá trình quan sát tại các mốc thời gian cụ thể, kèm phản hồi mang tính xây dựng và lặp lại thực hành để năng lực ngày càng sắc bén. Đặc biệt, tự đánh giá (self-assessment) giúp chính điều dưỡng chủ động nhận ra điểm mạnh và khoảng trống cần bồi đắp.",
              "Hai công cụ đánh giá chuẩn hóa được chứng minh hiệu quả cao là Trạm thực hành lâm sàng có cấu trúc (OSCE — Al-Hashimi et al., 2023) và Đánh giá dựa trên mô phỏng tình huống (Simulation — Buléon et al., 2022; Leong, 2023). Tại phòng khám ngoại trú, việc diễn tập nhanh 10 phút các tình huống như phản vệ, máy hư đột xuất hay xử trí hạ đường huyết chính là dạng mô phỏng thiết thực, chi phí 0 đồng nhưng hiệu quả cực cao.",
            ],
            keyTakeaways: [
              "Khảo sát Năng lực hàng tuần tại NurseFlow được thiết kế đúng tinh thần Đánh giá định hình của ICN: không phải bài thi, không chấm điểm phạt, mà giúp mỗi điều dưỡng tự soi chiếu và phát triển qua biểu đồ Radar cá nhân.",
              "Tổ chức diễn tập tình huống ngắn (mini-simulation) định kỳ giúp nâng phản xạ an toàn vượt trội so với chỉ đọc quy trình trên giấy.",
            ],
            citations: [
              {
                title: "Advancing Competency-Based Education in Nursing: Preparing a Future-Ready Workforce (Policy Brief)",
                source: "International Council of Nurses (ICN)",
                docNumberOrDoi: "ICN Policy Brief — November 2026",
                issueDate: "11/2026",
                url: "https://www.icn.ch",
              },
              {
                title: "Core principles of assessment in competency-based medical education",
                source: "Medical Teacher (Lockyer et al.)",
                docNumberOrDoi: "DOI: 10.1080/0142159X.2017.1315082",
                issueDate: "2017",
                url: "https://doi.org/10.1080/0142159X.2017.1315082",
              },
              {
                title: "Simulation-based summative assessment in healthcare: an overview of key principles for practice",
                source: "Advances in Simulation (Buléon et al.)",
                docNumberOrDoi: "DOI: 10.1186/s41077-022-00238-9",
                issueDate: "2022",
                url: "https://doi.org/10.1186/s41077-022-00238-9",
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
        subtitle: "Xử lý tình huống đặc thù tại Phòng Siêu âm & Giao tiếp hạ nhiệt khi có sự cố kỹ thuật",
        iconName: "AlertTriangle",
        articles: [
          {
            id: "art-casestudy-03-1",
            title: "Tình Huống Thực Chiến Tại Phòng Siêu Âm: Chỉ Định Lệch Phạm Vi Bác Sĩ Trực Hoặc Máy Hư Đột Xuất",
            subtitle: "Quy trình điều phối nhanh giữ trải nghiệm người bệnh mà không gây ùn ứ khu cận lâm sàng",
            authorOrCurator: "Tổ Cận lâm sàng & Phòng KHNV",
            badge: "Tình huống hay gặp",
            summary:
              "Trong ca trực ngoại trú, Phòng Siêu âm có thể gặp 3 tình huống đặc thù: máy siêu âm trục trặc đột xuất; bác sĩ phòng khám chỉ định kỹ thuật siêu âm chuyên sâu mà bác sĩ siêu âm trực hôm đó không thực hiện; hoặc người bệnh BHYT nhưng bác sĩ siêu âm trực hôm đó không đăng ký thực hiện ca BHYT.",
            content: [
              "Bước 1 — Kiểm soát đầu ca: Ngay đầu buổi, điều dưỡng Siêu âm đối chiếu nhanh lịch phân công và phạm vi kỹ thuật/BHYT của bác sĩ siêu âm trực với thông báo từ Phòng KHNV để chủ động phòng ngừa.",
              "Bước 2 — Xử trí khi phát sinh: Tạm dừng gọi lượt tiếp theo vào phòng có sự cố, báo ngay Phòng KHNV/kỹ thuật và phối hợp điều chuyển người bệnh sang phòng siêu âm còn hoạt động (hoặc liên hệ bác sĩ phòng khám điều chỉnh phương án/lịch hẹn phù hợp) — tuyệt đối không để người bệnh chờ vô ích hoặc tự chạy ngược lên phòng khám hỏi lại.",
            ],
            keyTakeaways: [
              "Nắm chắc phạm vi kỹ thuật và điều kiện BHYT của bác sĩ siêu âm trực ngay từ đầu ca.",
              "Chủ động kết nối giữa Phòng Siêu âm – Phòng khám chỉ định – KHNV để giải quyết gọn cho người bệnh, không đẩy người bệnh tự đi hỏi.",
            ],
            citations: [
              {
                title: "Quy trình quản lý sự cố thiết bị và điều phối cận lâm sàng ngoại trú",
                source: "Phòng Kế hoạch Nghiệp vụ NurseFlow",
                docNumberOrDoi: "QT-CLS-2026",
                issueDate: "12/2026",
              },
            ],
          },
          {
            id: "art-casestudy-03-2",
            title: "Kịch Bản Giao Tiếp Thấu Cảm Khi Cần Điều Chuyển Phòng Hoặc Hẹn Lại Kỹ Thuật Siêu Âm",
            subtitle: "Giữ thái độ bình tĩnh, minh bạch và chủ động phương án thay thế cho người bệnh",
            authorOrCurator: "Tổ Chăm sóc Khách hàng & Trải nghiệm Người bệnh",
            badge: "Kỹ năng mềm / Giao tiếp",
            summary:
              "Người bệnh đang nhịn tiểu căng bụng để siêu âm bụng hoặc đã chờ lâu sẽ rất dễ bức xúc nếu đột ngột nghe báo máy hư hay phải đổi phòng. Cách thông báo khéo léo và có sẵn giải pháp sẽ hóa giải căng thẳng ngay lập tức.",
            content: [
              "Không đổ lỗi cho bác sĩ phòng khám, không đổ lỗi cho máy móc hay bộ phận khác trước mặt người bệnh. Tập trung vào việc xin lỗi chân thành và nêu ngay giải pháp cụ thể mà phòng khám đang làm để hỗ trợ họ nhanh nhất.",
            ],
            communicationScripts: [
              {
                situation: "Máy siêu âm phòng 1 gặp sự cố kỹ thuật đột xuất khi người bệnh đang chờ bên ngoài",
                avoidPhrase: "Máy phòng này hư rồi, cô/chú cầm phiếu qua phòng bên kia xếp hàng lại từ đầu nha!",
                suggestedScript:
                  "Dạ em xin lỗi cô/chú rất nhiều vì máy siêu âm phòng này vừa cần kiểm tra kỹ thuật đột xuất để đảm bảo kết quả chính xác nhất cho mình. Em đã liên hệ trực tiếp với Phòng Siêu âm số 2 để ưu tiên giữ đúng thứ tự hiện tại cho cô/chú, mời cô/chú đi cùng em sang ngay bên cạnh, khoảng 5–10 phút nữa sẽ được làm luôn ạ.",
                note: "Giữ nguyên thứ tự ưu tiên cho người bệnh, trực tiếp dẫn hoặc bàn giao tận tay đồng nghiệp phòng bên cạnh.",
              },
            ],
            keyTakeaways: [
              "Không bao giờ để người bệnh phải xếp hàng lại từ đầu do sự cố nội bộ của phòng khám.",
              "Luôn nói rõ phương án thay thế trước khi người bệnh kịp lo lắng.",
            ],
            citations: [
              {
                title: "Thông tư 07/2014/TT-BYT quy định về Quy tắc ứng xử tại cơ sở y tế",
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
        subtitle: "Văn hóa báo cáo sự cố không đổ lỗi (TT 43/2018) & Phản hồi xây dựng giữa đồng nghiệp",
        iconName: "HelpCircle",
        articles: [
          {
            id: "art-qasurvey-03-1",
            title: "Phản Hồi Định Hình Giữa Đồng Nghiệp & Báo Cáo Sự Cố Y Khoa Không Đổ Lỗi (TT 43/2018/TT-BYT)",
            subtitle: "Góp ý để cùng an toàn hơn — nền tảng của tập thể điều dưỡng trưởng thành",
            authorOrCurator: "Tổ Quản lý Chất lượng & An toàn Người bệnh",
            badge: "Phối hợp Liên đơn vị",
            summary:
              "Tinh thần Đánh giá định hình của ICN (2026) gặp gỡ trọn vẹn với Thông tư 43/2018/TT-BYT: phát hiện sớm sự cố tiềm ẩn (near-miss) và phản hồi xây dựng kịp thời giúp sửa quy trình hệ thống thay vì truy lỗi cá nhân.",
            content: [
              "Khi nhận thấy một đồng nghiệp sắp nhầm lẫn phiếu chỉ định, thiếu đối chiếu 2 định danh hoặc quên ghi giờ thực hiện thủ thuật, cách nhắc nhở khéo léo, tôn trọng sẽ vừa bảo vệ người bệnh, vừa giữ trọn tình cảm đồng nghiệp.",
              "Mọi sự cố y khoa hoặc sự cố suýt xảy ra cần được báo cáo tự nguyện theo TT 43/2018/TT-BYT để tập thể cùng phân tích nguyên nhân hệ thống (PDCA) và không lặp lại.",
            ],
            communicationScripts: [
              {
                situation: "Phát hiện đồng nghiệp chuẩn bị gọi nhầm người bệnh trùng họ tên tại khu chờ",
                avoidPhrase: "Trời ơi nhìn kỹ tên giùm đi, gọi lộn người ta bây giờ!",
                suggestedScript:
                  "Chị [Tên] ơi, em vừa đối chiếu lại năm sinh trên phiếu thì ngoài sảnh có hai cô cùng tên Nguyễn Thị Lan (1958 và 1972). Mình kiểm tra lại ngày sinh với cô trước khi mời vào phòng cho chắc chắn nhé chị!",
                note: "Góp ý tập trung vào sự an toàn của người bệnh, giữ thể diện cho đồng nghiệp, giọng nhẹ nhàng mang tính hỗ trợ.",
              },
            ],
            keyTakeaways: [
              "Báo cáo sự cố tự nguyện theo TT 43/2018/TT-BYT nhằm bảo vệ người bệnh và cải tiến hệ thống, không nhằm kỷ luật trừng phạt.",
              "Góp ý đồng nghiệp theo nguyên tắc: khen công khai, nhắc nhẹ nhàng tập trung vào hành vi/quy trình, không công kích cá nhân.",
            ],
            citations: [
              {
                title: "Thông tư số 43/2018/TT-BYT hướng dẫn phòng ngừa sự cố y khoa trong các cơ sở khám bệnh, chữa bệnh",
                source: "Bộ Y tế",
                docNumberOrDoi: "Số 43/2018/TT-BYT",
                issueDate: "26/12/2018",
                url: "https://moh.gov.vn",
              },
            ],
          },
        ],
      },
    ],
  },

  // ==================== SỐ 4: 15/01/2027 ====================
  {
    id: "issue-04-2027",
    issueNumber: 4,
    volume: 2,
    cycle: "Kỳ 2 - Tháng 01/2027 (Phát hành 2 tuần/lần)",
    title: "Kiểm Soát Nhiễm Khuẩn, Hồ Sơ Thời Gian Thực & Chăm Sóc Đa Chuyên Ngành",
    theme: "Chuẩn KSNK TT 16/2018 & TT 20/2021, Ghi chép HIS thời gian thực & 6 chiến lược CBE phối hợp đa chuyên ngành (CBE — Phần 3)",
    publishDate: "2027-01-15",
    editorInChief: "Ban Điều hành Điều dưỡng Ngoại trú NurseFlow",
    summary:
      "Số 4 tổng hợp điểm cốt lõi về kiểm soát nhiễm khuẩn, xử trí phơi nhiễm (TT 16/2018/TT-BYT) và phân loại chất thải y tế tại nguồn (TT 20/2021/TT-BYT); hướng dẫn ghi chép thời gian thực tránh xuất toán BHYT; hoàn tất chuỗi 3 kỳ CBE từ ICN (11/2026) với trọng tâm chăm sóc đa chuyên ngành, hạ tầng số bình đẳng và bàn giao ca SBAR.",
    status: "draft",
    sections: [
      {
        id: "sec-policy",
        category: "policy",
        order: 1,
        title: "1. Tiêu điểm Chính sách & Pháp lý Y tế",
        subtitle: "Kiểm soát nhiễm khuẩn (TT 16/2018) & Quản lý chất thải y tế tại nguồn (TT 20/2021)",
        iconName: "ShieldAlert",
        articles: [
          {
            id: "art-policy-04-1",
            title: "Phân Loại Chất Thải Y Tế Tại Nguồn & Xử Trí Nhanh Phơi Nhiễm Nghề Nghiệp",
            subtitle: "Bảo vệ an toàn cho chính điều dưỡng tại buồng thủ thuật, RHM và lấy mẫu ngoại trú",
            authorOrCurator: "Khoa Kiểm soát Nhiễm khuẩn & Phòng KHNV",
            badge: "Quy định Bộ Y tế",
            summary:
              "Tuân thủ mã hóa màu sắc thùng rác ngay tại điểm phát sinh (TT 20/2021/TT-BYT) và quy trình xử trí 5 bước khi bị kim đâm/dịch tiết bắn vào niêm mạc (TT 16/2018/TT-BYT) là hàng rào bảo vệ thiết yếu cho mọi điều dưỡng, đồng thời đáp ứng trực tiếp Nhóm I (Vệ sinh môi trường & chất thải y tế) và Nhóm IV (KSNK & phòng ngừa tai biến) trong Thông tư 46/2026/TT-BYT.",
            content: [
              "Theo Thông tư 20/2021/TT-BYT: Túi/thùng màu vàng chứa chất thải lây nhiễm; hộp kháng thủng màu vàng chứa vật sắc nhọn (không đổ đầy quá 3/4 hộp, tuyệt đối không đóng lại nắp kim bằng hai tay); túi màu xanh chứa chất thải thông thường; túi màu trắng chứa chất thải tái chế.",
              "Khi không may xảy ra phơi nhiễm vật sắc nhọn hoặc dịch sinh học: (1) Xối rửa ngay dưới vòi nước sạch với xà phòng tối thiểu 5 phút (không nặn bóp mạnh vết thương); (2) Sát khuẩn nhẹ; (3) Ghi nhận thông tin người bệnh nguồn; (4) Báo ngay Điều dưỡng trưởng/Phòng KHNV lập biên bản trong vòng 2 giờ; (5) Đánh giá và dự phòng sau phơi nhiễm (PEP) đúng cửa sổ vàng.",
            ],
            keyTakeaways: [
              "Tuyệt đối không dùng hai tay đậy lại nắp kim tiêm đã sử dụng; hủy kim ngay vào hộp kháng thủng tại chỗ.",
              "Báo cáo phơi nhiễm ngay lập tức để được đánh giá dự phòng kịp thời trong khung giờ vàng.",
            ],
            citations: [
              {
                title: "Thông tư số 16/2018/TT-BYT quy định về kiểm soát nhiễm khuẩn trong các cơ sở khám bệnh, chữa bệnh",
                source: "Bộ Y tế",
                docNumberOrDoi: "Số 16/2018/TT-BYT",
                issueDate: "20/07/2018",
                url: "https://moh.gov.vn",
              },
              {
                title: "Thông tư số 20/2021/TT-BYT quy định về quản lý chất thải y tế trong phạm vi khuôn viên cơ sở y tế",
                source: "Bộ Y tế",
                docNumberOrDoi: "Số 20/2021/TT-BYT",
                issueDate: "26/11/2021",
                url: "https://moh.gov.vn",
              },
              {
                title: "Thông tư số 46/2026/TT-BYT (Mục I & Mục IV Phụ lục: Vệ sinh môi trường, chất thải y tế & KSNK)",
                source: "Bộ Y tế (Cổng TTĐT Chính phủ)",
                docNumberOrDoi: "Số 46/2026/TT-BYT",
                issueDate: "15/11/2026",
                url: "https://chinhphu.vn/?pageid=27160&docid=220297",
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
        subtitle: "Ghi chép thời gian thực trên HIS & Kiểm soát chuẩn thanh toán BHYT ngoại trú",
        iconName: "Stethoscope",
        articles: [
          {
            id: "art-clinical-04-1",
            title: "Ghi Chép Thời Gian Thực Các Kỹ Thuật Điều Dưỡng: Nhỏ Nhưng Quyết Định BHYT",
            subtitle: "Áp dụng chuẩn cho Đo sinh hiệu, Đo ECG và Thực hiện thủ thuật (tiêm, thay băng, RHM)",
            authorOrCurator: "Tổ Giám định BHYT & Ban Chuyên môn Điều dưỡng",
            badge: "Thực hành chuẩn",
            summary:
              "Ghi chép ngay thời điểm thực hiện kỹ thuật (Đo sinh hiệu, Đo ECG, tiêm thuốc, thay băng, thủ thuật RHM) vừa bảo đảm giá trị pháp lý của hồ sơ bệnh án ngoại trú, vừa tránh lỗi chồng chéo thời gian khi xuất dữ liệu XML theo QĐ 130/QĐ-BYT.",
            content: [
              "Khi một điều dưỡng kiêm nhiệm nhiều vị trí trong cùng buổi (ví dụ: hỗ trợ Đo ECG rồi quay lại phòng thủ thuật), việc nhập giờ thực hiện theo trí nhớ vào cuối buổi rất dễ tạo ra hai kỹ thuật trùng cùng một phút trên hệ thống — nguyên nhân hàng đầu dẫn đến xuất toán BHYT.",
              "Thực hành ghi nhận ngay sau khi hoàn tất mỗi thao tác (real-time charting) chỉ mất 15–20 giây nhưng giúp giảm gần như 0% lỗi trùng giờ và cung cấp dữ liệu sinh hiệu chính xác tức thời cho bác sĩ trong buồng khám.",
            ],
            keyTakeaways: [
              "Áp dụng ghi chép thời gian thực cho Đo sinh hiệu, Đo ECG và các thủ thuật điều dưỡng ngay sau khi thực hiện.",
              "Nếu phát hiện cảnh báo lệch giờ hoặc sai sót chứng từ BHYT, phối hợp sớm tổ BHYT/KHNV để hiệu chỉnh đúng quy trình.",
            ],
            citations: [
              {
                title: "Quyết định số 130/QĐ-BYT quy định chuẩn và định dạng dữ liệu đầu ra BHYT",
                source: "Bộ Y tế",
                docNumberOrDoi: "Số 130/QĐ-BYT",
                issueDate: "18/01/2023",
                url: "https://moh.gov.vn",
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
        subtitle: "Cập nhật khuyến cáo quốc tế ICN/WHO & bằng chứng khoa học ứng dụng tại phòng khám",
        iconName: "BookOpenCheck",
        articles: [
          {
            id: "art-evidence-04-1",
            title: "6 Chiến Lược Triển Khai CBE & Chăm Sóc Phối Hợp Đa Chuyên Ngành (ICN 11/2026)",
            subtitle: "Kỳ 3/3 chuyên đề CBE: Công cụ số bình đẳng, lãnh đạo chia sẻ & làm việc nhóm liên ngành",
            authorOrCurator: "Nhóm Nghiên cứu & Phát triển Năng lực Điều dưỡng",
            badge: "ICN Policy Brief 2026",
            summary:
              "Khép lại chuyên đề CBE từ ICN Policy Brief (11/2026), bản tin tổng hợp 6 chiến lược cốt lõi giúp CBE đi vào thực tiễn: thiết kế gắn nhu cầu người bệnh, trao quyền người hướng dẫn, đánh giá chuẩn hóa, đổi mới số bình đẳng, gắn kết học thuật–thực hành và chăm sóc phối hợp đa chuyên ngành.",
            content: [
              "ICN nhấn mạnh không một nhóm đơn lẻ nào có thể nâng chuẩn năng lực điều dưỡng một mình — thành công đòi hỏi 'Lãnh đạo chia sẻ' (Shared Leadership) giữa cơ sở đào tạo, nhà quản lý, cơ sở khám chữa bệnh và chính đội ngũ điều dưỡng đang trực tiếp hành nghề.",
              "Trong chăm sóc ngoại trú hiện đại (cân nhắc chính sách số 5 & số 8 của ICN), công cụ số giúp tăng khả năng tiếp cận học tập và phản hồi liên tục ngay cả khi nguồn lực hạn chế, nhưng cần bảo đảm tính bình đẳng cho mọi nhân sự. Đồng thời, khung năng lực phải phản ánh thực tế làm việc đa chuyên ngành (Bác sĩ – Điều dưỡng – KTV CLS – Dược – KHNV): rõ vai trò từng người, giao tiếp mạch lạc và ra quyết định phối hợp lấy người bệnh làm trung tâm.",
            ],
            keyTakeaways: [
              "Làm việc nhóm đa chuyên ngành hiệu quả bắt đầu từ sự rõ ràng vai trò (Role Clarity) và tôn trọng chuyên môn của từng bộ phận.",
              "Chính tiếng nói thực tế của điều dưỡng ngoại trú giúp tinh chỉnh tài liệu tập huấn, quy trình và bộ khảo sát sát với đời thực nhất.",
            ],
            citations: [
              {
                title: "Advancing Competency-Based Education in Nursing: Preparing a Future-Ready Workforce (Policy Brief)",
                source: "International Council of Nurses (ICN)",
                docNumberOrDoi: "ICN Policy Brief — November 2026",
                issueDate: "11/2026",
                url: "https://www.icn.ch",
              },
              {
                title: "Nursing education and artificial intelligence (Carrington et al.)",
                source: "Innovation in Applied Informatics / PubMed",
                docNumberOrDoi: "DOI: 10.3233/SHTI240127",
                issueDate: "2024",
                url: "https://pubmed.ncbi.nlm.nih.gov/39049246/",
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
        subtitle: "Bàn giao giữa ca sáng – ca chiều phòng khám chuyên khoa & Bảo mật thông tin nhạy cảm",
        iconName: "AlertTriangle",
        articles: [
          {
            id: "art-casestudy-04-1",
            title: "Tình Huống Hay Gặp: Bàn Giao Giữa Điều Dưỡng Ca Sáng Và Ca Chiều Tại Phòng Khám Chuyên Khoa",
            subtitle: "Không bỏ sót người bệnh chờ đọc kết quả cận lâm sàng buổi trưa",
            authorOrCurator: "Ban Chuyên môn Điều dưỡng Lâm sàng",
            badge: "Tình huống hay gặp",
            summary:
              "Cuối buổi sáng tại phòng khám chuyên khoa (khi ca sáng và ca chiều là 2 điều dưỡng khác nhau), thường còn 3–4 người bệnh đi làm xét nghiệm/X-quang/siêu âm hẹn đầu giờ chiều quay lại đọc kết quả. Thiếu bàn giao rõ ràng rất dễ khiến người bệnh phải chờ lâu hoặc bỏ sót lưu ý đặc biệt.",
            content: [
              "Trước khi kết thúc ca sáng, điều dưỡng lập danh sách ngắn gọn các ca chưa hoàn tất: họ tên người bệnh, cận lâm sàng đang chờ, dấu hiệu cần lưu ý (ví dụ: tiền sử dị ứng, cần ưu tiên đọc sớm, kết quả có thể có giá trị nguy cơ) và tình trạng vật tư/thuốc trong phòng.",
              "Bàn giao trực tiếp 2 phút theo SBAR hoặc ghi rõ vào sổ/ghi chú bàn giao ca giúp điều dưỡng ca chiều tiếp nhận chủ động ngay từ phút đầu tiên.",
            ],
            keyTakeaways: [
              "Luôn bàn giao đủ 3 nhóm: Người bệnh chờ đọc kết quả CLS, Lưu ý an toàn đặc biệt và Tình trạng dụng cụ/vật tư phòng khám.",
              "Điều dưỡng ca chiều chủ động hỏi lại xác nhận những ca cần ưu tiên đầu giờ.",
            ],
            citations: [
              {
                title: "WHO Patient Safety Solutions — Communication During Patient Hand-Overs",
                source: "World Health Organization (WHO)",
                docNumberOrDoi: "WHO Patient Safety Vol. 1, Solution 3",
                issueDate: "2007",
                url: "https://www.who.int",
              },
            ],
          },
          {
            id: "art-casestudy-04-2",
            title: "Kỹ Năng Bảo Mật Thông Tin Nhạy Cảm Khi Khu Chờ Đông Người",
            subtitle: "Giữ sự riêng tư và lòng tự trọng cho người bệnh tại từng điểm chạm ngoại trú",
            authorOrCurator: "Tổ Chăm sóc Khách hàng & Trải nghiệm Người bệnh",
            badge: "Kỹ năng mềm / Giao tiếp",
            summary:
              "Người bệnh đến hỏi kết quả xét nghiệm nhạy cảm (bệnh lây truyền, sản phụ khoa, tâm lý...) giữa hành lang đông người thường rất ngại ngùng. Một hành động tinh tế của điều dưỡng sẽ tạo dựng niềm tin tuyệt đối.",
            content: [
              "Tuyệt đối không đọc to chẩn đoán, tên thuốc đặc trị hay kết quả xét nghiệm nhạy cảm giữa khu vực chờ. Chủ động mời người bệnh bước vào góc trao đổi riêng hoặc hạ giọng, dùng giấy/màn hình xoay về phía người bệnh và xác minh đúng danh tính trước khi trao kết quả.",
            ],
            communicationScripts: [
              {
                situation: "Người bệnh rụt rè hỏi kết quả xét nghiệm nhạy cảm khi phía sau có nhiều người đứng gần",
                avoidPhrase: "Kết quả xét nghiệm [tên bệnh nhạy cảm] của chị dương tính rồi, vô gặp bác sĩ liền đi!",
                suggestedScript:
                  "Dạ em chào chị, kết quả của chị đã có rồi ạ. Để đảm bảo sự riêng tư và bác sĩ tư vấn kỹ cho mình, mời chị bước vào góc bàn tư vấn bên trong giúp em xác nhận lại thông tin cá nhân rồi em chuyển ngay hồ sơ vào phòng bác sĩ nhé chị.",
                note: "Hạ tông giọng, giữ vẻ mặt tự nhiên tôn trọng, che thông tin trên phiếu khi cầm di chuyển.",
              },
            ],
            keyTakeaways: [
              "Bảo mật thông tin người bệnh là quyền pháp định theo Luật KCB 2023 và là thước đo đạo đức nghề nghiệp.",
              "Luôn xác minh đúng 2 định danh trước khi trao kết quả cận lâm sàng.",
            ],
            citations: [
              {
                title: "Luật Khám bệnh, chữa bệnh số 15/2023/QH15 (Điều 11: Quyền được tôn trọng danh dự, bảo vệ sức khỏe và giữ bí mật thông tin)",
                source: "Quốc hội",
                docNumberOrDoi: "Số 15/2023/QH15",
                issueDate: "09/01/2023",
                url: "https://vanban.chinhphu.vn",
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
        subtitle: "Phối hợp đa chuyên ngành Bác sĩ – Điều dưỡng – CLS – Dược/Thu ngân theo chuẩn TeamSTEPPS",
        iconName: "HelpCircle",
        articles: [
          {
            id: "art-qasurvey-04-1",
            title: "Phối Hợp Đa Chuyên Ngành Khi Cần Bổ Sung Chỉ Định Cận Lâm Sàng Hoặc Điều Chỉnh Toa",
            subtitle: "Giảm thời gian chạy tới lui cho người bệnh bằng giao tiếp hai chiều rõ ràng",
            authorOrCurator: "Ban Điều hành Điều dưỡng Ngoại trú",
            badge: "Phối hợp Liên đơn vị",
            summary:
              "Khi bác sĩ cần bổ sung xét nghiệm/siêu âm sau khi người bệnh đã đóng tiền, hoặc quầy dược phát hiện cần làm rõ liều thuốc, sự phối hợp trơn tru giữa các bộ phận quyết định cảm nhận chuyên nghiệp của cả phòng khám.",
            content: [
              "Áp dụng cơ chế xác nhận hai chiều (Closed-loop): bộ phận gửi thông tin nói rõ mã người bệnh và yêu cầu cụ thể; bộ phận nhận nhắc lại điểm chính để đảm bảo không nhầm lẫn, sau đó mới hướng dẫn người bệnh di chuyển một lượt gọn gàng.",
            ],
            communicationScripts: [
              {
                situation: "Điều dưỡng phòng khám phối hợp Thu ngân & Cận lâm sàng bổ sung chỉ định khẩn cho người bệnh lớn tuổi",
                avoidPhrase: "Cô cầm tờ này ra thu ngân đóng thêm tiền đi rồi tự tìm phòng siêu âm nha!",
                suggestedScript:
                  "Chào anh/chị Thu ngân, em là [Tên] ở Phòng khám Nội. Bác sĩ vừa bổ sung chỉ định siêu âm ổ bụng cho cô Lê Thị C (69 tuổi, mã BN...) vì đau hạ sườn phải. Em đã báo trước bên Siêu âm đón cô, nhờ anh/chị hỗ trợ hoàn tất phiếu nhanh giúp em để cô đỡ phải chờ lâu ạ.",
                note: "Kết nối đồng bộ Thu ngân + CLS trước khi hướng dẫn người bệnh di chuyển.",
              },
            ],
            keyTakeaways: [
              "Phối hợp liên đơn vị tốt giúp người bệnh thấy phòng khám vận hành như một đội ngũ thống nhất.",
              "Khép lại 3 kỳ CBE: hãy tiếp tục đồng hành cùng Khảo sát Năng lực cuối tuần để theo dõi bước tiến trên Radar 6 trục của bạn!",
            ],
            citations: [
              {
                title: "TeamSTEPPS 3.0 — Closed-Loop Communication & Role Clarity",
                source: "AHRQ",
                docNumberOrDoi: "AHRQ Pub. No. 23-0035",
                issueDate: "2023",
                url: "https://www.ahrq.gov/teamstepps-program",
              },
            ],
          },
        ],
      },
    ],
  },

  // ==================== SỐ 5: 01/02/2027 ====================
  {
    id: "issue-05-2027",
    issueNumber: 5,
    volume: 2,
    cycle: "Kỳ 1 - Tháng 02/2027 (Phát hành 2 tuần/lần)",
    title: "Điều Phối Giờ Cao Điểm, Vai Trò Người Hướng Dẫn & Phòng Chống Kiệt Sức",
    theme: "Phối hợp hỗ trợ cùng cụm chuyên khoa, Khuyến cáo ICN (07/2026) về thiếu hụt người hướng dẫn & Xây dựng văn hóa tôn trọng chống kiệt sức",
    publishDate: "2027-02-01",
    editorInChief: "Ban Điều hành Điều dưỡng Ngoại trú NurseFlow",
    summary:
      "Số 5 mở đầu chuỗi 3 kỳ lồng ghép bản tin chính sách ICN (07/2026) về Thiếu hụt Giảng viên & Người hướng dẫn Lâm sàng: nhìn rõ vai trò không thể thay thế của điều dưỡng kinh nghiệm khi kèm cặp đồng nghiệp mới; cập nhật nguyên tắc điều chuyển hỗ trợ giữa các phòng cùng cụm khu vực; và nhận diện sớm kiệt sức (burnout) để xây dựng môi trường tôn trọng.",
    status: "draft",
    sections: [
      {
        id: "sec-policy",
        category: "policy",
        order: 1,
        title: "1. Tiêu điểm Chính sách & Pháp lý Y tế",
        subtitle: "Quy tắc ứng xử, bảo vệ nhân viên y tế & Môi trường làm việc an toàn",
        iconName: "ShieldAlert",
        articles: [
          {
            id: "art-policy-05-1",
            title: "Xây Dựng Môi Trường Làm Việc An Toàn & Văn Minh Cho Nhân Viên Y Tế Ngoại Trú",
            subtitle: "Từ Thông tư 07/2014/TT-BYT & Kế hoạch 2009/KH-BYT (28/10/2026) đến văn hóa tôn trọng và phòng chống bạo hành y tế",
            authorOrCurator: "Ban Điều hành & Phòng Kế hoạch Nghiệp vụ",
            badge: "An toàn nhân viên y tế",
            summary:
              "An toàn người bệnh bắt đầu từ an toàn và sức khỏe tinh thần của nhân viên y tế. Thiết lập ranh giới ứng xử văn minh, cụ thể hóa Kế hoạch 2009/KH-BYT (triển khai Quyết định 1189/QĐ-TTg) và cơ chế tôn trọng – hỗ trợ giữa các đồng nghiệp là nền tảng giữ chân nhân sự bền vững.",
            content: [
              "Thông tư 07/2014/TT-BYT không chỉ quy định ứng xử với người bệnh mà còn đề cao sự tôn trọng, đoàn kết, hỗ trợ lẫn nhau giữa các đồng nghiệp trong cơ sở y tế. Tiếp nối tinh thần đó, Kế hoạch số 2009/KH-BYT ngày 28/10/2026 của Bộ Y tế (triển khai Quyết định 1189/QĐ-TTg ngày 02/7/2026) đặt trọng tâm xây dựng môi trường y tế văn minh, lành mạnh, an toàn, nhân văn và cụ thể hóa chuẩn mực ứng xử nghề nghiệp cho từng lĩnh vực khám chữa bệnh, BHYT trong lộ trình 2026–2030.",
              "Song song đó, Thông tư 46/2026/TT-BYT (Nhóm I & Nhóm IV) nhấn mạnh bố trí khu đón tiếp, sơ đồ chỉ dẫn minh bạch, quy trình khám khoa học và bảo đảm quyền được giải thích rõ ràng của người bệnh — nền tảng giảm căng thẳng ngay từ gốc.",
              "Khi gặp tình huống người bệnh/người nhà quá khích có nguy cơ mất an toàn, điều dưỡng tuyệt đối không đôi co một mình: cần giữ khoảng cách an toàn, ra tín hiệu hỗ trợ đồng nghiệp/bảo vệ và mời Tổ trưởng/Phòng KHNV cùng giải quyết theo quy trình.",
            ],
            keyTakeaways: [
              "An toàn của điều dưỡng luôn được đặt song hành với an toàn của người bệnh.",
              "Thực hành môi trường y tế văn minh theo Kế hoạch 2009/KH-BYT: không đổ lỗi công khai trước mặt người bệnh, chủ động hỗ trợ đồng nghiệp giờ cao điểm.",
              "Chủ động kích hoạt hỗ trợ đồng nghiệp/quản lý ngay khi nhận thấy tình huống giao tiếp có dấu hiệu leo thang căng thẳng.",
            ],
            citations: [
              {
                title: "Thông tư 07/2014/TT-BYT quy định về Quy tắc ứng xử của công chức, viên chức, người lao động làm việc tại các cơ sở y tế",
                source: "Bộ Y tế",
                docNumberOrDoi: "Số 07/2014/TT-BYT",
                issueDate: "25/02/2014",
                url: "https://moh.gov.vn",
              },
              {
                title: "Kế hoạch số 2009/KH-BYT triển khai đồng bộ hệ giá trị quốc gia, văn hóa, gia đình và chuẩn mực con người Việt Nam trong ngành Y tế",
                source: "Bộ Y tế (Trung tâm Truyền thông - GDSK Trung ương)",
                docNumberOrDoi: "Số 2009/KH-BYT",
                issueDate: "28/10/2026",
                url: "https://t5g.org.vn/bo-y-te-ban-hanh-ke-hoach-trien-khai-dong-bo-cac-he-gia-tri-quoc-gia-van-hoa-gia-dinh-va-chuan-muc-con-nguoi-viet-nam",
              },
              {
                title: "Quyết định số 1189/QĐ-TTg ban hành Kế hoạch triển khai đồng bộ hệ giá trị quốc gia, văn hóa, gia đình và chuẩn mực con người Việt Nam",
                source: "Thủ tướng Chính phủ (Báo Điện tử Chính phủ)",
                docNumberOrDoi: "Số 1189/QĐ-TTg",
                issueDate: "02/07/2026",
                url: "https://baochinhphu.vn/dua-cac-he-gia-tri-quoc-gia-van-hoa-gia-dinh-va-chuan-muc-con-nguoi-viet-nam-tham-sau-vao-doi-song-xa-hoi-102260707113057619.htm",
              },
              {
                title: "Thông tư số 46/2026/TT-BYT (Mục I & Mục IV Phụ lục: Khu đón tiếp, quy trình KCB khoa học & quyền người bệnh)",
                source: "Bộ Y tế (Cổng TTĐT Chính phủ)",
                docNumberOrDoi: "Số 46/2026/TT-BYT",
                issueDate: "15/11/2026",
                url: "https://chinhphu.vn/?pageid=27160&docid=220297",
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
        subtitle: "Điều phối giờ cao điểm & Hỗ trợ tăng cường theo cụm phòng khám chuyên khoa",
        iconName: "Stethoscope",
        articles: [
          {
            id: "art-clinical-05-1",
            title: "Nguyên Tắc Hỗ Trợ Quá Tải & Điều Chuyển Tăng Cường Giữa Các Phòng Cùng Cụm Khu Vực",
            subtitle: "Tối ưu nguồn lực điều dưỡng mà vẫn giữ vững an toàn từng vị trí",
            authorOrCurator: "Ban Điều hành Điều dưỡng Ngoại trú",
            badge: "Thực hành chuẩn",
            summary:
              "Tại phòng khám đa khoa, lưu lượng bệnh nhân biến động mạnh theo khung giờ. Phối hợp hỗ trợ đúng cụm khu vực gần nhau (cụm Nội–Ngoại–Sản–Nhi–Nội TK; cụm Da liễu–Mắt–YHCT–TMH–Tâm lý; cụm Đo sinh hiệu–Cấp cứu–ECG) giúp giải tỏa nhanh điểm nghẽn mà không làm gián đoạn vị trí chính.",
            content: [
              "Trước khi sang hỗ trợ phòng kế bên đang quá tải, điều dưỡng cần đảm bảo phòng mình đang ổn định hoặc đã thống nhất bàn giao tạm với bác sĩ/đồng nghiệp, tránh tình trạng bỏ trống vị trí gây mất kiểm soát.",
              "Khi hỗ trợ ngắn hạn tại phòng chuyên khoa lân cận, ưu tiên đảm nhận các đầu việc rõ ràng (gọi số, hướng dẫn người bệnh, chuẩn bị hồ sơ/dụng cụ cơ bản) và luôn xác nhận lại với điều dưỡng phụ trách chính trước khi thực hiện thủ thuật đặc thù.",
            ],
            keyTakeaways: [
              "Hỗ trợ tăng cường ưu tiên đúng cụm khu vực gần nhau để giảm thời gian di chuyển và tăng hiệu quả phối hợp.",
              "Chủ động báo tình hình tải phòng cho điều phối viên sớm khi thấy hàng chờ tăng đột biến.",
            ],
            citations: [
              {
                title: "Quy trình điều phối nhân lực linh hoạt và hỗ trợ quá tải ngoại trú",
                source: "Ban Điều hành Điều dưỡng NurseFlow",
                docNumberOrDoi: "QT-DP-2026",
                issueDate: "12/2026",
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
        subtitle: "Cập nhật khuyến cáo quốc tế ICN/WHO & bằng chứng khoa học ứng dụng tại phòng khám",
        iconName: "BookOpenCheck",
        articles: [
          {
            id: "art-evidence-05-1",
            title: "Khuyến Cáo ICN (07/2026): Gỡ 'Nút Thắt Cổ Chai' Thiếu Hụt Người Hướng Dẫn Lâm Sàng",
            subtitle: "Kỳ 1/3 chuyên đề Preceptor/Mentorship: Toàn cầu cần thêm 273.333 người hướng dẫn để bù đắp thiếu hụt nhân lực",
            authorOrCurator: "Nhóm Nghiên cứu & Phát triển Năng lực Điều dưỡng",
            badge: "ICN Policy Brief 2026",
            summary:
              "Theo WHO (2025) và bản tin chính sách ICN (07/2026), thế giới đối mặt nguy cơ thiếu hụt 4,1 triệu điều dưỡng vào năm 2030. Với tỷ lệ hướng dẫn tối thiểu 1:15, cần thêm 273.333 giảng viên/người hướng dẫn lâm sàng (Sedgwick & Harris, 2012) — cho thấy vai trò cực kỳ quý giá của đội ngũ điều dưỡng kinh nghiệm đang trực tiếp kèm cặp tại cơ sở.",
            content: [
              "Báo cáo ICN (07/2026) chỉ ra rằng chỉ tăng tuyển mới là chưa đủ nếu thiếu người hướng dẫn lâm sàng chất lượng (clinical preceptors) — chính sự thiếu hụt này đang tạo thành 'nút thắt cổ chai' trong phát triển nhân lực y tế. Tuy nhiên, đội ngũ hướng dẫn hiện nay lại đối mặt nhiều áp lực: khối lượng công việc kép (vừa làm chuyên môn vừa kèm cặp), thiếu ghi nhận chính thức và nguy cơ kiệt sức (burnout).",
              "Tại quy mô phòng khám ngoại trú, mỗi điều dưỡng lành nghề khi hướng dẫn đồng nghiệp mới hoặc hỗ trợ đào tạo chéo chính là một 'Clinical Preceptor' thực thụ. Việc ghi nhận đóng góp, phân bổ khối lượng công việc hợp lý và giữ văn hóa tôn trọng là chìa khóa để vừa nâng tay nghề đội ngũ, vừa bảo vệ sức khỏe tinh thần người hướng dẫn.",
            ],
            keyTakeaways: [
              "Hướng dẫn đồng nghiệp mới/đào tạo chéo là một năng lực chuyên môn cao quý, cần được lập kế hoạch và chia sẻ tải công việc hợp lý.",
              "Nhận diện sớm dấu hiệu kiệt sức (quá tải cảm xúc, mệt mỏi kéo dài) để chia sẻ kịp thời với quản lý và đồng nghiệp.",
            ],
            citations: [
              {
                title: "Nursing Education Faculty Shortage (Policy Brief)",
                source: "International Council of Nurses (ICN)",
                docNumberOrDoi: "ICN Policy Brief — July 2026",
                issueDate: "07/2026",
                url: "https://www.icn.ch",
                summaryNote: "Phân tích toàn cầu về thiếu hụt giảng viên/người hướng dẫn điều dưỡng và 6 nhóm giải pháp giữ chân nhân lực.",
              },
              {
                title: "Should I stay or should I go? Nursing and midwifery academics intention to stay in or leave academia",
                source: "Nurse Education Today (Tower et al.)",
                docNumberOrDoi: "DOI: 10.1016/j.nedt.2024.106352",
                issueDate: "2024",
                url: "https://doi.org/10.1016/j.nedt.2024.106352",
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
        subtitle: "Cân bằng giữa tải công việc cao điểm và hướng dẫn đồng nghiệp mới an toàn",
        iconName: "AlertTriangle",
        articles: [
          {
            id: "art-casestudy-05-1",
            title: "Tình Huống Hay Gặp: Ca Trực Đông Khách Kèm Điều Dưỡng Mới Đào Tạo Chéo — Phân Bổ Ra Sao?",
            subtitle: "Vừa đảm bảo an toàn tuyệt đối cho người bệnh, vừa không làm đồng nghiệp mới bị choáng ngợp",
            authorOrCurator: "Ban Chuyên môn Điều dưỡng Lâm sàng",
            badge: "Tình huống hay gặp",
            summary:
              "Buổi sáng đầu tuần phòng khám chuyên khoa rất đông, đồng thời bạn được phân công kèm một điều dưỡng đang đào tạo chéo buổi đầu tiên tại vị trí này. Nếu làm hết một mình thì đồng nghiệp không học được gì, còn giao hết ngay thì tiềm ẩn rủi ro sai sót.",
            content: [
              "Áp dụng nguyên tắc phân tầng an toàn 3 bước: (1) 30 phút đầu: bạn làm mẫu trọn quy trình ngắn gọn, giải thích 3 điểm cốt lõi dễ nhầm nhất; (2) Giờ cao điểm: giao cho đồng nghiệp mới phụ trách các bước ít rủi ro nhưng giảm tải tốt (chuẩn bị hồ sơ, hướng dẫn tư thế, nhắc lịch tái khám) trong tầm mắt giám sát; (3) Khi vãn khách: cho đồng nghiệp thực hành các thao tác chính có bạn giám sát trực tiếp và rút kinh nghiệm nhanh 2 phút.",
            ],
            keyTakeaways: [
              "Thống nhất rõ ranh giới việc nào đồng nghiệp mới được làm độc lập và việc nào bắt buộc có người hướng dẫn đứng cạnh.",
              "Giữ thái độ kiên nhẫn, khuyến khích đặt câu hỏi — người mới càng dám hỏi thì nguy cơ sai sót càng thấp.",
            ],
            citations: [
              {
                title: "A critique of the undergraduate nursing preceptorship model (Sedgwick & Harris)",
                source: "Nursing Research and Practice",
                docNumberOrDoi: "DOI: 10.1155/2012/248356",
                issueDate: "2012",
              },
            ],
          },
          {
            id: "art-casestudy-05-2",
            title: "Giao Tiếp Bảo Vệ Tinh Thần Đồng Nghiệp Khi Khách Hàng Nóng Nảy Trước Quầy",
            subtitle: "Đứng về phía giải pháp, hỗ trợ nhau hạ nhiệt căng thẳng thay vì để đồng nghiệp đơn độc",
            authorOrCurator: "Tổ Chăm sóc Khách hàng & Trải nghiệm Người bệnh",
            badge: "Kỹ năng mềm / Giao tiếp",
            summary:
              "Khi một điều dưỡng trẻ hoặc đồng nghiệp đang bị khách hàng lớn tiếng trách móc, sự xuất hiện kịp thời và điềm tĩnh của một đồng nghiệp giàu kinh nghiệm sẽ vừa giúp hạ nhiệt khách hàng, vừa ngăn ngừa sang chấn tâm lý và kiệt sức nghề nghiệp.",
            content: [
              "Kỹ thuật 'Đổi nhịp giao tiếp' (Tap-in): bước tới chào khách hàng bằng giọng trầm ấm, mời khách sang góc yên tĩnh hơn để lắng nghe và giải quyết, giúp đồng nghiệp có 1 phút hít thở lấy lại bình tĩnh.",
            ],
            communicationScripts: [
              {
                situation: "Thấy đồng nghiệp đang bị khách hàng lớn tiếng phàn nàn vì hiểu nhầm quy trình khám",
                avoidPhrase: "Có chuyện gì mà ồn ào vậy? Anh/chị nói nhỏ lại chút coi!",
                suggestedScript:
                  "Dạ em chào anh/chị, em là [Tên], phụ trách hỗ trợ chuyên môn khu vực này. Em thấy anh/chị đang rất phiền lòng về quy trình vừa rồi, mời anh/chị ngồi sang góc này em trực tiếp lắng nghe và kiểm tra xử lý nhanh cho mình ngay nhé. [Quay sang đồng nghiệp]: Em hỗ trợ tiếp các bác phía sau giúp chị một chút nhé.",
                note: "Không đổ lỗi đồng nghiệp trước mặt khách, tách tình huống khỏi đám đông để dễ hạ nhiệt.",
              },
            ],
            keyTakeaways: [
              "Hỗ trợ nhau đúng lúc trước áp lực khách hàng là liều thuốc chống kiệt sức hiệu quả nhất trong tập thể.",
              "Sau khi sự việc lắng xuống, dành 1 phút hỏi thăm động viên đồng nghiệp thay vì phán xét.",
            ],
            citations: [
              {
                title: "Nursing Education Faculty Shortage — Workplace culture & preventing incivility",
                source: "International Council of Nurses (ICN)",
                docNumberOrDoi: "ICN Policy Brief — July 2026",
                issueDate: "07/2026",
                url: "https://www.icn.ch",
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
        subtitle: "Nhận diện sớm Burnout & Xây dựng văn hóa đồng nghiệp tôn trọng (Chống Incivility)",
        iconName: "HelpCircle",
        articles: [
          {
            id: "art-qasurvey-05-1",
            title: "Nói Không Với 'Incivility' (Thái Độ Thiếu Tôn Trọng) Để Giữ Lửa Nghề Điều Dưỡng",
            subtitle: "Từ nghiên cứu Tower et al. (2024) đến thói quen giao tiếp tích cực mỗi ngày tại phòng khám",
            authorOrCurator: "Ban Điều hành Điều dưỡng Ngoại trú",
            badge: "Phối hợp Liên đơn vị",
            summary:
              "Tổng quan của Tower et al. (2024) trích dẫn trong ICN Policy Brief (07/2026) khẳng định: thái độ thiếu tôn trọng nơi làm việc (incivility — nói cộc lốc, gắt gỏng, đùn đẩy, thiếu ghi nhận) là một trong những nguyên nhân hàng đầu gây kiệt sức và rời bỏ nghề điều dưỡng.",
            content: [
              "Trong áp lực đông bệnh nhân, những câu nói vô tình thiếu kiên nhẫn giữa các bộ phận có thể tạo ra bầu không khí nặng nề kéo dài cả ngày. Ngược lại, một lời cảm ơn ngắn gọn, một câu nhờ hỗ trợ lịch sự hay sự chủ động hỏi thăm khi thấy đồng nghiệp quá tải sẽ nuôi dưỡng năng lượng tích cực cho cả đơn vị.",
            ],
            communicationScripts: [
              {
                situation: "Khi bản thân đang quá tải và cần nhờ đồng nghiệp khu vực kế bên hỗ trợ gấp",
                avoidPhrase: "Bên đó rảnh quá hả, không thấy bên này ngập đầu rồi sao mà không qua phụ!",
                suggestedScript:
                  "Chị [Tên] ơi, phòng em hiện đang có 5 ca chờ khám kèm 1 ca cần theo dõi kỹ. Nếu bên chị đang tạm vãn khách, nhờ chị hỗ trợ em hướng dẫn 2 bác ngoài sảnh khoảng 10 phút được không ạ? Em cảm ơn chị nhiều!",
                note: "Nêu rõ tình hình, nhờ hỗ trợ cụ thể thời lượng và thể hiện sự trân trọng đóng góp của đồng nghiệp.",
              },
            ],
            keyTakeaways: [
              "Môi trường tôn trọng và ghi nhận lẫn nhau giúp giảm stress, tăng an toàn người bệnh và giữ chân đồng nghiệp giỏi.",
              "Đừng quên tham gia Khảo sát Năng lực cuối tuần để chia sẻ góc nhìn xử lý tình huống của bạn nhé!",
            ],
            citations: [
              {
                title: "Should I stay or should I go? Nursing and midwifery academics intention to stay in or leave academia",
                source: "Nurse Education Today (Tower et al.)",
                docNumberOrDoi: "DOI: 10.1016/j.nedt.2024.106352",
                issueDate: "2024",
              },
            ],
          },
        ],
      },
    ],
  },

  // ==================== SỐ 6: 15/02/2027 ====================
  {
    id: "issue-06-2027",
    issueNumber: 6,
    volume: 2,
    cycle: "Kỳ 2 - Tháng 02/2027 (Phát hành 2 tuần/lần)",
    title: "Vô Khuẩn Thủ Thuật, Kèm Cặp Có Cấu Trúc (Mentorship) & Phản Ứng Cấp Cứu",
    theme: "Duy trì CME/GPHN theo TT 32/2023, An toàn phòng thủ thuật/RHM & Khung năng lực Người hướng dẫn WHO/NLN (ICN — Phần 5)",
    publishDate: "2027-02-15",
    editorInChief: "Ban Điều hành Điều dưỡng Ngoại trú NurseFlow",
    summary:
      "Số 6 cập nhật quy định duy trì cập nhật kiến thức y khoa liên tục (CME/CPD) theo TT 32/2023/TT-BYT; chuẩn hóa kiểm soát vô khuẩn phòng thủ thuật & RHM; tiếp nối chuyên đề ICN (07/2026) về Khung năng lực Người hướng dẫn (WHO/NLN) & chương trình Mentorship có cấu trúc; kèm tình huống báo động cấp cứu và kỹ năng góp ý 1-1 tinh tế.",
    status: "draft",
    sections: [
      {
        id: "sec-policy",
        category: "policy",
        order: 1,
        title: "1. Tiêu điểm Chính sách & Pháp lý Y tế",
        subtitle: "Cập nhật kiến thức y khoa liên tục (CME/CPD) & Duy trì Giấy phép hành nghề",
        iconName: "ShieldAlert",
        articles: [
          {
            id: "art-policy-06-1",
            title: "Cập Nhật Kiến Thức Y Khoa Liên Tục (CME): Quyền Lợi & Nghĩa Vụ Duy Trì GPHN",
            subtitle: "Tích lũy đủ 120 giờ tín chỉ trong 5 năm theo Thông tư 32/2023/TT-BYT",
            authorOrCurator: "Phòng Kế hoạch Nghiệp vụ & Tổ Đào tạo",
            badge: "Quy định Bộ Y tế",
            summary:
              "Theo Luật Khám bệnh, chữa bệnh 2023, Thông tư 32/2023/TT-BYT và Nhóm II (Tiêu chuẩn nhân sự) của Thông tư 46/2026/TT-BYT, người hành nghề điều dưỡng bắt buộc hoàn thành tối thiểu 120 giờ tín chỉ cập nhật kiến thức y khoa liên tục (CME) trong chu kỳ 5 năm để duy trì Giấy phép hành nghề và đáp ứng tiêu chuẩn chất lượng cơ bản phòng khám.",
            content: [
              "Cập nhật kiến thức liên tục không chỉ thông qua các khóa học tập trung mà còn có thể tích lũy linh hoạt qua sinh hoạt khoa học, hội thảo chuyên đề, đào tạo ngắn hạn được cấp mã và hoạt động nghiên cứu/biên soạn tài liệu chuyên môn.",
              "Phòng KHNV khuyến nghị mỗi điều dưỡng chủ động theo dõi số giờ tín chỉ đã tích lũy hằng năm (mục tiêu trung bình 24 giờ/năm) và lưu trữ bản sao chứng nhận đầy đủ để không bị dồn áp lực vào năm cuối chu kỳ gia hạn.",
            ],
            keyTakeaways: [
              "Phân bổ học tập đều đặn ~24 giờ tín chỉ/năm thay vì để dồn đến sát hạn gia hạn GPHN.",
              "Chủ động gửi bản sao chứng nhận CME về Phòng KHNV để cập nhật hồ sơ hành nghề kịp thời.",
            ],
            citations: [
              {
                title: "Thông tư số 32/2023/TT-BYT quy định chi tiết một số điều của Luật Khám bệnh, chữa bệnh (Chương II: Cập nhật kiến thức y khoa liên tục)",
                source: "Bộ Y tế",
                docNumberOrDoi: "Số 32/2023/TT-BYT",
                issueDate: "31/12/2023",
                url: "https://moh.gov.vn",
              },
              {
                title: "Thông tư số 46/2026/TT-BYT (Mục II Phụ lục: Tiêu chuẩn nhân sự & cập nhật kiến thức y khoa liên tục CME)",
                source: "Bộ Y tế (Cổng TTĐT Chính phủ)",
                docNumberOrDoi: "Số 46/2026/TT-BYT",
                issueDate: "15/11/2026",
                url: "https://chinhphu.vn/?pageid=27160&docid=220297",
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
        subtitle: "An toàn vô khuẩn phòng thủ thuật chuyên khoa (Ngoại, TMH, RHM, Phụ khoa, Da liễu)",
        iconName: "Stethoscope",
        articles: [
          {
            id: "art-clinical-06-1",
            title: "Kiểm Soát Vô Khuẩn & Quy Trình Tiệt Khuẩn Dụng Cụ Tại Phòng Thủ Thuật & RHM",
            subtitle: "4 chốt kiểm tra bắt buộc trước khi mở bộ dụng cụ cho người bệnh",
            authorOrCurator: "Khoa Kiểm soát Nhiễm khuẩn & Tổ Thủ thuật – RHM",
            badge: "An toàn người bệnh",
            summary:
              "Các phòng khám có thủ thuật xâm lấn hoặc tiếp xúc niêm mạc (Ngoại/Thay băng, Tai Mũi Họng, Răng Hàm Mặt, Phụ khoa, Da liễu) đòi hỏi tuân thủ nghiêm ngặt quy trình khử khuẩn – tiệt khuẩn và kiểm tra chỉ thị tiệt trùng trên từng gói dụng cụ.",
            content: [
              "4 chốt kiểm tra trước khi mở gói dụng cụ vô khuẩn: (1) Bao gói còn nguyên vẹn, khô ráo, không rách/ẩm; (2) Chỉ thị hóa học bên ngoài đã đổi màu đạt chuẩn; (3) Còn hạn sử dụng tiệt khuẩn; (4) Đúng chủng loại dụng cụ cho thủ thuật sắp làm.",
              "Sau thủ thuật, dụng cụ tái sử dụng cần được xử lý sơ bộ đúng quy định, ngâm dung dịch enzyme (nếu có chỉ định) và chuyển khu tiệt khuẩn theo luồng một chiều, tách biệt hoàn toàn khu vực dụng cụ sạch.",
            ],
            keyTakeaways: [
              "Nghi ngờ bao gói ẩm, rách hoặc chỉ thị màu không rõ -> tuyệt đối không sử dụng, chuyển tiệt khuẩn lại ngay.",
              "Vệ sinh khử khuẩn bề mặt ghế thủ thuật/ghế nha và tay cầm đèn sau mỗi lượt người bệnh.",
            ],
            citations: [
              {
                title: "Thông tư số 16/2018/TT-BYT về Kiểm soát nhiễm khuẩn & Quy chuẩn tiệt khuẩn dụng cụ y tế",
                source: "Bộ Y tế",
                docNumberOrDoi: "Số 16/2018/TT-BYT",
                issueDate: "20/07/2018",
                url: "https://moh.gov.vn",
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
        subtitle: "Cập nhật khuyến cáo quốc tế ICN/WHO & bằng chứng khoa học ứng dụng tại phòng khám",
        iconName: "BookOpenCheck",
        articles: [
          {
            id: "art-evidence-06-1",
            title: "Kèm Cặp Có Cấu Trúc (Mentorship) & Khung Năng Lực Người Hướng Dẫn WHO/NLN",
            subtitle: "Kỳ 2/3 chuyên đề Preceptor/Mentorship (ICN 07/2026): Biến kinh nghiệm cá nhân thành sức mạnh tập thể",
            authorOrCurator: "Nhóm Nghiên cứu & Phát triển Năng lực Điều dưỡng",
            badge: "ICN Policy Brief 2026",
            summary:
              "ICN Policy Brief (07/2026) khuyến nghị xây dựng chương trình Kèm cặp có cấu trúc (Structured Mentorship) kết hợp Khung năng lực cốt lõi của WHO (2016) & NLN (Fitzgerald et al., 2020) để chuẩn hóa vai trò người hướng dẫn, nâng cao năng lực người mới và giữ chân điều dưỡng lành nghề.",
            content: [
              "Khung năng lực cốt lõi dành cho người hướng dẫn điều dưỡng (WHO Nurse Educator Core Competencies) nhấn mạnh 4 trụ cột thực tế: (1) Thiết kế trải nghiệm học tập rõ mục tiêu; (2) Hỗ trợ phát triển người học theo từng giai đoạn; (3) Ứng dụng bằng chứng khoa học vào thực hành; (4) Nêu gương đạo đức và tính chuyên nghiệp.",
              "Các nghiên cứu của Quay et al. (2023) và Tower et al. (2024) chứng minh rằng ghép cặp bài bản giữa điều dưỡng giàu kinh nghiệm và nhân sự mới/đang đào tạo chéo (có mục tiêu từng tuần, có buổi trao đổi ngắn cố định và có sự hậu thuẫn của quản lý) giúp rút ngắn đáng kể thời gian hòa nhập và giảm mạnh lo âu nghề nghiệp.",
            ],
            keyTakeaways: [
              "Mentorship hiệu quả không cần hình thức rườm rà — chỉ cần mục tiêu rõ cho từng tuần kèm 5 phút phản hồi tích cực sau ca.",
              "Mỗi điều dưỡng bậc 4–5 (Thành thạo/Chuyên gia) truyền nghề cho đồng nghiệp bậc 1–2 là cách nhanh nhất nâng mặt bằng chất lượng cả phòng khám.",
            ],
            citations: [
              {
                title: "Nursing Education Faculty Shortage (Policy Brief)",
                source: "International Council of Nurses (ICN)",
                docNumberOrDoi: "ICN Policy Brief — July 2026",
                issueDate: "07/2026",
                url: "https://www.icn.ch",
              },
              {
                title: "Nurse educator core competencies",
                source: "World Health Organization (WHO)",
                docNumberOrDoi: "WHO Core Competencies 2016",
                issueDate: "2016",
                url: "https://www.who.int",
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
        subtitle: "Phản ứng nhanh tại Phòng Cấp cứu & Trấn an người nhà khi kích hoạt ưu tiên khẩn",
        iconName: "AlertTriangle",
        articles: [
          {
            id: "art-casestudy-06-1",
            title: "Tình Huống Hay Gặp: Kích Hoạt Báo Động Cấp Cứu Ngay Khi Người Bệnh Đau Ngực Vã Mồ Hôi Tại Sảnh",
            subtitle: "Phối hợp tốc độ vàng giữa Đo sinh hiệu – Phòng Cấp cứu – Đo ECG – Bác sĩ trực",
            authorOrCurator: "Tổ Cấp cứu Ngoại trú",
            badge: "Tình huống hay gặp",
            summary:
              "Một người bệnh nam 58 tuổi đến khu Đo sinh hiệu trong tình trạng đau thắt sau xương ức lan lên vai trái, vã mồ hôi, khó thở nhẹ. Mọi phút chậm trễ đều ảnh hưởng trực tiếp đến cơ tim.",
            content: [
              "Bước 1 — Chuyển ngay vào Phòng Cấp cứu (nằm ngay sát khu Đo sinh hiệu): đặt người bệnh nằm đầu cao 30–45 độ, nới lỏng quần áo, gắn monitor theo dõi mạch, HA, SpO2 và kích hoạt báo động gọi bác sĩ cấp cứu trực ngay lập tức.",
              "Bước 2 — Phối hợp song song: Điều dưỡng/KTV Đo ECG thực hiện điện tim 12 chuyển đạo tại giường trong vòng < 10 phút; điều dưỡng chuẩn bị sẵn đường truyền tĩnh mạch và oxy theo y lệnh; thông báo bộ phận Tiếp nhận xử lý thủ tục hồ sơ ưu tiên sau.",
            ],
            keyTakeaways: [
              "Phòng Cấp cứu luôn sẵn sàng cho tình huống khẩn cấp bất ngờ — tuyệt đối không dùng làm khu chờ khám thường quy.",
              "Mục tiêu vàng với đau ngực cấp nghi mạch vành: đo ECG 12 chuyển đạo trong vòng 10 phút đầu tiên.",
            ],
            citations: [
              {
                title: "Hướng dẫn chẩn đoán và xử trí Hội chứng mạch vành cấp",
                source: "Bộ Y tế",
                docNumberOrDoi: "Quyết định số 2187/QĐ-BYT",
                issueDate: "03/06/2019",
                url: "https://moh.gov.vn",
              },
            ],
          },
          {
            id: "art-casestudy-06-2",
            title: "Kỹ Năng Trấn An Người Nhà Hoảng Loạn Trong Tình Huống Chuyển Ưu Tiên Cấp Cứu",
            subtitle: "Giữ người nhà bình tĩnh để ê-kíp tập trung xử trí an toàn cho người bệnh",
            authorOrCurator: "Tổ Chăm sóc Khách hàng & Trải nghiệm Người bệnh",
            badge: "Kỹ năng mềm / Giao tiếp",
            summary:
              "Khi thấy người thân được đẩy gấp vào Phòng Cấp cứu, người nhà rất dễ hoảng loạn, đứng chắn lối đi hoặc liên tục hỏi dồn làm phân tâm ê-kíp. Một câu giao tiếp dứt khoát nhưng ấm áp sẽ giúp người nhà hợp tác ngay.",
            content: [
              "Cử 1 nhân sự hướng dẫn người nhà ngồi ở vị trí chờ gần cửa Phòng Cấp cứu, giải thích ngắn gọn ê-kíp bác sĩ đang đo điện tim và theo dõi sát, đồng thời hỏi nhanh 2 thông tin hữu ích nhất (tiền sử bệnh/thuốc đang dùng và dị ứng) để người nhà cảm thấy mình đang góp phần giúp người thân.",
            ],
            communicationScripts: [
              {
                situation: "Người nhà hoảng hốt chạy theo sát giường cấp cứu và liên tục hỏi bác sĩ",
                avoidPhrase: "Chị đi ra ngoài đi, đứng đây vướng chân bác sĩ làm không được!",
                suggestedScript:
                  "Chị bình tĩnh nhé, bác sĩ và ê-kíp đang trực tiếp kiểm tra tim mạch và chăm sóc cho anh ngay bên trong rồi ạ. Để ê-kíp có không gian xử trí nhanh nhất, mời chị ngồi ngay ghế sát cửa đây với em. Chị giúp em cung cấp nhanh anh có tiền sử tim mạch, huyết áp hay dị ứng thuốc gì không để em báo ngay cho bác sĩ nhé!",
                note: "Giọng vững vàng, truyền cảm giác kiểm soát tốt tình hình và giao cho người nhà một việc cụ thể có ích.",
              },
            ],
            keyTakeaways: [
              "Giao cho người nhà một nhiệm vụ cụ thể (cung cấp tiền sử, giữ giấy tờ) giúp họ giảm hoảng loạn rất nhanh.",
              "Cập nhật ngắn gọn tình hình cho người nhà sau mỗi 10–15 phút.",
            ],
            citations: [
              {
                title: "Thông tư 07/2014/TT-BYT quy định về Quy tắc ứng xử tại cơ sở y tế",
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
        subtitle: "Nghệ thuật góp ý 1-1 cho điều dưỡng mới trong Mentorship (không làm mất tự tin trước người bệnh)",
        iconName: "HelpCircle",
        articles: [
          {
            id: "art-qasurvey-06-1",
            title: "Kỹ Thuật Góp Ý 1-1 Trong Kèm Cặp: Khi Điều Dưỡng Mới Thao Tác Còn Lúng Túng Trước Mặt Người Bệnh",
            subtitle: "Bảo vệ an toàn người bệnh đồng thời giữ trọn sự tự tin cho đồng nghiệp trẻ",
            authorOrCurator: "Ban Điều hành Điều dưỡng Ngoại trú",
            badge: "Phối hợp Liên đơn vị",
            summary:
              "Trong quá trình kèm cặp đào tạo chéo, nếu điều dưỡng mới sắp thao tác chưa đúng chuẩn trước mặt người bệnh, cách người hướng dẫn can thiệp sẽ quyết định người bệnh có còn tin tưởng phòng khám và người mới có dám tiếp tục học hay không.",
            content: [
              "Nguyên tắc vàng: Can thiệp nhẹ nhàng bằng cách 'cùng làm' trước mặt người bệnh (không la rầy hay chê trách công khai), sau khi người bệnh rời phòng mới trao đổi riêng 2 phút theo cấu trúc: Ghi nhận điểm tốt → Chỉ rõ 1 điểm cần điều chỉnh → Thống nhất cách làm ở ca kế tiếp.",
            ],
            communicationScripts: [
              {
                situation: "Điều dưỡng mới chuẩn bị đặt bao đo huyết áp lệch vị trí hoặc chưa kiểm tra lại y lệnh trước mặt người bệnh",
                avoidPhrase: "Làm sai bét rồi, tránh ra để tôi làm cho lẹ, học kiểu gì vậy!",
                suggestedScript:
                  "[Trước mặt người bệnh]: Em để chị chỉnh nhẹ lại mép bao đo lên trên nếp khuỷu 2 cm cùng em cho bác thoải mái hơn nhé. [Riêng sau ca]: Lúc nãy em giao tiếp với bác rất dịu dàng. Chỉ cần nhớ thêm bước đặt bao đo cách nếp khuỷu 2–3 cm để chỉ số chính xác nhất, ca sau em tự làm chị đứng xem nhé!",
                note: "Giữ thể diện cho đồng nghiệp trước người bệnh, phản hồi riêng cụ thể và khích lệ.",
              },
            ],
            keyTakeaways: [
              "Người bệnh sẽ an tâm hơn khi thấy tập thể điều dưỡng hỗ trợ nhau chuyên nghiệp và tôn trọng.",
              "Khảo sát Năng lực cuối tuần luôn ẩn danh kết quả tập thể và đồng hành cùng lộ trình phát triển cá nhân của bạn!",
            ],
            citations: [
              {
                title: "Nursing Education Faculty Shortage — Structured Mentoring & Retention",
                source: "International Council of Nurses (ICN)",
                docNumberOrDoi: "ICN Policy Brief — July 2026",
                issueDate: "07/2026",
                url: "https://www.icn.ch",
              },
            ],
          },
        ],
      },
    ],
  },

  // ==================== SỐ 7: 01/03/2027 ====================
  {
    id: "issue-07-2027",
    issueNumber: 7,
    volume: 2,
    cycle: "Kỳ 1 - Tháng 03/2027 (Phát hành 2 tuần/lần)",
    title: "Chuyển Đổi Số An Toàn, Quản Lý Bệnh Mạn Tính & Lộ Trình Nghề Nghiệp Bền Vững",
    theme: "Bảo mật dữ liệu HIS/EMR, Chăm sóc bệnh mạn tính ngoại trú & Công nghệ/AI hỗ trợ trong lộ trình Benner (ICN — Phần 6 Tổng kết)",
    publishDate: "2027-03-01",
    editorInChief: "Ban Điều hành Điều dưỡng Ngoại trú NurseFlow",
    summary:
      "Số 7 khép lại trọn vẹn chuỗi 6 kỳ lồng ghép 2 tài liệu ICN Policy Brief 2026: cập nhật an toàn bảo mật dữ liệu HIS/EMR; nâng cao hiệu quả tư vấn người bệnh mạn tính ngoại trú; nhấn mạnh thông điệp ICN (07/2026) rằng công nghệ số & AI là công cụ giảm tải hành chính nhưng không thay thế người hướng dẫn lâm sàng; kèm kịch bản xử lý sự cố HIS và lộ trình học tập suốt đời theo Patricia Benner.",
    status: "draft",
    sections: [
      {
        id: "sec-policy",
        category: "policy",
        order: 1,
        title: "1. Tiêu điểm Chính sách & Pháp lý Y tế",
        subtitle: "An toàn thông tin hồ sơ bệnh án điện tử (HIS/EMR) & Bảo mật dữ liệu người bệnh",
        iconName: "ShieldAlert",
        articles: [
          {
            id: "art-policy-07-1",
            title: "Bảo Mật Tài Khoản HIS & Dữ Liệu Người Bệnh Trong Thời Đại Y Tế Số",
            subtitle: "4 nguyên tắc vàng tránh lộ lọt thông tin và sai sót chữ ký điện tử",
            authorOrCurator: "Phòng Kế hoạch Nghiệp vụ & Tổ Công nghệ Thông tin",
            badge: "An toàn thông tin y tế",
            summary:
              "Khi phòng khám đẩy mạnh hồ sơ điện tử, chữ ký số và công cụ hỗ trợ thông minh, mỗi tài khoản HIS cá nhân gắn liền với trách nhiệm pháp lý của chính người hành nghề. Lập/quản lý đầy đủ hồ sơ bệnh án và bảo mật thông tin người bệnh là tiêu chuẩn bắt buộc tại Nhóm IV Thông tư 46/2026/TT-BYT.",
            content: [
              "4 nguyên tắc điều dưỡng ngoại trú cần duy trì hằng ngày: (1) Không dùng chung tài khoản đăng nhập HIS hay ký điện tử thay đồng nghiệp; (2) Khóa màn hình máy tính khi rời khỏi bàn làm việc; (3) Không chụp ảnh màn hình hồ sơ bệnh án có tên/SĐT/CCCD người bệnh gửi lên các nhóm mạng xã hội không bảo mật; (4) Không nhập thông tin định danh người bệnh vào các công cụ AI công cộng bên ngoài.",
            ],
            keyTakeaways: [
              "Mỗi thao tác trên tài khoản HIS mang giá trị pháp lý như chữ ký tay của chính bạn.",
              "Luôn ẩn danh hoàn toàn dữ liệu người bệnh khi trao đổi học thuật hoặc báo cáo chuyên môn.",
            ],
            citations: [
              {
                title: "Thông tư số 46/2018/TT-BYT quy định hồ sơ bệnh án điện tử & Bảo mật thông tin y tế",
                source: "Bộ Y tế",
                docNumberOrDoi: "Số 46/2018/TT-BYT",
                issueDate: "28/12/2018",
                url: "https://moh.gov.vn",
              },
              {
                title: "Nghị định 13/2023/NĐ-CP về bảo vệ dữ liệu cá nhân (Dữ liệu sức khỏe là dữ liệu cá nhân nhạy cảm)",
                source: "Chính phủ",
                docNumberOrDoi: "Nghị định 13/2023/NĐ-CP",
                issueDate: "17/04/2023",
                url: "https://vanban.chinhphu.vn",
              },
              {
                title: "Thông tư số 46/2026/TT-BYT (Mục IV Phụ lục: Quản lý hồ sơ bệnh án & bảo đảm quyền bảo mật thông tin người bệnh)",
                source: "Bộ Y tế (Cổng TTĐT Chính phủ)",
                docNumberOrDoi: "Số 46/2026/TT-BYT",
                issueDate: "15/11/2026",
                url: "https://chinhphu.vn/?pageid=27160&docid=220297",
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
        subtitle: "Đồng hành quản lý người bệnh mạn tính (Tăng huyết áp, Đái tháo đường, COPD/Hen)",
        iconName: "Stethoscope",
        articles: [
          {
            id: "art-clinical-07-1",
            title: "Vai Trò Điều Dưỡng Ngoại Trú Trong Đồng Hành Quản Lý Bệnh Mạn Tính Tại Nhà",
            subtitle: "Kiểm tra kỹ thuật dùng thuốc xịt/tiêm insulin & sổ theo dõi chỉ số mỗi lần tái khám",
            authorOrCurator: "Ban Chuyên môn Điều dưỡng Lâm sàng",
            badge: "Thực hành chuẩn",
            summary:
              "Với người bệnh mạn tính tái khám định kỳ, 3 phút kiểm tra nhanh kỹ thuật hít thuốc hen/COPD, vị trí tiêm insulin hoặc sổ tự đo huyết áp tại nhà của điều dưỡng có thể ngăn ngừa nhiều đợt cấp phải nhập viện.",
            content: [
              "Thực tế cho thấy hơn 50% người bệnh hen/COPD dùng bình xịt định liều chưa đúng kỹ thuật hít – nín thở, và nhiều người bệnh đái tháo đường tiêm insulin lặp lại một vị trí gây loạn dưỡng mỡ làm giảm hấp thu thuốc.",
              "Mỗi lần tái khám, điều dưỡng phòng khám chuyên khoa chỉ cần chọn 1 điểm trọng tâm để hỏi và chỉnh nhanh thao tác cho người bệnh, ghi chú ngắn để lần sau theo dõi tiếp nối.",
            ],
            keyTakeaways: [
              "Tư vấn ngắn gọn, tập trung 1–2 hành động cụ thể dễ nhớ mỗi lần tái khám hiệu quả hơn dặn dò quá nhiều cùng lúc.",
              "Khuyến khích người bệnh mang theo sổ theo dõi huyết áp/đường huyết và toàn bộ thuốc đang uống ở lần khám sau.",
            ],
            citations: [
              {
                title: "Nurse-Led Interventions for Chronic Disease Management in Ambulatory Care",
                source: "American Journal of Nursing (AJN)",
                docNumberOrDoi: "DOI: 10.1097/01.NAJ.0000920400.74121.3f",
                issueDate: "2023",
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
        subtitle: "Tổng kết chuỗi 6 kỳ ICN Policy Brief 2026: Công nghệ hỗ trợ & Học tập suốt đời",
        iconName: "BookOpenCheck",
        articles: [
          {
            id: "art-evidence-07-1",
            title: "Công Nghệ Số & AI Là Công Cụ Hỗ Trợ — Không Thay Thế Giám Sát Lâm Sàng Chất Lượng",
            subtitle: "Kỳ 3/3 chuyên đề Preceptor & Tổng kết 2 Policy Brief ICN 2026: Giữ lõi nhân văn trong kỷ nguyên số",
            authorOrCurator: "Nhóm Nghiên cứu & Phát triển Năng lực Điều dưỡng",
            badge: "ICN Policy Brief 2026",
            summary:
              "Khép lại chuỗi 6 số lồng ghép 2 tài liệu ICN 2026, thông điệp cốt lõi được khẳng định: mô phỏng, nền tảng học tập số, phân tích học tập và AI giúp giảm tải hành chính và mở rộng cơ hội học tập, nhưng luôn giữ vai trò hỗ trợ — không bao giờ thay thế người hướng dẫn lâm sàng có chuyên môn và trải nghiệm thực hành có giám sát.",
            content: [
              "Theo ICN Policy Brief (07/2026 — Mục 5 & 6), chương trình phát triển nghề nghiệp liên tục (CPD) cần trang bị cho điều dưỡng năng lực số hiện đại: y tế số (digital health), tin học lâm sàng, hiểu biết dữ liệu, an ninh mạng và sử dụng an toàn các công nghệ mới nổi.",
              "Kết nối trọn vẹn cả hai Policy Brief (CBE 11/2026 + Faculty Shortage 07/2026) với nghiên cứu của Mlambo et al. (2021) về học tập suốt đời: một đội ngũ điều dưỡng sẵn sàng cho tương lai được xây dựng trên 4 trụ cột hài hòa — Năng lực thực hành vững (CBE), Đánh giá định hình liên tục, Kèm cặp nhân văn (Mentorship) và Công nghệ hỗ trợ an toàn.",
            ],
            keyTakeaways: [
              "Dùng công nghệ số (HIS, Tập san điện tử, Radar năng lực NurseFlow) để tiết kiệm thời gian hành chính và dành nhiều tâm huyết hơn cho người bệnh.",
              "Học tập suốt đời (Lifelong Learning) theo 5 bậc Patricia Benner là hành trình liên tục giúp mỗi điều dưỡng tự tin và yêu nghề hơn mỗi ngày.",
            ],
            citations: [
              {
                title: "Nursing Education Faculty Shortage (Policy Brief — Section 5 & 6: Technology & Career Pathways)",
                source: "International Council of Nurses (ICN)",
                docNumberOrDoi: "ICN Policy Brief — July 2026",
                issueDate: "07/2026",
                url: "https://www.icn.ch",
              },
              {
                title: "Lifelong learning and nurses' continuing professional development: A metasynthesis of the literature",
                source: "BMC Nursing (Mlambo, Silén & McGrath)",
                docNumberOrDoi: "DOI: 10.1186/s12912-021-00579-2",
                issueDate: "2021",
                url: "https://doi.org/10.1186/s12912-021-00579-2",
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
        subtitle: "Xử lý khi phần mềm HIS/mạng gặp sự cố tạm thời & Giao tiếp giữ niềm tin khách hàng",
        iconName: "AlertTriangle",
        articles: [
          {
            id: "art-casestudy-07-1",
            title: "Tình Huống Hay Gặp: Phần Mềm HIS Hoặc Mạng Nội Bộ Chậm/Gián Đoạn Giữa Giờ Khám Đông",
            subtitle: "Quy trình dự phòng đảm bảo chăm sóc liên tục, không sai sót định danh người bệnh",
            authorOrCurator: "Tổ Công nghệ Thông tin & Ban Chuyên môn Điều dưỡng",
            badge: "Tình huống hay gặp",
            summary:
              "Công nghệ giúp vận hành nhanh hơn nhưng khi mạng hoặc HIS chập chờn 10–15 phút giữa giờ cao điểm, phòng khám rất dễ bị ùn ứ nếu lúng túng. Quy trình dự phòng rõ ràng giúp duy trì nhịp khám an toàn.",
            content: [
              "Bước 1 — Báo ngay IT/Phòng KHNV nắm mốc thời gian dự kiến khắc phục để thông tin thống nhất toàn phòng khám.",
              "Bước 2 — Chuyển sang ghi nhận tạm bằng phiếu giấy chuẩn (ghi đủ Họ tên, Năm sinh, Mã BN nếu có, giờ thực hiện và chữ ký) cho các ca ưu tiên/cấp cứu; tuyệt đối không để gián đoạn đo sinh hiệu hay cấp cứu. Ngay khi hệ thống khôi phục, nhập bổ sung khớp thời gian thực tế và đối chiếu không trùng lặp.",
            ],
            keyTakeaways: [
              "Công nghệ là công cụ hỗ trợ — quy trình chăm sóc an toàn cho người bệnh luôn có phương án dự phòng không bị phụ thuộc tuyệt đối vào máy tính.",
              "Ghi đủ 2 định danh và giờ thực hiện trên phiếu tạm để nhập lại HIS chính xác.",
            ],
            citations: [
              {
                title: "Quy trình ứng phó gián đoạn hệ thống thông tin khám chữa bệnh (HIS Downtime Protocol)",
                source: "Phòng Kế hoạch Nghiệp vụ NurseFlow",
                docNumberOrDoi: "QT-IT-DOWNTIME-2026",
                issueDate: "12/2026",
              },
            ],
          },
          {
            id: "art-casestudy-07-2",
            title: "Kịch Bản Giao Tiếp Minh Bạch Khi Hệ Thống Công Nghệ Gặp Trục Trặc Tạm Thời",
            subtitle: "Chủ động thông báo đồng bộ thay vì để khách hàng tự đoán và bức xúc",
            authorOrCurator: "Tổ Chăm sóc Khách hàng & Trải nghiệm Người bệnh",
            badge: "Kỹ năng mềm / Giao tiếp",
            summary:
              "Khách hàng dễ thông cảm với sự cố kỹ thuật nếu được thông báo sớm, lịch sự và thấy nhân viên vẫn đang chủ động chăm sóc họ thay vì ngồi im nhìn màn hình.",
            content: [
              "Chủ động đứng lên hoặc hướng ánh mắt ra khu vực chờ thông báo ngắn gọn, mời khách uống nước và ưu tiên kiểm tra sinh hiệu/nhu cầu khẩn cho người cao tuổi trong lúc kỹ thuật khắc phục.",
              "Theo tinh thần Kế hoạch số 2009/KH-BYT ngày 28/10/2026 của Bộ Y tế, chuyển đổi số y tế chỉ thực sự trọn vẹn khi đi đôi với văn hóa ứng xử minh bạch, tận tụy và chủ động giảm phiền hà cho người bệnh trong mọi tình huống kỹ thuật phát sinh.",
            ],
            communicationScripts: [
              {
                situation: "Hệ thống phần mềm HIS đang cần khởi động lại khoảng 5–10 phút tại khu Tiếp nhận / Phòng khám",
                avoidPhrase: "Mạng sập rồi, ngồi đợi đi chừng nào có lại thì làm tiếp!",
                suggestedScript:
                  "Dạ em xin phép thông báo tới các cô chú và anh chị ạ: hệ thống phần mềm phòng khám đang được bộ phận kỹ thuật cập nhật nhanh trong khoảng 5–10 phút. Trong lúc chờ, cô chú nào cảm thấy mệt hoặc cần ưu tiên cứ báo ngay cho em hỗ trợ trước nhé. Em rất xin lỗi vì sự bất tiện này và cảm ơn mọi người đã thông cảm ạ!",
                note: "Chủ động thông báo sớm, giữ nụ cười bình tĩnh và luôn mở kênh hỗ trợ ưu tiên cho người mệt/cao tuổi.",
              },
            ],
            keyTakeaways: [
              "Thông báo sớm 1 lần tốt hơn giải thích bị động 10 lần khi khách hàng đã bức xúc.",
              "Luôn ưu tiên kiểm tra thể trạng người bệnh cao tuổi, trẻ nhỏ, thai phụ trong lúc chờ khắc phục kỹ thuật.",
            ],
            citations: [
              {
                title: "Thông tư 07/2014/TT-BYT quy định về Quy tắc ứng xử tại cơ sở y tế",
                source: "Bộ Y tế",
                docNumberOrDoi: "Số 07/2014/TT-BYT",
                issueDate: "25/02/2014",
                url: "https://moh.gov.vn",
              },
              {
                title: "Kế hoạch số 2009/KH-BYT triển khai đồng bộ hệ giá trị quốc gia, văn hóa, gia đình và chuẩn mực con người Việt Nam trong ngành Y tế (Gắn văn hóa phục vụ với chuyển đổi số y tế)",
                source: "Bộ Y tế (Trung tâm Truyền thông - GDSK Trung ương)",
                docNumberOrDoi: "Số 2009/KH-BYT",
                issueDate: "28/10/2026",
                url: "https://t5g.org.vn/bo-y-te-ban-hanh-ke-hoach-trien-khai-dong-bo-cac-he-gia-tri-quoc-gia-van-hoa-gia-dinh-va-chuan-muc-con-nguoi-viet-nam",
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
        subtitle: "Lộ trình phát triển năng lực theo 5 bậc Patricia Benner & Giữ ngọn lửa yêu nghề",
        iconName: "HelpCircle",
        articles: [
          {
            id: "art-qasurvey-07-1",
            title: "Tự Thiết Kế Lộ Trình Phát Triển Cá Nhân Theo 5 Bậc Benner & Nuôi Dưỡng Tình Yêu Nghề",
            subtitle: "Dành cho cả điều dưỡng lâm sàng ngoại trú lẫn đồng nghiệp có bằng điều dưỡng đang công tác ở mảng khác",
            authorOrCurator: "Ban Điều hành Điều dưỡng Ngoại trú",
            badge: "Phát triển nghề nghiệp",
            summary:
              "Khép lại chuỗi 6 kỳ chuyên đề quốc tế ICN 2026, mỗi điều dưỡng đều có thể tự vạch ra 1–2 mục tiêu năng lực nhỏ cho quý tới — dù là thành thạo thêm một vị trí đào tạo chéo, nâng tầm kỹ năng kèm cặp đồng nghiệp, hay từng bước nuôi dưỡng lại ngọn lửa nghề điều dưỡng.",
            content: [
              "Theo học thuyết Patricia Benner (From Novice to Expert), không ai trở thành chuyên gia chỉ sau một đêm; mỗi bậc năng lực (Tập sự → Mới tiến bộ → Có năng lực → Thành thạo → Chuyên gia) được bồi đắp từ chính những ca bệnh hằng ngày, sự phản tư sau mỗi tuần và sự đồng hành của người hướng dẫn.",
              "Với những đồng nghiệp có bằng điều dưỡng hiện đang công tác ở mảng khác, mô hình CBE học theo tốc độ cá nhân cùng sự đồng hành kèm cặp cởi mở luôn mở rộng cánh cửa để bạn giữ ấm bản sắc nghề và tự tin quay lại chuyên môn bất cứ khi nào sẵn sàng.",
            ],
            communicationScripts: [
              {
                situation: "Chủ động trao đổi với Điều dưỡng trưởng / Quản lý về mục tiêu học hỏi quý tới",
                avoidPhrase: "Phân đâu em làm đó chứ em cũng không biết nên học thêm gì.",
                suggestedScript:
                  "Chị [Tên] ơi, qua các số Tập san và biểu đồ Radar cá nhân gần đây, em thấy mình đã khá vững ở vị trí hiện tại và muốn đăng ký học hỏi thêm về kỹ năng phối hợp phòng thủ thuật / kỹ năng hướng dẫn đồng nghiệp mới trong quý tới. Nhờ chị góp ý giúp em 1–2 điểm trọng tâm để em rèn dần nhé!",
                note: "Thể hiện tinh thần học tập suốt đời chủ động — nền tảng của đội ngũ điều dưỡng sẵn sàng cho tương lai.",
              },
            ],
            keyTakeaways: [
              "Mỗi tuần 1 bước tiến nhỏ qua Tập san và Khảo sát Năng lực sẽ tạo nên sự thay đổi bền vững sau 6–12 tháng.",
              "Gửi góp ý chủ đề bạn muốn đọc cho các số tiếp theo ngay bằng nút Đánh giá nhanh bên dưới nhé!",
            ],
            citations: [
              {
                title: "Advancing Competency-Based Education in Nursing & Nursing Education Faculty Shortage (ICN 2026)",
                source: "International Council of Nurses (ICN)",
                docNumberOrDoi: "ICN Policy Briefs — Jul & Nov 2026",
                issueDate: "2026",
                url: "https://www.icn.ch",
              },
            ],
          },
        ],
      },
    ],
  },
];
