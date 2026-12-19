"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BookOpen,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleDashed,
  Clock3,
  Compass,
  Eye,
  EyeOff,
  FileDown,
  History,
  Loader2,
  Printer,
  RefreshCw,
  Scale,
  Send,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
} from "lucide-react";
import { CompetencyRadarChart } from "@/components/competency/radar-chart";
import { ExpertGovernanceReportPanel } from "@/components/competency/expert-governance-report-panel";
import { WeeklyOwnerReportView } from "@/components/competency/weekly-owner-report-view";
import {
  CAREER_TRACK_CODES,
  CAREER_TRACK_META,
  COMPETENCY_DOMAINS,
  computeSurveyCviSummary,
  EXPECTED_WEEKLY_SURVEY_QUESTION_COUNT,
  formatRedTeamFlagVietnamese,
  isQuestionCviPassed,
  resolveQuestionRedTeamSeverity,
} from "@/lib/competency-framework";
import {
  computeDynamicPositionQuestionPlan,
  dedupeOrientationTargets,
  resolveProgressiveFocusStage,
} from "@/lib/competency-orientation";
import {
  formatVnDateTime,
  type ParticipationStatus,
  type StaffParticipationProgress,
  type TeamParticipationSummary,
} from "@/lib/competency-participation";
import {
  downloadCviEvidenceWord,
  printCviEvidencePdf,
  resolveExpertDisplayName,
  resolveExpertDisplayRole,
} from "@/lib/cvi-evidence-export";
import { PracticalLessonsPanel } from "@/components/competency/practical-lessons-panel";
import { FlaggedSkippedQuestionsPanel } from "@/components/competency/flagged-skipped-questions-panel";
import { ProjectJournalPanel } from "@/components/competency/project-journal-panel";
import { MonthlyStrategyRoadmapPanel } from "@/components/competency/monthly-strategy-roadmap";
import type {
  CompetencyDomainCode,
  CompetencyQuestion,
  CompetencyRadarScores,
  CompetencySummary,
  ExternalSubscriber,
  IndividualExpertPanelReport,
  PracticalLessonsRegistry,
  StaffStrategicProfile,
  TeamStrategicOverview,
} from "@/lib/types";

interface WeeklyInviteSentInfo {
  staffId: string;
  email: string;
  name?: string;
  sentAt: string;
  source: "manual_single" | "manual_bulk" | "cron_saturday";
}

interface StaffReport {
  staffId: string;
  staffName: string;
  email?: string;
  inviteEmailSent?: WeeklyInviteSentInfo | null;
  primaryPositionName: string;
  adjacentPositionNames: string[];
  totalHours: number;
  anchorBennerLevel: number;
  completedWeeksCount: number;
  participation?: StaffParticipationProgress;
  isExternal?: boolean;
  externalUnit?: string;
  crossTrainingTargetPositionId?: string;
  crossTrainingTargetPositionName?: string;
  adaptabilityTargets?: Array<{ positionId: string; positionName: string }>;
  sustainabilityTargets?: Array<{ positionId: string; positionName: string }>;
  autoSuggestedTargets?: Array<{ positionId: string; positionName: string }>;
  dismissedSuggestedIds?: string[];
  retainedRedPositionIds?: string[];
  positionFitStatuses?: Array<{
    positionId: string;
    positionName: string;
    color: "green" | "orange" | "red" | "purple" | "neutral";
    avgScore: number;
    sampleCount: number;
    surveyRounds: number;
    trendDelta: number;
    isLongTermTarget: boolean;
    isAdaptabilityTarget: boolean;
    isAutoSuggested: boolean;
    retainedDespiteRed: boolean;
    suggestUnselect: boolean;
    reason: string;
  }>;
  orientationTargets?: Array<{ positionId: string; positionName: string }>;
  orientationMode?: "explore" | "specialize";
  cskhFocus?: boolean;
  bhytFocus?: boolean;
  expertConsultation?: {
    staffId: string;
    staffName: string;
    generatedAt: string;
    generatedBy: "qwen3-local" | "rule-based-fallback";
    advisoryPanelType?: "owner_strategic_advisory_3_experts" | "legacy_6_expert_panel";
    panelMembers?: Array<{
      expertId: string;
      expertRole: string;
      summary: string;
      recommendedLongTermTrack: string;
      suggestedPositionNames: string[];
      unselectWarnings: string[];
      advice: string[];
    }>;
    positionFitStatuses?: Array<{
      positionId: string;
      positionName: string;
      color: "green" | "orange" | "red" | "purple" | "neutral";
      avgScore: number;
      sampleCount: number;
      surveyRounds: number;
      trendDelta: number;
      isLongTermTarget: boolean;
      isAdaptabilityTarget: boolean;
      isAutoSuggested: boolean;
      retainedDespiteRed: boolean;
      suggestUnselect: boolean;
      reason: string;
    }>;
    autoSuggestedPositions?: Array<{
      positionId: string;
      positionName: string;
      reason: string;
      confidence: number;
      suggestedAt?: string;
    }>;
    recommendedLongTermTargets?: Array<{
      positionId: string;
      positionName: string;
      reason: string;
    }>;
    unselectRecommendations?: Array<{
      positionId: string;
      positionName: string;
      reason: string;
      roundsWithoutImprovement: number;
    }>;
    summary: string;
    aptitudes: string[];
    positionComparisons: Array<{
      positionName: string;
      avgScore: number;
      sampleCount: number;
      assessment: string;
    }>;
    recommendedLongTermTrack: string;
    adaptabilityAssessment?: string;
    sustainabilityAssessment?: string;
    readinessToSpecialize: string;
    actionableAdvice: string[];
  } | null;
  latestSummary: CompetencySummary | null;
  medianReferenceRadar?: CompetencyRadarScores | null;
  referenceWeeksCount?: number;
  latestExpertEvaluation?: IndividualExpertPanelReport | null;
  strategicProfile?: StaffStrategicProfile;
  currentSurvey: {
    id: string;
    weekKey: string;
    status: string;
    generatedBy: string;
    focusDomains: CompetencyDomainCode[];
    questions: CompetencyQuestion[];
    updatedAt: string;
  } | null;
}

interface AdminWeekOption {
  weekKey: string;
  label: string;
  surveyCount: number;
  completedCount: number;
  isCurrent: boolean;
}

interface AdminApiPayload {
  selectedWeekKey?: string;
  currentWeekKey?: string;
  isHistoricalWeek?: boolean;
  availableWeeks?: AdminWeekOption[];
  windowStatus: {
    isOpen: boolean;
    weekKey: string;
    windowLabel: string;
  };
  weeklyHotspots?: string[];
  projectDirection?: {
    endGoal: string;
    phaseFocus: string;
    updatedAt?: string;
  };
  practicalLessonsRegistry?: PracticalLessonsRegistry;
  positions?: Array<{ id: string; name: string }>;
  anonymousFeedbacks?: Array<{ text: string; createdAt: string }>;
  externalSubscribers?: ExternalSubscriber[];
  flaggedSkippedQuestions?: import("@/lib/types").FlaggedSkippedQuestionAlert[];
  excludedBankScenarios?: import("@/lib/types").ExcludedBankScenarioItem[];
  teamOverview: {
    totalNurses: number;
    participatedCount: number;
    pregeneratedCount: number;
    pendingCviCount?: number;
    participationSummary?: TeamParticipationSummary;
    teamRadar: CompetencyRadarScores | null;
    teamPrevRadar: CompetencyRadarScores | null;
    teamWeakDomains: CompetencyDomainCode[];
    strategicOverview?: TeamStrategicOverview;
  };
  staffReports: StaffReport[];
}

/**
 * [QWEN3] Dashboard Quản lý Phát triển Đội ngũ Điều dưỡng:
 * - Chế độ "Chi tiết từng điều dưỡng" (kèm cặp 1-1) vs "Tổng quan toàn đội ngũ" (ẩn tên họp giao ban).
 * - Màn hình "Xem trước & Kiểm duyệt câu hỏi" (tối T6/sáng T7) với nút Gắn cờ và Sinh lại câu.
 */
export function ManagerCompetencyDashboard({
  isProjectOwner = false,
}: {
  isProjectOwner?: boolean;
} = {}) {
  const [data, setData] = useState<AdminApiPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [switchingWeek, setSwitchingWeek] = useState(false);
  const [selectedWeekKey, setSelectedWeekKey] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<
    | "individual"
    | "anonymous_team"
    | "preview"
    | "weekly_reports"
    | "monthly_roadmap"
    | "expert_governance"
    | "project_journal"
  >("individual");
  const [selectedStaffId, setSelectedStaffId] = useState<string>("");
  const [participationFilter, setParticipationFilter] = useState<
    "all" | "completed" | "in_progress" | "not_started"
  >("all");
  const [expandedParticipationGroup, setExpandedParticipationGroup] = useState<
    ParticipationStatus | null
  >("in_progress");
  const [pregenerating, setPregenerating] = useState(false);
  const [forceRegenProgress, setForceRegenProgress] = useState<{
    mode: "missing" | "force";
    current: number;
    total: number;
    currentName: string;
    readyCount: number;
    pendingCviCount: number;
  } | null>(null);
  const [regeneratingStaffId, setRegeneratingStaffId] = useState<string | null>(null);
  const [expandedCviQuestions, setExpandedCviQuestions] = useState<Record<string, boolean>>({});
  const [busyQuestionKey, setBusyQuestionKey] = useState<string | null>(null);
  const [questionNotes, setQuestionNotes] = useState<Record<string, string>>({});
  const [savingHotspots, setSavingHotspots] = useState(false);
  const [projectEndGoal, setProjectEndGoal] = useState("");
  const [projectPhaseFocus, setProjectPhaseFocus] = useState("");
  const [savingDirection, setSavingDirection] = useState(false);
  const [savingCrossTrain, setSavingCrossTrain] = useState(false);
  const [draftOrientationStaffId, setDraftOrientationStaffId] = useState<string | null>(null);
  const [draftAdaptabilityTargets, setDraftAdaptabilityTargets] = useState<
    Array<{ positionId: string; positionName: string }>
  >([]);
  const [draftSustainabilityTargets, setDraftSustainabilityTargets] = useState<
    Array<{ positionId: string; positionName: string }>
  >([]);
  const [draftCskhFocus, setDraftCskhFocus] = useState(false);
  const [draftBhytFocus, setDraftBhytFocus] = useState(true);
  const [consultingStaffId, setConsultingStaffId] = useState<string | null>(null);
  const [completingExpertEvalId, setCompletingExpertEvalId] = useState<string | null>(null);
  const [extName, setExtName] = useState("");
  const [extEmail, setExtEmail] = useState("");
  const [extUnit, setExtUnit] = useState("Ngoài PK");
  const [extIncludeCompetency, setExtIncludeCompetency] = useState(true);
  const [savingExternal, setSavingExternal] = useState(false);
  const [sendingInviteEmails, setSendingInviteEmails] = useState(false);
  const [sendingSingleInviteStaffId, setSendingSingleInviteStaffId] = useState<string | null>(null);
  const [managerRadarRefMode, setManagerRadarRefMode] = useState<"median" | "previous">("median");
  const [toast, setToast] = useState<string | null>(null);

  function formatInviteSourceLabel(source?: WeeklyInviteSentInfo["source"]): string {
    if (source === "manual_single") return "Gửi thủ công từng người";
    if (source === "cron_saturday") return "Tự động 07:00 Thứ 7";
    return "Gửi hàng loạt (3 nhóm)";
  }

  function markStaffInviteSentInState(staffId: string, sentRecord: WeeklyInviteSentInfo) {
    setData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        staffReports: prev.staffReports.map((r) =>
          r.staffId === staffId ? { ...r, inviteEmailSent: sentRecord } : r,
        ),
      };
    });
  }

  /**
   * [QWEN3] Gửi email mời khảo sát thủ công cho ĐÚNG 1 nhân sự trong tuần hiện tại.
   * Có kiểm tra dryRun + khóa chống gửi trùng > 1 lần/tuần đồng bộ với Cron T7 & gửi hàng loạt.
   */
  async function handleSendSingleInviteEmail(staff: StaffReport) {
    if (data?.isHistoricalWeek) {
      setToast("Chuyển về tuần hiện tại để gửi email mời khảo sát.");
      return;
    }
    if (staff.inviteEmailSent) {
      setToast(
        `${staff.staffName} đã được gửi email mời khảo sát tuần này lúc ${formatVnDateTime(
          staff.inviteEmailSent.sentAt,
        )} (${formatInviteSourceLabel(staff.inviteEmailSent.source)}). Không thể gửi trùng quá 1 lần/tuần.`,
      );
      return;
    }
    if (staff.participation?.status === "completed") {
      setToast(`${staff.staffName} đã hoàn thành bài khảo sát tuần này.`);
      return;
    }
    if (!staff.email || !staff.email.includes("@")) {
      setToast(`${staff.staffName} chưa có địa chỉ email hợp lệ.`);
      return;
    }

    const targetWeekKey = data?.selectedWeekKey || data?.windowStatus.weekKey || "";
    try {
      setSendingSingleInviteStaffId(staff.staffId);
      setToast(`Đang kiểm tra trạng thái gửi email cho ${staff.staffName}...`);

      const dryRes = await fetch("/api/cron/survey-saturday-invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dryRun: true,
          staffId: staff.staffId,
          weekKey: targetWeekKey || undefined,
        }),
      });
      const dryJson = await dryRes.json();
      if (!dryRes.ok || !dryJson.success) {
        if (dryJson.alreadySent && dryJson.sentRecord) {
          markStaffInviteSentInState(staff.staffId, dryJson.sentRecord);
        }
        throw new Error(dryJson.error || `Không thể kiểm tra điều kiện gửi email cho ${staff.staffName}.`);
      }

      const rec = dryJson.recipient || {};
      const consentLabel =
        rec.consentGroup === "accepted"
          ? "Đã đồng ý tham gia"
          : rec.consentGroup === "declined"
            ? "Không đồng ý (chế độ trải nghiệm an toàn, không ghi dữ liệu)"
            : "Chưa đăng ký / Chưa phản hồi";
      const surveyWarning =
        rec.surveyStatus === "pending_cvi"
          ? "\n⚠️ Lưu ý: Bộ câu hỏi tuần này của nhân sự đang ở trạng thái CHỜ DUYỆT CVI (chưa mở chính thức)."
          : rec.surveyStatus === "missing"
            ? "\n⚠️ Lưu ý: Nhân sự chưa được sinh sẵn bộ câu hỏi tuần này."
            : "";
      const weekNumLabel = dryJson.programWeekNumber
        ? `Tuần ${dryJson.programWeekNumber} (${dryJson.weekKey})`
        : `tuần ${dryJson.weekKey}`;

      const confirmed = window.confirm(
        `Xác nhận gửi email mời khảo sát ${weekNumLabel} cho riêng ${staff.staffName}?\n\n` +
          `• Email nhận: ${rec.email || staff.email}\n` +
          `• Nhóm đồng thuận: ${consentLabel}\n` +
          `• Chống gửi trùng: Mỗi người chỉ nhận tối đa 1 email/tuần (sau khi gửi, Cron sáng Thứ 7 và nút gửi hàng loạt sẽ tự động bỏ qua nhân sự này).` +
          surveyWarning,
      );
      if (!confirmed) {
        setToast(`Đã hủy gửi email cho ${staff.staffName}.`);
        return;
      }

      setToast(`Đang gửi email mời khảo sát ${weekNumLabel} cho ${staff.staffName}...`);
      const sendRes = await fetch("/api/cron/survey-saturday-invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dryRun: false,
          staffId: staff.staffId,
          weekKey: targetWeekKey || undefined,
        }),
      });
      const sendJson = await sendRes.json();
      if (!sendRes.ok || !sendJson.success) {
        if (sendJson.alreadySent && sendJson.sentRecord) {
          markStaffInviteSentInState(staff.staffId, sendJson.sentRecord);
        }
        throw new Error(sendJson.error || sendJson.errors?.[0] || `Gửi email cho ${staff.staffName} thất bại.`);
      }

      if (sendJson.sentRecord) {
        markStaffInviteSentInState(staff.staffId, sendJson.sentRecord);
      }
      setToast(
        `Đã gửi email mời khảo sát ${weekNumLabel} cho ${staff.staffName} (${rec.email || staff.email}) lúc ${formatVnDateTime(
          sendJson.sentRecord?.sentAt || new Date().toISOString(),
        )}.`,
      );
    } catch (err) {
      setToast(err instanceof Error ? err.message : `Lỗi gửi email cho ${staff.staffName}.`);
    } finally {
      setSendingSingleInviteStaffId(null);
    }
  }

  /**
   * [QWEN3] Kiểm tra trước số lượng 3 nhóm điều dưỡng (dryRun) rồi xác nhận gửi email mời khảo sát
   * buổi đầu kèm đường dẫn mã hóa (?t=<token>) không cần đăng nhập.
   */
  async function handleSendWeekendInviteEmails() {
    try {
      setSendingInviteEmails(true);
      setToast("Đang kiểm tra danh sách 3 nhóm điều dưỡng trước khi gửi...");
      const dryRes = await fetch("/api/cron/survey-saturday-invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dryRun: true, includeDeclined: true }),
      });
      const dryJson = await dryRes.json();
      if (!dryRes.ok || !dryJson.success) {
        throw new Error(dryJson.error || "Không thể kiểm tra danh sách gửi email.");
      }
      if (!dryJson.recipientCount) {
        setToast(dryJson.reason || "Không có điều dưỡng nào cần gửi email tuần này.");
        return;
      }

      const b = dryJson.breakdown || {
        accepted: 0,
        pending: 0,
        declined: 0,
        acceptedReturning: 0,
        acceptedNew: 0,
        pendingReturning: 0,
        pendingNew: 0,
        declinedReturning: 0,
        declinedNew: 0,
      };
      const weekNumLabel = dryJson.programWeekNumber
        ? `Tuần ${dryJson.programWeekNumber} (${dryJson.weekKey})`
        : `tuần ${dryJson.weekKey}`;
      const skipNote =
        Number(dryJson.skippedAlreadySentCount || 0) > 0
          ? `• Tự động bỏ qua ${dryJson.skippedAlreadySentCount} điều dưỡng đã được gửi email trước đó trong tuần (chống gửi trùng > 1 lần/tuần).\n`
          : "";
      const confirmed = window.confirm(
        `Xác nhận gửi email mời khảo sát ${weekNumLabel} tới ${dryJson.recipientCount} điều dưỡng?\n\n` +
          `• Nhóm Đã đồng ý: ${b.accepted} người (${b.acceptedReturning ?? 0} đã làm đợt trước, ${b.acceptedNew ?? 0} chưa làm đợt trước)\n` +
          `• Nhóm Chưa đăng ký / Chưa phản hồi: ${b.pending} người (${b.pendingReturning ?? 0} đã từng thử đợt trước, ${b.pendingNew ?? 0} chưa làm đợt trước)\n` +
          `• Nhóm Không đồng ý: ${b.declined} người (chế độ trải nghiệm an toàn, không ghi nhận dữ liệu)\n` +
          skipNote +
          `\nMỗi email được cá nhân hóa theo trạng thái đăng ký + lịch sử tham gia đợt trước (nhấn mạnh không phải bài thi, không áp lực, không lộ thông tin cá nhân) và kèm đường dẫn mã hóa vào thẳng không cần đăng nhập.`,
      );
      if (!confirmed) {
        setToast("Đã hủy thao tác gửi email.");
        return;
      }

      setToast(`Đang gửi email cá nhân hóa ${weekNumLabel} tới ${dryJson.recipientCount} điều dưỡng...`);
      const sendRes = await fetch("/api/cron/survey-saturday-invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dryRun: false, includeDeclined: true }),
      });
      const sendJson = await sendRes.json();
      if (!sendRes.ok || !sendJson.success) {
        throw new Error(sendJson.error || sendJson.errors?.[0] || "Gửi email thất bại.");
      }

      const sb = sendJson.breakdown || b;
      const skippedCount = Number(sendJson.skippedAlreadySentCount || 0);
      setToast(
        `Đã gửi thành công ${sendJson.sentCount}/${sendJson.recipientCount} email ${weekNumLabel} ` +
          `(Đã đồng ý: ${sb.accepted} [${sb.acceptedReturning ?? 0} đã làm/${sb.acceptedNew ?? 0} mới], ` +
          `Chưa đăng ký: ${sb.pending}, Không đồng ý - trải nghiệm: ${sb.declined}` +
          `${skippedCount > 0 ? `, đã bỏ qua ${skippedCount} người đã gửi trước đó` : ""}).`,
      );
      await loadAdminData(data?.selectedWeekKey);
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Lỗi gửi email mời khảo sát.");
    } finally {
      setSendingInviteEmails(false);
    }
  }

  async function loadAdminData(targetWeekKey?: string) {
    const isInitialLoad = !data;
    const requestedWeek = targetWeekKey !== undefined ? targetWeekKey : selectedWeekKey;
    try {
      if (isInitialLoad) {
        setLoading(true);
      } else {
        setSwitchingWeek(true);
      }
      setError(null);
      const url = requestedWeek
        ? `/api/competency/admin?weekKey=${encodeURIComponent(requestedWeek)}`
        : "/api/competency/admin";
      const res = await fetch(url, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Không thể tải dữ liệu quản lý.");
      }
      setData(json);
      if (json.selectedWeekKey) {
        setSelectedWeekKey(json.selectedWeekKey);
      }
      if (json.projectDirection) {
        setProjectEndGoal(json.projectDirection.endGoal || "");
        setProjectPhaseFocus(json.projectDirection.phaseFocus || "");
      }
      if (!selectedStaffId && json.staffReports?.length > 0) {
        setSelectedStaffId(json.staffReports[0].staffId);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đã có lỗi xảy ra.");
    } finally {
      setLoading(false);
      setSwitchingWeek(false);
    }
  }

  function handleSelectWeek(weekKey: string) {
    if (!weekKey || weekKey === selectedWeekKey) return;
    setSelectedWeekKey(weekKey);
    setExpandedParticipationGroup(null);
    void loadAdminData(weekKey);
  }

  useEffect(() => {
    loadAdminData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!data?.staffReports?.length) return;
    const current =
      data.staffReports.find((r) => r.staffId === selectedStaffId) || data.staffReports[0] || null;
    if (!current) return;
    setDraftOrientationStaffId(current.staffId);
    setDraftAdaptabilityTargets(current.adaptabilityTargets || []);
    setDraftSustainabilityTargets(current.sustainabilityTargets || []);
    setDraftCskhFocus(Boolean(current.cskhFocus));
    setDraftBhytFocus(current.bhytFocus ?? !current.isExternal);
  }, [data, selectedStaffId]);

  function needsSurveyCreateOrCviAudit(r: StaffReport): boolean {
    if (!r.currentSurvey) return true;
    if (r.currentSurvey.status === "in_progress" || r.currentSurvey.status === "completed") {
      return false;
    }
    if (r.currentSurvey.status === "pending_cvi") return true;
    const cviSummary = computeSurveyCviSummary(r.currentSurvey.questions);
    return (
      !cviSummary.meetsOfficialThreshold ||
      cviSummary.failedCount > 0 ||
      cviSummary.totalQuestions < EXPECTED_WEEKLY_SURVEY_QUESTION_COUNT
    );
  }

  async function handlePregenerateAll(force = false) {
    if (!data?.staffReports?.length) return;
    const targets = force
      ? data.staffReports
      : data.staffReports.filter(needsSurveyCreateOrCviAudit);

    if (targets.length === 0) {
      setToast(
        `Tất cả ${data.staffReports.length} điều dưỡng tuần ${data.windowStatus.weekKey} đều đã có bộ câu hỏi đạt chuẩn CVI (>80%).`,
      );
      return;
    }

    let readyCount = 0;
    let pendingCviCount = 0;
    const failedNames: string[] = [];

    try {
      setPregenerating(true);
      setToast(null);
      for (let i = 0; i < targets.length; i++) {
        const staff = targets[i];
        setForceRegenProgress({
          mode: "missing",
          current: i + 1,
          total: targets.length,
          currentName: staff.staffName,
          readyCount,
          pendingCviCount,
        });
        try {
          let lastItem: {
            surveyStatus?: string;
            remainingUnauditedCount?: number;
            remainingWorkCount?: number;
          } | null = null;
          let failedThisStaff = false;
          const isAuditExisting = Boolean(staff.currentSurvey);
          const maxRounds = isAuditExisting ? 20 : 1;

          for (let round = 0; round < maxRounds; round++) {
            const res = await fetch("/api/competency/pregenerate", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                staffId: staff.staffId,
                force: false,
                auditOnly: isAuditExisting,
                ...(isAuditExisting ? { maxQuestionsPerCall: 3 } : {}),
              }),
            });
            const json = await res.json();
            if (!res.ok || !json.ok) {
              failedThisStaff = true;
              break;
            }
            lastItem = Array.isArray(json.results) ? json.results[0] : null;
            const remainingWork =
              lastItem?.remainingWorkCount ?? lastItem?.remainingUnauditedCount ?? 0;
            if (remainingWork <= 0) {
              break;
            }
          }

          if (failedThisStaff) {
            failedNames.push(staff.staffName);
          } else if (lastItem?.surveyStatus === "pending_cvi") {
            pendingCviCount++;
          } else {
            readyCount++;
          }
        } catch {
          failedNames.push(staff.staffName);
        }
      }
      const parts = [
        `Tuần ${data.windowStatus.weekKey}: ${readyCount}/${targets.length} bộ đạt >80% I-CVI (áp chính thức)`,
      ];
      if (pendingCviCount > 0) {
        parts.push(`${pendingCviCount} bộ đang Chờ thẩm định CVI (chưa phát hành)`);
      }
      if (failedNames.length > 0) {
        parts.push(`Lỗi kết nối: ${failedNames.join(", ")}`);
      }
      setToast(parts.join(" • "));
      await loadAdminData();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Có lỗi khi sinh câu hỏi.");
    } finally {
      setForceRegenProgress(null);
      setPregenerating(false);
    }
  }

  async function handleRegenerateStaffSurvey(
    staffId: string,
    staffName: string,
    auditOnly = false,
  ) {
    try {
      setRegeneratingStaffId(staffId);
      setToast(null);
      let item: {
        status?: string;
        surveyStatus?: string;
        cviPassedCount?: number;
        totalQuestions?: number;
        cviPassRate?: number;
        borrowedCount?: number;
        replenishedCount?: number;
        discardedCount?: number;
        remainingUnauditedCount?: number;
        remainingWorkCount?: number;
      } | null = null;

      const maxRounds = auditOnly ? 20 : 1;
      let totalReplenished = 0;
      let totalDiscarded = 0;
      for (let round = 0; round < maxRounds; round++) {
        const res = await fetch("/api/competency/pregenerate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            staffId,
            force: !auditOnly,
            auditOnly,
            ...(auditOnly ? { maxQuestionsPerCall: 3 } : {}),
          }),
        });
        const json = await res.json();
        if (!res.ok || !json.ok) {
          throw new Error(json.error || `Không thể xử lý bộ câu hỏi cho ${staffName}.`);
        }
        item = Array.isArray(json.results) ? json.results[0] : null;
        totalReplenished += item?.replenishedCount ?? 0;
        totalDiscarded += item?.discardedCount ?? 0;
        const remainingWork = item?.remainingWorkCount ?? item?.remainingUnauditedCount ?? 0;
        if (auditOnly && remainingWork > 0) {
          setToast(
            `Đang chấm CVI, loại câu rớt & cấp bù cho ${staffName}: đạt ${item?.cviPassedCount ?? 0}/${item?.totalQuestions ?? EXPECTED_WEEKLY_SURVEY_QUESTION_COUNT} câu (còn ${remainingWork} đầu việc)...`,
          );
          continue;
        }
        break;
      }

      const pct =
        typeof item?.cviPassRate === "number" ? Math.round(item.cviPassRate * 100) : null;
      const extraNotes = [
        totalDiscarded > 0 ? `loại ${totalDiscarded} câu rớt 3 vòng` : "",
        totalReplenished > 0 ? `cấp bù ${totalReplenished} câu mới` : "",
        item?.borrowedCount ? `vay mượn ${item.borrowedCount} câu` : "",
      ]
        .filter(Boolean)
        .join(", ");
      if (item?.status === "kept_existing_cvi_failed") {
        setToast(
          `Giữ nguyên bộ đề đang làm của ${staffName}: bộ mới chỉ đạt ${pct ?? 0}% I-CVI (chưa vượt >80%).`,
        );
      } else if (item?.surveyStatus === "pending_cvi") {
        setToast(
          `Bộ câu hỏi của ${staffName} đạt ${item?.cviPassedCount ?? 0}/${item?.totalQuestions ?? EXPECTED_WEEKLY_SURVEY_QUESTION_COUNT} câu I-CVI (${pct ?? 0}%)${extraNotes ? ` (${extraNotes})` : ""} — giữ ở Chờ thẩm định CVI, chưa phát hành.`,
        );
      } else {
        setToast(
          `Đã thẩm định 6 chuyên gia CVI cho ${staffName}: đạt ${item?.cviPassedCount ?? 0}/${item?.totalQuestions ?? EXPECTED_WEEKLY_SURVEY_QUESTION_COUNT} câu (${pct ?? 100}%)${extraNotes ? `, ${extraNotes}` : ""} — đã áp chính thức.`,
        );
      }
      await loadAdminData();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Có lỗi khi xử lý bộ câu hỏi cho nhân sự.");
    } finally {
      setRegeneratingStaffId(null);
    }
  }

  async function handleForceRegenerateAll() {
    if (!data?.staffReports?.length) return;
    const confirmed = window.confirm(
      `Bạn có chắc muốn sinh lại và thẩm định 6 chuyên gia độc lập I-CVI (>80% đạt mới áp chính thức) cho toàn bộ ${data.staffReports.length} điều dưỡng tuần ${data.windowStatus.weekKey} không?`,
    );
    if (!confirmed) return;

    const targets = data.staffReports;
    let readyCount = 0;
    let pendingCviCount = 0;
    let keptExistingCount = 0;
    const failedNames: string[] = [];

    try {
      setPregenerating(true);
      setToast(null);
      for (let i = 0; i < targets.length; i++) {
        const staff = targets[i];
        setForceRegenProgress({
          mode: "force",
          current: i + 1,
          total: targets.length,
          currentName: staff.staffName,
          readyCount,
          pendingCviCount,
        });
        try {
          const res = await fetch("/api/competency/pregenerate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ staffId: staff.staffId, force: true }),
          });
          const json = await res.json();
          if (res.ok && json.ok) {
            const item = Array.isArray(json.results) ? json.results[0] : null;
            if (item?.status === "kept_existing_cvi_failed") {
              keptExistingCount++;
            } else if (item?.surveyStatus === "pending_cvi") {
              pendingCviCount++;
            } else {
              readyCount++;
            }
          } else {
            failedNames.push(staff.staffName);
          }
        } catch {
          failedNames.push(staff.staffName);
        }
      }
      const parts = [
        `Sinh lại & thẩm định CVI tuần ${data.windowStatus.weekKey}: ${readyCount}/${targets.length} bộ đạt >80% I-CVI (áp chính thức)`,
      ];
      if (pendingCviCount > 0) parts.push(`${pendingCviCount} bộ Chờ thẩm định CVI`);
      if (keptExistingCount > 0) parts.push(`giữ nguyên ${keptExistingCount} đề đang làm dở`);
      if (failedNames.length > 0) parts.push(`Chưa hoàn tất: ${failedNames.join(", ")}`);
      setToast(parts.join(" • "));
      await loadAdminData();
    } finally {
      setForceRegenProgress(null);
      setPregenerating(false);
    }
  }

  async function handleSaveOrientation(
    staffId: string,
    adaptabilityTargets: Array<{ positionId: string; positionName: string }>,
    sustainabilityTargets: Array<{ positionId: string; positionName: string }>,
    cskhFocus: boolean,
    bhytFocus: boolean,
  ) {
    try {
      setSavingCrossTrain(true);
      const res = await fetch("/api/competency/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_cross_training",
          staffId,
          adaptabilityTargets,
          sustainabilityTargets,
          cskhFocus,
          bhytFocus,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Không thể lưu cấu hình định hướng.");
      }
      const summaryParts: string[] = [];
      if (adaptabilityTargets.length > 0) {
        summaryParts.push(`Đánh giá đa vị trí (${adaptabilityTargets.length} vị trí)`);
      }
      if (sustainabilityTargets.length > 0) {
        summaryParts.push(`Chuyên sâu (${sustainabilityTargets.length} vị trí)`);
      }
      if (cskhFocus) summaryParts.push("CSKH trước & trong khám");
      if (bhytFocus) summaryParts.push("BHYT (chuyên môn & xuất toán)");
      setToast(
        summaryParts.length > 0
          ? `Đã lưu định hướng: ${summaryParts.join(" + ")}.`
          : "Đã lưu cấu hình định hướng (đã tắt tất cả mảng đánh giá & bổ trợ).",
      );
      setData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          staffReports: prev.staffReports.map((r) =>
            r.staffId === staffId
              ? {
                  ...r,
                  adaptabilityTargets,
                  sustainabilityTargets,
                  cskhFocus,
                  bhytFocus,
                  crossTrainingTargetPositionId:
                    adaptabilityTargets[0]?.positionId || sustainabilityTargets[0]?.positionId,
                  crossTrainingTargetPositionName:
                    adaptabilityTargets[0]?.positionName || sustainabilityTargets[0]?.positionName,
                }
              : r,
          ),
        };
      });
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Có lỗi khi lưu cấu hình định hướng.");
    } finally {
      setSavingCrossTrain(false);
    }
  }

  async function handleConsultOrientation(staffId: string) {
    try {
      setConsultingStaffId(staffId);
      const res = await fetch("/api/competency/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "consult_staff_orientation",
          staffId,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Không thể chạy tham vấn chuyên gia.");
      }
      setToast("Đã cập nhật tham vấn Tổ Thẩm định Chuyên môn (3 Chuyên gia Chiến lược — AI Nội viện 0đ).");
      await loadAdminData();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Có lỗi khi chạy tham vấn chuyên gia.");
    } finally {
      setConsultingStaffId(null);
    }
  }

  async function handleAdoptLongTermTarget(
    staffId: string,
    positionId: string,
    positionName: string,
  ) {
    try {
      setSavingCrossTrain(true);
      const res = await fetch("/api/competency/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "adopt_long_term_target",
          staffId,
          positionId,
          positionName,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Không thể đặt vị trí mục tiêu lâu dài.");
      }
      setToast(`Đã đặt "${positionName}" làm Vị trí Mục tiêu lâu dài.`);
      await loadAdminData();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Có lỗi khi đặt vị trí mục tiêu lâu dài.");
    } finally {
      setSavingCrossTrain(false);
    }
  }

  async function handleDismissSuggestedTarget(
    staffId: string,
    positionId: string,
    positionName: string,
  ) {
    try {
      setSavingCrossTrain(true);
      const res = await fetch("/api/competency/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "dismiss_suggested_target",
          staffId,
          positionId,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Không thể gỡ vị trí gợi ý.");
      }
      setToast(`Đã bỏ chọn vị trí gợi ý "${positionName}" (sẽ không tự thêm lại).`);
      await loadAdminData();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Có lỗi khi gỡ vị trí gợi ý.");
    } finally {
      setSavingCrossTrain(false);
    }
  }

  async function handleResolveRedPosition(
    staffId: string,
    positionId: string,
    positionName: string,
    decision: "unselect" | "retain",
  ) {
    try {
      setSavingCrossTrain(true);
      const res = await fetch("/api/competency/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "resolve_red_position",
          staffId,
          positionId,
          decision,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Không thể cập nhật quyết định vị trí cảnh báo Đỏ.");
      }
      setToast(
        decision === "unselect"
          ? `Đã chủ động bỏ chọn vị trí không phù hợp "${positionName}".`
          : `Đã giữ chọn "${positionName}" — hệ thống tiếp tục phân tích 2–3 câu/kỳ.`,
      );
      await loadAdminData();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Có lỗi khi xử lý vị trí cảnh báo.");
    } finally {
      setSavingCrossTrain(false);
    }
  }

  async function handleCompleteIndividualExpertPanel(staffId: string, weekKey: string) {
    try {
      setCompletingExpertEvalId(staffId);
      const res = await fetch("/api/competency/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "complete_individual_expert_panel",
          staffId,
          weekKey,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Không thể hoàn tất đánh giá Hội đồng 6 chuyên gia.");
      }
      const ev = json.evaluation as IndividualExpertPanelReport | undefined;
      if (json.alreadyCompleted) {
        setToast("Bài khảo sát đã đủ 6/6 chuyên gia đánh giá độc lập (giữ nguyên bản gốc).");
      } else if (ev?.consensusStatus === "not_reached") {
        setToast(
          `Đã hoàn tất 6/6 chuyên gia độc lập — Không đạt đồng thuận (${ev.consensusPercent ?? 0}%), đã tổng hợp lý do cho Chủ dự án xem xét.`,
        );
      } else if (ev?.consensusStatus === "reached") {
        setToast(
          `Đã hoàn tất 6/6 chuyên gia độc lập — Đạt đồng thuận ${ev.consensusPercent ?? 0}% (Trung vị Bậc ${ev.medianBenner?.toFixed(1) ?? "?"}/5).`,
        );
      } else {
        setToast(
          `Đã ghi nhận ${ev?.respondedCount ?? 0}/6 chuyên gia độc lập. Có thể bấm lại để chấm bù phần còn thiếu.`,
        );
      }
      await loadAdminData();
    } catch (err) {
      setToast(
        err instanceof Error ? err.message : "Có lỗi khi chạy đánh giá Hội đồng 6 chuyên gia.",
      );
    } finally {
      setCompletingExpertEvalId(null);
    }
  }

  async function handleUpsertExternal(payload: {
    id?: string;
    name: string;
    email: string;
    unit?: string;
    channels: string[];
    active?: boolean;
  }) {
    try {
      setSavingExternal(true);
      const res = await fetch("/api/competency/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "upsert_external_subscriber",
          ...payload,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Không thể lưu Điều dưỡng ngoài phòng khám.");
      }
      setExtName("");
      setExtEmail("");
      setToast(`Đã lưu thông tin ĐD ${payload.name} (${payload.email}) vào danh sách nhận Tập san & Phát triển.`);
      await loadAdminData();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Có lỗi khi lưu Điều dưỡng ngoài PK.");
    } finally {
      setSavingExternal(false);
    }
  }

  async function handleSaveProjectDirection() {
    try {
      setSavingDirection(true);
      const res = await fetch("/api/competency/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_project_direction",
          endGoal: projectEndGoal,
          phaseFocus: projectPhaseFocus,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Không thể lưu định hướng phát triển dự án.");
      }
      setToast("Đã lưu Định hướng phát triển & Mục tiêu cuối dự án. Các kỳ khảo sát kế tiếp sẽ tự động điều chỉnh bám sát định hướng này.");
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Lỗi lưu định hướng dự án.");
    } finally {
      setSavingDirection(false);
    }
  }

  async function handleAddFeedbackToPracticalLessons(text: string) {
    const clean = text.trim();
    if (!clean) return;
    try {
      setSavingHotspots(true);
      const res = await fetch("/api/competency/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_practical_lesson",
          weekKey: data?.windowStatus.weekKey,
          tier: "project",
          title: clean.slice(0, 120),
          finding: clean,
          expertSourceLabel: "Hộp thư Góp ý Ẩn danh Điều dưỡng",
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Không thể đưa góp ý vào Kho Thực Tiễn PDCA.");
      }
      if (json.practicalLessonsRegistry) {
        setData((prev) =>
          prev ? { ...prev, practicalLessonsRegistry: json.practicalLessonsRegistry } : prev,
        );
      }
      setToast("Đã đưa góp ý vào Kho Kinh Nghiệm & Tình Huống Thực Tiễn PDCA (Ghim ưu tiên).");
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Lỗi đưa góp ý vào Kho Thực Tiễn PDCA.");
    } finally {
      setSavingHotspots(false);
    }
  }

  async function handleRegenerateQuestion(surveyId: string, questionIndex: number) {
    const noteKey = `${surveyId}-${questionIndex}`;
    const note = (questionNotes[noteKey] || "").trim();
    const key = `${noteKey}-regenerate_question`;
    try {
      setBusyQuestionKey(key);
      const res = await fetch("/api/competency/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "regenerate_question",
          surveyId,
          questionIndex,
          note: note || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Không thể sinh lại câu hỏi.");
      }
      setQuestionNotes((prev) => {
        if (!(noteKey in prev)) return prev;
        const next = { ...prev };
        delete next[noteKey];
        return next;
      });
      setToast(
        note
          ? `Đã sinh lại câu #${questionIndex + 1} theo ghi chú điều chỉnh bằng AI nội viện.`
          : `Đã sinh lại câu #${questionIndex + 1} bằng AI nội viện.`,
      );
      await loadAdminData();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Lỗi cập nhật câu hỏi.");
    } finally {
      setBusyQuestionKey(null);
    }
  }

  async function handleManualCviDecision(
    surveyId: string,
    questionIndex: number,
    decision: "accept" | "reject",
  ) {
    const noteKey = `${surveyId}-${questionIndex}`;
    const note = (questionNotes[noteKey] || "").trim();
    const action =
      decision === "accept" ? "accept_failed_cvi_question" : "reject_failed_cvi_question";
    const key = `${noteKey}-${action}`;
    try {
      setBusyQuestionKey(key);
      const res = await fetch("/api/competency/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          surveyId,
          questionIndex,
          note: note || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Không thể ghi nhận quyết định thủ công.");
      }
      setToast(
        decision === "accept"
          ? `Đã chấp nhận thủ công câu #${questionIndex + 1} vào bộ khảo sát.`
          : `Đã loại bỏ câu #${questionIndex + 1} khỏi bộ khảo sát.`,
      );
      await loadAdminData();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Lỗi xử lý quyết định thủ công.");
    } finally {
      setBusyQuestionKey(null);
    }
  }

  async function handleRedTeamAction(
    surveyId: string,
    questionIndex: number,
    action: "acknowledge_red_team_flag" | "rewrite_red_team_question",
  ) {
    const noteKey = `${surveyId}-${questionIndex}`;
    const note = (questionNotes[noteKey] || "").trim();
    const key = `${noteKey}-${action}`;
    try {
      setBusyQuestionKey(key);
      const res = await fetch("/api/competency/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          surveyId,
          questionIndex,
          note: note || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Không thể xử lý cảnh báo Chuyên gia #6.");
      }
      if (action === "acknowledge_red_team_flag") {
        setToast(`Đã ghi nhận phản biện #6 và chấp nhận giữ nguyên câu #${questionIndex + 1}.`);
      } else {
        setToast(
          json.cleared
            ? `Đã tinh chỉnh câu #${questionIndex + 1} theo góp ý #6 và chấm lại 6 CG — sạch cảnh báo thiên kiến.`
            : `Đã tinh chỉnh câu #${questionIndex + 1} theo góp ý #6 và cập nhật kết quả chấm lại 6 CG.`,
        );
      }
      await loadAdminData();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Lỗi xử lý cảnh báo Chuyên gia #6.");
    } finally {
      setBusyQuestionKey(null);
    }
  }

  if (loading) {
    return (
      <div className="glass-card rounded-3xl p-8 text-center">
        <Loader2 className="mx-auto h-7 w-7 animate-spin text-teal-600" />
        <p className="mt-3 text-sm text-slate-600">Đang tổng hợp dữ liệu đội ngũ...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="glass-card rounded-3xl p-6 text-center space-y-3">
        <p className="text-sm font-medium text-rose-600">{error || "Không có dữ liệu."}</p>
        <button
          type="button"
          onClick={() => void loadAdminData()}
          className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white"
        >
          Thử lại
        </button>
      </div>
    );
  }

  const { teamOverview, staffReports, windowStatus } = data;

  const getStaffParticipation = (rep: StaffReport): StaffParticipationProgress => {
    if (rep.participation) return rep.participation;
    const isCompleted = rep.currentSurvey?.status === "completed";
    const totalQuestions = rep.currentSurvey?.questions?.length || 0;
    return {
      status: isCompleted
        ? "completed"
        : rep.currentSurvey?.status === "in_progress"
          ? "in_progress"
          : rep.currentSurvey
            ? "not_started"
            : "no_survey",
      weekKey: windowStatus.weekKey,
      answeredCount: isCompleted ? totalQuestions : 0,
      totalQuestions,
      completionPercent: isCompleted ? 100 : 0,
      lastActivityAt: isCompleted ? rep.currentSurvey?.updatedAt || null : null,
      completedAt: isCompleted ? rep.currentSurvey?.updatedAt || null : null,
      hasAnyParticipation: rep.completedWeeksCount > 0 || isCompleted,
      incompleteWeeksCount: 0,
      latestIncompleteWeekKey: null,
    };
  };

  const compareByLatestActivityDesc = (
    a: (typeof staffReports)[number],
    b: (typeof staffReports)[number],
  ) => {
    const tA = Date.parse(getStaffParticipation(a).lastActivityAt || "") || 0;
    const tB = Date.parse(getStaffParticipation(b).lastActivityAt || "") || 0;
    if (tB !== tA) return tB - tA;
    return a.staffName.localeCompare(b.staffName, "vi");
  };

  const completedMembers = staffReports
    .filter((r) => getStaffParticipation(r).status === "completed")
    .sort(compareByLatestActivityDesc);
  const inProgressMembers = staffReports
    .filter((r) => getStaffParticipation(r).status === "in_progress")
    .sort(compareByLatestActivityDesc);
  const notStartedMembers = staffReports.filter(
    (r) => getStaffParticipation(r).status === "not_started",
  );
  const noSurveyMembers = staffReports.filter(
    (r) => getStaffParticipation(r).status === "no_survey",
  );

  const participationSummary: TeamParticipationSummary = teamOverview.participationSummary || {
    weekKey: windowStatus.weekKey,
    totalEligible: staffReports.length,
    completedCount: completedMembers.length,
    inProgressCount: inProgressMembers.length,
    notStartedCount: notStartedMembers.length,
    noSurveyCount: noSurveyMembers.length,
    everParticipatedCount: staffReports.filter((r) => getStaffParticipation(r).hasAnyParticipation)
      .length,
  };

  const filteredStaffReports = staffReports.filter((rep) => {
    if (participationFilter === "all") return true;
    const st = getStaffParticipation(rep).status;
    if (participationFilter === "not_started") {
      return st === "not_started" || st === "no_survey";
    }
    return st === participationFilter;
  });

  const activeStaff =
    staffReports.find((r) => r.staffId === selectedStaffId) ||
    filteredStaffReports[0] ||
    staffReports[0] ||
    null;

  const activeParticipation = activeStaff ? getStaffParticipation(activeStaff) : null;

  const activeGroupMembers =
    expandedParticipationGroup === "completed"
      ? completedMembers
      : expandedParticipationGroup === "in_progress"
        ? inProgressMembers
        : expandedParticipationGroup === "not_started"
          ? notStartedMembers
          : expandedParticipationGroup === "no_survey"
            ? noSurveyMembers
            : [];

  function handleJumpToStaff(staffId: string) {
    setSelectedStaffId(staffId);
    setViewMode("individual");
  }

  const availableWeeks = data.availableWeeks || [
    {
      weekKey: windowStatus.weekKey,
      label: windowStatus.weekKey,
      surveyCount: teamOverview.pregeneratedCount,
      completedCount: participationSummary.completedCount,
      isCurrent: true,
    },
  ];
  const activeWeekKey = data.selectedWeekKey || windowStatus.weekKey;
  const currentWeekKey = data.currentWeekKey || windowStatus.weekKey;
  const isHistoricalWeek = Boolean(data.isHistoricalWeek);
  const currentWeekIdx = availableWeeks.findIndex((w) => w.weekKey === activeWeekKey);
  const olderWeek = currentWeekIdx >= 0 ? availableWeeks[currentWeekIdx + 1] || null : null;
  const newerWeek = currentWeekIdx > 0 ? availableWeeks[currentWeekIdx - 1] || null : null;
  const activeWeekMeta =
    availableWeeks.find((w) => w.weekKey === activeWeekKey) || availableWeeks[0];

  return (
    <div className="space-y-4">
      {/* Thanh tổng quan & chuyển chế độ */}
      <div className="glass-card rounded-3xl p-4 sm:p-5 space-y-4 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                Quản trị Phát triển Đội ngũ Điều dưỡng
              </h2>
              {isHistoricalWeek && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 border border-amber-300 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
                  <History className="h-3 w-3" />
                  Đang xem tuần cũ
                </span>
              )}
            </div>

            {/* Bộ chọn tuần lịch sử */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={!olderWeek || switchingWeek}
                onClick={() => olderWeek && handleSelectWeek(olderWeek.weekKey)}
                title={olderWeek ? `Xem tuần trước (${olderWeek.label})` : "Không có tuần cũ hơn"}
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-teal-50 hover:text-teal-700 hover:border-teal-300 disabled:opacity-40 transition"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <div className="relative inline-flex items-center">
                <Calendar className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-teal-600" />
                <select
                  aria-label="Chọn tuần khảo sát để xem"
                  value={activeWeekKey}
                  disabled={switchingWeek}
                  onChange={(e) => handleSelectWeek(e.target.value)}
                  className="h-8 rounded-xl border border-teal-200 bg-white pl-8 pr-7 text-xs font-semibold text-slate-800 shadow-xs focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 disabled:opacity-60"
                >
                  {availableWeeks.map((w) => (
                    <option key={w.weekKey} value={w.weekKey}>
                      Tuần {w.label}
                      {w.isCurrent ? " (Hiện tại)" : " (Tuần cũ)"} • {w.completedCount} hoàn tất
                      {w.surveyCount > 0 ? `/${w.surveyCount} đề` : ""}
                    </option>
                  ))}
                </select>
                {switchingWeek && (
                  <Loader2 className="ml-1.5 h-3.5 w-3.5 animate-spin text-teal-600" />
                )}
              </div>

              <button
                type="button"
                disabled={!newerWeek || switchingWeek}
                onClick={() => newerWeek && handleSelectWeek(newerWeek.weekKey)}
                title={newerWeek ? `Xem tuần sau (${newerWeek.label})` : "Đang ở tuần mới nhất"}
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-teal-50 hover:text-teal-700 hover:border-teal-300 disabled:opacity-40 transition"
              >
                <ChevronRight className="h-4 w-4" />
              </button>

              {isHistoricalWeek && (
                <button
                  type="button"
                  disabled={switchingWeek}
                  onClick={() => handleSelectWeek(currentWeekKey)}
                  className="inline-flex h-8 items-center gap-1 rounded-xl bg-teal-50 border border-teal-200 px-2.5 text-[11px] font-semibold text-teal-800 hover:bg-teal-100 transition"
                >
                  Về tuần hiện tại
                </button>
              )}
            </div>

            <p className="text-xs text-slate-500">
              Tuần {activeWeekMeta?.label || windowStatus.weekKey} ({windowStatus.weekKey}) • Đã chuẩn bị sẵn{" "}
              <strong>
                {teamOverview.pregeneratedCount}/{participationSummary.totalEligible}
              </strong>{" "}
              bộ câu hỏi • {isHistoricalWeek ? "Kết quả tuần này:" : "Tuần này:"}{" "}
              <strong className="text-emerald-700">{participationSummary.completedCount} hoàn tất</strong>
              {", "}
              <strong className="text-amber-700">{participationSummary.inProgressCount} đang làm dở</strong>
              {", "}
              <strong className="text-slate-700">
                {participationSummary.notStartedCount + participationSummary.noSurveyCount} chưa làm
              </strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isHistoricalWeek || pregenerating || Boolean(regeneratingStaffId)}
              title={
                isHistoricalWeek
                  ? "Chuyển về tuần hiện tại để sinh hoặc chấm CVI bộ câu hỏi"
                  : "Sinh sẵn bộ câu hỏi còn thiếu, chạy lại câu chưa đạt CVI hoặc cấp bù câu mới cho đủ định mức 25 câu/người"
              }
              onClick={() => handlePregenerateAll(false)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
            >
              {forceRegenProgress?.mode === "missing" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              {forceRegenProgress?.mode === "missing"
                ? `Chấm CVI & Cấp bù ${forceRegenProgress.current}/${forceRegenProgress.total}: ${forceRegenProgress.currentName}`
                : (() => {
                    const missingOrUnverified = staffReports.filter(needsSurveyCreateOrCviAudit).length;
                    return missingOrUnverified > 0
                      ? `Chấm lại CVI / Cấp bù (${missingOrUnverified})`
                      : "Sinh sẵn bộ câu hỏi tuần này";
                  })()}
            </button>

            <button
              type="button"
              disabled={
                isHistoricalWeek || pregenerating || Boolean(regeneratingStaffId) || staffReports.length === 0
              }
              title={
                isHistoricalWeek
                  ? "Không ghi đè bộ câu hỏi của tuần cũ đã lưu trữ"
                  : "Sinh lại và thẩm định 6 chuyên gia CVI (>80% đạt mới áp chính thức) cho tuần hiện tại"
              }
              onClick={handleForceRegenerateAll}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-50"
            >
              {forceRegenProgress?.mode === "force" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              {forceRegenProgress?.mode === "force"
                ? `Sinh lại & CVI ${forceRegenProgress.current}/${forceRegenProgress.total}: ${forceRegenProgress.currentName}`
                : "Sinh lại toàn bộ (ghi đè đề cũ)"}
            </button>

            <button
              type="button"
              disabled={staffReports.every((r) => !r.currentSurvey)}
              title="Tải Biên bản Minh chứng Thẩm định 6 Chuyên gia cho toàn bộ bộ câu hỏi trong tuần đang xem (đã mã hóa định danh người khảo sát, mở trực tiếp bằng Microsoft Word)"
              onClick={() => {
                const items = staffReports
                  .filter((r) => Boolean(r.currentSurvey))
                  .map((r) => ({
                    staffId: r.staffId,
                    staffName: r.staffName,
                    primaryPositionName: r.primaryPositionName,
                    survey: r.currentSurvey!,
                  }));
                if (items.length === 0) return;
                downloadCviEvidenceWord({
                  weekKey: activeWeekKey || "hien-tai",
                  scopeTitle: `Toàn bộ ${items.length} người khảo sát tuần khảo sát (đã mã hóa định danh)`,
                  items,
                  fileNameSuffix: "ca_tuan",
                });
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-800 hover:bg-indigo-100 disabled:opacity-50"
            >
              <FileDown className="h-3.5 w-3.5" />
              Xuất minh chứng CVI tuần (Word)
            </button>

            <button
              type="button"
              disabled={
                isHistoricalWeek || sendingInviteEmails || pregenerating || Boolean(regeneratingStaffId)
              }
              title={
                isHistoricalWeek
                  ? "Chuyển về tuần hiện tại để gửi email mời khảo sát"
                  : "Gửi email mời khảo sát cuối tuần tới 3 nhóm điều dưỡng"
              }
              onClick={handleSendWeekendInviteEmails}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {sendingInviteEmails ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              {sendingInviteEmails ? "Đang gửi email..." : "Gửi email mời khảo sát (3 nhóm)"}
            </button>
          </div>
        </div>

        {isHistoricalWeek && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50/90 px-3.5 py-2.5 text-xs text-amber-950">
            <span className="inline-flex items-center gap-1.5">
              <History className="h-4 w-4 shrink-0 text-amber-700" />
              Đang xem lại dữ liệu lưu trữ của{" "}
              <strong>Tuần {activeWeekMeta?.label || activeWeekKey}</strong>. Các thao tác sinh lại đề và gửi email tuần mới được khóa tạm thời để bảo vệ dữ liệu lịch sử.
            </span>
            <button
              type="button"
              onClick={() => handleSelectWeek(currentWeekKey)}
              className="shrink-0 rounded-lg bg-amber-200/80 px-2.5 py-1 text-[11px] font-bold text-amber-950 hover:bg-amber-300/80 transition"
            >
              Quay về tuần hiện tại
            </button>
          </div>
        )}

        {/* Theo dõi tiến độ tham gia đánh giá năng lực tuần hiện tại */}
        <div className="rounded-2xl border border-slate-200/80 bg-white/80 p-3.5 sm:p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-slate-900">
                Theo dõi thành viên tham gia đánh giá năng lực (Tuần {windowStatus.weekKey})
              </p>
              <p className="text-[11px] text-slate-500">
                Bấm vào từng nhóm trạng thái để xem danh sách thành viên chi tiết (kể cả người đang làm dở chưa hoàn tất).
              </p>
            </div>
            <span className="rounded-full bg-teal-50 border border-teal-200 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-teal-800">
              Đã từng tham gia: {participationSummary.everParticipatedCount}/
              {participationSummary.totalEligible} TV
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button
              type="button"
              onClick={() =>
                setExpandedParticipationGroup((prev) =>
                  prev === "completed" ? null : "completed",
                )
              }
              className={`rounded-2xl border p-2.5 text-left transition ${
                expandedParticipationGroup === "completed"
                  ? "border-emerald-400 bg-emerald-50 ring-2 ring-emerald-200/70"
                  : "border-emerald-200/80 bg-emerald-50/50 hover:bg-emerald-50"
              }`}
            >
              <div className="flex items-center justify-between gap-1 text-[11px] font-semibold text-emerald-800">
                <span>Đã hoàn tất</span>
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
              </div>
              <p className="mt-1 font-mono text-lg font-bold text-emerald-900">
                {participationSummary.completedCount}
              </p>
              <p className="text-[10px] text-emerald-700/80">Đã nộp bài tuần này</p>
            </button>

            <button
              type="button"
              onClick={() =>
                setExpandedParticipationGroup((prev) =>
                  prev === "in_progress" ? null : "in_progress",
                )
              }
              className={`rounded-2xl border p-2.5 text-left transition ${
                expandedParticipationGroup === "in_progress"
                  ? "border-amber-400 bg-amber-50 ring-2 ring-amber-200/70"
                  : "border-amber-200/80 bg-amber-50/60 hover:bg-amber-50"
              }`}
            >
              <div className="flex items-center justify-between gap-1 text-[11px] font-semibold text-amber-900">
                <span>Đang làm dở</span>
                <Clock3 className="h-3.5 w-3.5 text-amber-600 shrink-0" />
              </div>
              <p className="mt-1 font-mono text-lg font-bold text-amber-900">
                {participationSummary.inProgressCount}
              </p>
              <p className="text-[10px] text-amber-800/80">Có câu trả lời, chưa nộp</p>
            </button>

            <button
              type="button"
              onClick={() =>
                setExpandedParticipationGroup((prev) =>
                  prev === "not_started" ? null : "not_started",
                )
              }
              className={`rounded-2xl border p-2.5 text-left transition ${
                expandedParticipationGroup === "not_started"
                  ? "border-slate-400 bg-slate-100 ring-2 ring-slate-200"
                  : "border-slate-200 bg-slate-50/70 hover:bg-slate-100/80"
              }`}
            >
              <div className="flex items-center justify-between gap-1 text-[11px] font-semibold text-slate-700">
                <span>Chưa bắt đầu</span>
                <CircleDashed className="h-3.5 w-3.5 text-slate-500 shrink-0" />
              </div>
              <p className="mt-1 font-mono text-lg font-bold text-slate-900">
                {participationSummary.notStartedCount}
              </p>
              <p className="text-[10px] text-slate-500">Đã có đề, 0 câu trả lời</p>
            </button>

            <button
              type="button"
              onClick={() =>
                setExpandedParticipationGroup((prev) =>
                  prev === "no_survey" ? null : "no_survey",
                )
              }
              className={`rounded-2xl border p-2.5 text-left transition ${
                expandedParticipationGroup === "no_survey"
                  ? "border-rose-300 bg-rose-50 ring-2 ring-rose-200/70"
                  : "border-slate-200 bg-white hover:bg-slate-50"
              }`}
            >
              <div className="flex items-center justify-between gap-1 text-[11px] font-semibold text-slate-600">
                <span>Chưa sinh đề</span>
                <Sparkles className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              </div>
              <p className="mt-1 font-mono text-lg font-bold text-slate-800">
                {participationSummary.noSurveyCount}
              </p>
              <p className="text-[10px] text-slate-500">Chưa có bộ đề tuần này</p>
            </button>
          </div>

          {expandedParticipationGroup && (
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] font-bold text-slate-700">
                  {expandedParticipationGroup === "completed"
                    ? `Thành viên đã hoàn tất tuần ${windowStatus.weekKey} (${activeGroupMembers.length})`
                    : expandedParticipationGroup === "in_progress"
                      ? `Thành viên đang làm dở chưa hoàn tất (${activeGroupMembers.length})`
                      : expandedParticipationGroup === "not_started"
                        ? `Thành viên đã có bộ khảo sát nhưng chưa làm (${activeGroupMembers.length})`
                        : `Thành viên chưa sinh bộ câu hỏi tuần này (${activeGroupMembers.length})`}
                </p>
                <button
                  type="button"
                  onClick={() => setExpandedParticipationGroup(null)}
                  className="text-[11px] font-semibold text-slate-500 hover:text-slate-800"
                >
                  Thu gọn ▴
                </button>
              </div>

              {activeGroupMembers.length === 0 ? (
                <p className="text-xs italic text-slate-500">
                  Không có thành viên nào trong nhóm này.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {activeGroupMembers.map((rep) => {
                    const p = getStaffParticipation(rep);
                    const timeLabel = formatVnDateTime(p.lastActivityAt);
                    return (
                      <button
                        key={rep.staffId}
                        type="button"
                        onClick={() => handleJumpToStaff(rep.staffId)}
                        className={`inline-flex flex-wrap items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-left text-[11px] transition hover:shadow-xs ${
                          expandedParticipationGroup === "completed"
                            ? "border-emerald-200 bg-white text-emerald-950 hover:border-emerald-400"
                            : expandedParticipationGroup === "in_progress"
                              ? "border-amber-300 bg-white text-amber-950 hover:border-amber-500"
                              : "border-slate-200 bg-white text-slate-800 hover:border-teal-400"
                        }`}
                      >
                        <span className="font-bold">{rep.staffName}</span>
                        {rep.isExternal && (
                          <span className="rounded bg-slate-100 px-1 py-0.5 text-[10px] font-medium text-slate-600">
                            Ngoài PK
                          </span>
                        )}
                        {p.status === "in_progress" && (
                          <span className="rounded-md bg-amber-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-900">
                            {p.answeredCount}/{p.totalQuestions || 24} câu ({p.completionPercent}%)
                          </span>
                        )}
                        {p.status === "completed" && (
                          <span className="rounded-md bg-emerald-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-800">
                            {p.answeredCount}/{p.totalQuestions || 24} câu
                          </span>
                        )}
                        {timeLabel && (
                          <span className="font-mono text-[10px] text-slate-500">
                            • {timeLabel}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* 2 thẻ tóm tắt nhanh: Định hướng nghề nghiệp & Mức độ sẵn sàng Bệnh viện */}
        {teamOverview.strategicOverview && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="rounded-2xl border border-teal-100 bg-teal-50/50 p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-900">
                  <Compass className="h-4 w-4 text-teal-600" />
                  Định hướng nghề nghiệp nổi bật
                </span>
                <span className="rounded-full bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-teal-700 border border-teal-100">
                  {teamOverview.strategicOverview.careerRespondents}/{staffReports.length} NV
                </span>
              </div>
              <p className="text-sm font-bold text-slate-900">
                {teamOverview.strategicOverview.dominantTeamCareerLabel}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {CAREER_TRACK_CODES.map((code) => {
                  const count = teamOverview.strategicOverview?.careerDistribution[code] ?? 0;
                  return (
                    <span
                      key={code}
                      className="rounded-lg bg-white/90 border border-slate-200/80 px-2 py-0.5 text-[11px] text-slate-600"
                    >
                      {CAREER_TRACK_META[code].shortLabel}:{" "}
                      <strong className="font-mono text-slate-900">{count}</strong>
                    </span>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl border border-indigo-100 bg-indigo-50/40 p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-950">
                  <Building2 className="h-4 w-4 text-indigo-600" />
                  Mức độ sẵn sàng Bệnh viện (1–5)
                </span>
                <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-indigo-700 border border-indigo-100">
                  Tuần ISO {teamOverview.strategicOverview.currentIsoWeek} •{" "}
                  {teamOverview.strategicOverview.currentWeekKind === "career_orientation"
                    ? "Hỏi định hướng"
                    : "Hỏi sẵn sàng"}
                </span>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="font-mono text-lg font-bold text-slate-900">
                  {teamOverview.strategicOverview.avgTeamReadiness !== null
                    ? `${teamOverview.strategicOverview.avgTeamReadiness.toFixed(1)} / 5.0`
                    : "Chưa có dữ liệu"}
                </span>
                {teamOverview.strategicOverview.readinessRespondents > 0 && (
                  <span className="text-[11px] text-slate-500">
                    ({teamOverview.strategicOverview.readinessRespondents} NV đã ghi nhận)
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5 text-[11px]">
                <span className="rounded-lg bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 font-semibold text-emerald-800">
                  Sẵn sàng cao (4–5):{" "}
                  <span className="font-mono">
                    {teamOverview.strategicOverview.highReadinessCount}
                  </span>
                </span>
                <span className="rounded-lg bg-amber-50 border border-amber-200/80 px-2 py-0.5 font-semibold text-amber-800">
                  Trung bình (3–3.9):{" "}
                  <span className="font-mono">
                    {teamOverview.strategicOverview.mediumReadinessCount}
                  </span>
                </span>
                <span className="rounded-lg bg-white border border-slate-200 px-2 py-0.5 font-semibold text-slate-600">
                  Thận trọng (&lt;3):{" "}
                  <span className="font-mono">
                    {teamOverview.strategicOverview.cautiousReadinessCount}
                  </span>
                </span>
              </div>
            </div>
          </div>
        )}

        {/* 6 nút chế độ xem */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2">
          <button
            type="button"
            onClick={() => setViewMode("individual")}
            className={`inline-flex items-center justify-center gap-2 rounded-2xl px-3 py-2.5 text-xs font-semibold transition ${
              viewMode === "individual"
                ? "bg-teal-600 text-white shadow-sm"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200/70"
            }`}
          >
            <Users className="h-4 w-4" />
            Kèm cặp 1-1 (Theo tên)
          </button>

          <button
            type="button"
            onClick={() => setViewMode("anonymous_team")}
            className={`inline-flex items-center justify-center gap-2 rounded-2xl px-3 py-2.5 text-xs font-semibold transition ${
              viewMode === "anonymous_team"
                ? "bg-teal-600 text-white shadow-sm"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200/70"
            }`}
          >
            {viewMode === "anonymous_team" ? (
              <EyeOff className="h-4 w-4" />
            ) : (
              <Eye className="h-4 w-4" />
            )}
            Tổng quan Đội ngũ (Ẩn tên họp)
          </button>

          <button
            type="button"
            onClick={() => setViewMode("preview")}
            className={`inline-flex items-center justify-center gap-2 rounded-2xl px-3 py-2.5 text-xs font-semibold transition ${
              viewMode === "preview"
                ? "bg-teal-600 text-white shadow-sm"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200/70"
            }`}
          >
            <ShieldCheck className="h-4 w-4" />
            Xem trước &amp; Điều chỉnh câu hỏi
          </button>

          <button
            type="button"
            onClick={() => setViewMode("weekly_reports")}
            className={`inline-flex items-center justify-center gap-2 rounded-2xl px-3 py-2.5 text-xs font-semibold transition ${
              viewMode === "weekly_reports"
                ? "bg-teal-600 text-white shadow-sm"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200/70"
            }`}
          >
            <TrendingUp className="h-4 w-4" />
            2 Bảng Đánh Giá Tuần
          </button>

          <button
            type="button"
            onClick={() => setViewMode("monthly_roadmap")}
            className={`inline-flex items-center justify-center gap-2 rounded-2xl px-3 py-2.5 text-xs font-semibold transition ${
              viewMode === "monthly_roadmap"
                ? "bg-teal-600 text-white shadow-sm"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200/70"
            }`}
          >
            <Compass className="h-4 w-4" />
            Lộ trình Chiến lược Tháng
          </button>

          <button
            type="button"
            onClick={() => setViewMode("expert_governance")}
            className={`inline-flex items-center justify-center gap-2 rounded-2xl px-3 py-2.5 text-xs font-semibold transition ${
              viewMode === "expert_governance"
                ? "bg-teal-600 text-white shadow-sm"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200/70"
            }`}
          >
            <Scale className="h-4 w-4" />
            Hồ sơ Minh chứng Hội đồng
          </button>

          <button
            type="button"
            onClick={() => setViewMode("project_journal")}
            className={`inline-flex items-center justify-center gap-2 rounded-2xl px-3 py-2.5 text-xs font-semibold transition ${
              viewMode === "project_journal"
                ? "bg-teal-600 text-white shadow-sm"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200/70"
            }`}
          >
            <BookOpen className="h-4 w-4" />
            Nhật ký Đề án
          </button>
        </div>

        {toast && (
          <p className="rounded-xl bg-teal-50 border border-teal-100 px-3.5 py-2 text-xs font-medium text-teal-800">
            {toast}
          </p>
        )}

        {/* Định hướng phát triển & Mục tiêu cuối dự án (Chủ dự án) */}
        <details className="rounded-2xl border border-indigo-100 bg-indigo-50/40 p-3.5 sm:p-4 group">
          <summary className="cursor-pointer list-none flex items-center justify-between gap-2 text-xs font-bold text-indigo-950">
            <span>
              Định hướng phát triển &amp; Mục tiêu cuối dự án (Chủ dự án điều chỉnh theo từng giai đoạn)
            </span>
            <span className="text-[11px] font-semibold text-indigo-700 group-open:hidden">
              Mở cấu hình ▾
            </span>
            <span className="text-[11px] font-semibold text-indigo-700 hidden group-open:inline">
              Thu gọn ▴
            </span>
          </summary>

          <div className="mt-3 space-y-2.5">
            <p className="text-[11px] text-slate-600">
              Hệ thống tự động chống trùng lặp câu hỏi xuyên suốt các tuần trên cùng 1 người, điều chỉnh độ khó theo mức năng lực hiện tại (Benner 1→5) và bám sát định hướng bên dưới.
            </p>
            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold text-slate-700">
                Mục tiêu cuối dự án:
              </label>
              <textarea
                rows={2}
                value={projectEndGoal}
                onChange={(e) => setProjectEndGoal(e.target.value)}
                placeholder="VD: Chuẩn hóa đội ngũ đạt mức 4 SYT v2.0, thành thạo đào tạo chéo đa vị trí, sẵn sàng mô hình Bệnh viện..."
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-teal-500 focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold text-slate-700">
                Trọng tâm giai đoạn / tháng hiện tại:
              </label>
              <textarea
                rows={2}
                value={projectPhaseFocus}
                onChange={(e) => setProjectPhaseFocus(e.target.value)}
                placeholder="VD: Tập trung giao tiếp giảm than phiền, tuân thủ KSNK & chất thải y tế (TT 16, TT 20), KSK định kỳ TT 25/2026..."
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-teal-500 focus:outline-none"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                disabled={savingDirection}
                onClick={handleSaveProjectDirection}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
              >
                {savingDirection ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                Lưu định hướng Chủ dự án
              </button>
            </div>
          </div>
        </details>

        {/* Kho Kinh nghiệm Thực tiễn 3 tầng rút từ đánh giá độc lập 6 chuyên gia (Vòng lặp PDCA) */}
        <PracticalLessonsPanel
          registry={data.practicalLessonsRegistry}
          selectedWeekKey={selectedWeekKey || data.windowStatus.weekKey}
          positions={data.positions || []}
          staffOptions={(data.staffReports || []).map((s) => ({
            staffId: s.staffId,
            staffName: s.staffName,
          }))}
          onRegistryUpdated={(nextRegistry) =>
            setData((prev) =>
              prev ? { ...prev, practicalLessonsRegistry: nextRegistry } : prev,
            )
          }
          onNotice={(msg) => setToast(msg)}
        />

        {/* Kiểm định chất lượng câu hỏi từ tín hiệu bỏ qua chọn lọc */}
        <FlaggedSkippedQuestionsPanel
          alerts={data.flaggedSkippedQuestions || []}
          excludedScenarios={data.excludedBankScenarios || []}
          onUpdated={() => loadAdminData(selectedWeekKey || data.windowStatus.weekKey)}
          onNotice={(msg) => setToast(msg)}
        />

        {/* HỘP THƯ GÓP Ý ẨN DANH TUẦN NÀY */}
        {(data.anonymousFeedbacks?.length || 0) > 0 && (
          <div className="pt-3 border-t border-slate-200/70 space-y-2">
            <p className="text-xs font-bold text-slate-800">
              Hộp thư Góp ý Ẩn danh tuần {windowStatus.weekKey} ({data.anonymousFeedbacks!.length} ý kiến — không lưu danh tính)
            </p>
            <div className="space-y-1.5">
              {data.anonymousFeedbacks!.map((fb, idx) => (
                <div
                  key={`${fb.createdAt}-${idx}`}
                  className="flex items-start justify-between gap-2 rounded-xl bg-amber-50/70 border border-amber-200/70 px-3 py-2 text-xs text-slate-800"
                >
                  <span className="leading-relaxed">{fb.text}</span>
                  <button
                    type="button"
                    disabled={savingHotspots}
                    onClick={() => handleAddFeedbackToPracticalLessons(fb.text)}
                    className="shrink-0 rounded-lg bg-white border border-amber-300 px-2 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
                  >
                    + Đưa vào Kho PDCA
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ĐIỀU DƯỠNG NGOÀI PHÒNG KHÁM (NHẬN TẬP SAN & PHÁT TRIỂN BẢN THÂN TỔNG QUÁT) */}
        <details className="pt-3 border-t border-slate-200/70 group">
          <summary className="cursor-pointer list-none flex items-center justify-between text-xs font-bold text-slate-800">
            <span>
              Điều dưỡng ngoài phòng khám tham gia Tập san &amp; Phát triển tổng quát (
              {(data.externalSubscribers || []).length})
            </span>
            <span className="text-[11px] font-semibold text-teal-700 group-open:hidden">
              Mở quản lý ▾
            </span>
            <span className="text-[11px] font-semibold text-teal-700 hidden group-open:inline">
              Thu gọn ▴
            </span>
          </summary>

          <div className="mt-3 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <input
                type="text"
                value={extName}
                onChange={(e) => setExtName(e.target.value)}
                placeholder="Họ và tên (VD: Nguyễn Hữu Nhân)"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
              />
              <input
                type="email"
                value={extEmail}
                onChange={(e) => setExtEmail(e.target.value)}
                placeholder="Email (VD: huu_nhan@pnt.edu.vn)"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
              />
              <input
                type="text"
                value={extUnit}
                onChange={(e) => setExtUnit(e.target.value)}
                placeholder="Đơn vị (VD: Ngoài PK)"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
              />
              <button
                type="button"
                disabled={savingExternal || !extName.trim() || !extEmail.trim()}
                onClick={() =>
                  handleUpsertExternal({
                    name: extName,
                    email: extEmail,
                    unit: extUnit,
                    channels: extIncludeCompetency
                      ? ["magazine", "cme", "competency"]
                      : ["magazine", "cme"],
                    active: true,
                  })
                }
                className="rounded-xl bg-teal-600 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
              >
                + Thêm Điều dưỡng ngoài PK
              </button>
            </div>
            <label className="inline-flex items-center gap-2 text-[11px] text-slate-600">
              <input
                type="checkbox"
                checked={extIncludeCompetency}
                onChange={(e) => setExtIncludeCompetency(e.target.checked)}
                className="rounded border-slate-300 text-teal-600"
              />
              Bao gồm Chương trình Phát triển bản thân (hướng Điều dưỡng Tổng quát — ngoài PK)
            </label>

            {(data.externalSubscribers || []).length > 0 && (
              <div className="space-y-1.5">
                {(data.externalSubscribers || []).map((sub) => {
                  const hasComp = (sub.channels || [])
                    .map((c) => c.toLowerCase())
                    .includes("competency");
                  return (
                    <div
                      key={sub.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/80 border border-slate-200/80 px-3 py-2 text-xs"
                    >
                      <div>
                        <p className="font-bold text-slate-800">
                          {sub.title ? `${sub.title} ` : ""}
                          {sub.name}{" "}
                          <span className="font-normal text-slate-500">({sub.email})</span>
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Đơn vị: {sub.unit || "Ngoài PK"} • Kênh: {(sub.channels || []).join(", ")}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={savingExternal}
                        onClick={() => {
                          const base = (sub.channels || ["magazine", "cme"]).filter(
                            (c) => c.toLowerCase() !== "competency",
                          );
                          const nextChannels = hasComp ? base : [...base, "competency"];
                          handleUpsertExternal({
                            id: sub.id,
                            name: sub.name,
                            email: sub.email,
                            unit: sub.unit,
                            channels: nextChannels,
                            active: sub.active,
                          });
                        }}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                          hasComp
                            ? "bg-teal-50 text-teal-700 border border-teal-200 hover:bg-teal-100"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                        }`}
                      >
                        {hasComp ? "Đang bật Phát triển tổng quát" : "+ Bật Phát triển tổng quát"}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </details>
      </div>

      {/* CHẾ ĐỘ 1: TỔNG QUAN TOÀN ĐỘI NGŨ (ẨN TÊN PHỤC VỤ HỌP GIAO BAN) */}
      {viewMode === "anonymous_team" && (
        <div className="glass-card rounded-3xl p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Biểu đồ Radar Toàn Đội ngũ (Chế độ trình bày ẩn danh)
              </h3>
              <p className="text-xs text-slate-500">
                Hiển thị trung bình 6 miền năng lực Benner (B1–B5) của toàn phòng khám, không hiển
                thị tên cá nhân.
              </p>
            </div>
            <span className="rounded-full bg-slate-900 px-3 py-1 text-[11px] font-semibold text-white">
              Ẩn tên
            </span>
          </div>

          {teamOverview.teamRadar ? (
            <>
              <CompetencyRadarChart
                current={teamOverview.teamRadar}
                previous={teamOverview.teamPrevRadar}
                mode="manager"
                weakDomains={teamOverview.teamWeakDomains}
              />
              <div className="rounded-2xl bg-amber-50/80 border border-amber-200/80 p-4 text-xs sm:text-sm text-amber-900">
                <p className="font-bold">Miền ưu tiên đào tạo chung toàn đơn vị:</p>
                <p className="mt-1">
                  {teamOverview.teamWeakDomains
                    .map((d) => `${d} – ${COMPETENCY_DOMAINS[d].fullLabel}`)
                    .join(" và ")}
                  . Hệ thống sẽ tự động tăng cường tình huống thực tế ở các miền này vào bộ khảo sát
                  tuần kế tiếp.
                </p>
              </div>
            </>
          ) : (
            <p className="py-6 text-center text-sm text-slate-500">
              Chưa có lượt hoàn thành nào để tổng hợp Biểu đồ Radar toàn đội ngũ.
            </p>
          )}
        </div>
      )}

      {/* CHẾ ĐỘ 2: CHI TIẾT TỪNG ĐIỀU DƯỠNG (KÈM CẶP 1-1) */}
      {viewMode === "individual" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Cột danh sách nhân sự */}
          <div className="glass-card rounded-3xl p-4 space-y-2.5 max-h-[580px] overflow-y-auto">
            <div className="space-y-2 px-1">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Danh sách điều dưỡng ({filteredStaffReports.length}/{staffReports.length})
              </p>
              <div className="flex flex-wrap gap-1">
                {(
                  [
                    { key: "all", label: `Tất cả (${staffReports.length})` },
                    { key: "completed", label: `Hoàn tất (${completedMembers.length})` },
                    { key: "in_progress", label: `Làm dở (${inProgressMembers.length})` },
                    {
                      key: "not_started",
                      label: `Chưa làm (${notStartedMembers.length + noSurveyMembers.length})`,
                    },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setParticipationFilter(tab.key)}
                    className={`rounded-lg px-2 py-1 text-[10px] font-semibold transition ${
                      participationFilter === tab.key
                        ? "bg-teal-600 text-white shadow-xs"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
            {filteredStaffReports.length === 0 ? (
              <p className="px-2 py-6 text-center text-xs text-slate-500">
                Không có thành viên nào khớp bộ lọc trạng thái này.
              </p>
            ) : (
              filteredStaffReports.map((rep) => {
                const selected = rep.staffId === activeStaff?.staffId;
                const p = getStaffParticipation(rep);
                return (
                  <button
                    key={rep.staffId}
                    type="button"
                    onClick={() => setSelectedStaffId(rep.staffId)}
                    className={`w-full rounded-2xl p-3 text-left transition ${
                      selected
                        ? "bg-teal-600 text-white shadow-sm"
                        : "bg-white/80 text-slate-800 hover:bg-teal-50"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-bold leading-snug break-words">{rep.staffName}</p>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                          selected
                            ? "bg-white/20 text-white"
                            : p.status === "completed"
                              ? "bg-emerald-100 text-emerald-800"
                              : p.status === "in_progress"
                                ? "bg-amber-100 text-amber-900"
                                : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {p.status === "completed"
                          ? "Hoàn tất"
                          : p.status === "in_progress"
                            ? `Làm dở ${p.answeredCount}/${p.totalQuestions || 24}`
                            : p.status === "not_started"
                              ? "Chưa làm"
                              : "Chưa có đề"}
                      </span>
                    </div>
                    <p
                      className={`mt-0.5 text-[11px] ${
                        selected ? "text-teal-100" : "text-slate-500"
                      }`}
                    >
                      {rep.isExternal
                        ? `${rep.primaryPositionName} • ${rep.completedWeeksCount} kỳ hoàn tất`
                        : `${rep.primaryPositionName} • ${rep.totalHours} giờ • ${rep.completedWeeksCount} kỳ`}
                      {p.incompleteWeeksCount > 0 && p.status !== "in_progress"
                        ? ` • ${p.incompleteWeeksCount} kỳ làm dở`
                        : ""}
                    </p>
                    {rep.inviteEmailSent && (
                      <p
                        className={`mt-1 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                          selected
                            ? "bg-white/15 text-teal-50"
                            : "bg-emerald-50 text-emerald-700 border border-emerald-200/80"
                        }`}
                      >
                        <CheckCircle2 className="h-3 w-3 shrink-0" />
                        Đã gửi email ({formatVnDateTime(rep.inviteEmailSent.sentAt)})
                      </p>
                    )}
                    <div className="mt-2 grid grid-cols-2 gap-1.5 pt-1.5 border-t border-current/10 text-[10px]">
                      <div className="min-w-0">
                        <span className={selected ? "text-teal-100/80" : "text-slate-400"}>
                          Định hướng:
                        </span>
                        <p
                          className={`font-semibold leading-snug break-words ${
                            selected ? "text-white" : "text-slate-700"
                          }`}
                        >
                          {rep.strategicProfile?.dominantCareerLabel || "Chưa có dữ liệu"}
                        </p>
                      </div>
                      <div className="text-right">
                        <span className={selected ? "text-teal-100/80" : "text-slate-400"}>
                          Sẵn sàng BV:
                        </span>
                        <p
                          className={`font-mono font-bold ${
                            selected
                              ? "text-white"
                              : rep.strategicProfile?.readinessTier === "high"
                                ? "text-emerald-700"
                                : rep.strategicProfile?.readinessTier === "medium"
                                  ? "text-amber-700"
                                  : "text-slate-500"
                          }`}
                        >
                          {rep.strategicProfile?.avgReadinessScore !== null &&
                          rep.strategicProfile?.avgReadinessScore !== undefined
                            ? `${rep.strategicProfile.avgReadinessScore.toFixed(1)}/5`
                            : "—"}
                        </p>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Cột Radar 5 vòng Benner & phân tích sâu */}
          <div className="lg:col-span-2 min-w-0 glass-card rounded-3xl p-5 sm:p-6 space-y-5">
            {activeStaff ? (
              <>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 leading-snug break-words">
                      {activeStaff.staffName}
                    </h3>
                    <p className="text-xs text-slate-600">
                      Vị trí trực gần đây: <strong>{activeStaff.primaryPositionName}</strong> • Lân cận:{" "}
                      {activeStaff.adjacentPositionNames.join(", ")}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {isProjectOwner && (
                      <Link
                        href={`/phat-trien?as=${encodeURIComponent(activeStaff.staffId)}${windowStatus.isOpen ? "" : "&sim=1"}`}
                        title="Mở giao diện thật dưới góc nhìn người tham gia này (chế độ chỉ đọc an toàn, không lưu Google Sheets)"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-950 hover:bg-amber-100 transition"
                      >
                        <Eye className="h-3.5 w-3.5 text-amber-700" />
                        Xem góc nhìn người tham gia
                      </Link>
                    )}
                    <button
                      type="button"
                      disabled={
                        isHistoricalWeek ||
                        Boolean(activeStaff.inviteEmailSent) ||
                        activeParticipation?.status === "completed" ||
                        !activeStaff.email ||
                        sendingSingleInviteStaffId === activeStaff.staffId ||
                        sendingInviteEmails
                      }
                      onClick={() => handleSendSingleInviteEmail(activeStaff)}
                      title={
                        isHistoricalWeek
                          ? "Chuyển về tuần hiện tại để gửi email mời khảo sát"
                          : activeStaff.inviteEmailSent
                            ? `Đã gửi lúc ${formatVnDateTime(activeStaff.inviteEmailSent.sentAt)} (${formatInviteSourceLabel(
                                activeStaff.inviteEmailSent.source,
                              )}) — chặn gửi trùng > 1 lần/tuần`
                            : activeParticipation?.status === "completed"
                              ? "Nhân sự đã hoàn thành bài khảo sát tuần này"
                              : !activeStaff.email
                                ? "Nhân sự chưa có địa chỉ email"
                                : `Gửi email mời khảo sát tuần này cho riêng ${activeStaff.staffName} (${activeStaff.email})`
                      }
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition border ${
                        activeStaff.inviteEmailSent
                          ? "border-emerald-200 bg-emerald-50 text-emerald-800 cursor-not-allowed"
                          : "border-sky-200 bg-sky-50 text-sky-800 hover:bg-sky-100 disabled:opacity-50 disabled:cursor-not-allowed"
                      }`}
                    >
                      {sendingSingleInviteStaffId === activeStaff.staffId ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : activeStaff.inviteEmailSent ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Send className="h-3.5 w-3.5" />
                      )}
                      {sendingSingleInviteStaffId === activeStaff.staffId
                        ? "Đang gửi..."
                        : activeStaff.inviteEmailSent
                          ? `Đã gửi (${formatVnDateTime(activeStaff.inviteEmailSent.sentAt)})`
                          : activeParticipation?.status === "completed"
                            ? "Đã hoàn tất"
                            : !activeStaff.email
                              ? "Chưa có email"
                              : "Gửi email"}
                    </button>
                    <span className="rounded-full bg-teal-50 px-3 py-1 font-mono text-xs font-semibold text-teal-800 border border-teal-100">
                      {activeStaff.isExternal
                        ? `Ngoài PK (${activeStaff.externalUnit || "Tổng quát"})`
                        : `Mỏ neo giờ: Bậc ${activeStaff.anchorBennerLevel} (${activeStaff.totalHours}h)`}
                    </span>
                  </div>
                </div>

                {/* Trạng thái & tiến độ khảo sát tuần hiện tại của nhân sự */}
                {activeParticipation && (
                  <div
                    className={`rounded-2xl border p-3.5 space-y-2 ${
                      activeParticipation.status === "completed"
                        ? "border-emerald-200 bg-emerald-50/50"
                        : activeParticipation.status === "in_progress"
                          ? "border-amber-200 bg-amber-50/60"
                          : "border-slate-200 bg-slate-50/70"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-bold ${
                          activeParticipation.status === "completed"
                            ? "text-emerald-900"
                            : activeParticipation.status === "in_progress"
                              ? "text-amber-900"
                              : "text-slate-700"
                        }`}
                      >
                        {activeParticipation.status === "completed" ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        ) : activeParticipation.status === "in_progress" ? (
                          <Clock3 className="h-4 w-4 text-amber-600" />
                        ) : (
                          <CircleDashed className="h-4 w-4 text-slate-500" />
                        )}
                        Tuần {activeParticipation.weekKey}:{" "}
                        {activeParticipation.status === "completed"
                          ? "Đã hoàn tất bài đánh giá"
                          : activeParticipation.status === "in_progress"
                            ? "Đang làm dở (chưa bấm hoàn tất)"
                            : activeParticipation.status === "not_started"
                              ? "Đã có bộ khảo sát nhưng chưa bắt đầu"
                              : "Chưa sinh bộ khảo sát tuần này"}
                      </span>
                      <span className="font-mono text-xs font-bold text-slate-800">
                        {activeParticipation.totalQuestions > 0
                          ? `${activeParticipation.answeredCount}/${activeParticipation.totalQuestions} câu (${activeParticipation.completionPercent}%)`
                          : "0 câu"}
                      </span>
                    </div>

                    {activeParticipation.totalQuestions > 0 && (
                      <div className="h-2 w-full overflow-hidden rounded-full bg-white/90 border border-slate-200/70">
                        <div
                          className={`h-full rounded-full transition-all ${
                            activeParticipation.status === "completed"
                              ? "bg-emerald-500"
                              : activeParticipation.status === "in_progress"
                                ? "bg-amber-500"
                                : "bg-slate-300"
                          }`}
                          style={{ width: `${activeParticipation.completionPercent}%` }}
                        />
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                      <span>
                        {activeParticipation.lastActivityAt
                          ? `Tương tác gần nhất: ${formatVnDateTime(activeParticipation.lastActivityAt)}`
                          : "Chưa ghi nhận lượt trả lời nào trong tuần này."}
                      </span>
                      <span>
                        Lịch sử: <strong>{activeStaff.completedWeeksCount}</strong> kỳ hoàn tất
                        {activeParticipation.incompleteWeeksCount > 0
                          ? ` • ${activeParticipation.incompleteWeeksCount} kỳ làm dở`
                          : ""}
                      </span>
                    </div>
                  </div>
                )}

                {/* 2 cột chỉ số tích lũy Định hướng nghề nghiệp & Sẵn sàng Bệnh viện (chỉ Quản lý thấy) */}
                {activeStaff.strategicProfile && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="rounded-2xl border border-teal-100 bg-teal-50/40 px-3.5 py-2.5">
                      <p className="text-[11px] font-semibold text-teal-800">
                        Định hướng nghề nghiệp nổi bật ({activeStaff.strategicProfile.careerSamples}{" "}
                        kỳ)
                      </p>
                      <p className="mt-0.5 text-sm font-bold text-slate-900">
                        {activeStaff.strategicProfile.dominantCareerLabel}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-indigo-100 bg-indigo-50/40 px-3.5 py-2.5">
                      <p className="text-[11px] font-semibold text-indigo-800">
                        Mức sẵn sàng Bệnh viện ({activeStaff.strategicProfile.readinessSamples} kỳ)
                      </p>
                      <p className="mt-0.5 font-mono text-sm font-bold text-slate-900">
                        {activeStaff.strategicProfile.avgReadinessScore !== null
                          ? `${activeStaff.strategicProfile.avgReadinessScore.toFixed(1)} / 5.0`
                          : "Chưa có dữ liệu"}
                      </p>
                    </div>
                  </div>
                )}

                {!activeStaff.isExternal && (data.positions?.length || 0) > 0 && (() => {
                  const isDraftSynced = draftOrientationStaffId === activeStaff.staffId;
                  const savedAdaptability = activeStaff.adaptabilityTargets || [];
                  const savedSustainability = activeStaff.sustainabilityTargets || [];
                  const currentAdaptability = isDraftSynced
                    ? draftAdaptabilityTargets
                    : savedAdaptability;
                  const currentSustainability = isDraftSynced
                    ? draftSustainabilityTargets
                    : savedSustainability;
                  const currentCskh = isDraftSynced
                    ? draftCskhFocus
                    : Boolean(activeStaff.cskhFocus);
                  const savedBhyt = activeStaff.bhytFocus ?? true;
                  const currentBhyt = isDraftSynced ? draftBhytFocus : savedBhyt;

                  const savedAdaptIds = savedAdaptability
                    .map((t) => t.positionId)
                    .sort()
                    .join(",");
                  const draftAdaptIds = currentAdaptability
                    .map((t) => t.positionId)
                    .sort()
                    .join(",");
                  const savedSustainIds = savedSustainability
                    .map((t) => t.positionId)
                    .sort()
                    .join(",");
                  const draftSustainIds = currentSustainability
                    .map((t) => t.positionId)
                    .sort()
                    .join(",");

                  const hasOrientationChanges =
                    draftAdaptIds !== savedAdaptIds ||
                    draftSustainIds !== savedSustainIds ||
                    currentCskh !== Boolean(activeStaff.cskhFocus) ||
                    currentBhyt !== savedBhyt;

                  const ensureDraftSynced = () => {
                    if (!isDraftSynced) {
                      setDraftOrientationStaffId(activeStaff.staffId);
                      setDraftAdaptabilityTargets(savedAdaptability);
                      setDraftSustainabilityTargets(savedSustainability);
                      setDraftCskhFocus(Boolean(activeStaff.cskhFocus));
                      setDraftBhytFocus(savedBhyt);
                    }
                  };

                  const primaryPosNormalized = (activeStaff.primaryPositionName || "")
                    .trim()
                    .toLowerCase();

                  const fitList =
                    activeStaff.positionFitStatuses && activeStaff.positionFitStatuses.length > 0
                      ? activeStaff.positionFitStatuses
                      : activeStaff.expertConsultation?.positionFitStatuses || [];
                  const fitByPosId = new Map(fitList.map((f) => [f.positionId, f]));
                  const autoSuggestedList = activeStaff.autoSuggestedTargets || [];
                  const redAlertPositions = fitList.filter(
                    (f) =>
                      f.color === "red" &&
                      (currentAdaptability.some((t) => t.positionId === f.positionId) ||
                        currentSustainability.some((t) => t.positionId === f.positionId) ||
                        autoSuggestedList.some((t) => t.positionId === f.positionId)),
                  );

                  const getSelectedChipClass = (
                    color: "green" | "orange" | "red" | "purple" | "neutral" | undefined,
                    defaultSelectedClass: string,
                  ) => {
                    if (color === "green")
                      return "bg-emerald-600 text-white border-emerald-600 shadow-sm";
                    if (color === "orange")
                      return "bg-amber-500 text-white border-amber-500 shadow-sm";
                    if (color === "red")
                      return "bg-rose-600 text-white border-rose-600 shadow-sm";
                    if (color === "purple")
                      return "bg-purple-600 text-white border-purple-600 shadow-sm";
                    return defaultSelectedClass;
                  };

                  const getUnselectedRingClass = (
                    color: "green" | "orange" | "red" | "purple" | "neutral" | undefined,
                    defaultClass: string,
                  ) => {
                    if (color === "green")
                      return "bg-emerald-50/70 text-emerald-800 border-emerald-300 hover:bg-emerald-100/80";
                    if (color === "orange")
                      return "bg-amber-50/70 text-amber-800 border-amber-300 hover:bg-amber-100/80";
                    if (color === "red")
                      return "bg-rose-50/70 text-rose-800 border-rose-300 hover:bg-rose-100/80";
                    if (color === "purple")
                      return "bg-purple-50/80 text-purple-800 border-purple-300 hover:bg-purple-100/80";
                    return defaultClass;
                  };

                  const selectedPreviewTargets = dedupeOrientationTargets([
                    ...currentSustainability,
                    ...currentAdaptability,
                    ...autoSuggestedList,
                  ]);
                  const recommendedIdSet = new Set<string>([
                    ...(activeStaff.expertConsultation?.recommendedLongTermTargets || []).map(
                      (t) => t.positionId,
                    ),
                    ...(activeStaff.expertConsultation?.autoSuggestedPositions || []).map(
                      (t) => t.positionId,
                    ),
                  ]);
                  const previewPlan =
                    selectedPreviewTargets.length > 0
                      ? computeDynamicPositionQuestionPlan({
                          selectedTargets: selectedPreviewTargets,
                          sustainabilityIds: new Set(
                            currentSustainability.map((t) => t.positionId),
                          ),
                          autoSuggestedIds: new Set(autoSuggestedList.map((t) => t.positionId)),
                          fitStatuses: fitList,
                          recommendedPositionIds: recommendedIdSet,
                          completedSurveyWeeks: activeStaff.completedWeeksCount,
                          totalQuestions: 24,
                        })
                      : [];
                  const focusStageSummary = resolveProgressiveFocusStage({
                    completedSurveyWeeks: activeStaff.completedWeeksCount,
                    fitStatuses: fitList,
                    focusPositionNames: previewPlan
                      .filter((p) => p.isFocusSuitable)
                      .map((p) => p.positionName),
                  });

                  return (
                    <div className="rounded-2xl bg-gradient-to-br from-teal-50/60 via-white to-indigo-50/50 border border-teal-100 p-3.5 sm:p-4 space-y-3">
                      <div className="space-y-1.5">
                        <p className="text-xs font-bold text-slate-900">
                          Định hướng đa vị trí khảo sát (100% câu hỏi xoay quanh các vị trí đã chọn) &amp; Mục tiêu lâu dài
                        </p>
                        <p className="text-[11px] text-slate-600">
                          Hệ thống không chốt vị trí chính mà tự focus lũy tiến vào các vị trí phù hợp sau nhiều tuần khảo sát. Nếu chưa chọn vị trí nào, hệ thống tự dùng tập đa vị trí thực tế 4 tuần gần đây.
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[10px] font-semibold">
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-emerald-800">
                            <span className="h-2 w-2 rounded-full bg-emerald-500" /> Xanh: Phù hợp
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-amber-800">
                            <span className="h-2 w-2 rounded-full bg-amber-500" /> Cam: Chưa cải thiện
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-rose-800">
                            <span className="h-2 w-2 rounded-full bg-rose-500" /> Đỏ: Không phù hợp (Gợi ý bỏ)
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-purple-100 px-2 py-0.5 text-purple-800">
                            <span className="h-2 w-2 rounded-full bg-purple-500" /> Tím: Mới gợi ý tự động thêm
                          </span>
                        </div>
                        {previewPlan.length > 0 && (
                          <div className="rounded-xl bg-white/80 border border-teal-100 px-2.5 py-1.5 text-[11px] text-slate-700 flex flex-wrap items-center gap-x-2 gap-y-1">
                            <span className="font-semibold text-teal-800">
                              Giai đoạn: {focusStageSummary.label}
                            </span>
                            <span className="text-slate-400">•</span>
                            <span className="text-slate-600">
                              Dự kiến:{" "}
                              {previewPlan
                                .map((p) => `${p.positionName} (${p.questionCount} câu)`)
                                .join(" · ")}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Cảnh báo Cam -> Đỏ cho vị trí mong muốn chủ quan không cải thiện sau >= 3 đợt */}
                      {redAlertPositions.length > 0 && (
                        <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 space-y-2">
                          <p className="text-xs font-bold text-rose-900">
                            ⚠️ Cảnh báo vị trí không cải thiện (Cam → Đỏ) — Gợi ý Chủ dự án xem xét bỏ chọn
                          </p>
                          <div className="space-y-2">
                            {redAlertPositions.map((rp) => (
                              <div
                                key={`red-alert-${rp.positionId}`}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/90 border border-rose-200/80 px-2.5 py-2"
                              >
                                <div className="min-w-0 flex-1">
                                  <p className="text-xs font-bold text-rose-900">
                                    {rp.positionName}
                                    {rp.isLongTermTarget ? " (Mục tiêu lâu dài)" : ""} — TB{" "}
                                    {rp.avgScore.toFixed(2)}/5 ({rp.surveyRounds} đợt)
                                  </p>
                                  <p className="text-[11px] text-rose-700/90 mt-0.5">{rp.reason}</p>
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    disabled={savingCrossTrain}
                                    onClick={() =>
                                      handleResolveRedPosition(
                                        activeStaff.staffId,
                                        rp.positionId,
                                        rp.positionName,
                                        "unselect",
                                      )
                                    }
                                    className="rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                                  >
                                    Bỏ chọn vị trí này
                                  </button>
                                  <button
                                    type="button"
                                    disabled={savingCrossTrain}
                                    onClick={() =>
                                      handleResolveRedPosition(
                                        activeStaff.staffId,
                                        rp.positionId,
                                        rp.positionName,
                                        "retain",
                                      )
                                    }
                                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                                      rp.retainedDespiteRed
                                        ? "bg-amber-100 text-amber-900 border-amber-300"
                                        : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                                    }`}
                                  >
                                    {rp.retainedDespiteRed
                                      ? "✓ Đang giữ để tiếp tục phân tích"
                                      : "Vẫn giữ để phân tích tiếp"}
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Khối 1: Các vị trí khảo sát & thích ứng */}
                      <div className="rounded-xl bg-teal-50/60 border border-teal-200/70 p-3 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <div>
                            <p className="text-xs font-bold text-teal-900">
                              1. Các vị trí khảo sát &amp; thích ứng (Đa vị trí)
                            </p>
                            <p className="text-[11px] text-teal-700/85">
                              Đánh giá tính thích ứng với các vị trí được chọn (gắn màu trạng thái trực tiếp theo kết quả thực tế).
                            </p>
                          </div>
                          <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-semibold text-teal-800">
                            Đã chọn: {currentAdaptability.length}
                            {autoSuggestedList.length > 0 ? ` + ${autoSuggestedList.length} gợi ý tím` : ""}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {(data.positions || []).map((pos) => {
                            const isSelected = currentAdaptability.some(
                              (t) => t.positionId === pos.id,
                            );
                            const isAutoPurple = autoSuggestedList.some(
                              (t) => t.positionId === pos.id,
                            );
                            const fit = fitByPosId.get(pos.id);
                            const badgeColor = fit?.color || (isAutoPurple ? "purple" : undefined);
                            const chipClass = isSelected
                              ? getSelectedChipClass(
                                  badgeColor,
                                  "bg-teal-600 text-white border-teal-600 shadow-sm",
                                )
                              : isAutoPurple
                                ? "bg-purple-600 text-white border-purple-600 shadow-sm"
                                : getUnselectedRingClass(
                                    badgeColor,
                                    "bg-white text-slate-700 border-teal-200/80 hover:border-teal-400 hover:bg-teal-50",
                                  );
                            return (
                              <div key={`adapt-${pos.id}`} className="inline-flex items-center">
                                <button
                                  type="button"
                                  disabled={savingCrossTrain}
                                  title={fit?.reason || pos.name}
                                  onClick={() => {
                                    ensureDraftSynced();
                                    const nextTargets = isSelected
                                      ? currentAdaptability.filter((t) => t.positionId !== pos.id)
                                      : [
                                          ...currentAdaptability,
                                          { positionId: pos.id, positionName: pos.name },
                                        ];
                                    setDraftAdaptabilityTargets(nextTargets);
                                  }}
                                  className={`px-2.5 py-1 text-xs font-medium border transition ${
                                    isAutoPurple && !isSelected ? "rounded-l-xl border-r-0" : "rounded-xl"
                                  } ${chipClass}`}
                                >
                                  {isSelected ? "✓ " : isAutoPurple ? "✦ " : "+ "}
                                  {pos.name}
                                  {fit && fit.surveyRounds > 0 && (
                                    <span className="ml-1 text-[10px] opacity-90 font-mono">
                                      ({fit.avgScore.toFixed(1)} · {fit.surveyRounds}đ)
                                    </span>
                                  )}
                                  {isAutoPurple && !isSelected && (
                                    <span className="ml-1 text-[10px] opacity-90">(Tím)</span>
                                  )}
                                </button>
                                {isAutoPurple && !isSelected && (
                                  <button
                                    type="button"
                                    disabled={savingCrossTrain}
                                    title="Bỏ chọn vị trí gợi ý mới (không tự thêm lại)"
                                    onClick={() =>
                                      handleDismissSuggestedTarget(
                                        activeStaff.staffId,
                                        pos.id,
                                        pos.name,
                                      )
                                    }
                                    className="rounded-r-xl bg-purple-700 text-purple-100 border border-purple-700 px-1.5 py-1 text-xs font-bold hover:bg-purple-800"
                                  >
                                    ×
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Khối 2: Vị trí Mục tiêu lâu dài (Chuyên sâu / Bền vững tương lai) */}
                      <div className="rounded-xl bg-indigo-50/60 border border-indigo-200/70 p-3 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <div>
                            <p className="text-xs font-bold text-indigo-950">
                              2. Vị trí Mục tiêu lâu dài (Chuyên sâu &amp; Bền vững tương lai)
                            </p>
                            <p className="text-[11px] text-indigo-700/85">
                              Chủ dự án có thể chọn trước hoặc bấm &ldquo;Chọn làm mục tiêu lâu dài&rdquo; sau khi xem tham vấn Tổ Thẩm định.
                            </p>
                          </div>
                          <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-semibold text-indigo-800">
                            Đã chọn: {currentSustainability.length}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {(data.positions || []).map((pos) => {
                            const isSelected = currentSustainability.some(
                              (t) => t.positionId === pos.id,
                            );
                            const isCurrentPrimary =
                              primaryPosNormalized.length > 0 &&
                              pos.name.trim().toLowerCase() === primaryPosNormalized;
                            const fit = fitByPosId.get(pos.id);
                            const chipClass = isSelected
                              ? getSelectedChipClass(
                                  fit?.color,
                                  "bg-indigo-600 text-white border-indigo-600 shadow-sm",
                                )
                              : getUnselectedRingClass(
                                  fit?.color,
                                  "bg-white text-slate-700 border-indigo-200/80 hover:border-indigo-400 hover:bg-indigo-50",
                                );
                            return (
                              <button
                                key={`sustain-${pos.id}`}
                                type="button"
                                disabled={savingCrossTrain}
                                title={fit?.reason || pos.name}
                                onClick={() => {
                                  ensureDraftSynced();
                                  const nextTargets = isSelected
                                    ? currentSustainability.filter((t) => t.positionId !== pos.id)
                                    : [
                                        ...currentSustainability,
                                        { positionId: pos.id, positionName: pos.name },
                                      ];
                                  setDraftSustainabilityTargets(nextTargets);
                                }}
                                className={`rounded-xl px-2.5 py-1 text-xs font-medium border transition ${chipClass}`}
                              >
                                {isSelected ? "★ " : "+ "}
                                {pos.name}
                                {fit && fit.surveyRounds > 0 && (
                                  <span className="ml-1 text-[10px] opacity-90 font-mono">
                                    ({fit.avgScore.toFixed(1)} · {fit.surveyRounds}đ)
                                  </span>
                                )}
                                {isCurrentPrimary && (
                                  <span className="ml-1 text-[10px] font-semibold opacity-85">
                                    (Hiện tại)
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Khối 3: Mảng trọng tâm bổ trợ */}
                      <div className="space-y-1.5">
                        <p className="text-[11px] font-bold text-slate-700">
                          3. Mảng trọng tâm bổ trợ
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            disabled={savingCrossTrain}
                            onClick={() => {
                              ensureDraftSynced();
                              setDraftBhytFocus(!currentBhyt);
                            }}
                            className={`rounded-xl px-2.5 py-1 text-xs font-semibold border transition ${
                              currentBhyt
                                ? "bg-sky-600 text-white border-sky-600 shadow-sm"
                                : "bg-white text-sky-800 border-sky-200 hover:bg-sky-50"
                            }`}
                          >
                            {currentBhyt ? "✓ Đang bật: " : "+ "}BHYT (Chuyên môn &amp; Xuất toán)
                          </button>

                          <button
                            type="button"
                            disabled={savingCrossTrain}
                            onClick={() => {
                              ensureDraftSynced();
                              setDraftCskhFocus(!currentCskh);
                            }}
                            className={`rounded-xl px-2.5 py-1 text-xs font-semibold border transition ${
                              currentCskh
                                ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                                : "bg-white text-emerald-800 border-emerald-200 hover:bg-emerald-50"
                            }`}
                          >
                            {currentCskh ? "✓ Đang bật: " : "+ "}CSKH (Trước &amp; Trong khám)
                          </button>
                        </div>
                      </div>

                      {/* Chân thẻ */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-teal-100/80">
                        <span className="text-[11px] text-slate-700">
                          Đa vị trí: <strong className="text-teal-800">{currentAdaptability.length}</strong>{" "}
                          | Chuyên sâu:{" "}
                          <strong className="text-indigo-800">{currentSustainability.length}</strong>
                          {currentBhyt ? " + BHYT" : ""}
                          {currentCskh ? " + CSKH" : ""}
                          {hasOrientationChanges && (
                            <span className="ml-2 inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                              Chưa lưu
                            </span>
                          )}
                        </span>
                        <div className="flex items-center gap-2">
                          {hasOrientationChanges && (
                            <button
                              type="button"
                              disabled={savingCrossTrain}
                              onClick={() => {
                                setDraftOrientationStaffId(activeStaff.staffId);
                                setDraftAdaptabilityTargets(savedAdaptability);
                                setDraftSustainabilityTargets(savedSustainability);
                                setDraftCskhFocus(Boolean(activeStaff.cskhFocus));
                                setDraftBhytFocus(savedBhyt);
                              }}
                              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 transition"
                            >
                              Hoàn tác
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={savingCrossTrain || !hasOrientationChanges}
                            onClick={() =>
                              handleSaveOrientation(
                                activeStaff.staffId,
                                currentAdaptability,
                                currentSustainability,
                                currentCskh,
                                currentBhyt,
                              )
                            }
                            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                              hasOrientationChanges
                                ? "bg-teal-600 text-white shadow-sm hover:bg-teal-700"
                                : "bg-slate-100 text-slate-400 cursor-not-allowed"
                            }`}
                          >
                            {savingCrossTrain ? "Đang lưu..." : "Lưu định hướng"}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* KHUNG THAM VẤN TỔ THẨM ĐỊNH CHUYÊN MÔN HỖ TRỢ CHỦ DỰ ÁN (3 CHUYÊN GIA CHIẾN LƯỢC) */}
                <div className="min-w-0 overflow-hidden rounded-2xl bg-indigo-50/50 border border-indigo-100 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-indigo-950">
                        Tổ Thẩm định Chuyên môn Hỗ trợ Chủ dự án (3 Chuyên gia Chiến lược)
                      </p>
                      <p className="text-[11px] text-indigo-700/80">
                        Tách biệt hoàn toàn với 6 chuyên gia chấm đề CVI — tự động chạy sáng Thứ 2 hằng tuần (AI Nội viện 0đ) để phân loại Xanh/Cam/Đỏ/Tím &amp; gợi ý mục tiêu lâu dài.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={consultingStaffId === activeStaff.staffId}
                      onClick={() => handleConsultOrientation(activeStaff.staffId)}
                      className="rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
                    >
                      {consultingStaffId === activeStaff.staffId
                        ? "Đang tham vấn..."
                        : activeStaff.expertConsultation
                          ? "Chạy lại Tổ Thẩm định"
                          : "Chạy Tổ Thẩm định"}
                    </button>
                  </div>

                  {activeStaff.expertConsultation ? (
                    <div className="space-y-2.5 text-xs text-slate-700">
                      <p className="leading-relaxed text-slate-800">
                        {activeStaff.expertConsultation.summary}
                      </p>

                      {/* Nhận định từ 3 chuyên gia chiến lược độc lập */}
                      {activeStaff.expertConsultation.panelMembers &&
                        activeStaff.expertConsultation.panelMembers.length > 0 && (
                          <div className="grid gap-2 sm:grid-cols-3">
                            {activeStaff.expertConsultation.panelMembers.map((pm) => (
                              <div
                                key={pm.expertId}
                                className="rounded-xl bg-white/90 border border-indigo-100 p-2.5 space-y-1"
                              >
                                <p className="text-[10px] font-bold text-indigo-900 leading-snug">
                                  {pm.expertRole}
                                </p>
                                <p className="text-[11px] leading-relaxed text-slate-700">
                                  {pm.summary}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}

                      {/* Bảng phân loại màu vị trí & nút 1 chạm Chọn làm mục tiêu lâu dài */}
                      {((activeStaff.positionFitStatuses &&
                        activeStaff.positionFitStatuses.length > 0) ||
                        (activeStaff.expertConsultation.positionFitStatuses &&
                          activeStaff.expertConsultation.positionFitStatuses.length > 0)) && (
                        <div className="min-w-0 rounded-xl bg-white/85 border border-indigo-100 p-2.5 space-y-2">
                          <p className="text-[11px] font-bold text-slate-700">
                            Phân loại độ phù hợp theo vị trí (Xanh / Cam / Đỏ / Tím):
                          </p>
                          <div className="space-y-1.5">
                            {(activeStaff.positionFitStatuses &&
                            activeStaff.positionFitStatuses.length > 0
                              ? activeStaff.positionFitStatuses
                              : activeStaff.expertConsultation.positionFitStatuses || []
                            ).map((st) => {
                              const badgeStyle =
                                st.color === "green"
                                  ? "bg-emerald-100 text-emerald-800 border-emerald-200"
                                  : st.color === "orange"
                                    ? "bg-amber-100 text-amber-800 border-amber-200"
                                    : st.color === "red"
                                      ? "bg-rose-100 text-rose-800 border-rose-200"
                                      : st.color === "purple"
                                        ? "bg-purple-100 text-purple-800 border-purple-200"
                                        : "bg-slate-100 text-slate-700 border-slate-200";
                              const colorLabel =
                                st.color === "green"
                                  ? "Phù hợp"
                                  : st.color === "orange"
                                    ? "Chưa cải thiện"
                                    : st.color === "red"
                                      ? "Không phù hợp"
                                      : st.color === "purple"
                                        ? "Gợi ý mới"
                                        : "Đang thu thập";
                              const canAdoptLongTerm =
                                !activeStaff.isExternal &&
                                !st.isLongTermTarget &&
                                !st.positionId.startsWith("name:") &&
                                (st.color === "green" || st.color === "purple");
                              return (
                                <div
                                  key={`fit-row-${st.positionId}`}
                                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50/90 px-2.5 py-1.5 text-[11px]"
                                >
                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span className="font-semibold text-slate-800">
                                        {st.positionName}
                                      </span>
                                      <span
                                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${badgeStyle}`}
                                      >
                                        {colorLabel}
                                      </span>
                                      {st.isLongTermTarget && (
                                        <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-semibold text-indigo-800">
                                          ★ Mục tiêu lâu dài
                                        </span>
                                      )}
                                      {st.sampleCount > 0 && (
                                        <span className="font-mono text-[10px] font-bold text-slate-600">
                                          {st.avgScore.toFixed(2)}/5 ({st.surveyRounds} đợt · {st.sampleCount} câu)
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-[10px] text-slate-600 mt-0.5">{st.reason}</p>
                                  </div>
                                  {canAdoptLongTerm && (
                                    <button
                                      type="button"
                                      disabled={savingCrossTrain}
                                      onClick={() =>
                                        handleAdoptLongTermTarget(
                                          activeStaff.staffId,
                                          st.positionId,
                                          st.positionName,
                                        )
                                      }
                                      className="shrink-0 rounded-lg bg-indigo-600 px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                                    >
                                      ★ Chọn làm mục tiêu lâu dài
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {activeStaff.expertConsultation.aptitudes.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {activeStaff.expertConsultation.aptitudes.map((apt, idx) => (
                            <span
                              key={idx}
                              className="rounded-lg bg-white border border-indigo-200 px-2 py-0.5 text-[11px] font-medium text-indigo-900"
                            >
                              ★ {apt}
                            </span>
                          ))}
                        </div>
                      )}

                      {activeStaff.expertConsultation.positionComparisons.length > 0 && (
                        <div className="min-w-0 rounded-xl bg-white/80 border border-indigo-100 p-2.5 space-y-1.5">
                          <p className="text-[11px] font-bold text-slate-700">
                            So sánh hiệu quả theo vị trí đã khảo sát:
                          </p>
                          <div className="grid min-w-0 gap-1.5 sm:grid-cols-2">
                            {activeStaff.expertConsultation.positionComparisons.map((item, idx) => (
                              <div
                                key={idx}
                                className="flex min-w-0 items-start justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px]"
                              >
                                <span className="min-w-0 flex-1 break-words font-semibold leading-snug text-slate-800">
                                  {item.positionName} ({item.sampleCount} câu)
                                </span>
                                <span className="shrink-0 font-mono font-bold tabular-nums text-teal-700">
                                  {item.avgScore.toFixed(2)}/5
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="space-y-2">
                        <div className="rounded-xl bg-white/85 border border-emerald-200/80 p-2.5">
                          <p className="text-[11px] font-bold text-emerald-900">
                            Khuyến nghị định hướng dài hạn
                          </p>
                          <p className="mt-0.5 text-[11px] leading-relaxed text-slate-700">
                            {activeStaff.expertConsultation.recommendedLongTermTrack}
                          </p>
                        </div>
                        <div className="grid gap-2 sm:grid-cols-2">
                          <div className="rounded-xl bg-white/85 border border-teal-200/80 p-2.5">
                            <p className="text-[11px] font-bold text-teal-900">
                              Tính thích ứng đa vị trí
                            </p>
                            <p className="mt-0.5 text-[11px] leading-relaxed text-slate-700">
                              {activeStaff.expertConsultation.adaptabilityAssessment ||
                                "Chưa có nhận định riêng — bấm Cập nhật tham vấn để phân tích."}
                            </p>
                          </div>
                          <div className="rounded-xl bg-white/85 border border-indigo-200/80 p-2.5">
                            <p className="text-[11px] font-bold text-indigo-900">
                              Khả năng bền vững chuyên sâu trong tương lai
                            </p>
                            <p className="mt-0.5 text-[11px] leading-relaxed text-slate-700">
                              {activeStaff.expertConsultation.sustainabilityAssessment ||
                                activeStaff.expertConsultation.readinessToSpecialize ||
                                "Chưa có nhận định riêng — bấm Cập nhật tham vấn để phân tích."}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs italic text-slate-500">
                      Bấm &ldquo;Chạy tham vấn chuyên gia&rdquo; để Hội đồng Chuyên gia phân tích tố chất và gợi ý định hướng dài hạn cho nhân sự này.
                    </p>
                  )}
                </div>

                {activeStaff.latestSummary ? (
                  <>
                    {(() => {
                      const hasMedian = Boolean(
                        activeStaff.medianReferenceRadar && (activeStaff.referenceWeeksCount ?? 0) >= 2,
                      );
                      const hasPrev = Boolean(activeStaff.latestSummary.prevRadar);
                      const useMedian = hasMedian && (managerRadarRefMode === "median" || !hasPrev);
                      const refRadar = useMedian
                        ? activeStaff.medianReferenceRadar || null
                        : activeStaff.latestSummary.prevRadar || null;
                      const refLabel = useMedian
                        ? `Trung vị ${activeStaff.referenceWeeksCount} tuần`
                        : "Kỳ liền kề";

                      return (
                        <div className="space-y-2">
                          {hasMedian && hasPrev && (
                            <div className="flex items-center justify-end gap-1.5">
                              <span className="text-[11px] text-slate-500">Mốc tham chiếu:</span>
                              <div className="inline-flex rounded-xl bg-slate-100 p-0.5 border border-slate-200">
                                <button
                                  type="button"
                                  onClick={() => setManagerRadarRefMode("median")}
                                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                                    useMedian
                                      ? "bg-teal-600 text-white shadow-sm"
                                      : "text-slate-600 hover:text-slate-900"
                                  }`}
                                >
                                  Trung vị {activeStaff.referenceWeeksCount} tuần
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setManagerRadarRefMode("previous")}
                                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                                    !useMedian
                                      ? "bg-teal-600 text-white shadow-sm"
                                      : "text-slate-600 hover:text-slate-900"
                                  }`}
                                >
                                  Kỳ liền kề
                                </button>
                              </div>
                            </div>
                          )}
                          <CompetencyRadarChart
                            current={activeStaff.latestSummary.radar}
                            previous={refRadar}
                            previousLabel={refLabel}
                            mode="manager"
                            weakDomains={activeStaff.latestSummary.weakDomains}
                          />
                        </div>
                      );
                    })()}
                    <div className="rounded-2xl border border-teal-200/80 bg-gradient-to-br from-teal-50/50 via-white to-slate-50/70 p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold text-slate-900">
                            Hội đồng 6 Chuyên gia Độc lập (Đánh giá bài hoàn tất 100%)
                          </p>
                          <p className="text-[11px] text-slate-500">
                            6/6 chuyên gia chấm mù độc lập hoàn toàn ngay từ đầu — không định hướng đánh giá lại
                          </p>
                        </div>
                        {(() => {
                          const ev = activeStaff.latestExpertEvaluation;
                          const canRunEval =
                            activeParticipation &&
                            activeParticipation.totalQuestions > 0 &&
                            activeParticipation.answeredCount >= activeParticipation.totalQuestions &&
                            (!ev || ev.respondedCount < 6);
                          return (
                            <div className="flex flex-wrap items-center gap-2">
                              {ev?.consensusStatus === "reached" && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                                  Đạt đồng thuận {ev.consensusPercent}% ({ev.agreedCount}/6) • Trung vị {ev.medianBenner?.toFixed(1)}/5
                                </span>
                              )}
                              {ev?.consensusStatus === "not_reached" && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold text-rose-800">
                                  Không đạt đồng thuận ({ev.agreedCount}/6 • {ev.consensusPercent}% • Biên độ {ev.spread?.toFixed(1)})
                                </span>
                              )}
                              {(!ev || ev.consensusStatus === "pending") && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                                  {ev ? `Chờ đủ 6/6 (${ev.respondedCount}/6 phản hồi)` : "Chưa có đánh giá đủ 6/6"}
                                </span>
                              )}
                              {canRunEval && (
                                <button
                                  type="button"
                                  disabled={completingExpertEvalId === activeStaff.staffId}
                                  onClick={() =>
                                    handleCompleteIndividualExpertPanel(
                                      activeStaff.staffId,
                                      activeParticipation.weekKey,
                                    )
                                  }
                                  className="rounded-xl bg-teal-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
                                >
                                  {completingExpertEvalId === activeStaff.staffId
                                    ? "Đang chấm độc lập..."
                                    : ev && ev.respondedCount > 0
                                      ? `Chấm bù ${6 - ev.respondedCount} CG còn thiếu`
                                      : "Chạy đánh giá 6/6 chuyên gia"}
                                </button>
                              )}
                            </div>
                          );
                        })()}
                      </div>

                      {activeStaff.latestExpertEvaluation?.consensusStatus === "not_reached" &&
                        activeStaff.latestExpertEvaluation.disagreementSynthesis && (
                          <div className="rounded-xl border border-rose-200 bg-rose-50/80 p-3.5 space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="text-xs font-bold text-rose-900">
                                Tổng hợp lý do chưa đạt đồng thuận (Dành cho Chủ dự án xem xét)
                              </p>
                              <span className="rounded bg-white/90 px-2 py-0.5 text-[10px] font-semibold text-rose-700 border border-rose-200">
                                Giữ nguyên 6 nhận định gốc • Sáng T2 nạp khắc phục Toàn Đề án
                              </span>
                            </div>
                            <p className="text-xs leading-relaxed text-rose-900">
                              {activeStaff.latestExpertEvaluation.disagreementSynthesis.summary}
                            </p>
                            {activeStaff.latestExpertEvaluation.disagreementSynthesis.divergencePoints.length > 0 && (
                              <div className="space-y-1">
                                <p className="text-[11px] font-bold text-rose-900">Nguyên nhân phân hóa chính:</p>
                                <ul className="list-disc pl-4 space-y-1 text-xs text-rose-800">
                                  {activeStaff.latestExpertEvaluation.disagreementSynthesis.divergencePoints.map(
                                    (pt, idx) => (
                                      <li key={idx}>{pt}</li>
                                    ),
                                  )}
                                </ul>
                              </div>
                            )}
                            {activeStaff.latestExpertEvaluation.disagreementSynthesis.outlierExperts.length > 0 && (
                              <div className="space-y-1">
                                <p className="text-[11px] font-bold text-rose-900">
                                  Chuyên gia có đánh giá lệch trung vị (&gt; 0.5 bậc):
                                </p>
                                <div className="grid gap-1.5 sm:grid-cols-2">
                                  {activeStaff.latestExpertEvaluation.disagreementSynthesis.outlierExperts.map(
                                    (out) => (
                                      <div
                                        key={out.expertId}
                                        className="rounded-lg border border-rose-200/80 bg-white/90 p-2 text-[11px]"
                                      >
                                        <p className="font-bold text-slate-900">
                                          {out.expertName}{" "}
                                          <span className="font-mono text-rose-700">
                                            ({out.assessedBennerLevel.toFixed(1)} •{" "}
                                            {out.deviationFromMedian > 0 ? "+" : ""}
                                            {out.deviationFromMedian.toFixed(1)})
                                          </span>
                                        </p>
                                        <p className="mt-0.5 text-slate-700">{out.reasonExcerpt}</p>
                                      </div>
                                    ),
                                  )}
                                </div>
                              </div>
                            )}
                            {activeStaff.latestExpertEvaluation.disagreementSynthesis.ownerReviewChecklist.length > 0 && (
                              <div className="space-y-1">
                                <p className="text-[11px] font-bold text-rose-900">
                                  Gợi ý Chủ dự án xem xét / quan sát trực tiếp:
                                </p>
                                <ul className="list-disc pl-4 space-y-1 text-xs text-rose-800">
                                  {activeStaff.latestExpertEvaluation.disagreementSynthesis.ownerReviewChecklist.map(
                                    (ck, idx) => (
                                      <li key={idx}>{ck}</li>
                                    ),
                                  )}
                                </ul>
                              </div>
                            )}
                          </div>
                        )}

                      {activeStaff.latestExpertEvaluation &&
                        activeStaff.latestExpertEvaluation.opinions.length > 0 && (
                          <details className="rounded-xl border border-slate-200 bg-white/90 p-3">
                            <summary className="cursor-pointer text-xs font-bold text-teal-800">
                              Xem chi tiết {activeStaff.latestExpertEvaluation.opinions.length}/6 nhận định độc lập gốc
                              {activeStaff.latestExpertEvaluation.medianBenner !== null
                                ? ` (Trung vị ${activeStaff.latestExpertEvaluation.medianBenner.toFixed(1)}/5 • Biên độ ${activeStaff.latestExpertEvaluation.minBenner?.toFixed(1)}–${activeStaff.latestExpertEvaluation.maxBenner?.toFixed(1)})`
                                : ""}
                            </summary>
                            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                              {activeStaff.latestExpertEvaluation.opinions.map((op) => (
                                <div
                                  key={op.expertId}
                                  className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-2.5 space-y-1 text-[11px]"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <p className="font-bold text-slate-900">{op.expertName}</p>
                                    <span className="shrink-0 rounded-full bg-teal-100 px-2 py-0.5 font-mono font-bold text-teal-800">
                                      Bậc {op.assessedBennerLevel.toFixed(1)}
                                    </span>
                                  </div>
                                  {op.observedEvidence && (
                                    <p className="text-slate-700">
                                      <span className="font-semibold text-slate-900">Bằng chứng:</span>{" "}
                                      {op.observedEvidence}
                                    </p>
                                  )}
                                  {op.identifiedRisk && (
                                    <p className="text-amber-900">
                                      <span className="font-semibold">Rủi ro/Giới hạn:</span>{" "}
                                      {op.identifiedRisk}
                                    </p>
                                  )}
                                  {op.strength && (
                                    <p className="text-emerald-900">
                                      <span className="font-semibold">Điểm sáng:</span> {op.strength}
                                    </p>
                                  )}
                                  {op.gap && (
                                    <p className="text-slate-700">
                                      <span className="font-semibold">Khoảng trống:</span> {op.gap}
                                    </p>
                                  )}
                                  {op.nextWeekAction && (
                                    <p className="text-teal-900">
                                      <span className="font-semibold">Gợi ý tuần tới:</span>{" "}
                                      {op.nextWeekAction}
                                    </p>
                                  )}
                                </div>
                              ))}
                            </div>
                          </details>
                        )}
                    </div>

                    <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-1.5">
                      <p className="text-xs font-bold text-slate-800">
                        Phân tích chuyên môn & Gợi ý kèm cặp 1-1 (AI Nội viện)
                      </p>
                      <p className="text-sm leading-relaxed text-slate-700 whitespace-pre-line">
                        {activeStaff.latestSummary.aiInsightManager}
                      </p>
                    </div>
                  </>
                ) : (
                  <p className="py-8 text-center text-sm text-slate-500">
                    {activeParticipation?.status === "in_progress"
                      ? `Nhân sự đang làm dở tuần ${activeParticipation.weekKey} (${activeParticipation.answeredCount}/${activeParticipation.totalQuestions || 24} câu), chưa đủ dữ liệu hoàn tất để lập Radar chính thức.`
                      : activeParticipation?.status === "not_started"
                        ? `Nhân sự đã có bộ khảo sát tuần ${activeParticipation.weekKey} nhưng chưa bắt đầu trả lời câu nào.`
                        : "Nhân sự chưa tham gia kỳ khảo sát nào."}
                  </p>
                )}
              </>
            ) : null}
          </div>
        </div>
      )}

      {/* CHẾ ĐỘ 3: XEM TRƯỚC & KIỂM DUYỆT CÂU HỎI TỐI THỨ 6 / SÁNG THỨ 7 */}
      {viewMode === "preview" && (
        <div className="glass-card rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Xem trước & Điều chỉnh bộ câu hỏi tuần {windowStatus.weekKey}
              </h3>
              <p className="text-xs text-slate-500">
                Chọn nhân sự để rà nhanh câu hỏi; nhập ghi chú góp ý ngay dưới từng câu rồi bấm
                &ldquo;Sinh lại theo ghi chú&rdquo; để AI nội viện viết lại sát thực tế phòng khám.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={activeStaff?.staffId || ""}
                onChange={(e) => setSelectedStaffId(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800"
              >
                {staffReports.map((r) => (
                  <option key={r.staffId} value={r.staffId}>
                    {r.staffName} ({r.primaryPositionName})
                  </option>
                ))}
              </select>
              {activeStaff && (
                <>
                  {isProjectOwner && (
                    <Link
                      href={`/phat-trien?as=${encodeURIComponent(activeStaff.staffId)}${windowStatus.isOpen ? "" : "&sim=1"}`}
                      title="Mở giao diện thật dưới góc nhìn người tham gia này (chế độ chỉ đọc an toàn, không lưu Google Sheets)"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-950 hover:bg-amber-100 transition"
                    >
                      <Eye className="h-3.5 w-3.5 text-amber-700" />
                      Góc nhìn người tham gia
                    </Link>
                  )}
                  {activeStaff.currentSurvey && (
                    <>
                      <button
                        type="button"
                        title="Tải Biên bản Minh chứng Thẩm định 6 Chuyên gia đầy đủ (đã mã hóa định danh người khảo sát, file Word .doc)"
                        onClick={() =>
                          downloadCviEvidenceWord({
                            weekKey: activeStaff.currentSurvey!.weekKey || activeWeekKey || "hien-tai",
                            scopeTitle: `Người khảo sát đã mã hóa (${activeStaff.primaryPositionName})`,
                            items: [
                              {
                                staffId: activeStaff.staffId,
                                staffName: activeStaff.staffName,
                                primaryPositionName: activeStaff.primaryPositionName,
                                survey: activeStaff.currentSurvey!,
                              },
                            ],
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-800 hover:bg-indigo-100"
                      >
                        <FileDown className="h-3.5 w-3.5" />
                        Xuất minh chứng (Word)
                      </button>
                      <button
                        type="button"
                        title="Mở bản xem trước khổ A4 để In hoặc Lưu PDF làm phụ lục minh chứng (đã mã hóa định danh người khảo sát)"
                        onClick={() =>
                          printCviEvidencePdf({
                            weekKey: activeStaff.currentSurvey!.weekKey || activeWeekKey || "hien-tai",
                            scopeTitle: `Người khảo sát đã mã hóa (${activeStaff.primaryPositionName})`,
                            items: [
                              {
                                staffId: activeStaff.staffId,
                                staffName: activeStaff.staffName,
                                primaryPositionName: activeStaff.primaryPositionName,
                                survey: activeStaff.currentSurvey!,
                              },
                            ],
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        In / Lưu PDF
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    disabled={
                      isHistoricalWeek ||
                      Boolean(activeStaff.inviteEmailSent) ||
                      activeStaff.participation?.status === "completed" ||
                      !activeStaff.email ||
                      sendingSingleInviteStaffId === activeStaff.staffId ||
                      sendingInviteEmails
                    }
                    onClick={() => handleSendSingleInviteEmail(activeStaff)}
                    title={
                      isHistoricalWeek
                        ? "Chuyển về tuần hiện tại để gửi email mời khảo sát"
                        : activeStaff.inviteEmailSent
                          ? `Đã gửi lúc ${formatVnDateTime(activeStaff.inviteEmailSent.sentAt)} (${formatInviteSourceLabel(
                              activeStaff.inviteEmailSent.source,
                            )}) — chặn gửi trùng > 1 lần/tuần`
                          : activeStaff.participation?.status === "completed"
                            ? "Nhân sự đã hoàn thành bài khảo sát tuần này"
                            : !activeStaff.email
                              ? "Nhân sự chưa có địa chỉ email"
                              : `Gửi email mời khảo sát tuần này cho riêng ${activeStaff.staffName} (${activeStaff.email})`
                    }
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                      activeStaff.inviteEmailSent
                        ? "border-emerald-200 bg-emerald-50 text-emerald-800 cursor-not-allowed"
                        : "border-sky-200 bg-sky-50 text-sky-800 hover:bg-sky-100 disabled:opacity-50 disabled:cursor-not-allowed"
                    }`}
                  >
                    {sendingSingleInviteStaffId === activeStaff.staffId ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : activeStaff.inviteEmailSent ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Send className="h-3.5 w-3.5" />
                    )}
                    {sendingSingleInviteStaffId === activeStaff.staffId
                      ? "Đang gửi email..."
                      : activeStaff.inviteEmailSent
                        ? `Đã gửi email (${formatVnDateTime(activeStaff.inviteEmailSent.sentAt)})`
                        : activeStaff.participation?.status === "completed"
                          ? "Đã hoàn tất tuần này"
                          : !activeStaff.email
                            ? "Chưa có email"
                            : "Gửi email người này"}
                  </button>
                  <button
                    type="button"
                    disabled={regeneratingStaffId === activeStaff.staffId || pregenerating}
                    onClick={() =>
                      handleRegenerateStaffSurvey(activeStaff.staffId, activeStaff.staffName)
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100 disabled:opacity-50"
                  >
                    {regeneratingStaffId === activeStaff.staffId ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5" />
                    )}
                    Sinh lại bộ câu hỏi người này
                  </button>
                </>
              )}
            </div>
          </div>

          {activeStaff?.currentSurvey ? (
            <div className="space-y-3">
              {(() => {
                const cviSummary = computeSurveyCviSummary(activeStaff.currentSurvey.questions);
                const cviPct = Math.round(cviSummary.passRate * 100);
                const isPendingCvi = activeStaff.currentSurvey.status === "pending_cvi";
                const rtBlockedCount = cviSummary.redTeamBlockedCount ?? 0;
                const rtAdvisoryCount = cviSummary.redTeamAdvisoryCount ?? 0;

                return (
                  <div className="space-y-2">
                    <div
                      className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-xs ${
                        isPendingCvi
                          ? "border-rose-300 bg-rose-50/90 text-rose-950"
                          : cviSummary.meetsOfficialThreshold
                            ? "border-emerald-200 bg-emerald-50/80 text-emerald-950"
                            : "border-amber-200 bg-amber-50/80 text-amber-950"
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <ShieldCheck className="h-4 w-4 shrink-0" />
                        <span className="font-bold">
                          {isPendingCvi
                            ? "Chờ thẩm định CVI (chưa phát hành cho điều dưỡng)"
                            : cviSummary.meetsOfficialThreshold
                              ? "Đạt chuẩn áp chính thức (>80% I-CVI)"
                              : "Cần thẩm định lại I-CVI 6 chuyên gia"}
                        </span>
                        <span className="font-mono font-semibold">
                          • Đạt I-CVI ≥ 0.83: {cviSummary.passedCount}/{cviSummary.totalQuestions} câu ({cviPct}%)
                        </span>
                        {cviSummary.avgICvi !== null && (
                          <span className="font-mono">
                            • I-CVI TB: {cviSummary.avgICvi.toFixed(2)}
                          </span>
                        )}
                        {(cviSummary.manualAcceptedCount ?? 0) > 0 && (
                          <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[11px] font-semibold text-teal-900">
                            Quản lý duyệt đạt: {cviSummary.manualAcceptedCount} câu
                          </span>
                        )}
                        {cviSummary.totalQuestions < EXPECTED_WEEKLY_SURVEY_QUESTION_COUNT && (
                          <span className="rounded-full bg-amber-200 px-2 py-0.5 text-[11px] font-bold text-amber-950">
                            Thiếu {EXPECTED_WEEKLY_SURVEY_QUESTION_COUNT - cviSummary.totalQuestions}/{EXPECTED_WEEKLY_SURVEY_QUESTION_COUNT} câu — cần cấp bù
                          </span>
                        )}
                        {cviSummary.borrowedCount > 0 && (
                          <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-semibold text-indigo-800">
                            Vay mượn {cviSummary.borrowedCount} câu từ vị trí liên quan
                          </span>
                        )}
                        {(cviSummary.manualReviewCount ?? 0) > 0 && (
                          <span className="rounded-full bg-rose-200 px-2 py-0.5 text-[11px] font-bold text-rose-950">
                            Cần quyết định thủ công: {cviSummary.manualReviewCount} câu (3 lần không qua CVI)
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={regeneratingStaffId === activeStaff.staffId || pregenerating}
                        title="Chạy lại các câu chưa đạt CVI và tạo câu khảo sát mới bù đủ 25 câu (giữ nguyên câu đạt & câu đã duyệt)"
                        onClick={() =>
                          handleRegenerateStaffSurvey(
                            activeStaff.staffId,
                            activeStaff.staffName,
                            true,
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl border border-current/20 bg-white/90 px-2.5 py-1 text-[11px] font-bold hover:bg-white disabled:opacity-50"
                      >
                        {regeneratingStaffId === activeStaff.staffId ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Scale className="h-3 w-3" />
                        )}
                        Chấm lại CVI / Cấp bù
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                      <span className="rounded-full bg-teal-50 px-2.5 py-1 font-semibold text-teal-800">
                        Nguồn: {activeStaff.currentSurvey.generatedBy}
                      </span>
                      <span className="rounded-full bg-amber-50 px-2.5 py-1 font-semibold text-amber-800">
                        Trọng tâm thúc đẩy:{" "}
                        {activeStaff.currentSurvey.focusDomains
                          .map((d) => COMPETENCY_DOMAINS[d].shortLabel)
                          .join(", ")}
                      </span>
                      {rtBlockedCount > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 border border-rose-300 px-2.5 py-1 font-bold text-rose-900">
                          <AlertTriangle className="h-3.5 w-3.5 text-rose-600" />
                          {rtBlockedCount} câu bị #6 chặn CVI (thiên kiến nghiêm trọng)
                        </span>
                      )}
                      {rtAdvisoryCount > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 border border-orange-300 px-2.5 py-1 font-bold text-orange-900">
                          <AlertTriangle className="h-3.5 w-3.5 text-orange-600" />
                          {rtAdvisoryCount} câu có lưu ý nhẹ #6 (không chặn phát hành)
                        </span>
                      )}
                    </div>
                  </div>
                );
              })()}

              <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1">
                {activeStaff.currentSurvey.questions.map((q) => {
                  const noteKey = `${activeStaff.currentSurvey!.id}-${q.index}`;
                  const regenKey = `${noteKey}-regenerate_question`;
                  const currentNote = questionNotes[noteKey] ?? "";
                  const isBusy = busyQuestionKey === regenKey;
                  const hasRedTeamFlag = Boolean(q.redTeamFlag && q.redTeamFlag.trim());
                  const cvi = q.cviAudit;
                  const isCviPassed = isQuestionCviPassed(q);
                  const rtSeverity = resolveQuestionRedTeamSeverity(q);
                  const rtResolution = cvi?.redTeamResolution;
                  const isSurveyEditable =
                    activeStaff.currentSurvey!.status !== "in_progress" &&
                    activeStaff.currentSurvey!.status !== "completed";
                  const isRtBlockingActive =
                    rtSeverity === "blocking" &&
                    cvi?.manualDecision !== "accepted" &&
                    rtResolution !== "rewritten_cleared";
                  const isRtAdvisoryOpen =
                    rtSeverity === "advisory" &&
                    rtResolution !== "acknowledged" &&
                    rtResolution !== "rewritten_cleared";
                  const isRtAcknowledged = rtResolution === "acknowledged";
                  const isRtCleared = rtResolution === "rewritten_cleared";
                  const rtRewriteKey = `${noteKey}-rewrite_red_team_question`;
                  const rtAckKey = `${noteKey}-acknowledge_red_team_flag`;
                  const isCviExpanded = Boolean(expandedCviQuestions[q.id]);
                  return (
                    <div
                      key={q.id}
                      className={`rounded-2xl border p-4 space-y-2.5 ${
                        (cvi && !isCviPassed) || isRtBlockingActive
                          ? "border-rose-300 bg-rose-50/30"
                          : isRtAdvisoryOpen
                            ? "border-orange-300 bg-orange-50/40"
                            : "border-slate-200/80 bg-white/90"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className="font-mono font-bold text-teal-700">
                            #{q.index + 1}
                          </span>
                          <span className="rounded-full bg-teal-50 px-2 py-0.5 font-semibold text-teal-700">
                            {q.domainCode} • {COMPETENCY_DOMAINS[q.domainCode].shortLabel}
                          </span>
                          {cvi ? (
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono font-bold ${
                                isCviPassed
                                  ? "bg-emerald-100 text-emerald-900"
                                  : cvi.status === "pending_review"
                                    ? "bg-slate-200 text-slate-700"
                                    : "bg-rose-100 text-rose-900"
                              }`}
                            >
                              {cvi.manualDecision === "accepted"
                                ? `CVI Đạt (Đã duyệt) • gốc ${cvi.iCvi.toFixed(2)}`
                                : cvi.status === "pending_review"
                                  ? `Chờ chấm CVI (${cvi.totalResponded}/6 CG)`
                                  : `I-CVI ${cvi.iCvi.toFixed(2)} • ${cvi.approvedExperts}/${cvi.totalResponded} CG ${isCviPassed ? "Đạt" : "Chưa đạt"}`}
                            </span>
                          ) : (
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-600">
                              Chưa có điểm CVI 6 CG
                            </span>
                          )}
                          {cvi?.borrowedFromPositionName && (
                            <span className="rounded-full bg-indigo-50 border border-indigo-200 px-2 py-0.5 font-semibold text-indigo-800">
                              Vay mượn: {cvi.borrowedFromPositionName}
                            </span>
                          )}
                          {cvi && (cvi.rewriteCount ?? 0) > 0 && (
                            <span className="rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 font-semibold text-amber-900">
                              Tự viết lại {cvi.rewriteCount} lần (giữ tình huống)
                            </span>
                          )}
                          {cvi?.manualReviewRequired && cvi.manualDecision !== "accepted" && (
                            <span className="rounded-full bg-rose-200 border border-rose-400 px-2 py-0.5 font-bold text-rose-950">
                              Chờ quyết định thủ công (3/3 lần không qua CVI)
                            </span>
                          )}
                          {cvi?.manualDecision === "accepted" && (
                            <span className="rounded-full bg-teal-100 border border-teal-300 px-2 py-0.5 font-bold text-teal-900">
                              Quản lý duyệt (tính CVI đạt)
                            </span>
                          )}
                          {q.questionKind === "career_orientation" && (
                            <span className="rounded-full bg-indigo-100 px-2 py-0.5 font-semibold text-indigo-800">
                              Định hướng nghề nghiệp • Tuần chẵn (Không tính Radar)
                            </span>
                          )}
                          {q.questionKind === "hospital_readiness" && (
                            <span className="rounded-full bg-indigo-100 px-2 py-0.5 font-semibold text-indigo-800">
                              Sẵn sàng mở rộng • Tuần lẻ (Không tính Radar)
                            </span>
                          )}
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600">
                            {q.positionName}
                          </span>
                          {isRtBlockingActive && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 border border-rose-300 px-2 py-0.5 font-bold text-rose-900">
                              <AlertTriangle className="h-3 w-3 text-rose-600" />
                              Bị #6 chặn CVI (Nghiêm trọng)
                            </span>
                          )}
                          {!isRtBlockingActive && isRtAdvisoryOpen && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 border border-orange-300 px-2 py-0.5 font-bold text-orange-900">
                              <AlertTriangle className="h-3 w-3 text-orange-600" />
                              {isCviPassed ? "Đạt (có lưu ý #6)" : "Lưu ý nhẹ #6"}
                            </span>
                          )}
                          {isRtCleared && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-teal-100 border border-teal-300 px-2 py-0.5 font-semibold text-teal-900">
                              Đã gỡ thiên kiến #6
                            </span>
                          )}
                          {!isRtBlockingActive && !isRtAdvisoryOpen && isRtAcknowledged && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 border border-slate-300 px-2 py-0.5 font-semibold text-slate-700">
                              Đã ghi nhận lưu ý #6
                            </span>
                          )}
                        </div>
                        {cvi && cvi.expertScores.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedCviQuestions((prev) => ({
                                ...prev,
                                [q.id]: !prev[q.id],
                              }))
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            <Scale className="h-3 w-3 text-teal-600" />
                            {isCviExpanded
                              ? "Ẩn điểm 6 chuyên gia"
                              : `Xem điểm 6 chuyên gia (${cvi.expertScores.length}/6)`}
                          </button>
                        )}
                      </div>

                      {isCviExpanded && cvi && cvi.expertScores.length > 0 && (
                        <div className="rounded-xl border border-slate-200 bg-slate-50/90 p-3 space-y-2 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="font-semibold text-slate-800">
                              Kết quả chấm mù hoàn toàn đề án của Hội đồng 6 Chuyên gia Độc lập:
                            </div>
                            {cvi.expertScores.some((es) => (es.evidence || "").trim().length < 40) && (
                              <span className="rounded-full bg-amber-100 border border-amber-200 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
                                Bản ghi cũ bị rút gọn — bấm Chấm lại CVI để lấy nhận xét đầy đủ
                              </span>
                            )}
                          </div>
                          {cvi.rewrittenFromNotes && (
                            <div className="rounded-lg border border-amber-200 bg-amber-50/90 px-3 py-2 text-amber-950 whitespace-pre-wrap leading-relaxed">
                              <span className="font-semibold">
                                Đã tự động tinh chỉnh câu chữ ({cvi.rewriteCount ?? 1} lần, giữ nguyên tình huống) theo góp ý chuyên gia:{" "}
                              </span>
                              <span>{formatRedTeamFlagVietnamese(cvi.rewrittenFromNotes)}</span>
                            </div>
                          )}
                          <div className="grid grid-cols-1 gap-1.5">
                            {cvi.expertScores.map((es) => {
                              const displayName = resolveExpertDisplayName(es.expertId, es.expertName);
                              const displayRole = resolveExpertDisplayRole(es.expertId);
                              return (
                                <div
                                  key={es.expertId}
                                  className="flex flex-wrap items-start justify-between gap-2 rounded-lg bg-white px-3 py-2 border border-slate-100"
                                >
                                  <div className="min-w-0 flex-1 space-y-1">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span className="font-semibold text-slate-900">
                                        {displayName}
                                      </span>
                                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                                        {es.isCore ? "Lõi" : "Liên ngành"} • {es.modelUsed}
                                      </span>
                                    </div>
                                    {displayRole && (
                                      <div className="text-[11px] text-slate-500">
                                        {displayRole}
                                      </div>
                                    )}
                                    {es.evidence && (
                                      <p className="text-slate-700 whitespace-pre-wrap leading-relaxed">
                                        {formatRedTeamFlagVietnamese(es.evidence)}
                                      </p>
                                    )}
                                  </div>
                                  <span
                                    className={`shrink-0 rounded-full px-2.5 py-0.5 font-mono font-bold text-[11px] ${
                                      es.score >= 3
                                        ? "bg-emerald-100 text-emerald-800"
                                        : "bg-rose-100 text-rose-800"
                                    }`}
                                  >
                                    {es.score}/4
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {isRtBlockingActive && (
                        <div className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2.5 text-xs text-rose-950 space-y-2">
                          <div className="flex items-start gap-2">
                            <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                            <div className="min-w-0 flex-1">
                              <span className="font-bold">
                                Chặn CVI — Thiên kiến nghiêm trọng từ Chuyên gia #6 (Red-Team):{" "}
                              </span>
                              <span>
                                {formatRedTeamFlagVietnamese(q.redTeamFlag) ||
                                  "Chuyên gia #6 chấm <= 2/4 do nghi ngại lộ manh mối hoặc thiên kiến đo lường."}
                              </span>
                            </div>
                          </div>
                          {isSurveyEditable && (
                            <div className="flex flex-wrap items-center gap-1.5 pl-6">
                              <button
                                type="button"
                                disabled={Boolean(busyQuestionKey)}
                                onClick={() =>
                                  handleRedTeamAction(
                                    activeStaff.currentSurvey!.id,
                                    q.index,
                                    "rewrite_red_team_question",
                                  )
                                }
                                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-rose-700 disabled:opacity-50"
                              >
                                {busyQuestionKey === rtRewriteKey ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <Sparkles className="h-3 w-3" />
                                )}
                                Tinh chỉnh gỡ thiên kiến (#6)
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      {!isRtBlockingActive && isRtAdvisoryOpen && (
                        <div className="rounded-xl border border-orange-300 bg-orange-50 px-3 py-2.5 text-xs text-orange-950 space-y-2">
                          <div className="flex items-start gap-2">
                            <AlertTriangle className="h-4 w-4 text-orange-600 shrink-0 mt-0.5" />
                            <div className="min-w-0 flex-1">
                              <span className="font-bold">
                                Lưu ý nhẹ từ Chuyên gia #6 (Red-Team — không chặn phát hành):{" "}
                              </span>
                              <span>{formatRedTeamFlagVietnamese(q.redTeamFlag)}</span>
                            </div>
                          </div>
                          {isSurveyEditable && (
                            <div className="flex flex-wrap items-center gap-1.5 pl-6">
                              <button
                                type="button"
                                disabled={Boolean(busyQuestionKey)}
                                onClick={() =>
                                  handleRedTeamAction(
                                    activeStaff.currentSurvey!.id,
                                    q.index,
                                    "rewrite_red_team_question",
                                  )
                                }
                                className="inline-flex items-center gap-1.5 rounded-lg bg-orange-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-orange-700 disabled:opacity-50"
                              >
                                {busyQuestionKey === rtRewriteKey ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <Sparkles className="h-3 w-3" />
                                )}
                                Tinh chỉnh theo #6
                              </button>
                              <button
                                type="button"
                                disabled={Boolean(busyQuestionKey)}
                                onClick={() =>
                                  handleRedTeamAction(
                                    activeStaff.currentSurvey!.id,
                                    q.index,
                                    "acknowledge_red_team_flag",
                                  )
                                }
                                className="inline-flex items-center gap-1.5 rounded-lg border border-orange-300 bg-white px-2.5 py-1 text-[11px] font-bold text-orange-900 hover:bg-orange-100/70 disabled:opacity-50"
                              >
                                {busyQuestionKey === rtAckKey ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <CheckCircle2 className="h-3 w-3 text-teal-600" />
                                )}
                                Chấp nhận giữ nguyên
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      {!isRtBlockingActive && !isRtAdvisoryOpen && isRtAcknowledged && hasRedTeamFlag && (
                        <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-700 flex items-start gap-2">
                          <CheckCircle2 className="h-3.5 w-3.5 text-teal-600 shrink-0 mt-0.5" />
                          <div>
                            <span className="font-semibold text-slate-800">
                              Đã ghi nhận phản biện #6 (Chấp nhận giữ nguyên):{" "}
                            </span>
                            <span>{formatRedTeamFlagVietnamese(q.redTeamFlag)}</span>
                            {cvi?.redTeamResolutionNote && (
                              <span className="text-slate-500"> — {cvi.redTeamResolutionNote}</span>
                            )}
                          </div>
                        </div>
                      )}

                      {isRtCleared && (
                        <div className="rounded-xl border border-teal-200 bg-teal-50/70 px-3 py-2 text-[11px] text-teal-900 flex items-start gap-2">
                          <CheckCircle2 className="h-3.5 w-3.5 text-teal-600 shrink-0 mt-0.5" />
                          <span>
                            Đã tinh chỉnh câu chữ theo phản biện Chuyên gia #6 và chấm mù lại — sạch cảnh báo thiên kiến.
                          </span>
                        </div>
                      )}

                      <p className="text-sm text-slate-800 leading-relaxed">{q.scenario}</p>
                      {q.practicalLessonNote && (
                        <div className="rounded-xl border border-teal-200 bg-teal-50/80 px-2.5 py-1.5 text-[11px] text-teal-900">
                          <span className="font-bold">
                            🎯 Điều chỉnh từ Kinh nghiệm Thực tiễn Chuyên gia (ẩn với Điều dưỡng):
                          </span>{" "}
                          <span>{q.practicalLessonNote}</span>
                        </div>
                      )}
                      <p className="text-[11px] text-slate-500">Nguồn: {q.sourceRef}</p>

                      <div className="grid grid-cols-1 gap-1 pt-1">
                        {[...q.options]
                          .sort((a, b) => a.bennerLevel - b.bennerLevel)
                          .map((opt) => (
                            <div
                              key={opt.id}
                              className="rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700"
                            >
                              <span className="mr-1.5 font-mono font-bold text-teal-700">
                                {q.questionKind === "career_orientation" && opt.careerTrack
                                  ? `[${CAREER_TRACK_META[opt.careerTrack].shortLabel}]`
                                  : q.questionKind === "hospital_readiness"
                                    ? `[Mức ${opt.readinessLevel || opt.bennerLevel}/5]`
                                    : `[B${opt.bennerLevel}]`}
                              </span>
                              {opt.text}
                            </div>
                          ))}
                      </div>

                      {/* Quyết định thủ công khi câu chưa đạt CVI hoặc bị #6 chặn nghiêm trọng */}
                      {cvi &&
                        ((!cvi.passed && cvi.status === "failed") || isRtBlockingActive) &&
                        cvi.manualDecision !== "accepted" &&
                        isSurveyEditable && (
                          <div className="rounded-xl border border-rose-200 bg-rose-50/80 px-3 py-2.5 space-y-2 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="font-semibold text-rose-950">
                                {cvi.manualReviewRequired
                                  ? "Câu cũ chưa đạt sau 3 lần viết lại (bấm Chấm lại CVI để tự động loại bỏ & cấp bù câu mới, hoặc chọn thao tác tay):"
                                  : "Câu hỏi chưa đạt I-CVI — Bấm Chấm lại CVI để tự sửa tối đa 3 vòng / cấp bù, hoặc can thiệp tay:"}
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={Boolean(busyQuestionKey)}
                                  onClick={() =>
                                    handleManualCviDecision(
                                      activeStaff.currentSurvey!.id,
                                      q.index,
                                      "accept",
                                    )
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                                >
                                  Duyệt (tính CVI đạt)
                                </button>
                                <button
                                  type="button"
                                  disabled={Boolean(busyQuestionKey)}
                                  onClick={() =>
                                    handleManualCviDecision(
                                      activeStaff.currentSurvey!.id,
                                      q.index,
                                      "reject",
                                    )
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-rose-700 disabled:opacity-50"
                                >
                                  Loại bỏ (sẽ cấp bù)
                                </button>
                              </div>
                            </div>
                            {cvi.rewrittenFromNotes && (
                              <p className="text-[11px] text-rose-900">
                                <span className="font-semibold">Góp ý chưa đạt từ chuyên gia: </span>
                                {cvi.rewrittenFromNotes}
                              </p>
                            )}
                          </div>
                        )}

                      {/* Ô ghi chú điều chỉnh & nút sinh lại theo ghi chú */}
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-slate-100">
                        <input
                          type="text"
                          value={currentNote}
                          disabled={isBusy}
                          onChange={(e) =>
                            setQuestionNotes((prev) => ({
                              ...prev,
                              [noteKey]: e.target.value,
                            }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && !isBusy) {
                              e.preventDefault();
                              handleRegenerateQuestion(activeStaff.currentSurvey!.id, q.index);
                            }
                          }}
                          placeholder="Ghi chú để AI điều chỉnh (VD: Phòng KHNV không tư vấn thuốc, đổi sang tình huống điều phối...)"
                          className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-teal-500 focus:outline-none disabled:opacity-60"
                        />
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleRegenerateQuestion(activeStaff.currentSurvey!.id, q.index)
                          }
                          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
                        >
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <RefreshCw className="h-3.5 w-3.5" />
                          )}
                          {currentNote.trim() ? "Sinh lại theo ghi chú" : "Sinh lại câu này"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <p className="py-6 text-center text-sm text-slate-500">
              Nhân sự này chưa có bộ câu hỏi cho tuần {windowStatus.weekKey}. Bấm nút &ldquo;Sinh sẵn
              bộ câu hỏi tuần này&rdquo; ở trên để tạo ngay.
            </p>
          )}
        </div>
      )}

      {/* CHẾ ĐỘ 4: 2 BẢNG ĐÁNH GIÁ TUẦN (CHỦ DỰ ÁN + XEM TRƯỚC TẬP THỂ + TỔ THẨM ĐỊNH 6 CHUYÊN GIA) */}
      {viewMode === "weekly_reports" && <WeeklyOwnerReportView initialWeekKey={activeWeekKey} />}

      {/* CHẾ ĐỘ 4B: LỘ TRÌNH CHIẾN LƯỢC NHÂN SỰ THEO THÁNG (CHU KỲ 4 ĐỢT KHẢO SÁT) */}
      {viewMode === "monthly_roadmap" && (
        <MonthlyStrategyRoadmapPanel initialWeekKey={activeWeekKey} />
      )}

      {/* CHẾ ĐỘ 5: HỒ SƠ MINH CHỨNG HỘI ĐỒNG 6 CHUYÊN GIA ĐỘC LẬP NGOẠI VIỆN */}
      {viewMode === "expert_governance" && (
        <ExpertGovernanceReportPanel initialWeekKey={activeWeekKey} />
      )}

      {/* CHẾ ĐỘ 6: NHẬT KÝ ĐỀ ÁN PHÁT TRIỂN ĐỘI NGŨ ĐIỀU DƯỠNG THEO TUẦN (100% ẨN DANH, PHI KỸ THUẬT) */}
      {viewMode === "project_journal" && <ProjectJournalPanel initialWeekKey={activeWeekKey} />}
    </div>
  );
}
