export type Role = "admin" | "coordinator" | "viewer";

export type ShiftType = "morning" | "afternoon";

export type LeaveShift = ShiftType | "full-day";

export type LeaveReason = "phep" | "om" | "dihoc" | "khac";

export type LeaveStatus = "pending" | "approved" | "rejected" | "cancel_pending";

export type AssignmentSource = "template" | "manual";

export type AssignmentStatus =
  | "draft"
  | "published"
  | "adjusted"
  | "needs-review";

export interface StaffMember {
  id: string;
  name: string;
  code: string;
  email: string;
  role: Role;
  positionIds: string[];
  active: boolean;
  prefersOvertime: boolean;
  notes?: string;
}

export interface Position {
  id: string;
  name: string;
  area: string;
  description?: string;
  quota?: number;
  staffOrder?: string[];
}

export interface ScheduleRule {
  id: string;
  dayOfWeek: number;
  shift: ShiftType;
  active: boolean;
  label?: string;
}

export interface PositionRule {
  id: string;
  positionId: string;
  dayOfWeek: number;
  shift: ShiftType;
  active: boolean;
}

export interface TemplateAssignment {
  id: string;
  dayOfWeek: number;
  shift: ShiftType;
  positionId: string;
  staffId: string;
  slotIndex?: number;
  note?: string;
}

export interface WeeklyAssignment {
  id: string;
  weekStart: string;
  date: string;
  shift: ShiftType;
  positionId: string;
  staffId: string;
  slotIndex?: number;
  source: AssignmentSource;
  status: AssignmentStatus;
  note?: string;
}

export interface LeaveRecord {
  id: string;
  staffId: string;
  date: string;
  shift: LeaveShift;
  reason: LeaveReason;
  note?: string;
  status?: LeaveStatus;
  approveToken?: string;
  createdAt?: string;
}

export interface Holiday {
  id: string;
  date: string;
  name: string;
  note?: string;
}

export type SubscriberChannel = "magazine" | "cme" | "competency";

export interface ExternalSubscriber {
  id: string;
  name: string;
  email: string;
  unit: string;
  title?: string;
  channels: SubscriberChannel[];
  active: boolean;
  notes?: string;
}

export interface AccessControlEntry {
  id: string;
  email: string;
  role: Role;
  displayName?: string;
}

export interface LeaveCancellation {
  id: string;
  leaveRequestId?: string;
  staffId: string;
  date: string;
  shift: LeaveShift;
  cancelledAt: string;
}

export interface AppData {
  staff: StaffMember[];
  positions: Position[];
  scheduleRules: ScheduleRule[];
  templateSchedule: TemplateAssignment[];
  weeklySchedule: WeeklyAssignment[];
  leaveRequests: LeaveRecord[];
  positionRules: PositionRule[];
  accessControl: AccessControlEntry[];
  leaveCancellations: LeaveCancellation[];
  holidays: Holiday[];
  externalSubscribers?: ExternalSubscriber[];
}

export interface SessionUser {
  name: string;
  email: string;
  role: Role;
  image?: string | null;
  demo: boolean;
}

export interface WorkloadSummary {
  staffId: string;
  workDays: number;
  shifts: number;
  morningShifts: number;
  afternoonShifts: number;
  overtimeShifts: number;
  positionsCovered: number;
}

export interface LeaveSummary {
  staffId: string;
  days: number;
  phep: number;
  om: number;
  dihoc: number;
  khac: number;
}

export interface RotationSummary {
  staffId: string;
  positionId: string;
  firstDate: string;
  lastDate: string;
  shifts: number;
}

/**
 * [QWEN3] Thống kê tích lũy kinh nghiệm, chuyên môn theo vị trí (1 ca = 4 giờ làm)
 */
export interface StaffPositionExperience {
  shifts: number;
  hours: number; // shifts * 4
}

export interface StaffExperienceSummary {
  staffId: string;
  staffName: string;
  staffCode: string;
  totalShifts: number;
  totalHours: number;
  positions: Record<string, StaffPositionExperience>;
  topPosition?: { id: string; name: string; hours: number };
}

/**
 * [QWEN3] Hệ thống Khảo sát Phát triển Năng lực Điều dưỡng Ngoại trú (Khung 5 bậc Benner & Radar 6 trục)
 */
export type CompetencyDomainCode = "C1" | "C2" | "C3" | "P1" | "P2" | "P3";

export type BennerLevel = 1 | 2 | 3 | 4 | 5;

export type CompetencyTier = 1 | 2 | 3 | 4;

export type PositionScope = "primary" | "adjacent" | "support";

export type CompetencySurveyStatus =
  | "ready"
  | "pending_cvi"
  | "in_progress"
  | "completed"
  | "flagged";

export type CareerTrackCode =
  | "clinical_specialist"
  | "management_coord"
  | "education_quality"
  | "cross_functional"
  | "stable_outpatient";

export type StrategicQuestionKind = "career_orientation" | "hospital_readiness";

export type CompetencyQuestionKind = "competency" | StrategicQuestionKind;

export interface CompetencyOption {
  id: string;
  text: string;
  bennerLevel: BennerLevel;
  careerTrack?: CareerTrackCode;
  readinessLevel?: BennerLevel;
}

export interface PublicCompetencyOption {
  id: string;
  text: string;
}

export interface QuestionExpertCviScore {
  expertId: string;
  expertName: string;
  isCore: boolean;
  modelUsed: IndependentExpertModel;
  score: 1 | 2 | 3 | 4;
  evidence: string;
}

export type RedTeamQuestionSeverity = "none" | "advisory" | "blocking";
export type RedTeamResolution = "open" | "acknowledged" | "rewritten_cleared";

export interface QuestionCviAudit {
  /** Điểm I-CVI (0..1, làm tròn 2 chữ số, VD 0.83 = 5/6, 1.00 = 6/6) */
  iCvi: number;
  /** Đạt chuẩn khi iCvi >= 0.83 && coreAllApproved && totalResponded >= 5 && !redTeamBlocked */
  passed: boolean;
  approvedExperts: number;
  totalResponded: number;
  coreAllApproved: boolean;
  status: "passed" | "failed" | "pending_review";
  /** Phân tầng cảnh báo từ Chuyên gia #6 (Red-Team): none | advisory (lưu ý nhẹ) | blocking (nghiêm trọng, chặn CVI) */
  redTeamSeverity?: RedTeamQuestionSeverity;
  /** True khi Chuyên gia #6 chấm <= 2 hoặc đánh severity = "blocking" -> chặn đạt chuẩn CVI */
  redTeamBlocked?: boolean;
  /** Trạng thái xử lý cảnh báo #6 của Quản lý / hệ thống tự viết lại */
  redTeamResolution?: RedTeamResolution;
  redTeamResolvedAt?: string;
  redTeamResolutionNote?: string;
  /** Nếu câu hỏi được vay mượn từ vị trí liên quan để đủ số lượng đạt CVI */
  borrowedFromGroup?: string;
  borrowedFromPositionName?: string;
  /** Số lần hệ thống tự động viết lại (giữ nguyên tình huống) từ ghi chú 6 chuyên gia (tối đa 3) */
  rewriteCount?: number;
  /** Tóm tắt ngắn các góp ý chuyên gia đã dùng để tinh chỉnh câu chữ */
  rewrittenFromNotes?: string;
  /** True khi đã viết lại đủ 3 lần + chấm CVI độc lập lại nhưng vẫn chưa đạt -> chờ Quản lý quyết định thủ công */
  manualReviewRequired?: boolean;
  /** Quyết định thủ công của Quản lý đối với câu sau 3 lần không qua CVI */
  manualDecision?: "pending" | "accepted" | "rejected";
  manualDecidedAt?: string;
  manualDecisionNote?: string;
  expertScores: QuestionExpertCviScore[];
  auditedAt: string;
}

export interface SurveyCviSummary {
  totalQuestions: number;
  passedCount: number;
  failedCount: number;
  pendingCount: number;
  borrowedCount: number;
  /** Số câu đã được tự động viết lại từ ghi chú 6 chuyên gia */
  rewrittenCount?: number;
  /** Số câu đã qua 3 lần viết lại không đạt CVI, đang chờ Quản lý quyết định thủ công (Chấp nhận / Loại bỏ) */
  manualReviewCount?: number;
  /** Số câu đã được Quản lý chấp nhận thủ công */
  manualAcceptedCount?: number;
  /** Số câu bị Chuyên gia #6 chặn CVI (thiên kiến nghiêm trọng chưa xử lý/duyệt) */
  redTeamBlockedCount?: number;
  /** Số câu Đạt CVI nhưng có lưu ý nhẹ từ Chuyên gia #6 chưa bấm xử lý */
  redTeamAdvisoryCount?: number;
  /** Tỉ lệ câu đạt I-CVI >= 0.83 (0..1, VD 0.92 = 92%) */
  passRate: number;
  avgICvi: number | null;
  /** Đạt ngưỡng áp chính thức (> 80% số câu đạt I-CVI >= 0.83) */
  meetsOfficialThreshold: boolean;
}

export interface CompetencyQuestion {
  id: string;
  index: number;
  domainCode: CompetencyDomainCode;
  positionScope: PositionScope;
  positionName: string;
  scenario: string;
  prompt: string;
  sourceRef: string;
  options: CompetencyOption[];
  questionKind?: CompetencyQuestionKind;
  strategicTopic?: string;
  flagged?: boolean;
  flagReason?: string;
  redTeamFlag?: string;
  cviAudit?: QuestionCviAudit;
  /** [QWEN3] Tầng năng lực mục tiêu của câu hỏi (1: Nền tảng, 2: Vững tay nghề, 3: Thành thạo, 4: Chuyên gia/Cố vấn) */
  targetTier?: CompetencyTier;
  /** [QWEN3] Nhãn truy vết nội bộ các kinh nghiệm thực tiễn chuyên gia đã định hướng sinh câu hỏi (ẩn tuyệt đối phía Điều dưỡng) */
  practicalLessonIds?: string[];
  practicalLessonNote?: string;
}

export interface PublicCompetencyQuestion {
  id: string;
  index: number;
  domainCode: CompetencyDomainCode;
  positionScope: PositionScope;
  positionName: string;
  scenario: string;
  prompt: string;
  sourceRef: string;
  options: PublicCompetencyOption[];
}

export interface CompetencySurvey {
  id: string;
  weekKey: string;
  staffId: string;
  staffName: string;
  primaryPositionId: string;
  primaryPositionName: string;
  adjacentPositionIds: string[];
  accumulatedHours: Record<string, number>;
  focusDomains: CompetencyDomainCode[];
  questions: CompetencyQuestion[];
  status: CompetencySurveyStatus;
  generatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface CompetencyResponse {
  id: string;
  surveyId: string;
  weekKey: string;
  staffId: string;
  questionIndex: number;
  domainCode: CompetencyDomainCode;
  positionScope: PositionScope;
  selectedOptionId: string;
  bennerLevel: BennerLevel;
  sourceRef: string;
  answeredAt: string;
}

export type CompetencyRadarScores = Record<CompetencyDomainCode, number>;

export interface CompetencySummary {
  id: string;
  weekKey: string;
  staffId: string;
  staffName?: string;
  radar: CompetencyRadarScores;
  prevRadar: CompetencyRadarScores | null;
  weakDomains: CompetencyDomainCode[];
  aiNarrativeNurse: string;
  aiInsightManager: string;
  completedAt: string;
}

export interface StaffStrategicProfile {
  dominantCareerTrack: CareerTrackCode | null;
  dominantCareerLabel: string;
  careerTrackCounts: Record<CareerTrackCode, number>;
  careerSamples: number;
  avgReadinessScore: number | null;
  latestReadinessScore: BennerLevel | null;
  readinessTier: "high" | "medium" | "cautious" | "none";
  readinessSamples: number;
}

export interface TeamStrategicOverview {
  currentWeekKind: StrategicQuestionKind;
  currentIsoWeek: number;
  careerRespondents: number;
  readinessRespondents: number;
  dominantTeamCareerTrack: CareerTrackCode | null;
  dominantTeamCareerLabel: string;
  careerDistribution: Record<CareerTrackCode, number>;
  avgTeamReadiness: number | null;
  highReadinessCount: number;
  mediumReadinessCount: number;
  cautiousReadinessCount: number;
}

export type ProjectConsentStatus = "invited" | "confirmed" | "withdrawn";
export type ProjectConsentChannel = "magazine" | "competency" | "roadmap";
export type ProjectConsentSource = "staff" | "external" | "manual";

export interface ProjectConsentRecord {
  id: string;
  email: string;
  unit: string;
  positionLabel: string;
  sourceType: ProjectConsentSource;
  token: string;
  status: ProjectConsentStatus;
  channels: ProjectConsentChannel[];
  invitedAt: string;
  confirmedAt: string;
  withdrawnAt: string;
  updatedAt: string;
}

/**
 * [QWEN3] Hệ thống 2 bảng đánh giá tự động sau mỗi tuần khảo sát năng lực:
 * - Bảng 1 (WeeklyOwnerEvaluationReport): Dành riêng cho Chủ dự án theo giai đoạn & từng đối tượng.
 * - Bảng 2 (WeeklyTeamEvaluationReport): Tổng quát cho Tập thể (ẩn tuyệt đối dữ liệu cá nhân).
 */
export interface WeeklyEvalPhaseSnapshot {
  projectWeekNumber: number;
  phaseFocus: string;
  endGoal: string;
  phaseUpdatedAt?: string;
}

export interface WeeklyEvalTimelinePoint {
  weekKey: string;
  weekLabel: string;
  projectWeekNumber: number;
  participatedCount: number;
  totalTargetStaff: number;
  participationRate: number;
  medianBennerLevel: number | null;
  avgRadar: CompetencyRadarScores | null;
  phaseFocusSnippet: string;
}

export type SkipReasonCode =
  | "never_encountered"
  | "wrong_position"
  | "unclear_question"
  | "later";

export type SkipPatternKind = "drop_off" | "selective";

export type SurveyConfidenceLevel = "high" | "medium" | "low";

export interface QuestionSkipMeta {
  questionIndex: number;
  reason: SkipReasonCode;
  skippedAt: string;
}

export interface ClassifiedSkippedQuestion {
  questionIndex: number;
  domainCode: CompetencyDomainCode;
  positionName: string;
  positionScope: PositionScope;
  scenario: string;
  pattern: SkipPatternKind;
  reason: SkipReasonCode | null;
}

export interface SurveySkipProfile {
  totalQuestions: number;
  answeredCount: number;
  skippedCount: number;
  completionRatio: number;
  confidenceLevel: SurveyConfidenceLevel;
  eligibleForTeamAverage: boolean;
  dropOffCount: number;
  selectiveSkipCount: number;
  missingDomains: CompetencyDomainCode[];
  skippedQuestions: ClassifiedSkippedQuestion[];
  reasonCounts: Record<SkipReasonCode, number>;
  skippedDomainsCount: Record<CompetencyDomainCode, number>;
}

export interface FlaggedSkippedQuestionAlert {
  scenarioKey: string;
  scenario: string;
  domainCode: CompetencyDomainCode;
  positionName: string;
  encounteredCount: number;
  selectiveSkipCount: number;
  selectiveSkipRate: number;
  mismatchFeedbackCount: number;
  reasonBreakdown: Record<SkipReasonCode, number>;
  triggerReasons: string[];
  sampleSurveyRefs: Array<{
    surveyId: string;
    staffId: string;
    weekKey: string;
    questionIndex: number;
  }>;
  excludedFromBank?: boolean;
}

export interface ExcludedBankScenarioItem {
  scenarioKey: string;
  scenario: string;
  excludedAt: string;
  excludedBy: string;
  reason?: string;
}

export interface WeeklyOwnerStaffProgressItem {
  staffId: string;
  staffName: string;
  isExternal: boolean;
  primaryPositionName: string;
  orientationTargets: string[];
  orientationMode: "explore" | "specialize";
  adaptabilityTargets?: string[];
  sustainabilityTargets?: string[];
  cskhFocus: boolean;
  bhytFocus?: boolean;
  statusThisWeek: "completed" | "in_progress" | "not_started";
  answeredCount: number;
  totalQuestions: number;
  confidenceLevel?: SurveyConfidenceLevel;
  eligibleForTeamAverage?: boolean;
  dropOffSkipCount?: number;
  selectiveSkipCount?: number;
  skipReasonSummary?: Partial<Record<SkipReasonCode, number>>;
  completedWeeksTotal: number;
  currentBennerLevel: number | null;
  prevBennerLevel: number | null;
  baselineBennerLevel: number | null;
  deltaFromPrev: number | null;
  deltaFromBaseline: number | null;
  radar: CompetencyRadarScores | null;
  weakDomains: CompetencyDomainCode[];
  consensusPercent: number | null;
  consensusStatus?: "reached" | "not_reached" | "pending" | null;
  expertRespondedCount?: number | null;
  expertSpread?: number | null;
  disagreementSummary?: string | null;
  disagreementPoints?: string[];
  needsDirectObservation: boolean;
  shortRecommendation: string;
}

export interface IndividualExpertOpinion {
  expertId: string;
  expertName: string;
  modelUsed?: IndependentExpertModel;
  observedEvidence?: string;
  identifiedRisk?: string;
  assessedBennerLevel: number;
  strength: string;
  gap: string;
  nextWeekAction: string;
  evaluatedAt?: string;
}

export interface DisagreementOutlierExpert {
  expertId: string;
  expertName: string;
  assessedBennerLevel: number;
  deviationFromMedian: number;
  reasonExcerpt: string;
}

export interface ExpertDisagreementSynthesis {
  summary: string;
  divergencePoints: string[];
  outlierExperts: DisagreementOutlierExpert[];
  ownerReviewChecklist: string[];
  generatedBy: "ai-local" | "deterministic";
  generatedAt: string;
}

export interface IndividualExpertPanelReport {
  id: string;
  surveyId: string;
  weekKey: string;
  staffId: string;
  staffName: string;
  primaryPositionName: string;
  answeredCount: number;
  totalQuestions: number;
  evaluationMode: "blind_6_independent_initial";
  status: "completed" | "pending_6_experts";
  consensusStatus: "reached" | "not_reached" | "pending";
  respondedCount: number;
  totalExperts: 6;
  missingExpertIds: string[];
  medianBenner: number | null;
  minBenner: number | null;
  maxBenner: number | null;
  spread: number | null;
  agreedCount: number | null;
  consensusPercent: number | null;
  needsDirectObservation: boolean;
  opinions: IndividualExpertOpinion[];
  disagreementSynthesis: ExpertDisagreementSynthesis | null;
  formattedManagerSummary: string;
  modelsUsed: ExpertModelsUsageCount;
  blindingVerified: boolean;
  evaluatedAt: string;
  evaluatedAtVn: string;
}

export interface WeeklyOwnerPositionGroupSummary {
  positionName: string;
  staffCount: number;
  participatedCount: number;
  avgBennerLevel: number | null;
  deltaFromPrev: number | null;
  strongestDomain: CompetencyDomainCode | null;
  focusDomain: CompetencyDomainCode | null;
}

export type ExpertModelsUsageCount = {
  qwen3: number;
  gemma4: number;
  shopaikey?: number;
  byModel?: Record<string, number>;
};

export type IndependentExpertModel =
  | "qwen3"
  | "gemma4"
  | "none"
  | "gemini-3.5-flash"
  | "claude-sonnet-4-6"
  | "gpt-4.1-mini"
  | "o3-mini"
  | "claude-haiku-5-5"
  | "gemini-3.1-flash-lite"
  | (string & {});

export type ExpertPanelStage =
  | "question_audit"
  | "individual_eval"
  | "orientation_consult"
  | "weekly_report_review";

export interface RedTeamAuditResult {
  expertId: string;
  expertName: string;
  modelUsed: IndependentExpertModel;
  biasFlags: string[];
  severity: "none" | "low" | "medium" | "high";
  groupthinkDetected: boolean;
  dissentSummary: string;
  counterArguments: string[];
}

export interface ExpertPanelActivityLogEntry {
  id: string;
  weekKey: string;
  stage: ExpertPanelStage;
  timestamp: string;
  timestampVn: string;
  subjectCode: string;
  status:
    | "approved"
    | "approved_with_notes"
    | "approved_with_dissent"
    | "needs_revision"
    | "pending_independent_review"
    | "completed";
  respondedExperts: number;
  totalExperts: number;
  phase1Responded: number;
  phase2Responded: number;
  modelsUsed: ExpertModelsUsageCount;
  blindingVerified: boolean;
  cviScore?: number | null;
  consensusPercent?: number | null;
  questionsEvaluated?: number;
  questionsApproved?: number;
  questionsRejected?: number;
  questionsRedTeamFlagged?: number;
  redTeamSeverity?: "none" | "low" | "medium" | "high";
  groupthinkDetected?: boolean;
  biasFlags?: string[];
  dissentExcerpt?: string;
}

export interface PeriodicExpertGovernanceReport {
  generatedAt: string;
  generatedAtVn: string;
  scope: "week" | "phase" | "all";
  fromWeekKey: string | null;
  toWeekKey: string | null;
  availableWeeks: string[];
  summary: {
    totalSessions: number;
    byStage: Record<ExpertPanelStage, number>;
    actualResponseRate: number;
    modelDistribution: {
      qwen3: number;
      gemma4: number;
      shopaikey?: number;
      qwen3Percent: number;
      gemma4Percent: number;
      shopaikeyPercent?: number;
      byModel?: Record<string, number>;
    };
    questionAuditStats: {
      totalEvaluated: number;
      totalApproved: number;
      totalRejected: number;
      totalRedTeamFlagged: number;
      rejectionRate: number;
    };
    consensusVsDissent: {
      cleanConsensusSessions: number;
      dissentOrFlaggedSessions: number;
      dissentRate: number;
      groupthinkDetectedCount: number;
    };
    pendingIndependentReviewCount: number;
    pendingIndependentReviewRate: number;
    blindingComplianceRate: number;
    blindingCertified: boolean;
  };
  panelRoster: Array<{
    expertId: string;
    expertName: string;
    role: string;
    isCore: boolean;
    phase: 1 | 2;
    preferredModel: IndependentExpertModel;
    shopaikeyModel?: string;
    temperature: number;
  }>;
  redTeamDissentLog: Array<{
    id: string;
    weekKey: string;
    stage: ExpertPanelStage;
    timestampVn: string;
    subjectCode: string;
    severity: "none" | "low" | "medium" | "high";
    groupthinkDetected: boolean;
    biasFlags: string[];
    dissentExcerpt: string;
  }>;
  recentSessions: ExpertPanelActivityLogEntry[];
}

export interface WeeklyReportExpertOpinion {
  expertId: string;
  expertName: string;
  role: string;
  isCore: boolean;
  score: 1 | 2 | 3 | 4;
  verdict: "approved" | "approved_with_notes" | "needs_revision";
  comment: string;
  suggestedEdit?: string;
  modelUsed?: IndependentExpertModel;
  phase?: 1 | 2;
  observedEvidence?: string;
  identifiedRisk?: string;
  biasFlags?: string[];
}

export interface WeeklyReportExpertPanelReview {
  reviewedAt: string;
  reviewedAtVn: string;
  reviewedBy:
    | "ai-local"
    | "ai-local-multi-model"
    | "pending-independent-review"
    | "rule-based";
  cviScore: number;
  approvedCount: number;
  totalExperts: number;
  coreApprovedCount: number;
  privacyAuditPassed: boolean;
  overallStatus:
    | "approved"
    | "approved_with_notes"
    | "approved_with_dissent"
    | "needs_revision"
    | "pending_independent_review";
  panelSummary: string;
  opinions: WeeklyReportExpertOpinion[];
  blindingVerified?: boolean;
  modelsUsed?: ExpertModelsUsageCount;
  redTeamAudit?: RedTeamAuditResult;
  dissentNotes?: string[];
}

export interface WeeklyDisagreementRemediationItem {
  id: string;
  topic: string;
  positionGroups: string[];
  domainCodes: CompetencyDomainCode[];
  affectedCasesCount: number;
  divergenceSummary: string;
  remediationDirective: string;
  expertSources: string[];
}

export interface WeeklyOwnerEvaluationReport {
  id: string;
  weekKey: string;
  weekLabel: string;
  generatedAt: string;
  generatedAtVn: string;
  generatedBy: "ai-local" | "rule-based";
  phaseSnapshot: WeeklyEvalPhaseSnapshot;
  kpiOverview: {
    totalTargetStaff: number;
    completedCount: number;
    inProgressCount: number;
    notStartedCount: number;
    participationRate: number;
    medianBennerLevel: number | null;
    prevMedianBennerLevel: number | null;
    baselineMedianBennerLevel: number | null;
    deltaFromPrev: number | null;
    deltaFromBaseline: number | null;
    avgRadar: CompetencyRadarScores | null;
    needsObservationCount: number;
  };
  timelineTrend: WeeklyEvalTimelinePoint[];
  staffProgress: WeeklyOwnerStaffProgressItem[];
  positionGroupSummary: WeeklyOwnerPositionGroupSummary[];
  anonymousFeedbacks: Array<{ text: string; createdAt: string }>;
  executiveNarrative: string;
  nextWeekPriorities: string[];
  projectWideDisagreementInsights?: WeeklyDisagreementRemediationItem[];
  expertReview?: WeeklyReportExpertPanelReview;
  expertGovernanceSummary?: PeriodicExpertGovernanceReport["summary"];
  flaggedSkippedQuestions?: FlaggedSkippedQuestionAlert[];
  skipOverview?: {
    totalSelectiveSkips: number;
    totalDropOffSkips: number;
    lowConfidenceStaffCount: number;
    excludedFromTeamAvgCount: number;
  };
  cohortBreakdown?: {
    internal: {
      totalTargetStaff: number;
      completedCount: number;
      inProgressCount: number;
      notStartedCount: number;
      participationRate: number;
      medianBennerLevel: number | null;
    };
    external: {
      totalTargetStaff: number;
      completedCount: number;
      inProgressCount: number;
      notStartedCount: number;
      participationRate: number;
      medianBennerLevel: number | null;
    };
  };
}

export interface WeeklyTeamDomainTrendItem {
  domainCode: CompetencyDomainCode;
  domainLabel: string;
  trendStatus: "growing" | "steady" | "focus";
  trendLabel: string;
  deltaDirection: "up" | "flat" | "focus";
  collectiveHighlight: string;
  practicalTip?: string;
}

export interface WeeklyTeamJourneyPoint {
  weekKey: string;
  weekLabel: string;
  projectWeekNumber: number;
  participationRate: number;
  participatedCount: number;
  totalTargetStaff: number;
  phaseFocusSnippet: string;
  highlightNote: string;
}

export interface WeeklyTeamEvaluationReport {
  id: string;
  weekKey: string;
  weekLabel: string;
  generatedAt: string;
  generatedAtVn: string;
  generatedBy: "ai-local" | "rule-based";
  projectWeekNumber: number;
  phaseContext?: {
    phaseFocus: string;
    endGoal: string;
  };
  participationHeadline: {
    participationRate: number;
    participatedCount: number;
    totalTargetStaff: number;
    trendText: string;
  };
  collectiveMetrics?: {
    completedCount: number;
    inProgressCount: number;
    totalAnsweredScenarios: number;
    coveredDomainsCount: number;
    totalDomains: number;
  };
  teamRadar?: CompetencyRadarScores | null;
  prevTeamRadar?: CompetencyRadarScores | null;
  missingDomains?: CompetencyDomainCode[];
  weeklyJourney?: WeeklyTeamJourneyPoint[];
  collectiveStrengths: string[];
  projectValueHighlights: string[];
  domainTrendSummary: WeeklyTeamDomainTrendItem[];
  upcomingSupportFocus: string[];
  anonymousListeningNote: string;
  teamNarrative: string;
  expertReviewBadge?: {
    approvedCount: number;
    totalExperts: number;
    cviScore: number;
    privacyAuditPassed: boolean;
    overallStatus:
      | "approved"
      | "approved_with_notes"
      | "approved_with_dissent"
      | "needs_revision"
      | "pending_independent_review";
    summaryNote: string;
  };
}

/**
 * [QWEN3] Bản ghi đăng ký nhận thông báo đẩy PWA Web Push trên thiết bị di động cá nhân.
 * Lưu dạng marker row trên tab `competency_surveys` (không thay đổi SHEET_HEADERS).
 */
export interface WebPushSubscriptionRecord {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  staffId: string;
  staffName: string;
  email: string;
  userAgent?: string;
  createdAt: string;
  updatedAt: string;
}

export interface WebPushNotificationPayload {
  title: string;
  body: string;
  url: string;
  tag?: string;
  icon?: string;
  badge?: string;
}

export interface SundayPushReminderResult {
  success: boolean;
  weekKey: string;
  dryRun: boolean;
  configured: boolean;
  totalSubscriptions: number;
  eligiblePendingStaffCount: number;
  targetedDeviceCount: number;
  sentCount: number;
  failedCount: number;
  prunedGoneCount: number;
  skippedCompletedCount: number;
  errors: string[];
  message: string;
}

export type PracticalLessonTier = "project" | "position_group" | "staff";
export type PracticalLessonStatus = "active" | "pinned" | "resolved" | "dismissed";
export type PracticalLessonSource =
  | "expert_individual"
  | "expert_disagreement"
  | "weekly_report_panel"
  | "owner_manual";

export interface PracticalLessonResolutionSuggestion {
  suggestedAt: string;
  weekKey: string;
  reason: string;
}

export interface PracticalLessonItem {
  id: string;
  tier: PracticalLessonTier;
  status: PracticalLessonStatus;
  source: PracticalLessonSource;
  /** Tuần phát hiện lần đầu (YYYY-MM-DD — Thứ Hai đầu tuần) */
  weekKey: string;
  /** Tuần gần nhất được chuyên gia củng cố / nhắc lại */
  lastReinforcedWeekKey: string;
  positionGroup?: string;
  positionName?: string;
  staffId?: string;
  staffName?: string;
  domainCodes: CompetencyDomainCode[];
  title: string;
  finding: string;
  questionAdjustmentDirective: string;
  evidenceCount: number;
  expertSources: string[];
  ownerEdited?: boolean;
  resolutionSuggestion?: PracticalLessonResolutionSuggestion | null;
  resolvedAt?: string | null;
  resolvedReason?: string | null;
  /** Danh sách tuần đã nạp bài học này vào sinh đề khảo sát (bằng chứng PDCA Do/Act) */
  appliedWeekKeys: string[];
  createdAt: string;
  updatedAt: string;
}

export interface PracticalLessonsSynthesisSummary {
  weekKey: string;
  synthesizedAt: string;
  synthesizedAtVn: string;
  generatedBy: "ai-local" | "deterministic";
  totalLessons: number;
  totalActive: number;
  projectCount: number;
  positionGroupCount: number;
  staffCount: number;
  newOrUpdatedCount: number;
  resolutionSuggestedCount: number;
}

export interface PracticalLessonsRegistry {
  items: PracticalLessonItem[];
  lastSynthesis: PracticalLessonsSynthesisSummary | null;
  updatedAt: string;
}

// ============================================================
// NHẬT KÝ ĐỀ ÁN PHÁT TRIỂN ĐỘI NGŨ ĐIỀU DƯỠNG THEO TUẦN (100% ẨN DANH, PHI KỸ THUẬT)
// ============================================================

export type ProjectJournalStatus = "draft" | "finalized";

export type ProjectJournalSource =
  | "auto_monday"
  | "manual_synthesis"
  | "historical_backfill"
  | "owner_edited";

export interface ProjectJournalActivityGroup {
  category: string;
  items: string[];
}

export interface ProjectJournalMetrics {
  consentConfirmedCount: number;
  consentTotalInvited: number;
  consentRatePercent: number | null;
  internalParticipated: number;
  internalCompleted: number;
  internalTotal: number;
  internalRatePercent: number;
  externalParticipated: number;
  externalCompleted: number;
  externalTotal: number;
  externalRatePercent: number;
  highConfidenceCount: number;
  mediumConfidenceCount: number;
  lowConfidenceCount: number;
  cviPassedQuestions: number;
  cviTotalQuestions: number;
  cviPassRatePercent: number | null;
  expertConsensusCount: number;
  expertEvaluatedCount: number;
  expertConsensusRatePercent: number | null;
  practicalLessonsNewCount: number;
  practicalLessonsActiveCount: number;
  practicalLessonsResolvedCount: number;
  magazineIssuesInWeek: string[];
}

export interface ProjectJournalPrivacyAudit {
  passed: boolean;
  violations: string[];
  auditedAt: string;
}

export interface WeeklyProjectJournal {
  id: string;
  /** Ngày Thứ Hai đầu tuần (YYYY-MM-DD) */
  weekKey: string;
  /** Số tuần ISO trong năm (VD: 49, 50) */
  weekNumber: number;
  /** Tuần thứ mấy kể từ khi khởi động Đề án (Tuần 1, Tuần 2...) */
  projectWeekNumber: number;
  /** Khoảng thời gian hiển thị chuẩn VN: dd/mm/yyyy – dd/mm/yyyy */
  dateRangeLabel: string;
  /** Giai đoạn Đề án theo lộ trình 2027–2030 */
  projectPhase: string;
  /** Tiêu đề khái quát trọng tâm của tuần */
  title: string;
  status: ProjectJournalStatus;
  /** Mục 1: Mục tiêu trọng tâm của tuần */
  objectives: string[];
  /** Mục 2: Các hoạt động Đề án đã triển khai trong tuần (phi kỹ thuật) */
  activities: ProjectJournalActivityGroup[];
  /** Mục 3a: Số liệu minh chứng định lượng 100% ẩn danh */
  metrics: ProjectJournalMetrics;
  /** Mục 3b: Các điểm nhấn kết quả nổi bật */
  quantitativeHighlights: string[];
  /** Mục 4: Khó khăn, vướng mắc thực tiễn & Điều chỉnh nghiệp vụ (PDCA) */
  challengesAndAdjustments: string[];
  /** Mục 5: Bài học kinh nghiệm & Kế hoạch trọng tâm tuần kế tiếp */
  lessonsAndNextWeekPlan: string[];
  /** Mục 6: Ghi nhận thực tế của Chủ dự án (sự kiện ngoài hệ thống, trao đổi trực tiếp...) */
  ownerFieldNotes: string;
  privacyAudit: ProjectJournalPrivacyAudit;
  createdAt: string;
  updatedAt: string;
  finalizedAt?: string | null;
  finalizedBy?: string | null;
  generatedBy: ProjectJournalSource;
}
