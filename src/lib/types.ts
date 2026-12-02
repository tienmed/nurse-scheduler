export type Role = "admin" | "coordinator" | "viewer";

export type ShiftType = "morning" | "afternoon";

export type LeaveShift = ShiftType | "full-day";

export type LeaveReason = "phep" | "om" | "dihoc" | "khac";

export type LeaveStatus = "pending" | "approved" | "rejected";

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

export type PositionScope = "primary" | "adjacent" | "support";

export type CompetencySurveyStatus = "ready" | "in_progress" | "completed" | "flagged";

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
