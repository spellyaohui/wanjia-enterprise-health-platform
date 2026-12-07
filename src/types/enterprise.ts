export type AccountRole = 'employee' | 'enterprise_admin' | 'institution_admin';

export type PositiveFindingCategory =
  | '代谢内分泌'
  | '肝胆消化'
  | '心血管'
  | '甲状腺乳腺'
  | '呼吸肺部'
  | '脊柱骨骼'
  | '泌尿肾脏';

export type FindingSeverity = 'critical' | 'high' | 'moderate' | 'mild';

export interface PositiveFindingCatalogItem {
  code: string;
  name: string;
  category: PositiveFindingCategory;
  defaultSeverity: FindingSeverity;
  defaultDept: string;
  defaultTimeframe: string;
  clinicalSummary: string;
}

export interface PositiveFindingRecord {
  id: string;
  code: string;
  name: string;
  category: PositiveFindingCategory;
  severity: FindingSeverity;
  detail: string;
  metricText?: string;
  examYear: number;
  examDate: string;
  recheckDept: string;
  recheckTimeframe: string;
  followUpStatus: 'pending' | 'reminded' | 'scheduled' | 'reviewed';
  lastFollowUpNote?: string;
  updatedAt?: string;
}

export interface EnterpriseDepartment {
  id: string;
  name: string;
  headName: string;
  targetCount: number;
}

export interface Enterprise {
  id: string;
  code: string;
  name: string;
  shortName: string;
  industry: string;
  city: string;
  contractYear: number;
  checkupPackage: string;
  examQuota: number;
  status: 'active' | 'paused';
  /** 甲方合规模式：开启后企业管理端仅展示脱敏看板与部门分布，不展示员工姓名/电话/个人隐私明细 */
  desensitizedMode?: boolean;
  /** 年度团体健康分析报告签发状态（1份/年） */
  groupReportIssuedAt?: string;
  departments: EnterpriseDepartment[];
  createdAt: string;
}

export interface EmployeeSlaTrack {
  /** 健康问卷采集与信息整合（1次/人/年） */
  questionnaireDone: boolean;
  /** 个人电子健康档案动态更新次数（标准 ≥4次/人/年） */
  archiveUpdatesCount: number;
  /** 专家/AI 一对一报告解读已使用次数（标准 2次/人/年） */
  interpretationsUsed: number;
  /** 初评完成与基线风险等级（初评1次/年） */
  initialEvalDone: boolean;
  initialRiskLevel: 'critical' | 'high' | 'moderate' | 'low';
  /** 年度复评完成与当前风险等级（复评1次/年） */
  annualReevalDone: boolean;
  reevalRiskLevel?: 'critical' | 'high' | 'moderate' | 'low';
  /** 慢病专项随访年度目标（常规4次 / 高危危急8次） */
  chronicFollowUpTarget: 4 | 8;
  chronicFollowUpDone: number;
  /** 定期双通道提醒次数（常规1次/月=12，重点半月1次=24） */
  reminderTarget: 12 | 24;
  reminderSentCount: number;
  /** 一人一策个性化方案（1份/人/年） */
  personalizedPlanIssued: boolean;
  /** 指定责任健康管理师/医师 */
  assignedManager: string;
  lastFollowUpAt?: string;
  lastFollowUpNote?: string;
}

export interface EnterpriseEmployee {
  id: string;
  employeeNo: string;
  enterpriseId: string;
  departmentId: string;
  departmentName: string;
  name: string;
  sex: 'M' | 'F';
  age: number;
  jobTitle: string;
  workType: '研发技术' | '管理职能' | '市场销售' | '生产一线' | '医药实验';
  phone: string;
  examStatus: 'completed' | 'scheduled' | 'unscheduled';
  examYear: number;
  examDate?: string;
  riskLevel: 'critical' | 'high' | 'moderate' | 'low';
  linkedMemberId?: string;
  householdId: string;
  familyMemberCount: number;
  findings: PositiveFindingRecord[];
  yearlyHistory: {
    year: number;
    examined: boolean;
    positiveCount: number;
    hadPositive: boolean;
  }[];
  slaTrack?: EmployeeSlaTrack;
  /** 标记该员工对象是否已经服务端脱敏处理 */
  isDesensitized?: boolean;
}

export interface EnterpriseAdminPermissions {
  viewPositiveStats: boolean;
  viewEmployeeFindingDetails: boolean;
  dispatchFollowUp: boolean;
  exportSummaryReport: boolean;
}

export interface UserAccountPublic {
  id: string;
  username: string;
  displayName: string;
  role: AccountRole;
  roleTitle: string;
  phone: string;
  status: 'active' | 'disabled';
  enterpriseId?: string;
  enterpriseName?: string;
  departmentName?: string;
  employeeId?: string;
  memberId?: string;
  householdId?: string;
  permissions?: EnterpriseAdminPermissions;
  assignedBy?: string;
  createdAt: string;
  lastLoginAt?: string;
}

export interface DemoAccountOption {
  username: string;
  displayName: string;
  role: AccountRole;
  roleLabel: string;
  orgLabel: string;
  scopeSummary: string;
  demoPasswordHint: string;
}

export interface EnterpriseCampaign {
  id: string;
  enterpriseId: string;
  title: string;
  targetFindingCode?: string;
  targetFindingName?: string;
  targetDepartmentId?: string;
  targetDepartmentName?: string;
  targetEmployeeIds: string[];
  channel: '小程序推送' | '短信通知' | '健管师电话';
  note: string;
  createdBy: string;
  createdAt: string;
  completedCount: number;
  status: 'active' | 'completed';
}

export interface EnterpriseAnalyticsFilters {
  departmentId?: string;
  sex?: 'all' | 'M' | 'F';
  ageGroup?: 'all' | '<30' | '30-39' | '40-49' | '50+';
  severity?: 'all' | FindingSeverity;
  examYear?: number;
  search?: string;
}

export interface PositiveFindingStat {
  code: string;
  name: string;
  category: PositiveFindingCategory;
  highestSeverity: FindingSeverity;
  count: number;
  detectionRate: number; // % of examined employees in current filter
  prevYearRate: number;
  yoyDelta: number;
  pendingFollowUpCount: number;
  employeeIds: string[];
  departmentBreakdown: {
    departmentId: string;
    departmentName: string;
    count: number;
    rate: number;
  }[];
}

export interface DepartmentHealthStat {
  departmentId: string;
  departmentName: string;
  totalEmployees: number;
  examinedCount: number;
  participationRate: number;
  positiveEmployeeCount: number;
  positiveRate: number;
  totalFindingsCount: number;
  highRiskCount: number;
  familyEnrolledEmployees: number;
  topFindingName: string;
  topFindingRate: number;
  findingRates: Record<string, { count: number; rate: number }>;
  /** 当部门参检人数 < 5 时启用 k-匿名隐私抑制，隐藏具体单元格人数与比例防止反推个人 */
  smallSampleSuppressed?: boolean;
}

export interface DemographicSliceStat {
  label: string;
  key: string;
  totalEmployees: number;
  examinedCount: number;
  positiveEmployeeCount: number;
  positiveRate: number;
  avgFindingsPerPositive: number;
}

export interface YearlyTrendPoint {
  year: number;
  examinedCount: number;
  positiveEmployeeCount: number;
  positiveRate: number;
  totalFindings: number;
}

export interface EnterpriseAnalyticsSummary {
  enterpriseId: string;
  enterpriseName: string;
  totalEmployees: number;
  examinedCount: number;
  participationRate: number;
  positiveEmployeeCount: number;
  positiveRate: number;
  totalFindingsCount: number;
  criticalOrHighCount: number;
  followUpTotal: number;
  followUpCompleted: number;
  followUpClosureRate: number;
  familyEnrolledCount: number;
  totalFamilyMembersCovered: number;
  familyCoverageRate: number;
  findingStats: PositiveFindingStat[];
  departmentStats: DepartmentHealthStat[];
  ageGroupStats: DemographicSliceStat[];
  genderStats: DemographicSliceStat[];
  yearlyTrend: YearlyTrendPoint[];
  categoryDistribution: { category: PositiveFindingCategory; count: number; share: number }[];
}

export interface EmployeeWithMatchedFinding {
  employee: EnterpriseEmployee;
  finding: PositiveFindingRecord;
}

export interface InstitutionEnterpriseMetric {
  enterprise: Enterprise;
  totalEmployees: number;
  examinedCount: number;
  participationRate: number;
  positiveRate: number;
  criticalOrHighCount: number;
  familyMembersCovered: number;
  assignedAdmins: UserAccountPublic[];
  topFindingName: string;
  topFindingRate: number;
}

export interface InstitutionOverviewSummary {
  totalEnterprises: number;
  activeEnterprises: number;
  totalEmployees: number;
  totalExamined: number;
  overallParticipationRate: number;
  overallPositiveRate: number;
  totalCriticalOrHigh: number;
  totalFamilyMembersCovered: number;
  totalEnterpriseAdmins: number;
  enterpriseMetrics: InstitutionEnterpriseMetric[];
  globalTopFindings: {
    code: string;
    name: string;
    category: PositiveFindingCategory;
    count: number;
    rate: number;
  }[];
}

export interface SlaStandardProgress {
  key: string;
  label: string;
  standardText: string;
  completedCount: number;
  targetCount: number;
  completionRate: number;
  detailText: string;
}

export interface EnterpriseSlaSummary {
  enterpriseId: string;
  contractYear: number;
  totalEmployees: number;
  overallSlaRate: number;
  standards: SlaStandardProgress[];
  riskShift: {
    initialHighOrCritical: number;
    reevalCompletedCount: number;
    downgradedCount: number;
    maintainedLowCount: number;
    improvementRate: number;
  };
  followUpSummary: {
    routineTargetTotal: number;
    routineDoneTotal: number;
    highRiskTargetTotal: number;
    highRiskDoneTotal: number;
  };
  interpretationSummary: {
    totalQuota: number;
    usedCount: number;
    aiDeepSeekCount: number;
    doctorReviewCount: number;
  };
}

export interface InterpretationSection {
  title: string;
  points: string[];
}

export interface InterpretationRecord {
  id: string;
  memberId: string;
  memberName: string;
  employeeId?: string;
  enterpriseId?: string;
  enterpriseName?: string;
  year: number;
  quotaIndex: number; // 1 or 2 (每人每年2次)
  quotaLimit: number; // 2
  mode: 'ai_deepseek' | 'face_to_face' | 'phone';
  engineLabel: string; // e.g. 'DeepSeek 大模型 (deepseek-chat)' | 'AI 临床结构化引擎（待接入 DeepSeek Key）' | '主检专家面对面解读'
  modelUsed?: string;
  focusQuestion?: string;
  executiveSummary: string;
  sections: InterpretationSection[];
  followUpAdvice: string;
  createdBy: string;
  createdAt: string;
  doctorReviewedBy?: string;
  doctorReviewedAt?: string;
  doctorReviewNote?: string;
}

export interface EnterprisePortalPayload {
  enterprise: Enterprise;
  analytics: EnterpriseAnalyticsSummary;
  slaSummary: EnterpriseSlaSummary;
  desensitizedActive: boolean;
  employees: EnterpriseEmployee[];
  campaigns: EnterpriseCampaign[];
  catalog: PositiveFindingCatalogItem[];
}

export interface InstitutionPortalPayload {
  overview: InstitutionOverviewSummary;
  enterprises: Enterprise[];
  accounts: UserAccountPublic[];
  employees: EnterpriseEmployee[];
  campaigns: EnterpriseCampaign[];
  catalog: PositiveFindingCatalogItem[];
}

