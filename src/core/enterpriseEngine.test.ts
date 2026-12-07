import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyEnterprisePrivacyMask,
  buildEnterpriseGroupReportRecommendations,
  computeEnterpriseAnalytics,
  computeEnterpriseSlaSummary,
  computeInstitutionOverview,
  desensitizeEmployeeForEnterprise,
  escapeCsvCell,
  getAccessibleMemberIds,
  getEmployeesByPositiveFinding,
  scopeHealthDatabaseForAccount,
} from './enterpriseEngine';
import type {
  Enterprise,
  EnterpriseEmployee,
  UserAccountPublic,
} from '../types/enterprise';
import type { HealthDatabase } from '../types/health';

const sampleEnterprise: Enterprise = {
  id: 'ent-1',
  code: 'ENT-01',
  name: '测试科技有限公司',
  shortName: '测试科技',
  industry: '软件研发',
  city: '上海',
  contractYear: 2026,
  checkupPackage: '高管与骨干尊享套餐',
  examQuota: 100,
  status: 'active',
  createdAt: '2026-01-01',
  departments: [
    { id: 'dept-rd', name: '研发中心', headName: '张工', targetCount: 10 },
    { id: 'dept-sales', name: '市场销售部', headName: '李总', targetCount: 10 },
  ],
};

const sampleEmployees: EnterpriseEmployee[] = [
  {
    id: 'emp-1',
    employeeNo: 'HZ001',
    enterpriseId: 'ent-1',
    departmentId: 'dept-rd',
    departmentName: '研发中心',
    name: '陈惠尔',
    sex: 'M',
    age: 41,
    jobTitle: '架构师',
    workType: '研发技术',
    phone: '13800001111',
    examStatus: 'completed',
    examYear: 2026,
    examDate: '2026-03-10',
    riskLevel: 'high',
    linkedMemberId: 'm-chen',
    householdId: 'hh-chen',
    familyMemberCount: 3,
    findings: [
      {
        id: 'f1',
        code: 'FATTY_LIVER',
        name: '脂肪肝',
        category: '肝胆消化',
        severity: 'moderate',
        detail: '中度脂肪肝',
        examYear: 2026,
        examDate: '2026-03-10',
        recheckDept: '消化内科',
        recheckTimeframe: '3月',
        followUpStatus: 'pending',
      },
      {
        id: 'f2',
        code: 'HYPERTENSION',
        name: '血压偏高/高血压',
        category: '心血管',
        severity: 'high',
        detail: 'BP 146/92 mmHg',
        examYear: 2026,
        examDate: '2026-03-10',
        recheckDept: '心血管内科',
        recheckTimeframe: '1月',
        followUpStatus: 'scheduled',
      },
    ],
    yearlyHistory: [
      { year: 2024, examined: true, positiveCount: 1, hadPositive: true },
      { year: 2025, examined: true, positiveCount: 2, hadPositive: true },
    ],
  },
  {
    id: 'emp-2',
    employeeNo: 'HZ002',
    enterpriseId: 'ent-1',
    departmentId: 'dept-rd',
    departmentName: '研发中心',
    name: '林晓',
    sex: 'F',
    age: 29,
    jobTitle: '前端工程师',
    workType: '研发技术',
    phone: '13800002222',
    examStatus: 'completed',
    examYear: 2026,
    examDate: '2026-03-11',
    riskLevel: 'low',
    householdId: 'hh-lin',
    familyMemberCount: 0,
    findings: [],
    yearlyHistory: [
      { year: 2024, examined: true, positiveCount: 0, hadPositive: false },
      { year: 2025, examined: true, positiveCount: 0, hadPositive: false },
    ],
  },
  {
    id: 'emp-3',
    employeeNo: 'HZ003',
    enterpriseId: 'ent-1',
    departmentId: 'dept-sales',
    departmentName: '市场销售部',
    name: '周凯',
    sex: 'M',
    age: 36,
    jobTitle: '大客户经理',
    workType: '市场销售',
    phone: '13800003333',
    examStatus: 'completed',
    examYear: 2026,
    examDate: '2026-03-12',
    riskLevel: 'moderate',
    householdId: 'hh-zhou',
    familyMemberCount: 2,
    findings: [
      {
        id: 'f3',
        code: 'FATTY_LIVER',
        name: '脂肪肝',
        category: '肝胆消化',
        severity: 'high',
        detail: '重度脂肪肝',
        examYear: 2026,
        examDate: '2026-03-12',
        recheckDept: '消化内科',
        recheckTimeframe: '1月',
        followUpStatus: 'reviewed',
      },
    ],
    yearlyHistory: [
      { year: 2024, examined: true, positiveCount: 1, hadPositive: true },
      { year: 2025, examined: true, positiveCount: 1, hadPositive: true },
    ],
  },
  {
    id: 'emp-4',
    employeeNo: 'HZ004',
    enterpriseId: 'ent-1',
    departmentId: 'dept-sales',
    departmentName: '市场销售部',
    name: '赵敏',
    sex: 'F',
    age: 34,
    jobTitle: '渠道经理',
    workType: '市场销售',
    phone: '13800004444',
    examStatus: 'unscheduled',
    examYear: 2026,
    riskLevel: 'low',
    householdId: 'hh-zhao',
    familyMemberCount: 1,
    findings: [],
    yearlyHistory: [
      { year: 2024, examined: true, positiveCount: 0, hadPositive: false },
      { year: 2025, examined: false, positiveCount: 0, hadPositive: false },
    ],
  },
];

test('computeEnterpriseAnalytics calculates overall rates, findings, and department positive rates', () => {
  const summary = computeEnterpriseAnalytics(sampleEnterprise, sampleEmployees);

  assert.equal(summary.totalEmployees, 4);
  assert.equal(summary.examinedCount, 3);
  assert.equal(summary.participationRate, 75);
  assert.equal(summary.positiveEmployeeCount, 2);
  assert.equal(summary.positiveRate, 66.7);
  assert.equal(summary.totalFamilyMembersCovered, 6);
  assert.equal(summary.familyCoverageRate, 75);

  // Fatty liver detected in 2 out of 3 examined employees -> 66.7%
  const fattyLiver = summary.findingStats.find((f) => f.code === 'FATTY_LIVER');
  assert.ok(fattyLiver);
  assert.equal(fattyLiver.count, 2);
  assert.equal(fattyLiver.detectionRate, 66.7);
  assert.equal(fattyLiver.highestSeverity, 'high');

  // Department positive rates: sales 1/1 = 100%, rd 1/2 = 50%
  const salesDept = summary.departmentStats.find((d) => d.departmentId === 'dept-sales');
  const rdDept = summary.departmentStats.find((d) => d.departmentId === 'dept-rd');
  assert.ok(salesDept && rdDept);
  assert.equal(salesDept.positiveRate, 100);
  assert.equal(salesDept.participationRate, 50);
  assert.equal(rdDept.positiveRate, 50);
  assert.equal(rdDept.participationRate, 100);
});

test('getEmployeesByPositiveFinding drills down accurately and respects department filter', () => {
  const allFatty = getEmployeesByPositiveFinding(sampleEmployees, 'FATTY_LIVER');
  assert.equal(allFatty.length, 2);
  // Sorted by severity desc -> emp-3 (high) before emp-1 (moderate)
  assert.equal(allFatty[0].employee.id, 'emp-3');
  assert.equal(allFatty[1].employee.id, 'emp-1');

  const rdOnly = getEmployeesByPositiveFinding(sampleEmployees, 'FATTY_LIVER', {
    departmentId: 'dept-rd',
  });
  assert.equal(rdOnly.length, 1);
  assert.equal(rdOnly[0].employee.name, '陈惠尔');
});

test('computeInstitutionOverview aggregates cross-enterprise stats and admin assignments', () => {
  const adminAccount: UserAccountPublic = {
    id: 'acc-1',
    username: 'hr_test',
    displayName: '周明远',
    role: 'enterprise_admin',
    roleTitle: 'HR健康负责人',
    phone: '13900001111',
    status: 'active',
    enterpriseId: 'ent-1',
    enterpriseName: '测试科技有限公司',
    createdAt: '2026-01-01',
  };

  const overview = computeInstitutionOverview([sampleEnterprise], sampleEmployees, [adminAccount]);
  assert.equal(overview.totalEnterprises, 1);
  assert.equal(overview.totalEmployees, 4);
  assert.equal(overview.totalExamined, 3);
  assert.equal(overview.totalEnterpriseAdmins, 1);
  assert.equal(overview.enterpriseMetrics[0].assignedAdmins.length, 1);
  assert.equal(overview.globalTopFindings[0].code, 'FATTY_LIVER');
});

test('scopeHealthDatabaseForAccount strictly isolates employee households while giving institution admin full access', () => {
  const mockDb = {
    org: { name: '万佳', consultPhone: '400', ruleVersion: '1', contentVersion: '1', templateVersion: '1' },
    members: [
      { id: 'm-1', householdId: 'hh-chen', name: '陈惠尔' },
      { id: 'm-2', householdId: 'hh-chen', name: '陈建国' },
      { id: 'm-3', householdId: 'hh-wang', name: '王海涛' },
    ],
    familyLinks: [
      {
        id: 'l-1',
        fromMemberId: 'm-1',
        toMemberId: 'm-2',
        permissions: {
          viewBasicMetrics: true,
          receiveCriticalAlerts: true,
          viewFullReport: true,
          viewPsychSensitive: false,
          bookFollowUp: true,
        },
      },
      {
        id: 'l-2',
        fromMemberId: 'm-3',
        toMemberId: 'm-3',
        permissions: {
          viewBasicMetrics: true,
          receiveCriticalAlerts: true,
          viewFullReport: true,
          viewPsychSensitive: true,
          bookFollowUp: true,
        },
      },
    ],
    alerts: [
      { id: 'a-1', memberId: 'm-2', indicatorCode: 'SBP' },
      { id: 'a-psych', memberId: 'm-2', indicatorCode: 'PHQ9' },
      { id: 'a-2', memberId: 'm-3', indicatorCode: 'SBP' },
    ],
    alertRules: [],
    rechecks: [
      { id: 'r-1', memberId: 'm-1' },
      { id: 'r-2', memberId: 'm-3' },
    ],
  } as unknown as HealthDatabase;

  const employeeAccount: UserAccountPublic = {
    id: 'acc-emp',
    username: 'emp_chen',
    displayName: '陈惠尔',
    role: 'employee',
    roleTitle: '员工',
    phone: '13800001111',
    status: 'active',
    memberId: 'm-1',
    householdId: 'hh-chen',
    createdAt: '2026-01-01',
  };

  const instAccount: UserAccountPublic = {
    id: 'acc-inst',
    username: 'org_admin',
    displayName: '林正华',
    role: 'institution_admin',
    roleTitle: '体检机构主任',
    phone: '13900009999',
    status: 'active',
    createdAt: '2026-01-01',
  };

  const empScoped = scopeHealthDatabaseForAccount(mockDb, employeeAccount);
  assert.deepEqual(empScoped.members.map((m) => m.id), ['m-1', 'm-2']);
  // PHQ9 alert for m-2 must be filtered out because viewPsychSensitive is false
  assert.deepEqual(empScoped.alerts.map((a) => a.id), ['a-1']);
  assert.deepEqual(empScoped.rechecks.map((r) => r.id), ['r-1']);

  const instScoped = scopeHealthDatabaseForAccount(mockDb, instAccount);
  assert.equal(instScoped.members.length, 3);
  assert.equal(instScoped.alerts.length, 3);
});

test('unbound enterprise_admin receives zero clinical health members (no fallback to employees)', () => {
  const entAdmin: UserAccountPublic = {
    id: 'acc-hr',
    username: 'hr_huazhi',
    displayName: '周明远',
    role: 'enterprise_admin',
    roleTitle: 'HR负责人',
    phone: '13900001111',
    status: 'active',
    enterpriseId: 'ent-1',
    createdAt: '2026-01-01',
  };
  const mockMembers = [
    { id: 'm-1', enterpriseId: 'ent-1', isEmployeeSelf: true, householdId: 'hh-1' },
    { id: 'm-2', enterpriseId: 'ent-1', isEmployeeSelf: false, householdId: 'hh-1' },
  ] as unknown as HealthDatabase['members'];

  const allowed = getAccessibleMemberIds(entAdmin, mockMembers);
  assert.equal(allowed.size, 0);
});

test('applyEnterprisePrivacyMask suppresses small departments (<5 examined) and strips employeeIds', () => {
  const raw = computeEnterpriseAnalytics(sampleEnterprise, sampleEmployees);
  // Both dept-rd (n=2) and dept-sales (n=1) have < 5 examined employees
  const masked = applyEnterprisePrivacyMask(raw, {
    stripEmployeeIds: true,
    minDepartmentSampleSize: 5,
  });

  for (const dept of masked.departmentStats) {
    assert.equal(dept.smallSampleSuppressed, true);
    assert.deepEqual(dept.findingRates, {});
    assert.ok(dept.topFindingName.includes('样本<5人'));
  }
  for (const finding of masked.findingStats) {
    assert.deepEqual(finding.employeeIds, []);
    assert.deepEqual(finding.departmentBreakdown, []);
  }
});

test('escapeCsvCell neutralizes spreadsheet formula injection characters', () => {
  assert.equal(escapeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(escapeCsvCell('+cmd'), "'+cmd");
  assert.equal(escapeCsvCell('正常文本,含逗号'), '"正常文本,含逗号"');
});

test('desensitizeEmployeeForEnterprise masks PII and clinical finding details for PIPL compliance', () => {
  const masked = desensitizeEmployeeForEnterprise(sampleEmployees[0]);
  assert.equal(masked.isDesensitized, true);
  assert.equal(masked.name, '陈**');
  assert.equal(masked.phone, '138****1111');
  assert.equal(masked.employeeNo, 'HZ***01');
  assert.equal(masked.linkedMemberId, undefined);
  assert.ok(masked.findings[0].detail.includes('隐私脱敏保护'));
  assert.equal(masked.findings[0].metricText, undefined);
  // Original finding category/code preserved for aggregate drilldown
  assert.equal(masked.findings[0].code, 'FATTY_LIVER');
});

test('computeEnterpriseSlaSummary computes all 8 contract standards and stratified 4x/8x follow-ups', () => {
  const sla = computeEnterpriseSlaSummary(sampleEnterprise, sampleEmployees, []);
  assert.equal(sla.standards.length, 8);
  assert.equal(sla.totalEmployees, 4);
  // 1 high-risk employee (8x) + 3 non-high-risk employees (3*4=12x)
  assert.equal(sla.followUpSummary.highRiskTargetTotal, 8);
  assert.equal(sla.followUpSummary.routineTargetTotal, 12);
  // 2 interpretations/person/year => 8 total quota
  assert.equal(sla.interpretationSummary.totalQuota, 8);

  const analytics = computeEnterpriseAnalytics(sampleEnterprise, sampleEmployees);
  const recs = buildEnterpriseGroupReportRecommendations(sampleEnterprise, analytics, sla);
  assert.ok(recs.length >= 3);
  assert.ok(recs.some((r) => r.title.includes('脂肪肝')));
  assert.ok(recs.some((r) => r.title.includes('DeepSeek AI')));
});
