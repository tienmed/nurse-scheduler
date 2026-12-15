/**
 * [QWEN3] Tác vụ tự động 11:30 Thứ Hai hằng tuần:
 * - Tổng hợp 2 bảng đánh giá sau khảo sát năng lực cuối tuần (1 Chủ dự án, 1 Tập thể ẩn danh 100%).
 * - Chạy Tổ thẩm định 6 chuyên gia độc lập (chuẩn I-CVI >= 0.83, AI Tầng 1 Local 0đ).
 * - Chỉ lưu lên hệ thống để hiển thị trên Web (KHÔNG gửi email tự động).
 *
 * Cờ hỗ trợ:
 *   --dry-run        Chạy thử, không ghi Google Sheets
 *   --skip-ai        Bỏ qua AI Local, dùng bộ kiểm toán deterministic
 *   --week=YYYY-MM-DD  Chỉ định tuần cần tổng hợp (mặc định: tuần khảo sát vừa kết thúc)
 */
// [P0-OPS-22] Script chạy cục bộ luôn gọi ShopAIKey Smart Router (http://127.0.0.1:8787) & Local AI,
// xóa cờ VERCEL từ `.env.local` (do `vercel env pull` tạo ra) trước khi nạp module để tránh ép nhầm chế độ Vercel.
delete process.env.VERCEL;
delete process.env.VERCEL_ENV;

async function main() {
  const {
    generateAndSaveWeeklyEvaluationReports,
    resolveCompletedSurveyWeekKey,
  } = await import("@/lib/competency-weekly-report");

  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const skipAI = args.includes("--skip-ai");
  const preferShopAIKeyFree = args.includes("--shopaikey-free");
  const weekArg = args.find((a) => a.startsWith("--week="));
  const weekKey = weekArg ? weekArg.slice("--week=".length).trim() : resolveCompletedSurveyWeekKey(new Date());

  console.log(
    `[SurveyWeeklyEval] Bắt đầu tổng hợp 2 bảng đánh giá tuần ${weekKey} (dryRun=${dryRun}, skipAI=${skipAI}, shopaikeyFree=${preferShopAIKeyFree})...`,
  );

  const result = await generateAndSaveWeeklyEvaluationReports({
    weekKey,
    dryRun,
    skipAI,
    preferShopAIKeyFree,
  });

  const review = result.ownerReport.expertReview;
  console.log(
    JSON.stringify(
      {
        ok: true,
        weekKey: result.weekKey,
        weekLabel: result.ownerReport.weekLabel,
        saved: result.saved,
        dryRun,
        generatedAtVn: result.ownerReport.generatedAtVn,
        participationRate: result.ownerReport.kpiOverview.participationRate,
        completedCount: result.ownerReport.kpiOverview.completedCount,
        inProgressCount: result.ownerReport.kpiOverview.inProgressCount,
        totalTargetStaff: result.ownerReport.kpiOverview.totalTargetStaff,
        teamHeadline: result.teamReport.participationHeadline,
        ownerAdvisoryUpdatedCount: result.ownerAdvisoryUpdatedCount ?? 0,
        projectJournalSaved: Boolean(result.projectJournalSaved),
        expertReview: review
          ? {
              cviScore: review.cviScore,
              approvedCount: review.approvedCount,
              totalExperts: review.totalExperts,
              privacyAuditPassed: review.privacyAuditPassed,
              overallStatus: review.overallStatus,
              reviewedBy: review.reviewedBy,
              modelsUsed: review.modelsUsed,
            }
          : null,
      },
      null,
      2,
    ),
  );
}

main().catch((err) => {
  console.error("[SurveyWeeklyEval] Lỗi:", err instanceof Error ? err.message : err);
  process.exit(1);
});
