import React, { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Download,
  Filter,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  TrendingUp,
  Users,
} from 'lucide-react';
import type {
  Enterprise,
  EnterpriseAnalyticsFilters,
  EnterpriseCampaign,
  EnterprisePortalPayload,
  FindingSeverity,
  PositiveFindingRecord,
  UserAccountPublic,
} from '../types/enterprise';
import {
  applyEnterprisePrivacyMask,
  computeEnterpriseAnalytics,
  computeEnterpriseSlaSummary,
  filterEnterpriseEmployees,
  getEmployeesByPositiveFinding,
  getSeverityLabel,
} from '../core/enterpriseEngine';
import { enterpriseApi } from '../services/api';
import { EditorialSectionHeader } from '../components/ui/ClinicalPrimitives';
import { EnterpriseGroupReportPanel } from '../components/enterprise/EnterpriseGroupReportPanel';
import { EnterpriseSlaPanel } from '../components/enterprise/EnterpriseSlaPanel';

type SubTab = 'findings' | 'departments' | 'demographics' | 'roster' | 'sla' | 'group_report';

interface EnterpriseDashboardViewProps {
  portal: EnterprisePortalPayload;
  currentAccount: UserAccountPublic;
  allEnterprises?: Enterprise[];
  selectedEnterpriseId?: string;
  onSelectEnterprise?: (enterpriseId: string) => void;
  onUpdateFindingFollowUp: (
    employeeId: string,
    findingId: string,
    status: PositiveFindingRecord['followUpStatus'],
    note?: string
  ) => Promise<void>;
  onCreateCampaign: (payload: {
    enterpriseId: string;
    title: string;
    targetFindingCode?: string;
    targetDepartmentId?: string;
    targetEmployeeIds: string[];
    channel: EnterpriseCampaign['channel'];
    note?: string;
  }) => Promise<void>;
  onRecordSlaFollowUp?: (employeeId: string, note?: string) => Promise<void>;
  onRecordSlaReeval?: (
    employeeId: string,
    reevalRiskLevel: 'critical' | 'high' | 'moderate' | 'low'
  ) => Promise<void>;
}

const SEVERITY_TEXT_STYLES: Record<FindingSeverity, string> = {
  critical: 'text-[#A11D2B] font-semibold',
  high: 'text-[#A93A14] font-semibold',
  moderate: 'text-[#8A5A00] font-medium',
  mild: 'text-[#33433A]',
};

const FOLLOWUP_LABELS: Record<PositiveFindingRecord['followUpStatus'], { text: string; tone: string }> = {
  pending: { text: '待跟进', tone: 'text-[#A93A14]' },
  reminded: { text: '已发送提醒', tone: 'text-[#8A5A00]' },
  scheduled: { text: '已约复查', tone: 'text-[#1F5A99]' },
  reviewed: { text: '已完成复查', tone: 'text-[#1E7A54]' },
};

function heatCellTone(rate: number): string {
  if (rate <= 0) return 'bg-[#F6F9F7] text-[#5B6A62]';
  if (rate < 20) return 'bg-[#EAF6F0] text-[#0F6B4B]';
  if (rate < 40) return 'bg-[#FFF4D6] text-[#8A5A00]';
  if (rate < 60) return 'bg-[#FDE9E1] text-[#A93A14]';
  return 'bg-[#FBE3E6] text-[#A11D2B] font-semibold';
}

export const EnterpriseDashboardView: React.FC<EnterpriseDashboardViewProps> = ({
  portal,
  currentAccount,
  allEnterprises,
  selectedEnterpriseId,
  onSelectEnterprise,
  onUpdateFindingFollowUp,
  onCreateCampaign,
  onRecordSlaFollowUp,
  onRecordSlaReeval,
}) => {
  const [subTab, setSubTab] = useState<SubTab>('findings');
  const [filters, setFilters] = useState<EnterpriseAnalyticsFilters>({
    departmentId: 'all',
    sex: 'all',
    ageGroup: 'all',
    severity: 'all',
    search: '',
  });
  const [selectedFindingCode, setSelectedFindingCode] = useState<string>('');
  const [busyFindingKey, setBusyFindingKey] = useState<string | null>(null);
  const [showBatchForm, setShowBatchForm] = useState(false);
  const [batchTitle, setBatchTitle] = useState('');
  const [batchChannel, setBatchChannel] = useState<EnterpriseCampaign['channel']>('小程序推送');
  const [batchNote, setBatchNote] = useState('');
  const [batchSubmitting, setBatchSubmitting] = useState(false);
  const [batchError, setBatchError] = useState('');

  const [exportingCsv, setExportingCsv] = useState(false);
  const [exportError, setExportError] = useState('');

  const { enterprise, employees, campaigns } = portal;
  const desensitizedActive = Boolean(portal.desensitizedActive);
  const slaSummary = useMemo(
    () => portal.slaSummary || computeEnterpriseSlaSummary(enterprise, employees),
    [portal.slaSummary, enterprise, employees]
  );

  const hasActiveFilter =
    (filters.departmentId && filters.departmentId !== 'all') ||
    (filters.sex && filters.sex !== 'all') ||
    (filters.ageGroup && filters.ageGroup !== 'all') ||
    (filters.severity && filters.severity !== 'all') ||
    Boolean(filters.search?.trim());

  const analytics = useMemo(() => {
    if (!hasActiveFilter || employees.length === 0) {
      return portal.analytics;
    }
    const raw = computeEnterpriseAnalytics(enterprise, employees, filters);
    if (currentAccount.role === 'enterprise_admin') {
      return applyEnterprisePrivacyMask(raw, {
        stripEmployeeIds: desensitizedActive,
        minDepartmentSampleSize: 5,
      });
    }
    return raw;
  }, [hasActiveFilter, employees, portal.analytics, enterprise, filters, currentAccount.role, desensitizedActive]);

  const filteredEmployees = useMemo(
    () => filterEnterpriseEmployees(employees, filters),
    [employees, filters]
  );

  const activeFindingCode = useMemo(() => {
    if (
      selectedFindingCode &&
      analytics.findingStats.some((f) => f.code === selectedFindingCode)
    ) {
      return selectedFindingCode;
    }
    return analytics.findingStats[0]?.code || '';
  }, [selectedFindingCode, analytics.findingStats]);

  const activeFindingStat = useMemo(
    () => analytics.findingStats.find((f) => f.code === activeFindingCode) || null,
    [analytics.findingStats, activeFindingCode]
  );

  const matchedFindingEmployees = useMemo(() => {
    if (!activeFindingCode) return [];
    return getEmployeesByPositiveFinding(employees, activeFindingCode, filters);
  }, [employees, activeFindingCode, filters]);

  const topMatrixFindings = useMemo(
    () => analytics.findingStats.slice(0, 6),
    [analytics.findingStats]
  );

  const canViewDetails =
    !desensitizedActive &&
    (currentAccount.role === 'institution_admin' ||
      currentAccount.permissions?.viewEmployeeFindingDetails !== false);
  const canDispatch =
    !desensitizedActive &&
    (currentAccount.role === 'institution_admin' ||
      currentAccount.permissions?.dispatchFollowUp !== false);
  const canExport =
    currentAccount.role === 'institution_admin' ||
    currentAccount.permissions?.exportSummaryReport !== false;

  function resetFilters() {
    setFilters({
      departmentId: 'all',
      sex: 'all',
      ageGroup: 'all',
      severity: 'all',
      search: '',
    });
  }

  async function handleExportCsv() {
    if (!canExport || exportingCsv) return;
    setExportError('');
    try {
      setExportingCsv(true);
      await enterpriseApi.exportCsv({
        enterpriseId: enterprise.id,
        ...filters,
        filename: `${enterprise.shortName}_员工健康阳性统计_2026.csv`,
      });
    } catch (err) {
      setExportError(err instanceof Error ? err.message : '导出统计报表失败。');
    } finally {
      setExportingCsv(false);
    }
  }

  async function handleQuickFollowUp(
    employeeId: string,
    findingId: string,
    nextStatus: PositiveFindingRecord['followUpStatus']
  ) {
    const key = `${employeeId}:${findingId}`;
    try {
      setBusyFindingKey(key);
      await onUpdateFindingFollowUp(employeeId, findingId, nextStatus);
    } finally {
      setBusyFindingKey(null);
    }
  }

  function openBatchFollowUpForFinding() {
    if (!activeFindingStat) return;
    setBatchTitle(`${enterprise.shortName} · ${activeFindingStat.name}专项复查与随访计划`);
    setBatchNote(
      `针对本企业检出「${activeFindingStat.name}」的 ${matchedFindingEmployees.length} 位员工，推送专科复查提醒与生活方式指导。`
    );
    setBatchError('');
    setShowBatchForm(true);
  }

  async function handleSubmitBatchCampaign(e: React.FormEvent) {
    e.preventDefault();
    setBatchError('');
    if (!batchTitle.trim()) {
      setBatchError('请填写随访提醒计划名称。');
      return;
    }
    if (matchedFindingEmployees.length === 0) {
      setBatchError('当前筛选条件下没有可推送的目标员工。');
      return;
    }
    try {
      setBatchSubmitting(true);
      await onCreateCampaign({
        enterpriseId: enterprise.id,
        title: batchTitle.trim(),
        targetFindingCode: activeFindingCode || undefined,
        targetDepartmentId:
          filters.departmentId && filters.departmentId !== 'all'
            ? filters.departmentId
            : undefined,
        targetEmployeeIds: matchedFindingEmployees.map((x) => x.employee.id),
        channel: batchChannel,
        note: batchNote.trim() || undefined,
      });
      setShowBatchForm(false);
    } catch (err) {
      setBatchError(err instanceof Error ? err.message : '发起批量随访失败。');
    } finally {
      setBatchSubmitting(false);
    }
  }

  function drillFromHeatmap(deptId: string, findingCode: string) {
    setFilters((prev) => ({ ...prev, departmentId: deptId }));
    setSelectedFindingCode(findingCode);
    setSubTab('findings');
  }

  return (
    <div className="space-y-6">
      {/* Header & Tenant Context */}
      <div className="bg-white border border-[#DDE5E0] rounded-lg p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#5B6A62]">
              <Building2 className="w-3.5 h-3.5 text-[#0F6B4B]" />
              <span className="font-medium text-[#0F6B4B]">{enterprise.code}</span>
              <span aria-hidden="true">·</span>
              <span>{enterprise.industry}</span>
              <span aria-hidden="true">·</span>
              <span>{enterprise.city}</span>
              <span aria-hidden="true">·</span>
              <span>{enterprise.checkupPackage}</span>
            </div>
            <h1 className="font-editorial text-2xl font-bold text-[#14211B]">
              {enterprise.name} · 员工健康管理驾驶舱
            </h1>
            <p className="text-xs text-[#4A5850]">
              {currentAccount.role === 'enterprise_admin'
                ? `当前登录：${currentAccount.displayName}（企业健康管理负责人）· 数据严格隔离于本企业，员工家属个人临床详情受隐私隔离保护。`
                : `体检机构总控穿透视角 · 正在查看「${enterprise.name}」的年度团体体检与多维阳性统计。`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {currentAccount.role === 'institution_admin' &&
              allEnterprises &&
              allEnterprises.length > 1 &&
              onSelectEnterprise && (
                <select
                  aria-label="切换查看的合作企业"
                  value={selectedEnterpriseId || enterprise.id}
                  onChange={(e) => {
                    resetFilters();
                    setSelectedFindingCode('');
                    onSelectEnterprise(e.target.value);
                  }}
                  className="h-9 px-3 text-xs font-medium bg-[#F6F9F7] border border-[#C5D0CA] rounded-md text-[#14211B] focus:outline-none focus:border-[#0F6B4B]"
                >
                  {allEnterprises.map((ent) => (
                    <option key={ent.id} value={ent.id}>
                      切换企业：{ent.name}
                    </option>
                  ))}
                </select>
              )}

            {canExport && (
              <button
                type="button"
                disabled={exportingCsv}
                onClick={handleExportCsv}
                className="h-9 px-3.5 text-xs font-medium border border-[#C5D0CA] bg-white hover:bg-[#F6F9F7] text-[#14211B] rounded-md inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <Download className="w-3.5 h-3.5 text-[#0F6B4B]" />
                {exportingCsv ? '正在导出...' : '导出统计 CSV'}
              </button>
            )}
          </div>
        </div>
        {exportError && (
          <div className="text-xs text-[#A11D2B] bg-[#FBE3E6]/60 border border-[#F1B8BF] rounded px-3 py-2">
            {exportError}
          </div>
        )}

        {/* Multi-Dimensional Filter Bar */}
        <div className="pt-4 border-t border-[#E4EAE7] flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4A5850] mr-1">
            <Filter className="w-3.5 h-3.5 text-[#0F6B4B]" />
            多维筛选
          </div>

          <select
            aria-label="按部门筛选"
            value={filters.departmentId || 'all'}
            onChange={(e) => setFilters((prev) => ({ ...prev, departmentId: e.target.value }))}
            className="h-9 px-3 text-xs bg-[#F6F9F7] border border-[#DDE5E0] rounded-md text-[#14211B] focus:outline-none focus:border-[#0F6B4B]"
          >
            <option value="all">全部部门（{enterprise.departments.length}个）</option>
            {enterprise.departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>

          <select
            aria-label="按性别筛选"
            value={filters.sex || 'all'}
            onChange={(e) =>
              setFilters((prev) => ({
                ...prev,
                sex: e.target.value as EnterpriseAnalyticsFilters['sex'],
              }))
            }
            className="h-9 px-3 text-xs bg-[#F6F9F7] border border-[#DDE5E0] rounded-md text-[#14211B] focus:outline-none focus:border-[#0F6B4B]"
          >
            <option value="all">全部性别</option>
            <option value="M">男性员工</option>
            <option value="F">女性员工</option>
          </select>

          <select
            aria-label="按年龄段筛选"
            value={filters.ageGroup || 'all'}
            onChange={(e) =>
              setFilters((prev) => ({
                ...prev,
                ageGroup: e.target.value as EnterpriseAnalyticsFilters['ageGroup'],
              }))
            }
            className="h-9 px-3 text-xs bg-[#F6F9F7] border border-[#DDE5E0] rounded-md text-[#14211B] focus:outline-none focus:border-[#0F6B4B]"
          >
            <option value="all">全部年龄段</option>
            <option value="<30">30岁以下</option>
            <option value="30-39">30–39岁</option>
            <option value="40-49">40–49岁</option>
            <option value="50+">50岁及以上</option>
          </select>

          <select
            aria-label="按风险分级筛选"
            value={filters.severity || 'all'}
            onChange={(e) =>
              setFilters((prev) => ({
                ...prev,
                severity: e.target.value as EnterpriseAnalyticsFilters['severity'],
              }))
            }
            className="h-9 px-3 text-xs bg-[#F6F9F7] border border-[#DDE5E0] rounded-md text-[#14211B] focus:outline-none focus:border-[#0F6B4B]"
          >
            <option value="all">全部风险级别</option>
            <option value="critical">危急复查</option>
            <option value="high">高危重点</option>
            <option value="moderate">中危关注</option>
            <option value="mild">一般阳性</option>
          </select>

          <div className="relative flex-1 min-w-[180px] max-w-xs">
            <Search className="w-3.5 h-3.5 text-[#5B6A62] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              aria-label="搜索员工姓名、工号或阳性项目"
              value={filters.search || ''}
              onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value }))}
              placeholder="搜索姓名 / 工号 / 阳性项目"
              className="w-full h-9 pl-8 pr-3 text-xs bg-[#F6F9F7] border border-[#DDE5E0] rounded-md text-[#14211B] placeholder:text-[#5B6A62]/70 focus:outline-none focus:border-[#0F6B4B] focus:bg-white"
            />
          </div>

          {hasActiveFilter && (
            <button
              type="button"
              onClick={resetFilters}
              className="h-9 px-3 text-xs font-medium text-[#0F6B4B] hover:bg-[#EAF6F0] rounded-md inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              重置筛选
            </button>
          )}
        </div>
      </div>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-[#DDE5E0] rounded-lg p-5 space-y-2">
          <div className="text-xs text-[#5B6A62]">本年度体检参检率</div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-[#14211B] num-tabular">
              {analytics.participationRate}%
            </span>
            <span className="text-xs text-[#4A5850] num-tabular">
              {analytics.examinedCount} / {analytics.totalEmployees} 人已检
            </span>
          </div>
          <div className="h-1.5 bg-[#E4EAE7] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#0F6B4B]"
              style={{ width: `${Math.min(100, analytics.participationRate)}%` }}
            />
          </div>
        </div>

        <div className="bg-white border border-[#DDE5E0] rounded-lg p-5 space-y-2">
          <div className="text-xs text-[#5B6A62]">企业阳性发现率</div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-[#A93A14] num-tabular">
              {analytics.positiveRate}%
            </span>
            <span className="text-xs text-[#4A5850] num-tabular">
              {analytics.positiveEmployeeCount} 人 · 共 {analytics.totalFindingsCount} 项次
            </span>
          </div>
          <div className="text-xs text-[#A11D2B] num-tabular">
            其中危急 / 高危重点人群 {analytics.criticalOrHighCount} 人
          </div>
        </div>

        <div className="bg-white border border-[#DDE5E0] rounded-lg p-5 space-y-2">
          <div className="text-xs text-[#5B6A62]">阳性复查随访闭环率</div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-[#1F5A99] num-tabular">
              {analytics.followUpClosureRate}%
            </span>
            <span className="text-xs text-[#4A5850] num-tabular">
              已约/复查 {analytics.followUpCompleted} / {analytics.followUpTotal} 项
            </span>
          </div>
          <div className="text-xs text-[#5B6A62] num-tabular">
            企业专项随访计划 {campaigns.length} 项进行中
          </div>
        </div>

        <div className="bg-white border border-[#DDE5E0] rounded-lg p-5 space-y-2">
          <div className="text-xs text-[#5B6A62]">员工家属家庭关怀覆盖</div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-[#1E7A54] num-tabular">
              {analytics.totalFamilyMembersCovered} 人
            </span>
            <span className="text-xs text-[#4A5850] num-tabular">
              {analytics.familyCoverageRate}% 员工已建家属档
            </span>
          </div>
          <div className="text-xs text-[#5B6A62]">
            仅统计家庭建档覆盖度，家属临床隐私完全隔离
          </div>
        </div>
      </div>

      {/* Server-enforced Desensitization Compliance Banner */}
      {desensitizedActive && (
        <div className="bg-[#EDF4FA] border border-[#C4D8EC] rounded-lg px-4 py-3 flex items-start gap-2.5 text-xs text-[#244F7A]">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <div className="font-semibold">
              已启用企业数据脱敏合规模式（遵循《个人信息保护法》《数据安全法》）
            </div>
            <p className="text-[#335B84] leading-relaxed">
              当前仅向企业管理端开放全员健康看板、部门风险分布、年度团体分析报告及 8 项合同履约统计；员工姓名、手机号与具体个人疾病明细已在服务端脱敏屏蔽，不涉及个人隐私明细。
            </p>
          </div>
        </div>
      )}

      {/* Sub-navigation Tabs */}
      <div
        role="tablist"
        aria-label="企业健康管理统计维度"
        className="no-print flex flex-wrap items-center gap-1 p-1 bg-[#E4EAE7]/70 rounded-lg w-fit"
      >
        {(
          [
            {
              id: 'findings',
              label: desensitizedActive ? '阳性发现排行（脱敏聚合）' : '阳性发现统计与员工穿透',
            },
            { id: 'departments', label: '部门阳性率与热力矩阵' },
            { id: 'demographics', label: '年龄 / 性别 / 年度趋势' },
            { id: 'group_report', label: '年度团体报告（1份/年）' },
            { id: 'sla', label: `年度履约与随访 (${slaSummary.overallSlaRate}%)` },
            { id: 'roster', label: `员工花名册与随访 (${filteredEmployees.length})` },
          ] as { id: SubTab; label: string }[]
        ).map((tab) => {
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSubTab(tab.id)}
              className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-white text-[#14211B] shadow-xs'
                  : 'text-[#4A5850] hover:text-[#14211B]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ================= TAB 1: POSITIVE FINDINGS RANKING + EMPLOYEE DRILL-DOWN ================= */}
      {subTab === 'findings' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left: Positive Findings Ranking */}
          <section className="xl:col-span-6 bg-white border border-[#DDE5E0] rounded-lg p-6 space-y-4">
            <EditorialSectionHeader
              index="阳性发现多维统计"
              title="企业阳性发现排行与检出率"
              subtitle="点击任意阳性项目，右侧实时穿透查看检出该阳性的本企业员工明细与随访状态"
            />

            {analytics.findingStats.length === 0 ? (
              <div className="py-12 text-center text-sm text-[#5B6A62]">
                当前筛选条件下暂无阳性发现记录。
              </div>
            ) : (
              <div className="divide-y divide-[#E4EAE7] border-t border-b border-[#E4EAE7]">
                {analytics.findingStats.map((stat, idx) => {
                  const isSelected = stat.code === activeFindingCode;
                  return (
                    <button
                      key={stat.code}
                      type="button"
                      onClick={() => {
                        setSelectedFindingCode(stat.code);
                        setShowBatchForm(false);
                      }}
                      className={`w-full text-left py-3.5 px-3 transition-colors cursor-pointer flex flex-col gap-2 ${
                        isSelected ? 'bg-[#EAF6F0]' : 'hover:bg-[#F6F9F7]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="text-xs font-semibold text-[#5B6A62] num-tabular w-5 shrink-0">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <span className="text-sm font-semibold text-[#14211B] truncate">
                            {stat.name}
                          </span>
                          <span className="text-xs text-[#5B6A62] whitespace-nowrap">
                            · {stat.category}
                          </span>
                        </div>

                        <div className="flex items-center gap-3 shrink-0 num-tabular">
                          <span className={`text-xs ${SEVERITY_TEXT_STYLES[stat.highestSeverity]}`}>
                            {getSeverityLabel(stat.highestSeverity)}
                          </span>
                          <span className="text-sm font-bold text-[#14211B]">
                            {stat.count} 人
                          </span>
                          <span className="text-xs font-semibold text-[#0F6B4B] w-12 text-right">
                            {stat.detectionRate}%
                          </span>
                        </div>
                      </div>

                      <div className="pl-7 flex items-center gap-3">
                        <div className="flex-1 h-2 bg-[#E4EAE7] rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              stat.highestSeverity === 'critical'
                                ? 'bg-[#B3202F]'
                                : stat.highestSeverity === 'high'
                                ? 'bg-[#D4562B]'
                                : 'bg-[#0F6B4B]'
                            }`}
                            style={{ width: `${Math.min(100, Math.max(4, stat.detectionRate))}%` }}
                          />
                        </div>
                        <span className="text-[11px] text-[#5B6A62] num-tabular inline-flex items-center gap-0.5 whitespace-nowrap">
                          {stat.yoyDelta >= 0 ? (
                            <ArrowUpRight className="w-3 h-3 text-[#A93A14]" />
                          ) : (
                            <ArrowDownRight className="w-3 h-3 text-[#1E7A54]" />
                          )}
                          同比 {stat.yoyDelta >= 0 ? `+${stat.yoyDelta}` : stat.yoyDelta}%
                        </span>
                        <span className="text-[11px] text-[#5B6A62] num-tabular whitespace-nowrap">
                          待复查 {stat.pendingFollowUpCount}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Right: Drill-down Employee List for Selected Positive Finding */}
          <section className="xl:col-span-6 bg-white border border-[#DDE5E0] rounded-lg p-6 space-y-4">
            {activeFindingStat ? (
              <>
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 pb-4 border-b border-[#E4EAE7]">
                  <div className="space-y-1">
                    <div className="text-xs text-[#0F6B4B] font-medium">
                      阳性员工穿透清单 · {activeFindingStat.category}
                    </div>
                    <h2 className="font-editorial text-lg font-bold text-[#14211B]">
                      检出「{activeFindingStat.name}」员工（{matchedFindingEmployees.length} 人）
                    </h2>
                    <div className="text-xs text-[#5B6A62] num-tabular">
                      检出率 {activeFindingStat.detectionRate}% · 高发部门：
                      {activeFindingStat.departmentBreakdown
                        .slice(0, 2)
                        .map((d) => `${d.departmentName}(${d.count}人/${d.rate}%)`)
                        .join('、') || '暂无'}
                    </div>
                  </div>

                  {canDispatch && matchedFindingEmployees.length > 0 && (
                    <button
                      type="button"
                      onClick={openBatchFollowUpForFinding}
                      className="h-9 px-3.5 text-xs font-medium bg-[#0F6B4B] hover:bg-[#0B533A] text-white rounded-md inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                      一键批量催办复查
                    </button>
                  )}
                </div>

                {/* Inline Batch Follow-up Campaign Drawer */}
                {showBatchForm && (
                  <form
                    onSubmit={handleSubmitBatchCampaign}
                    className="p-4 bg-[#F6F9F7] border border-[#C5D0CA] rounded-md space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#14211B]">
                        向 {matchedFindingEmployees.length} 位「{activeFindingStat.name}」员工发起随访提醒
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowBatchForm(false)}
                        className="text-xs text-[#5B6A62] hover:text-[#14211B] cursor-pointer"
                      >
                        取消
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <input
                        type="text"
                        aria-label="随访计划名称"
                        value={batchTitle}
                        onChange={(e) => setBatchTitle(e.target.value)}
                        placeholder="随访计划标题"
                        className="sm:col-span-2 h-9 px-3 text-xs bg-white border border-[#C5D0CA] rounded-md text-[#14211B]"
                      />
                      <select
                        aria-label="通知渠道"
                        value={batchChannel}
                        onChange={(e) =>
                          setBatchChannel(e.target.value as EnterpriseCampaign['channel'])
                        }
                        className="h-9 px-2.5 text-xs bg-white border border-[#C5D0CA] rounded-md text-[#14211B]"
                      >
                        <option value="小程序推送">微信小程序推送</option>
                        <option value="短信通知">企业短信通知</option>
                        <option value="健管师电话">健管师电话随访</option>
                      </select>
                    </div>
                    <input
                      type="text"
                      aria-label="随访说明"
                      value={batchNote}
                      onChange={(e) => setBatchNote(e.target.value)}
                      placeholder="填写复查科室指引或干预活动说明"
                      className="w-full h-9 px-3 text-xs bg-white border border-[#C5D0CA] rounded-md text-[#14211B]"
                    />
                    {batchError && <div className="text-xs text-[#A11D2B]">{batchError}</div>}
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={batchSubmitting}
                        className="h-8 px-4 text-xs font-medium bg-[#0F6B4B] text-white rounded-md cursor-pointer disabled:opacity-60"
                      >
                        {batchSubmitting ? '发送中...' : '确认发送提醒'}
                      </button>
                    </div>
                  </form>
                )}

                {!canViewDetails ? (
                  <div className="py-10 px-4 bg-[#F6F9F7] rounded-md text-center space-y-2">
                    <ShieldAlert className="w-6 h-6 text-[#8A5A00] mx-auto" />
                    <div className="text-sm font-medium text-[#14211B]">
                      员工明细查阅权限未开启
                    </div>
                    <p className="text-xs text-[#5B6A62]">
                      体检机构管理员当前仅向该账号开放聚合统计视图，如需查看具体员工阳性明细请联系万佳健康管理中心授权。
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-[#E4EAE7]">
                    {matchedFindingEmployees.map(({ employee, finding }) => {
                      const followMeta = FOLLOWUP_LABELS[finding.followUpStatus];
                      const isBusy = busyFindingKey === `${employee.id}:${finding.id}`;
                      return (
                        <div key={`${employee.id}-${finding.id}`} className="py-3.5 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-x-2 text-sm">
                              <span className="font-semibold text-[#14211B]">{employee.name}</span>
                              <span className="text-xs text-[#5B6A62] num-tabular">
                                {employee.employeeNo}
                              </span>
                              <span className="text-[#C5D0CA]" aria-hidden="true">·</span>
                              <span className="text-xs text-[#33433A]">{employee.departmentName}</span>
                              <span className="text-[#C5D0CA]" aria-hidden="true">·</span>
                              <span className="text-xs text-[#5B6A62] num-tabular">
                                {employee.sex === 'M' ? '男' : '女'} {employee.age}岁
                              </span>
                            </div>

                            <div className="flex items-center gap-2 text-xs">
                              <span className={SEVERITY_TEXT_STYLES[finding.severity]}>
                                {getSeverityLabel(finding.severity)}
                              </span>
                              <span className="text-[#C5D0CA]" aria-hidden="true">/</span>
                              <span className={`font-medium ${followMeta.tone}`}>
                                {followMeta.text}
                              </span>
                            </div>
                          </div>

                          <p className="text-xs text-[#33433A] leading-relaxed">
                            所见：{finding.detail}
                            {finding.metricText ? `（${finding.metricText}）` : ''} · 建议{' '}
                            {finding.recheckTimeframe} 内至 {finding.recheckDept} 复查
                          </p>

                          {finding.lastFollowUpNote && (
                            <p className="text-[11px] text-[#5B6A62]">
                              随访记录：{finding.lastFollowUpNote}
                            </p>
                          )}

                          {canDispatch && (
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              {finding.followUpStatus === 'pending' && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    handleQuickFollowUp(employee.id, finding.id, 'reminded')
                                  }
                                  className="px-2.5 py-1 text-xs font-medium border border-[#C5D0CA] hover:border-[#0F6B4B] text-[#14211B] rounded transition-colors cursor-pointer"
                                >
                                  发送复查提醒
                                </button>
                              )}
                              {finding.followUpStatus !== 'scheduled' &&
                                finding.followUpStatus !== 'reviewed' && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() =>
                                      handleQuickFollowUp(employee.id, finding.id, 'scheduled')
                                    }
                                    className="px-2.5 py-1 text-xs font-medium border border-[#C5D0CA] hover:border-[#1F5A99] text-[#1F5A99] rounded transition-colors cursor-pointer"
                                  >
                                    登记已预约复查
                                  </button>
                                )}
                              {finding.followUpStatus !== 'reviewed' && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    handleQuickFollowUp(employee.id, finding.id, 'reviewed')
                                  }
                                  className="px-2.5 py-1 text-xs font-medium border border-[#C5D0CA] hover:border-[#1E7A54] text-[#1E7A54] rounded transition-colors cursor-pointer inline-flex items-center gap-1"
                                >
                                  <CheckCircle2 className="w-3 h-3" />
                                  标记复查闭环
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            ) : (
              <div className="py-12 text-center text-sm text-[#5B6A62]">
                请在左侧选择任意阳性发现项目查看员工列表。
              </div>
            )}
          </section>
        </div>
      )}

      {/* ================= TAB 2: DEPARTMENT POSITIVE RATES + CROSS HEATMAP ================= */}
      {subTab === 'departments' && (
        <div className="space-y-6">
          <section className="bg-white border border-[#DDE5E0] rounded-lg p-6 space-y-4">
            <EditorialSectionHeader
              index="部门维度对比"
              title="各部门体检参检率与阳性发现率统计"
              subtitle="按阳性检出率降序排列，点击任意部门可聚焦该部门的阳性员工"
            />

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#C5D0CA] text-[#5B6A62]">
                    <th className="py-2.5 pr-4 font-medium">部门名称</th>
                    <th className="py-2.5 px-3 font-medium text-right">已检 / 在册</th>
                    <th className="py-2.5 px-3 font-medium text-right">参检率</th>
                    <th className="py-2.5 px-3 font-medium text-right">阳性人数</th>
                    <th className="py-2.5 px-3 font-medium w-44">部门阳性发现率</th>
                    <th className="py-2.5 px-3 font-medium text-right">高危重点</th>
                    <th className="py-2.5 px-3 font-medium">最高发阳性项目</th>
                    <th className="py-2.5 pl-3 font-medium text-right">家属建档员工</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4EAE7]">
                  {analytics.departmentStats.map((dept) => (
                    <tr key={dept.departmentId} className="hover:bg-[#F6F9F7]">
                      <td className="py-3 pr-4">
                        <button
                          type="button"
                          onClick={() => {
                            setFilters((prev) => ({ ...prev, departmentId: dept.departmentId }));
                            setSubTab('findings');
                          }}
                          className="font-semibold text-[#0F6B4B] hover:underline cursor-pointer text-left"
                        >
                          {dept.departmentName}
                        </button>
                      </td>
                      <td className="py-3 px-3 text-right num-tabular text-[#33433A]">
                        {dept.examinedCount} / {dept.totalEmployees}
                      </td>
                      <td className="py-3 px-3 text-right num-tabular text-[#33433A]">
                        {dept.participationRate}%
                      </td>
                      <td className="py-3 px-3 text-right num-tabular font-semibold text-[#14211B]">
                        {dept.positiveEmployeeCount} 人
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 bg-[#E4EAE7] rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                dept.positiveRate >= 75
                                  ? 'bg-[#D4562B]'
                                  : dept.positiveRate >= 50
                                  ? 'bg-[#B87900]'
                                  : 'bg-[#0F6B4B]'
                              }`}
                              style={{ width: `${Math.min(100, dept.positiveRate)}%` }}
                            />
                          </div>
                          <span className="num-tabular font-semibold text-[#14211B] w-11 text-right">
                            {dept.positiveRate}%
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right num-tabular font-semibold text-[#A11D2B]">
                        {dept.highRiskCount} 人
                      </td>
                      <td className="py-3 px-3 text-[#33433A]">
                        {dept.topFindingName}
                        {dept.topFindingRate > 0 && (
                          <span className="text-[#5B6A62] num-tabular ml-1">
                            ({dept.topFindingRate}%)
                          </span>
                        )}
                      </td>
                      <td className="py-3 pl-3 text-right num-tabular text-[#1E7A54]">
                        {dept.familyEnrolledEmployees} 人
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Department × Top Finding Cross Heatmap Matrix */}
          <section className="bg-white border border-[#DDE5E0] rounded-lg p-6 space-y-4">
            <EditorialSectionHeader
              index="交叉分布热力图"
              title="部门 × 高发阳性项目检出率矩阵"
              subtitle={
                currentAccount.role === 'enterprise_admin'
                  ? '颜色深浅对应部门内该阳性检出比例；为符合《个人信息保护法》防反推要求，已检人数少于 5 人的部门自动隐藏单项明细数值'
                  : '颜色深浅对应部门内该阳性检出比例，点击任意非零单元格直接穿透该部门对应阳性员工名单'
              }
            />

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#C5D0CA] text-[#5B6A62]">
                    <th className="py-2.5 pr-4 text-left font-medium">部门 \ 高发阳性</th>
                    {topMatrixFindings.map((f) => (
                      <th key={f.code} className="py-2.5 px-2 text-center font-medium min-w-[100px]">
                        {f.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4EAE7]">
                  {analytics.departmentStats.map((dept) => (
                    <tr key={dept.departmentId}>
                      <td className="py-2.5 pr-4 font-semibold text-[#14211B] whitespace-nowrap">
                        {dept.departmentName}
                        <span className="text-[#5B6A62] font-normal ml-1.5 num-tabular">
                          (n={dept.examinedCount})
                        </span>
                      </td>
                      {dept.smallSampleSuppressed ? (
                        <td
                          colSpan={Math.max(1, topMatrixFindings.length)}
                          className="p-2 text-center"
                        >
                          <div className="py-2 px-3 rounded bg-[#F6F9F7] border border-dashed border-[#C5D0CA] text-[#5B6A62] text-[11px]">
                            样本量不足 5 人（k-匿名隐私保护：为防止反推个人健康信息，已隐藏部门单项阳性检出率）
                          </div>
                        </td>
                      ) : (
                        topMatrixFindings.map((f) => {
                          const cell = dept.findingRates[f.code];
                          const count = cell?.count || 0;
                          const rate = cell?.rate || 0;
                          return (
                            <td key={f.code} className="p-1.5 text-center">
                              {count > 0 ? (
                                canViewDetails ? (
                                  <button
                                    type="button"
                                    onClick={() => drillFromHeatmap(dept.departmentId, f.code)}
                                    className={`w-full py-2 px-2 rounded transition-opacity hover:opacity-85 cursor-pointer num-tabular ${heatCellTone(rate)}`}
                                    title={`查看 ${dept.departmentName} 检出 ${f.name} 的 ${count} 位员工`}
                                  >
                                    <div className="text-xs font-semibold">{rate}%</div>
                                    <div className="text-[11px] opacity-85">{count} 人</div>
                                  </button>
                                ) : (
                                  <div
                                    className={`w-full py-2 px-2 rounded num-tabular ${heatCellTone(rate)}`}
                                  >
                                    <div className="text-xs font-semibold">{rate}%</div>
                                    <div className="text-[11px] opacity-85">{count} 人</div>
                                  </div>
                                )
                              ) : (
                                <div className="py-2 px-2 rounded bg-[#F6F9F7] text-[#5B6A62]/60 num-tabular">
                                  0%
                                </div>
                              )}
                            </td>
                          );
                        })
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* ================= TAB 3: DEMOGRAPHICS & YEARLY TREND ================= */}
      {subTab === 'demographics' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Age Group Breakdown */}
          <section className="bg-white border border-[#DDE5E0] rounded-lg p-6 space-y-4">
            <EditorialSectionHeader
              index="年龄分层分析"
              title="各年龄段阳性检出率与人均阳性数"
              subtitle="识别中青年高发代谢风险与 40 岁以上心血管/结节跃升拐点"
            />
            <div className="space-y-3.5">
              {analytics.ageGroupStats.map((ag) => (
                <div key={ag.key} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#14211B]">{ag.label}</span>
                    <span className="text-[#4A5850] num-tabular">
                      阳性 {ag.positiveEmployeeCount}/{ag.examinedCount} 人 · 检出率{' '}
                      <strong className="text-[#14211B]">{ag.positiveRate}%</strong> · 均{' '}
                      {ag.avgFindingsPerPositive} 项/人
                    </span>
                  </div>
                  <div className="h-2.5 bg-[#E4EAE7] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#2F5A85] rounded-full"
                      style={{ width: `${Math.min(100, ag.positiveRate)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Gender Breakdown + System Category Share */}
          <section className="bg-white border border-[#DDE5E0] rounded-lg p-6 space-y-5">
            <EditorialSectionHeader
              index="性别与系统分布"
              title="性别维度阳性率与生理系统构成"
              subtitle="对比男女员工阳性负荷差异，辅助定制性别差异化体检加项"
            />
            <div className="grid grid-cols-2 gap-4">
              {analytics.genderStats.map((gs) => (
                <div key={gs.key} className="p-4 bg-[#F6F9F7] border border-[#DDE5E0] rounded-md space-y-1">
                  <div className="text-xs text-[#5B6A62]">{gs.label}</div>
                  <div className="text-xl font-bold text-[#14211B] num-tabular">
                    {gs.positiveRate}%
                  </div>
                  <div className="text-xs text-[#4A5850] num-tabular">
                    {gs.positiveEmployeeCount}/{gs.examinedCount} 已检阳性 · 人均{' '}
                    {gs.avgFindingsPerPositive} 项
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-2.5 pt-2 border-t border-[#E4EAE7]">
              <div className="text-xs font-semibold text-[#14211B]">阳性项目按系统分类占比</div>
              {analytics.categoryDistribution.map((cat) => (
                <div key={cat.category} className="flex items-center gap-3 text-xs">
                  <span className="w-24 text-[#33433A] shrink-0">{cat.category}</span>
                  <div className="flex-1 h-2 bg-[#E4EAE7] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#0F6B4B] rounded-full"
                      style={{ width: `${Math.min(100, cat.share)}%` }}
                    />
                  </div>
                  <span className="w-20 text-right num-tabular text-[#4A5850]">
                    {cat.count} 项 ({cat.share}%)
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* 3-Year Longitudinal Trend */}
          <section className="lg:col-span-2 bg-white border border-[#DDE5E0] rounded-lg p-6 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <EditorialSectionHeader
                index="跨年度纵深对比"
                title="2024 – 2026 企业阳性检出率与阳性总项次演变"
                subtitle="追踪连续三年企业群体健康基线变化，评估年度健康干预项目投入产出"
              />
              <TrendingUp className="w-5 h-5 text-[#0F6B4B] shrink-0" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {analytics.yearlyTrend.map((pt, i) => {
                const prev = i > 0 ? analytics.yearlyTrend[i - 1] : null;
                const delta = prev ? Math.round((pt.positiveRate - prev.positiveRate) * 10) / 10 : null;
                return (
                  <div
                    key={pt.year}
                    className={`p-4 rounded-md border ${
                      pt.year === 2026
                        ? 'border-[#0F6B4B] bg-[#EAF6F0]/40'
                        : 'border-[#DDE5E0] bg-[#F6F9F7]'
                    } space-y-1.5`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#14211B] num-tabular">{pt.year} 年度</span>
                      {delta !== null && (
                        <span
                          className={`num-tabular font-medium ${
                            delta > 0 ? 'text-[#A93A14]' : 'text-[#1E7A54]'
                          }`}
                        >
                          较上年 {delta > 0 ? `+${delta}` : delta}%
                        </span>
                      )}
                    </div>
                    <div className="text-2xl font-bold text-[#14211B] num-tabular">
                      {pt.positiveRate}%
                    </div>
                    <div className="text-xs text-[#4A5850] num-tabular">
                      已检 {pt.examinedCount} 人 · 阳性 {pt.positiveEmployeeCount} 人 · 共{' '}
                      {pt.totalFindings} 项次
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* ================= TAB 4: EMPLOYEE ROSTER & CAMPAIGNS ================= */}
      {subTab === 'roster' && (
        <div className="space-y-6">
          <section className="bg-white border border-[#DDE5E0] rounded-lg p-6 space-y-4">
            <EditorialSectionHeader
              index="本企业员工花名册"
              title={`${enterprise.shortName}员工体检与家属建档台账`}
              subtitle="展示员工本年度团检结论与家属关怀覆盖人数（家属个人病史与心理筛查严格隔离，仅员工本人可查）"
            />

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#C5D0CA] text-[#5B6A62]">
                    <th className="py-2.5 pr-3 font-medium">姓名 / 工号</th>
                    <th className="py-2.5 px-3 font-medium">部门 / 岗位</th>
                    <th className="py-2.5 px-3 font-medium">性别 / 年龄</th>
                    <th className="py-2.5 px-3 font-medium">体检状态</th>
                    <th className="py-2.5 px-3 font-medium">阳性发现摘要</th>
                    <th className="py-2.5 pl-3 font-medium text-right">家属关怀档案</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4EAE7]">
                  {filteredEmployees.map((emp) => (
                    <tr key={emp.id} className="hover:bg-[#F6F9F7]">
                      <td className="py-3 pr-3 whitespace-nowrap">
                        <div className="font-semibold text-[#14211B]">{emp.name}</div>
                        <div className="text-[11px] text-[#5B6A62] num-tabular">{emp.employeeNo}</div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="text-[#14211B]">{emp.departmentName}</div>
                        <div className="text-[11px] text-[#5B6A62]">{emp.jobTitle}</div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap num-tabular text-[#33433A]">
                        {emp.sex === 'M' ? '男' : '女'} · {emp.age}岁
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={
                            emp.examStatus === 'completed'
                              ? 'text-[#1E7A54] font-medium'
                              : emp.examStatus === 'scheduled'
                              ? 'text-[#1F5A99]'
                              : 'text-[#8A5A00]'
                          }
                        >
                          {emp.examStatus === 'completed'
                            ? `已检 (${emp.examDate || '2026'})`
                            : emp.examStatus === 'scheduled'
                            ? '已预约待检'
                            : '未预约'}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        {emp.findings.length === 0 ? (
                          <span className="text-[#5B6A62]">暂无阳性发现</span>
                        ) : (
                          <div className="space-y-0.5">
                            {emp.findings.map((f) => (
                              <div key={f.id} className="text-[#33433A]">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedFindingCode(f.code);
                                    setSubTab('findings');
                                  }}
                                  className={`hover:underline cursor-pointer ${SEVERITY_TEXT_STYLES[f.severity]}`}
                                >
                                  {f.name}
                                </button>
                                <span className="text-[#5B6A62]">
                                  {' '}
                                  — {f.metricText || f.detail}（{FOLLOWUP_LABELS[f.followUpStatus].text}）
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="py-3 pl-3 text-right whitespace-nowrap num-tabular">
                        <span className="inline-flex items-center gap-1 text-[#0F6B4B]">
                          <Users className="w-3.5 h-3.5" />
                          {emp.familyMemberCount} 位家属
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Dispatched Enterprise Follow-Up Campaigns */}
          <section className="bg-white border border-[#DDE5E0] rounded-lg p-6 space-y-4">
            <EditorialSectionHeader
              index="企业专项随访记录"
              title="已下发的阳性复查与健康干预计划"
              subtitle="同步推送至对应员工的 Web 端与微信小程序端，持续追踪复查闭环"
            />
            {campaigns.length === 0 ? (
              <p className="text-xs text-[#5B6A62] py-6">暂未下发企业随访计划。</p>
            ) : (
              <div className="divide-y divide-[#E4EAE7] border-t border-b border-[#E4EAE7]">
                {campaigns.map((camp) => (
                  <div key={camp.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div className="space-y-1">
                      <div className="text-sm font-semibold text-[#14211B]">{camp.title}</div>
                      <p className="text-xs text-[#4A5850]">{camp.note}</p>
                      <div className="text-[11px] text-[#5B6A62] num-tabular">
                        渠道：{camp.channel} · 覆盖 {camp.targetEmployeeIds.length} 位员工 · 发起人：
                        {camp.createdBy} · {camp.createdAt}
                      </div>
                    </div>
                    <span className="text-xs font-medium text-[#0F6B4B] whitespace-nowrap shrink-0">
                      执行中
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ================= TAB 5: ANNUAL GROUP HEALTH REPORT (1 / YEAR) ================= */}
      {subTab === 'group_report' && (
        <EnterpriseGroupReportPanel
          enterprise={enterprise}
          analytics={analytics}
          slaSummary={slaSummary}
          canExport={canExport}
        />
      )}

      {/* ================= TAB 6: ANNUAL SLA FULFILLMENT & STRATIFIED FOLLOW-UP ================= */}
      {subTab === 'sla' && (
        <EnterpriseSlaPanel
          enterprise={enterprise}
          employees={employees}
          slaSummary={slaSummary}
          desensitizedActive={desensitizedActive}
          currentAccount={currentAccount}
          onRecordFollowUp={onRecordSlaFollowUp}
          onRecordReeval={onRecordSlaReeval}
        />
      )}
    </div>
  );
};
