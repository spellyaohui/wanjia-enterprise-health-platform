import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ClipboardPlus,
  KeyRound,
  Plus,
  ShieldCheck,
  UserCog,
  UserPlus,
} from 'lucide-react';
import type {
  EnterpriseAdminPermissions,
  FindingSeverity,
  InstitutionPortalPayload,
} from '../types/enterprise';
import { getSeverityLabel } from '../core/enterpriseEngine';
import { EditorialSectionHeader } from '../components/ui/ClinicalPrimitives';

type InstTab = 'overview' | 'admins' | 'enterprises' | 'findings_push';

interface InstitutionAdminViewProps {
  portal: InstitutionPortalPayload;
  onInspectEnterprise: (enterpriseId: string) => void;
  onCreateEnterprise: (payload: {
    name: string;
    shortName?: string;
    industry: string;
    city: string;
    checkupPackage: string;
    examQuota: number;
    departmentNames: string[];
  }) => Promise<void>;
  onUpdateEnterprise: (
    enterpriseId: string,
    payload: {
      status?: 'active' | 'paused';
      desensitizedMode?: boolean;
      groupReportIssuedAt?: string;
      checkupPackage?: string;
      examQuota?: number;
      addDepartmentName?: string;
    }
  ) => Promise<void>;
  onAssignEnterpriseAdmin: (payload: {
    enterpriseId: string;
    displayName: string;
    username: string;
    password: string;
    roleTitle: string;
    phone: string;
    permissions: EnterpriseAdminPermissions;
  }) => Promise<void>;
  onUpdateEnterpriseAdmin: (
    accountId: string,
    payload: {
      status?: 'active' | 'disabled';
      enterpriseId?: string;
      permissions?: Partial<EnterpriseAdminPermissions>;
      newPassword?: string;
    }
  ) => Promise<void>;
  onCreateEmployee: (payload: {
    enterpriseId: string;
    departmentId: string;
    name: string;
    sex: 'M' | 'F';
    age: number;
    jobTitle: string;
    phone: string;
  }) => Promise<void>;
  onPushEmployeeFinding: (
    employeeId: string,
    payload: {
      code: string;
      severity: FindingSeverity;
      detail: string;
      metricText?: string;
    }
  ) => Promise<void>;
}

export const InstitutionAdminView: React.FC<InstitutionAdminViewProps> = ({
  portal,
  onInspectEnterprise,
  onCreateEnterprise,
  onUpdateEnterprise,
  onAssignEnterpriseAdmin,
  onUpdateEnterpriseAdmin,
  onCreateEmployee,
  onPushEmployeeFinding,
}) => {
  const [activeTab, setActiveTab] = useState<InstTab>('overview');

  // Assign Enterprise Admin form state
  const [adminEntId, setAdminEntId] = useState(portal.enterprises[0]?.id || '');
  const [adminName, setAdminName] = useState('');
  const [adminUsername, setAdminUsername] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminTitle, setAdminTitle] = useState('企业健康管理负责人');
  const [adminPhone, setAdminPhone] = useState('');
  const [adminPerms, setAdminPerms] = useState<EnterpriseAdminPermissions>({
    viewPositiveStats: true,
    viewEmployeeFindingDetails: true,
    dispatchFollowUp: true,
    exportSummaryReport: true,
  });
  const [adminSaving, setAdminSaving] = useState(false);
  const [adminError, setAdminError] = useState('');

  // Create Enterprise form state
  const [entName, setEntName] = useState('');
  const [entShortName, setEntShortName] = useState('');
  const [entIndustry, setEntIndustry] = useState('科技与智能制造');
  const [entCity, setEntCity] = useState('上海');
  const [entPackage, setEntPackage] = useState('2026 企业员工深度慢病+早筛套餐');
  const [entQuota, setEntQuota] = useState(150);
  const [entDeptsText, setEntDeptsText] = useState('研发中心, 市场销售部, 运营支持部, 职能管理部');
  const [entSaving, setEntSaving] = useState(false);
  const [entError, setEntError] = useState('');

  // Add department inline per enterprise
  const [deptDrafts, setDeptDrafts] = useState<Record<string, string>>({});

  // Push Positive Finding form state
  const [pushEntId, setPushEntId] = useState(portal.enterprises[0]?.id || '');
  const [pushEmpId, setPushEmpId] = useState('');
  const [pushFindingCode, setPushFindingCode] = useState(portal.catalog[0]?.code || 'FATTY_LIVER');
  const [pushSeverity, setPushSeverity] = useState<FindingSeverity>('high');
  const [pushDetail, setPushDetail] = useState('');
  const [pushMetric, setPushMetric] = useState('');
  const [pushSaving, setPushSaving] = useState(false);
  const [pushError, setPushError] = useState('');

  // Quick Add Employee form state
  const [newEmpName, setNewEmpName] = useState('');
  const [newEmpSex, setNewEmpSex] = useState<'M' | 'F'>('M');
  const [newEmpAge, setNewEmpAge] = useState(34);
  const [newEmpDeptId, setNewEmpDeptId] = useState('');
  const [newEmpTitle, setNewEmpTitle] = useState('资深工程师');
  const [newEmpPhone, setNewEmpPhone] = useState('');
  const [newEmpSaving, setNewEmpSaving] = useState(false);
  const [newEmpError, setNewEmpError] = useState('');

  const [busyId, setBusyId] = useState<string | null>(null);

  const enterpriseAdminAccounts = useMemo(
    () => portal.accounts.filter((a) => a.role === 'enterprise_admin'),
    [portal.accounts]
  );

  const selectedPushEnterprise = useMemo(
    () => portal.enterprises.find((e) => e.id === pushEntId) || portal.enterprises[0],
    [portal.enterprises, pushEntId]
  );

  const pushEnterpriseEmployees = useMemo(
    () =>
      selectedPushEnterprise
        ? portal.employees.filter((e) => e.enterpriseId === selectedPushEnterprise.id)
        : [],
    [portal.employees, selectedPushEnterprise]
  );

  const effectivePushEmpId = useMemo(() => {
    if (pushEmpId && pushEnterpriseEmployees.some((e) => e.id === pushEmpId)) return pushEmpId;
    return pushEnterpriseEmployees[0]?.id || '';
  }, [pushEmpId, pushEnterpriseEmployees]);

  async function handleAssignAdminSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAdminError('');
    const pwd = adminPassword.trim();
    if (
      !adminEntId ||
      !adminName.trim() ||
      !adminUsername.trim() ||
      pwd.length < 8 ||
      !/[A-Za-z]/.test(pwd) ||
      !/[0-9]/.test(pwd)
    ) {
      setAdminError('请选择企业，填写负责人姓名、登录账号，并设置至少 8 位且包含字母与数字的初始密码。');
      return;
    }
    try {
      setAdminSaving(true);
      await onAssignEnterpriseAdmin({
        enterpriseId: adminEntId,
        displayName: adminName.trim(),
        username: adminUsername.trim().toLowerCase(),
        password: adminPassword.trim(),
        roleTitle: adminTitle.trim() || '企业健康管理负责人',
        phone: adminPhone.trim(),
        permissions: adminPerms,
      });
      setAdminName('');
      setAdminUsername('');
      setAdminPassword('');
      setAdminPhone('');
    } catch (err) {
      setAdminError(err instanceof Error ? err.message : '分配企业负责人失败。');
    } finally {
      setAdminSaving(false);
    }
  }

  async function handleCreateEnterpriseSubmit(e: React.FormEvent) {
    e.preventDefault();
    setEntError('');
    if (!entName.trim()) {
      setEntError('请填写合作企业全称。');
      return;
    }
    const departmentNames = entDeptsText
      .split(/[,，、\n]/)
      .map((s) => s.trim())
      .filter(Boolean);
    try {
      setEntSaving(true);
      await onCreateEnterprise({
        name: entName.trim(),
        shortName: entShortName.trim() || undefined,
        industry: entIndustry.trim() || '综合行业',
        city: entCity.trim() || '上海',
        checkupPackage: entPackage.trim() || '2026 标准企健套餐',
        examQuota: Number(entQuota) || 100,
        departmentNames: departmentNames.length > 0 ? departmentNames : ['综合管理部'],
      });
      setEntName('');
      setEntShortName('');
    } catch (err) {
      setEntError(err instanceof Error ? err.message : '创建合作企业失败。');
    } finally {
      setEntSaving(false);
    }
  }

  async function handlePushFindingSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPushError('');
    if (!effectivePushEmpId || !pushDetail.trim()) {
      setPushError('请选择目标员工并填写具体阳性所见描述。');
      return;
    }
    try {
      setPushSaving(true);
      await onPushEmployeeFinding(effectivePushEmpId, {
        code: pushFindingCode,
        severity: pushSeverity,
        detail: pushDetail.trim(),
        metricText: pushMetric.trim() || undefined,
      });
      setPushDetail('');
      setPushMetric('');
    } catch (err) {
      setPushError(err instanceof Error ? err.message : '回传阳性发现失败。');
    } finally {
      setPushSaving(false);
    }
  }

  async function handleCreateEmployeeSubmit(e: React.FormEvent) {
    e.preventDefault();
    setNewEmpError('');
    if (!selectedPushEnterprise || !newEmpName.trim()) {
      setNewEmpError('请填写员工姓名。');
      return;
    }
    const deptId =
      newEmpDeptId && selectedPushEnterprise.departments.some((d) => d.id === newEmpDeptId)
        ? newEmpDeptId
        : selectedPushEnterprise.departments[0]?.id || '';
    try {
      setNewEmpSaving(true);
      await onCreateEmployee({
        enterpriseId: selectedPushEnterprise.id,
        departmentId: deptId,
        name: newEmpName.trim(),
        sex: newEmpSex,
        age: Number(newEmpAge) || 30,
        jobTitle: newEmpTitle.trim() || '员工',
        phone: newEmpPhone.trim(),
      });
      setNewEmpName('');
      setNewEmpPhone('');
    } catch (err) {
      setNewEmpError(err instanceof Error ? err.message : '新增员工失败。');
    } finally {
      setNewEmpSaving(false);
    }
  }

  const { overview } = portal;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white border border-[#DDE5E0] rounded-lg p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs text-[#0F6B4B] font-medium">
              <ShieldCheck className="w-4 h-4" />
              <span>万佳体检机构管理端 · 全局最高权限总控台</span>
            </div>
            <h1 className="font-editorial text-2xl font-bold text-[#14211B]">
              合作企业健康管理与负责人分配中心
            </h1>
            <p className="text-xs text-[#4A5850]">
              统一管理所有签约合作企业、指派及授权各企业内部健康管理负责人、实时回传体检阳性发现，并具备全部员工与多代家庭档案穿透权限。
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('admins')}
              className="h-9 px-3.5 text-xs font-medium bg-[#0F6B4B] hover:bg-[#0B533A] text-white rounded-md inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5" />
              分配企业负责人
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('findings_push')}
              className="h-9 px-3.5 text-xs font-medium border border-[#C5D0CA] bg-white hover:bg-[#F6F9F7] text-[#14211B] rounded-md inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ClipboardPlus className="w-3.5 h-3.5 text-[#0F6B4B]" />
              录入体检阳性回传
            </button>
          </div>
        </div>

        {/* 4 Global KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 pt-3 border-t border-[#E4EAE7]">
          <div className="p-4 bg-[#F6F9F7] border border-[#DDE5E0] rounded-md space-y-1">
            <div className="text-xs text-[#5B6A62]">合作签约企业</div>
            <div className="text-2xl font-bold text-[#14211B] num-tabular">
              {overview.activeEnterprises} / {overview.totalEnterprises} 家
            </div>
            <div className="text-xs text-[#4A5850] num-tabular">
              已分配企业健康负责人 {overview.totalEnterpriseAdmins} 位
            </div>
          </div>

          <div className="p-4 bg-[#F6F9F7] border border-[#DDE5E0] rounded-md space-y-1">
            <div className="text-xs text-[#5B6A62]">覆盖企业员工与参检率</div>
            <div className="text-2xl font-bold text-[#14211B] num-tabular">
              {overview.totalEmployees} 人 · {overview.overallParticipationRate}%
            </div>
            <div className="text-xs text-[#4A5850] num-tabular">
              本年度已完成团检 {overview.totalExamined} 人
            </div>
          </div>

          <div className="p-4 bg-[#F6F9F7] border border-[#DDE5E0] rounded-md space-y-1">
            <div className="text-xs text-[#5B6A62]">全机构总体阳性发现率</div>
            <div className="text-2xl font-bold text-[#A93A14] num-tabular">
              {overview.overallPositiveRate}%
            </div>
            <div className="text-xs text-[#A11D2B] num-tabular">
              危急 / 高危重点待管 {overview.totalCriticalOrHigh} 人
            </div>
          </div>

          <div className="p-4 bg-[#F6F9F7] border border-[#DDE5E0] rounded-md space-y-1">
            <div className="text-xs text-[#5B6A62]">员工家属家庭健康建档</div>
            <div className="text-2xl font-bold text-[#1E7A54] num-tabular">
              {overview.totalFamilyMembersCovered} 位家属
            </div>
            <div className="text-xs text-[#4A5850]">
              企业团检自动延伸多代家庭慢病守护
            </div>
          </div>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div
        role="tablist"
        aria-label="体检机构管理模块"
        className="flex flex-wrap items-center gap-1 p-1 bg-[#E4EAE7]/70 rounded-lg w-fit"
      >
        {(
          [
            { id: 'overview', label: '机构全局总览与企业对比' },
            { id: 'admins', label: `企业健康负责人分配 (${enterpriseAdminAccounts.length})` },
            { id: 'enterprises', label: `合作企业与部门架构 (${portal.enterprises.length})` },
            { id: 'findings_push', label: '体检阳性回传与员工建档' },
          ] as { id: InstTab; label: string }[]
        ).map((t) => {
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(t.id)}
              className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-white text-[#14211B] shadow-xs'
                  : 'text-[#4A5850] hover:text-[#14211B]'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* ================= TAB 1: GLOBAL OVERVIEW ================= */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <section className="bg-white border border-[#DDE5E0] rounded-lg p-6 space-y-4">
            <EditorialSectionHeader
              index="跨企业运营矩阵"
              title="合作企业体检参检率、阳性发现率与负责人配置总表"
              subtitle="点击「查看该企业多维统计」可直接穿透该企业的阳性排行、部门热力图与阳性员工名单"
            />
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#C5D0CA] text-[#5B6A62]">
                    <th className="py-2.5 pr-4 font-medium">合作企业</th>
                    <th className="py-2.5 px-3 font-medium">已分配企业负责人</th>
                    <th className="py-2.5 px-3 font-medium text-right">已检 / 在册</th>
                    <th className="py-2.5 px-3 font-medium text-right">阳性发现率</th>
                    <th className="py-2.5 px-3 font-medium text-right">高危重点</th>
                    <th className="py-2.5 px-3 font-medium">最高发阳性项目</th>
                    <th className="py-2.5 px-3 font-medium text-right">家属建档</th>
                    <th className="py-2.5 pl-3 font-medium text-right">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4EAE7]">
                  {overview.enterpriseMetrics.map((m) => (
                    <tr key={m.enterprise.id} className="hover:bg-[#F6F9F7]">
                      <td className="py-3.5 pr-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-[#14211B]">{m.enterprise.name}</span>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateEnterprise(m.enterprise.id, {
                                desensitizedMode: !m.enterprise.desensitizedMode,
                              })
                            }
                            className={`text-[10px] font-medium px-1.5 py-0.5 rounded border cursor-pointer transition-colors ${
                              m.enterprise.desensitizedMode
                                ? 'bg-[#EDF4FA] text-[#244F7A] border-[#C4D8EC]'
                                : 'bg-[#F6F9F7] text-[#5B6A62] border-[#DDE5E0] hover:border-[#0F6B4B]'
                            }`}
                            title="点击切换该企业管理端是否开启隐私脱敏合规模式"
                          >
                            {m.enterprise.desensitizedMode ? '脱敏合规模式' : '实名协同模式'}
                          </button>
                        </div>
                        <div className="text-[11px] text-[#5B6A62]">
                          {m.enterprise.industry} · {m.enterprise.city} ·{' '}
                          {m.enterprise.status === 'active' ? '正常服务' : '已暂停'}
                        </div>
                      </td>
                      <td className="py-3.5 px-3">
                        {m.assignedAdmins.length === 0 ? (
                          <span className="text-[#A93A14] font-medium">暂未分配负责人</span>
                        ) : (
                          <div className="space-y-0.5">
                            {m.assignedAdmins.map((ad) => (
                              <div key={ad.id} className="text-[#14211B]">
                                {ad.displayName}{' '}
                                <span className="text-[#5B6A62] num-tabular">({ad.username})</span>
                                {ad.status === 'disabled' && (
                                  <span className="text-[#A11D2B] ml-1">[已停用]</span>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-3 text-right num-tabular text-[#33433A]">
                        {m.examinedCount}/{m.totalEmployees} ({m.participationRate}%)
                      </td>
                      <td className="py-3.5 px-3 text-right num-tabular font-semibold text-[#A93A14]">
                        {m.positiveRate}%
                      </td>
                      <td className="py-3.5 px-3 text-right num-tabular font-semibold text-[#A11D2B]">
                        {m.criticalOrHighCount} 人
                      </td>
                      <td className="py-3.5 px-3 text-[#33433A]">
                        {m.topFindingName}{' '}
                        <span className="text-[#5B6A62] num-tabular">({m.topFindingRate}%)</span>
                      </td>
                      <td className="py-3.5 px-3 text-right num-tabular text-[#1E7A54]">
                        {m.familyMembersCovered} 人
                      </td>
                      <td className="py-3.5 pl-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onInspectEnterprise(m.enterprise.id)}
                          className="text-xs font-medium text-[#0F6B4B] hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          查看该企业统计
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="bg-white border border-[#DDE5E0] rounded-lg p-6 space-y-4">
            <EditorialSectionHeader
              index="全机构临床流行病学排行"
              title="跨企业高发阳性发现 Top 8 分布"
              subtitle="汇总全部签约企业本年度已检样本，辅助机构配置重点随访专科资源"
            />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3">
              {overview.globalTopFindings.map((item, idx) => (
                <div key={item.code} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#14211B]">
                      <span className="text-[#5B6A62] num-tabular mr-2">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      {item.name}
                      <span className="text-[#5B6A62] ml-1.5">· {item.category}</span>
                    </span>
                    <span className="num-tabular font-semibold text-[#14211B]">
                      {item.count} 人 ({item.rate}%)
                    </span>
                  </div>
                  <div className="h-2 bg-[#E4EAE7] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#0F6B4B] rounded-full"
                      style={{ width: `${Math.min(100, Math.max(5, item.rate))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* ================= TAB 2: ASSIGN & MANAGE ENTERPRISE ADMINS ================= */}
      {activeTab === 'admins' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Existing Enterprise Admin Accounts */}
          <section className="xl:col-span-7 bg-white border border-[#DDE5E0] rounded-lg p-6 space-y-4">
            <EditorialSectionHeader
              index="企业端账号与权限治理"
              title="已分配的对方企业健康管理负责人"
              subtitle="体检机构可实时调整负责人归属企业、精细开关数据权限或一键停用账号，Web 端与微信小程序同步生效"
            />

            <div className="divide-y divide-[#E4EAE7] border-t border-b border-[#E4EAE7]">
              {enterpriseAdminAccounts.map((acc) => {
                const isBusy = busyId === acc.id;
                const perms = acc.permissions || {
                  viewPositiveStats: true,
                  viewEmployeeFindingDetails: true,
                  dispatchFollowUp: true,
                  exportSummaryReport: true,
                };
                return (
                  <div key={acc.id} className="py-4 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-x-2 text-sm">
                          <span className="font-semibold text-[#14211B]">{acc.displayName}</span>
                          <span className="text-xs text-[#5B6A62] num-tabular">
                            账号 {acc.username}
                          </span>
                          <span className="text-[#C5D0CA]" aria-hidden="true">·</span>
                          <span
                            className={`text-xs font-medium ${
                              acc.status === 'active' ? 'text-[#1E7A54]' : 'text-[#A11D2B]'
                            }`}
                          >
                            {acc.status === 'active' ? '正常启用' : '已停用'}
                          </span>
                        </div>
                        <div className="text-xs text-[#4A5850]">
                          {acc.roleTitle} · 电话 {acc.phone} · 分配人：{acc.assignedBy || '系统初始化'}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <select
                          aria-label={`调整 ${acc.displayName} 归属企业`}
                          disabled={isBusy}
                          value={acc.enterpriseId || ''}
                          onChange={async (e) => {
                            try {
                              setBusyId(acc.id);
                              await onUpdateEnterpriseAdmin(acc.id, {
                                enterpriseId: e.target.value,
                              });
                            } finally {
                              setBusyId(null);
                            }
                          }}
                          className="h-8 px-2.5 text-xs bg-[#F6F9F7] border border-[#C5D0CA] rounded-md text-[#14211B]"
                        >
                          {portal.enterprises.map((ent) => (
                            <option key={ent.id} value={ent.id}>
                              {ent.name}
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={async () => {
                            try {
                              setBusyId(acc.id);
                              await onUpdateEnterpriseAdmin(acc.id, {
                                status: acc.status === 'active' ? 'disabled' : 'active',
                              });
                            } finally {
                              setBusyId(null);
                            }
                          }}
                          className={`h-8 px-3 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                            acc.status === 'active'
                              ? 'border-[#F5C2C8] text-[#A11D2B] hover:bg-[#FBE3E6]'
                              : 'border-[#0F6B4B] text-[#0F6B4B] hover:bg-[#EAF6F0]'
                          }`}
                        >
                          {acc.status === 'active' ? '停用账号' : '恢复启用'}
                        </button>
                      </div>
                    </div>

                    {/* Granular permission toggles */}
                    <div className="flex flex-wrap items-center gap-4 text-xs text-[#33433A] pt-1">
                      {(
                        [
                          { key: 'viewPositiveStats', label: '阳性多维统计' },
                          { key: 'viewEmployeeFindingDetails', label: '查看阳性员工明细' },
                          { key: 'dispatchFollowUp', label: '发起复查随访催办' },
                          { key: 'exportSummaryReport', label: '导出统计报表' },
                        ] as const
                      ).map((p) => (
                        <label key={p.key} className="inline-flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            disabled={isBusy}
                            checked={Boolean(perms[p.key])}
                            onChange={async (e) => {
                              try {
                                setBusyId(acc.id);
                                await onUpdateEnterpriseAdmin(acc.id, {
                                  permissions: { [p.key]: e.target.checked },
                                });
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            className="accent-[#0F6B4B] rounded cursor-pointer"
                          />
                          <span>{p.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Assign New Enterprise Admin Form */}
          <section className="xl:col-span-5 bg-white border border-[#DDE5E0] rounded-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <EditorialSectionHeader
                index="新建并分配账号"
                title="指派对方企业健康管理负责人"
                subtitle="创建后该负责人立即可在 Web 端与小程序端使用此账号密码登录"
              />
              <UserCog className="w-5 h-5 text-[#0F6B4B] shrink-0" />
            </div>

            <form onSubmit={handleAssignAdminSubmit} className="space-y-3.5">
              <div>
                <label htmlFor="assign-ent" className="block text-xs font-medium text-[#33433A] mb-1">
                  分配至合作企业
                </label>
                <select
                  id="assign-ent"
                  value={adminEntId}
                  onChange={(e) => setAdminEntId(e.target.value)}
                  className="w-full h-9 px-3 text-xs bg-[#F6F9F7] border border-[#C5D0CA] rounded-md text-[#14211B]"
                >
                  {portal.enterprises.map((ent) => (
                    <option key={ent.id} value={ent.id}>
                      {ent.name}（{ent.shortName}）
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="assign-name" className="block text-xs font-medium text-[#33433A] mb-1">
                    负责人姓名
                  </label>
                  <input
                    id="assign-name"
                    type="text"
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    placeholder="如：陈晓峰"
                    className="w-full h-9 px-3 text-xs bg-[#F6F9F7] border border-[#C5D0CA] rounded-md text-[#14211B] focus:bg-white focus:border-[#0F6B4B] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="assign-title" className="block text-xs font-medium text-[#33433A] mb-1">
                    企业职务
                  </label>
                  <input
                    id="assign-title"
                    type="text"
                    value={adminTitle}
                    onChange={(e) => setAdminTitle(e.target.value)}
                    placeholder="HR健康福利负责人"
                    className="w-full h-9 px-3 text-xs bg-[#F6F9F7] border border-[#C5D0CA] rounded-md text-[#14211B] focus:bg-white focus:border-[#0F6B4B] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="assign-username" className="block text-xs font-medium text-[#33433A] mb-1">
                    登录账号（英文/数字）
                  </label>
                  <input
                    id="assign-username"
                    type="text"
                    value={adminUsername}
                    onChange={(e) => setAdminUsername(e.target.value)}
                    placeholder="如：hr_mingyuan2"
                    className="w-full h-9 px-3 text-xs bg-[#F6F9F7] border border-[#C5D0CA] rounded-md text-[#14211B] focus:bg-white focus:border-[#0F6B4B] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="assign-password" className="block text-xs font-medium text-[#33433A] mb-1">
                    初始登录密码（≥8位含字母与数字）
                  </label>
                  <input
                    id="assign-password"
                    type="password"
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="至少 8 位含字母与数字"
                    className="w-full h-9 px-3 text-xs bg-[#F6F9F7] border border-[#C5D0CA] rounded-md text-[#14211B] focus:bg-white focus:border-[#0F6B4B] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="assign-phone" className="block text-xs font-medium text-[#33433A] mb-1">
                  联系电话
                </label>
                <input
                  id="assign-phone"
                  type="text"
                  value={adminPhone}
                  onChange={(e) => setAdminPhone(e.target.value)}
                  placeholder="138-0000-0000"
                  className="w-full h-9 px-3 text-xs bg-[#F6F9F7] border border-[#C5D0CA] rounded-md text-[#14211B] focus:bg-white focus:border-[#0F6B4B] focus:outline-none"
                />
              </div>

              <fieldset className="pt-2 border-t border-[#E4EAE7] space-y-2">
                <legend className="text-xs font-medium text-[#33433A]">授予企业管理权限</legend>
                <div className="grid grid-cols-2 gap-2 text-xs text-[#33433A]">
                  {(
                    [
                      { key: 'viewPositiveStats', label: '阳性多维统计' },
                      { key: 'viewEmployeeFindingDetails', label: '查看阳性员工明细' },
                      { key: 'dispatchFollowUp', label: '发起随访催办' },
                      { key: 'exportSummaryReport', label: '导出统计报表' },
                    ] as const
                  ).map((p) => (
                    <label key={p.key} className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={adminPerms[p.key]}
                        onChange={(e) =>
                          setAdminPerms((prev) => ({ ...prev, [p.key]: e.target.checked }))
                        }
                        className="accent-[#0F6B4B] cursor-pointer"
                      />
                      <span>{p.label}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              {adminError && (
                <div role="alert" className="text-xs text-[#A11D2B] bg-[#FBE3E6] px-3 py-2 rounded">
                  {adminError}
                </div>
              )}

              <button
                type="submit"
                disabled={adminSaving}
                className="w-full h-10 text-xs font-medium bg-[#0F6B4B] hover:bg-[#0B533A] disabled:opacity-60 text-white rounded-md inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                {adminSaving ? '正在创建并分配...' : '确认分配企业负责人账号'}
              </button>
            </form>
          </section>
        </div>
      )}

      {/* ================= TAB 3: PARTNER ENTERPRISES & DEPARTMENTS ================= */}
      {activeTab === 'enterprises' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <section className="xl:col-span-7 bg-white border border-[#DDE5E0] rounded-lg p-6 space-y-4">
            <EditorialSectionHeader
              index="合作单位档案"
              title="签约合作企业与部门组织管理"
              subtitle="可启停合作状态，或随时为企业追加新的业务部门用于分部门阳性率统计"
            />
            <div className="divide-y divide-[#E4EAE7] border-t border-b border-[#E4EAE7]">
              {portal.enterprises.map((ent) => (
                <div key={ent.id} className="py-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Building2 className="w-4 h-4 text-[#0F6B4B]" />
                        <span className="text-sm font-semibold text-[#14211B]">{ent.name}</span>
                        <span className="text-xs text-[#5B6A62] num-tabular">{ent.code}</span>
                      </div>
                      <div className="text-xs text-[#4A5850]">
                        {ent.industry} · {ent.city} · 套餐：{ent.checkupPackage} · 配额{' '}
                        <span className="num-tabular">{ent.examQuota}</span> 人
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateEnterprise(ent.id, {
                            desensitizedMode: !ent.desensitizedMode,
                          })
                        }
                        className={`h-8 px-3 text-xs font-medium border rounded-md cursor-pointer whitespace-nowrap transition-colors ${
                          ent.desensitizedMode
                            ? 'bg-[#EDF4FA] text-[#244F7A] border-[#C4D8EC]'
                            : 'bg-white text-[#33433A] border-[#C5D0CA] hover:border-[#0F6B4B]'
                        }`}
                      >
                        {ent.desensitizedMode ? '企业端：脱敏合规（点击切实名）' : '企业端：实名协同（点击开脱敏）'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateEnterprise(ent.id, {
                            status: ent.status === 'active' ? 'paused' : 'active',
                          })
                        }
                        className="h-8 px-3 text-xs font-medium border border-[#C5D0CA] hover:border-[#0F6B4B] rounded-md text-[#14211B] cursor-pointer whitespace-nowrap"
                      >
                        {ent.status === 'active' ? '暂停服务' : '恢复服务'}
                      </button>
                    </div>
                  </div>

                  <div className="text-xs text-[#33433A]">
                    部门架构（{ent.departments.length}）：
                    {ent.departments.map((d) => d.name).join(' · ')}
                  </div>

                  <div className="flex items-center gap-2 max-w-sm">
                    <input
                      type="text"
                      aria-label={`为 ${ent.shortName} 新增部门`}
                      value={deptDrafts[ent.id] || ''}
                      onChange={(e) =>
                        setDeptDrafts((prev) => ({ ...prev, [ent.id]: e.target.value }))
                      }
                      placeholder="输入新部门名称，如：海外业务部"
                      className="flex-1 h-8 px-2.5 text-xs bg-[#F6F9F7] border border-[#DDE5E0] rounded-md text-[#14211B]"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        const val = (deptDrafts[ent.id] || '').trim();
                        if (!val) return;
                        await onUpdateEnterprise(ent.id, { addDepartmentName: val });
                        setDeptDrafts((prev) => ({ ...prev, [ent.id]: '' }));
                      }}
                      className="h-8 px-3 text-xs font-medium bg-[#F6F9F7] hover:bg-[#EAF6F0] border border-[#C5D0CA] text-[#0F6B4B] rounded-md cursor-pointer whitespace-nowrap"
                    >
                      添加部门
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="xl:col-span-5 bg-white border border-[#DDE5E0] rounded-lg p-6 space-y-4">
            <EditorialSectionHeader
              index="新增合作单位"
              title="录入新的企业团检客户"
              subtitle="建档后即可为其配置企业健康管理负责人并导入员工体检数据"
            />
            <form onSubmit={handleCreateEnterpriseSubmit} className="space-y-3.5">
              <div>
                <label htmlFor="new-ent-name" className="block text-xs font-medium text-[#33433A] mb-1">
                  企业全称
                </label>
                <input
                  id="new-ent-name"
                  type="text"
                  value={entName}
                  onChange={(e) => setEntName(e.target.value)}
                  placeholder="如：星海新能源科技有限公司"
                  className="w-full h-9 px-3 text-xs bg-[#F6F9F7] border border-[#C5D0CA] rounded-md text-[#14211B]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="new-ent-short" className="block text-xs font-medium text-[#33433A] mb-1">
                    企业简称
                  </label>
                  <input
                    id="new-ent-short"
                    type="text"
                    value={entShortName}
                    onChange={(e) => setEntShortName(e.target.value)}
                    placeholder="如：星海新能源"
                    className="w-full h-9 px-3 text-xs bg-[#F6F9F7] border border-[#C5D0CA] rounded-md text-[#14211B]"
                  />
                </div>
                <div>
                  <label htmlFor="new-ent-quota" className="block text-xs font-medium text-[#33433A] mb-1">
                    年度体检配额（人）
                  </label>
                  <input
                    id="new-ent-quota"
                    type="number"
                    min={10}
                    max={50000}
                    value={entQuota}
                    onChange={(e) => setEntQuota(Number(e.target.value))}
                    className="w-full h-9 px-3 text-xs bg-[#F6F9F7] border border-[#C5D0CA] rounded-md text-[#14211B] num-tabular"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="new-ent-ind" className="block text-xs font-medium text-[#33433A] mb-1">
                    所属行业
                  </label>
                  <input
                    id="new-ent-ind"
                    type="text"
                    value={entIndustry}
                    onChange={(e) => setEntIndustry(e.target.value)}
                    className="w-full h-9 px-3 text-xs bg-[#F6F9F7] border border-[#C5D0CA] rounded-md text-[#14211B]"
                  />
                </div>
                <div>
                  <label htmlFor="new-ent-city" className="block text-xs font-medium text-[#33433A] mb-1">
                    所在城市
                  </label>
                  <input
                    id="new-ent-city"
                    type="text"
                    value={entCity}
                    onChange={(e) => setEntCity(e.target.value)}
                    className="w-full h-9 px-3 text-xs bg-[#F6F9F7] border border-[#C5D0CA] rounded-md text-[#14211B]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="new-ent-pkg" className="block text-xs font-medium text-[#33433A] mb-1">
                  团检套餐方案
                </label>
                <input
                  id="new-ent-pkg"
                  type="text"
                  value={entPackage}
                  onChange={(e) => setEntPackage(e.target.value)}
                  className="w-full h-9 px-3 text-xs bg-[#F6F9F7] border border-[#C5D0CA] rounded-md text-[#14211B]"
                />
              </div>

              <div>
                <label htmlFor="new-ent-depts" className="block text-xs font-medium text-[#33433A] mb-1">
                  初始部门列表（用逗号分隔）
                </label>
                <input
                  id="new-ent-depts"
                  type="text"
                  value={entDeptsText}
                  onChange={(e) => setEntDeptsText(e.target.value)}
                  className="w-full h-9 px-3 text-xs bg-[#F6F9F7] border border-[#C5D0CA] rounded-md text-[#14211B]"
                />
              </div>

              {entError && (
                <div role="alert" className="text-xs text-[#A11D2B] bg-[#FBE3E6] px-3 py-2 rounded">
                  {entError}
                </div>
              )}

              <button
                type="submit"
                disabled={entSaving}
                className="w-full h-10 text-xs font-medium bg-[#0F6B4B] hover:bg-[#0B533A] disabled:opacity-60 text-white rounded-md inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                {entSaving ? '正在建档...' : '创建合作企业'}
              </button>
            </form>
          </section>
        </div>
      )}

      {/* ================= TAB 4: PUSH POSITIVE FINDINGS & ADD EMPLOYEE ================= */}
      {activeTab === 'findings_push' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Push Positive Finding */}
          <section className="xl:col-span-7 bg-white border border-[#DDE5E0] rounded-lg p-6 space-y-4">
            <EditorialSectionHeader
              index="体检中心报告回传"
              title="录入员工阳性发现并实时同步至企业端与员工端"
              subtitle="提交后立即重算对应企业的阳性发现排行、部门阳性率热力图，并自动推送至员工个人复查清单"
            />

            <form onSubmit={handlePushFindingSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="push-ent" className="block text-xs font-medium text-[#33433A] mb-1">
                    选择合作企业
                  </label>
                  <select
                    id="push-ent"
                    value={selectedPushEnterprise?.id || ''}
                    onChange={(e) => {
                      setPushEntId(e.target.value);
                      setPushEmpId('');
                    }}
                    className="w-full h-9 px-3 text-xs bg-[#F6F9F7] border border-[#C5D0CA] rounded-md text-[#14211B]"
                  >
                    {portal.enterprises.map((ent) => (
                      <option key={ent.id} value={ent.id}>
                        {ent.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="push-emp" className="block text-xs font-medium text-[#33433A] mb-1">
                    选择受检员工
                  </label>
                  <select
                    id="push-emp"
                    value={effectivePushEmpId}
                    onChange={(e) => setPushEmpId(e.target.value)}
                    className="w-full h-9 px-3 text-xs bg-[#F6F9F7] border border-[#C5D0CA] rounded-md text-[#14211B]"
                  >
                    {pushEnterpriseEmployees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name}（{emp.departmentName} · {emp.employeeNo}）
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="push-code" className="block text-xs font-medium text-[#33433A] mb-1">
                    标准阳性项目
                  </label>
                  <select
                    id="push-code"
                    value={pushFindingCode}
                    onChange={(e) => setPushFindingCode(e.target.value)}
                    className="w-full h-9 px-3 text-xs bg-[#F6F9F7] border border-[#C5D0CA] rounded-md text-[#14211B]"
                  >
                    {portal.catalog.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.name}（{c.category}）
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="push-sev" className="block text-xs font-medium text-[#33433A] mb-1">
                    风险分级
                  </label>
                  <select
                    id="push-sev"
                    value={pushSeverity}
                    onChange={(e) => setPushSeverity(e.target.value as FindingSeverity)}
                    className="w-full h-9 px-3 text-xs bg-[#F6F9F7] border border-[#C5D0CA] rounded-md text-[#14211B]"
                  >
                    {(['critical', 'high', 'moderate', 'mild'] as FindingSeverity[]).map((s) => (
                      <option key={s} value={s}>
                        {getSeverityLabel(s)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label htmlFor="push-detail" className="block text-xs font-medium text-[#33433A] mb-1">
                    临床所见与阳性结论
                  </label>
                  <input
                    id="push-detail"
                    type="text"
                    value={pushDetail}
                    onChange={(e) => setPushDetail(e.target.value)}
                    placeholder="如：甲状腺右叶实性结节 TI-RADS 4A类（7.2mm），建议甲乳外科复查"
                    className="w-full h-9 px-3 text-xs bg-[#F6F9F7] border border-[#C5D0CA] rounded-md text-[#14211B]"
                  />
                </div>
                <div>
                  <label htmlFor="push-metric" className="block text-xs font-medium text-[#33433A] mb-1">
                    关键定量值（选填）
                  </label>
                  <input
                    id="push-metric"
                    type="text"
                    value={pushMetric}
                    onChange={(e) => setPushMetric(e.target.value)}
                    placeholder="如：TI-RADS 4A"
                    className="w-full h-9 px-3 text-xs bg-[#F6F9F7] border border-[#C5D0CA] rounded-md text-[#14211B]"
                  />
                </div>
              </div>

              {pushError && (
                <div role="alert" className="text-xs text-[#A11D2B] bg-[#FBE3E6] px-3 py-2 rounded">
                  {pushError}
                </div>
              )}

              <button
                type="submit"
                disabled={pushSaving}
                className="h-10 px-5 text-xs font-medium bg-[#0F6B4B] hover:bg-[#0B533A] disabled:opacity-60 text-white rounded-md inline-flex items-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                {pushSaving ? '正在回传...' : '回传阳性发现并同步企业与员工端'}
              </button>
            </form>
          </section>

          {/* Add Employee to Enterprise */}
          <section className="xl:col-span-5 bg-white border border-[#DDE5E0] rounded-lg p-6 space-y-4">
            <EditorialSectionHeader
              index="企业受检人员登记"
              title={`为「${selectedPushEnterprise?.shortName || '企业'}」新增员工`}
              subtitle="新增后立即可录入其年度体检阳性发现并纳入部门阳性率统计"
            />
            <form onSubmit={handleCreateEmployeeSubmit} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="new-emp-name" className="block text-xs font-medium text-[#33433A] mb-1">
                    员工姓名
                  </label>
                  <input
                    id="new-emp-name"
                    type="text"
                    value={newEmpName}
                    onChange={(e) => setNewEmpName(e.target.value)}
                    placeholder="如：张伟"
                    className="w-full h-9 px-3 text-xs bg-[#F6F9F7] border border-[#C5D0CA] rounded-md text-[#14211B]"
                  />
                </div>
                <div>
                  <label htmlFor="new-emp-dept" className="block text-xs font-medium text-[#33433A] mb-1">
                    所属部门
                  </label>
                  <select
                    id="new-emp-dept"
                    value={newEmpDeptId || selectedPushEnterprise?.departments[0]?.id || ''}
                    onChange={(e) => setNewEmpDeptId(e.target.value)}
                    className="w-full h-9 px-3 text-xs bg-[#F6F9F7] border border-[#C5D0CA] rounded-md text-[#14211B]"
                  >
                    {(selectedPushEnterprise?.departments || []).map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="new-emp-sex" className="block text-xs font-medium text-[#33433A] mb-1">
                    性别
                  </label>
                  <select
                    id="new-emp-sex"
                    value={newEmpSex}
                    onChange={(e) => setNewEmpSex(e.target.value as 'M' | 'F')}
                    className="w-full h-9 px-3 text-xs bg-[#F6F9F7] border border-[#C5D0CA] rounded-md text-[#14211B]"
                  >
                    <option value="M">男</option>
                    <option value="F">女</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="new-emp-age" className="block text-xs font-medium text-[#33433A] mb-1">
                    年龄
                  </label>
                  <input
                    id="new-emp-age"
                    type="number"
                    min={18}
                    max={75}
                    value={newEmpAge}
                    onChange={(e) => setNewEmpAge(Number(e.target.value))}
                    className="w-full h-9 px-3 text-xs bg-[#F6F9F7] border border-[#C5D0CA] rounded-md text-[#14211B] num-tabular"
                  />
                </div>
                <div>
                  <label htmlFor="new-emp-title" className="block text-xs font-medium text-[#33433A] mb-1">
                    岗位
                  </label>
                  <input
                    id="new-emp-title"
                    type="text"
                    value={newEmpTitle}
                    onChange={(e) => setNewEmpTitle(e.target.value)}
                    className="w-full h-9 px-3 text-xs bg-[#F6F9F7] border border-[#C5D0CA] rounded-md text-[#14211B]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="new-emp-phone" className="block text-xs font-medium text-[#33433A] mb-1">
                  手机号
                </label>
                <input
                  id="new-emp-phone"
                  type="text"
                  value={newEmpPhone}
                  onChange={(e) => setNewEmpPhone(e.target.value)}
                  placeholder="138-xxxx-xxxx"
                  className="w-full h-9 px-3 text-xs bg-[#F6F9F7] border border-[#C5D0CA] rounded-md text-[#14211B]"
                />
              </div>

              {newEmpError && (
                <div role="alert" className="text-xs text-[#A11D2B] bg-[#FBE3E6] px-3 py-2 rounded">
                  {newEmpError}
                </div>
              )}

              <button
                type="submit"
                disabled={newEmpSaving}
                className="w-full h-9 text-xs font-medium border border-[#0F6B4B] text-[#0F6B4B] hover:bg-[#EAF6F0] rounded-md cursor-pointer"
              >
                {newEmpSaving ? '登记中...' : '登记新增企业员工'}
              </button>
            </form>
          </section>
        </div>
      )}
    </div>
  );
};
