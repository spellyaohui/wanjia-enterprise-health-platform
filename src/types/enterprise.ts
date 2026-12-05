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
  departments: EnterpriseDepartment[];
  createdAt: string;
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

export interface EnterprisePortalPayload {
  enterprise: Enterprise;
  analytics: EnterpriseAnalyticsSummary;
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
