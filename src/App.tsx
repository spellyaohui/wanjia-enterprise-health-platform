import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BellRing,
  BookOpen,
  Building2,
  ClipboardList,
  FileText,
  HeartPulse,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import type {
  AlertRule,
  FamilyLinkPermissions,
  HealthDatabase,
  QuestionnaireAnswers,
  QuestionnaireEntryChannel,
  RecheckItem,
} from './types/health';
import type {
  AccountRole,
  DemoAccountOption,
  EnterpriseAdminPermissions,
  EnterpriseCampaign,
  EnterprisePortalPayload,
  FindingSeverity,
  InstitutionPortalPayload,
  PositiveFindingRecord,
  UserAccountPublic,
} from './types/enterprise';
import {
  authApi,
  enterpriseApi,
  healthApi,
  institutionApi,
  setAuthToken,
} from './services/api';
import { getRoleLabel } from './core/enterpriseEngine';
import { LoginPortalView } from './views/LoginPortalView';
import { EnterpriseDashboardView } from './views/EnterpriseDashboardView';
import { InstitutionAdminView } from './views/InstitutionAdminView';
import { OverviewView } from './views/OverviewView';
import { FamilyCareView } from './views/FamilyCareView';
import { MonitoringView } from './views/MonitoringView';
import { AlertsFollowUpView } from './views/AlertsFollowUpView';
import { PrescriptionsView } from './views/PrescriptionsView';
import { ReportStudioView } from './views/ReportStudioView';
import { QuestionnaireView } from './views/QuestionnaireView';
import { MiniProgramStudioView } from './views/MiniProgramStudioView';
import { ProductBrochureView } from './views/ProductBrochureView';
import { AiInterpretationView } from './views/AiInterpretationView';
import { H5MobileSurveyFlow } from './components/questionnaire/H5MobileSurveyFlow';
import { RoleMiniProgramApp } from './components/miniprogram/RoleMiniProgramApp';
import type { MiniDataSourceMode } from './components/miniprogram/WeChatMiniProgramApp';
import { MeasurementModal } from './components/modals/MeasurementModal';

type NavTab =
  | 'institution_console'
  | 'enterprise_dashboard'
  | 'overview'
  | 'family'
  | 'monitoring'
  | 'questionnaire'
  | 'alerts'
  | 'prescriptions'
  | 'report'
  | 'ai_interpretation'
  | 'miniprogram'
  | 'brochure';

interface NavItemDef {
  id: NavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  group: 'org' | 'clinical';
  roles: AccountRole[];
}

const ALL_NAV_ITEMS: NavItemDef[] = [
  {
    id: 'institution_console',
    label: '机构总控与负责人',
    icon: ShieldCheck,
    group: 'org',
    roles: ['institution_admin'],
  },
  {
    id: 'enterprise_dashboard',
    label: '企业阳性多维统计',
    icon: Building2,
    group: 'org',
    roles: ['institution_admin', 'enterprise_admin'],
  },
  {
    id: 'overview',
    label: '健康一页通',
    icon: LayoutDashboard,
    group: 'clinical',
    roles: ['employee', 'institution_admin'],
  },
  {
    id: 'family',
    label: '家庭与亲友',
    icon: Users,
    group: 'clinical',
    roles: ['employee', 'institution_admin'],
  },
  {
    id: 'monitoring',
    label: '多维数据监控',
    icon: Activity,
    group: 'clinical',
    roles: ['employee', 'institution_admin'],
  },
  {
    id: 'questionnaire',
    label: '健康问卷评估',
    icon: ClipboardList,
    group: 'clinical',
    roles: ['employee', 'institution_admin'],
  },
  {
    id: 'alerts',
    label: '预警与随访',
    icon: BellRing,
    group: 'clinical',
    roles: ['employee', 'institution_admin'],
  },
  {
    id: 'prescriptions',
    label: '干预处方打卡',
    icon: HeartPulse,
    group: 'clinical',
    roles: ['employee', 'institution_admin'],
  },
  {
    id: 'report',
    label: '报告输出中心',
    icon: FileText,
    group: 'clinical',
    roles: ['employee', 'institution_admin'],
  },
  {
    id: 'ai_interpretation',
    label: 'AI 专家解读',
    icon: Sparkles,
    group: 'clinical',
    roles: ['employee', 'institution_admin'],
  },
  {
    id: 'miniprogram',
    label: '微信小程序端',
    icon: Smartphone,
    group: 'clinical',
    roles: ['employee', 'enterprise_admin', 'institution_admin'],
  },
  {
    id: 'brochure',
    label: '产品说明PDF',
    icon: BookOpen,
    group: 'clinical',
    roles: ['employee', 'enterprise_admin', 'institution_admin'],
  },
];

const CLINICAL_MEMBER_TABS: NavTab[] = [
  'overview',
  'family',
  'monitoring',
  'questionnaire',
  'alerts',
  'prescriptions',
  'report',
  'ai_interpretation',
];

function getDefaultTabForRole(role: AccountRole): NavTab {
  if (role === 'institution_admin') return 'institution_console';
  if (role === 'enterprise_admin') return 'enterprise_dashboard';
  return 'overview';
}

export default function App() {
  const [demoAccounts, setDemoAccounts] = useState<DemoAccountOption[]>([]);
  const [currentAccount, setCurrentAccount] = useState<UserAccountPublic | null>(null);
  const [authBootstrapping, setAuthBootstrapping] = useState(true);

  const [db, setDb] = useState<HealthDatabase | null>(null);
  const [enterprisePortal, setEnterprisePortal] = useState<EnterprisePortalPayload | null>(null);
  const [institutionPortal, setInstitutionPortal] = useState<InstitutionPortalPayload | null>(null);
  const [selectedEnterpriseId, setSelectedEnterpriseId] = useState<string>('');

  const [loadingData, setLoadingData] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [activeMemberId, setActiveMemberId] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('memberId') || '';
  });
  const [standaloneH5, setStandaloneH5] = useState<boolean>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('h5_survey') === '1';
  });
  const [standaloneMiniProgram, setStandaloneMiniProgram] = useState<boolean>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('miniprogram') === '1';
  });
  const [standaloneMiniMode, setStandaloneMiniMode] = useState<MiniDataSourceMode>('live');
  const [showMeasureModal, setShowMeasureModal] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [notice, setNotice] = useState<string>('');

  const flashNotice = useCallback((msg: string) => {
    setNotice(msg);
    setTimeout(() => {
      setNotice((curr) => (curr === msg ? '' : curr));
    }, 4500);
  }, []);

  const loadRoleWorkspace = useCallback(
    async (account: UserAccountPublic, entIdOverride?: string) => {
      try {
        setLoadingData(true);
        setLoadError('');

        const healthData = await healthApi.getState();
        setDb(healthData);
        setActiveMemberId((curr) =>
          curr && healthData.members.some((m) => m.id === curr)
            ? curr
            : account.memberId && healthData.members.some((m) => m.id === account.memberId)
            ? account.memberId
            : healthData.members[0]?.id || ''
        );

        if (account.role === 'enterprise_admin') {
          const entPayload = await enterpriseApi.getPortal();
          setEnterprisePortal(entPayload);
          setInstitutionPortal(null);
          setSelectedEnterpriseId(entPayload.enterprise.id);
        } else if (account.role === 'institution_admin') {
          const instPayload = await institutionApi.getPortal();
          setInstitutionPortal(instPayload);
          const targetEntId =
            entIdOverride || selectedEnterpriseId || instPayload.enterprises[0]?.id || '';
          if (targetEntId) {
            const entPayload = await enterpriseApi.getPortal({ enterpriseId: targetEntId });
            setEnterprisePortal(entPayload);
            setSelectedEnterpriseId(entPayload.enterprise.id);
          }
        } else {
          setEnterprisePortal(null);
          setInstitutionPortal(null);
          setSelectedEnterpriseId('');
        }
      } catch (err) {
        setLoadError(err instanceof Error ? err.message : '加载工作台数据失败，请重试。');
      } finally {
        setLoadingData(false);
      }
    },
    [selectedEnterpriseId]
  );

  const handleLoginSuccess = useCallback(
    async (token: string, account: UserAccountPublic) => {
      setAuthToken(token);
      setCurrentAccount(account);
      setActiveTab(getDefaultTabForRole(account.role));
      setNotice('');
      await loadRoleWorkspace(account);
    },
    [loadRoleWorkspace]
  );

  // Initial bootstrap: load demo account metadata & optional ?autostart=1 support
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await authApi.getDemoAccounts();
        if (cancelled) return;
        setDemoAccounts(res.accounts);

        const params = new URLSearchParams(window.location.search);
        const autostart = params.get('autostart') === '1';
        const requestedRole = params.get('role');
        if (autostart || params.get('h5_survey') === '1' || params.get('miniprogram') === '1') {
          const targetUsername =
            requestedRole === 'employee'
              ? 'emp_chen'
              : requestedRole === 'enterprise_admin'
              ? 'hr_huazhi'
              : params.get('h5_survey') === '1'
              ? 'emp_chen'
              : 'org_admin';
          const loginRes = await authApi.login({
            username: targetUsername,
            demoQuickSwitch: true,
          });
          if (!cancelled) {
            await handleLoginSuccess(loginRes.token, loginRes.account);
          }
        }
      } catch {
        // Ignore on initial load; user can still submit login form
      } finally {
        if (!cancelled) setAuthBootstrapping(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleLogout() {
    try {
      await authApi.logout();
    } catch {
      // ignore
    }
    setAuthToken(null);
    setCurrentAccount(null);
    setDb(null);
    setEnterprisePortal(null);
    setInstitutionPortal(null);
    setNotice('');
    setMobileNavOpen(false);
  }

  const refreshCurrentWorkspace = useCallback(async () => {
    if (!currentAccount) return;
    await loadRoleWorkspace(currentAccount, selectedEnterpriseId || undefined);
  }, [currentAccount, loadRoleWorkspace, selectedEnterpriseId]);

  const handleSelectEnterprise = useCallback(
    async (entId: string) => {
      setSelectedEnterpriseId(entId);
      const entPayload = await enterpriseApi.getPortal({ enterpriseId: entId });
      setEnterprisePortal(entPayload);
    },
    []
  );

  const visibleNavItems = useMemo(() => {
    if (!currentAccount) return [];
    return ALL_NAV_ITEMS.filter((item) => item.roles.includes(currentAccount.role));
  }, [currentAccount]);

  if (authBootstrapping) {
    return (
      <div className="min-h-screen bg-[#F6F9F7] flex items-center justify-center p-6">
        <div className="bg-white border border-[#DDE5E0] rounded-lg p-8 max-w-md w-full space-y-3">
          <div className="h-4 w-32 bg-[#E4EAE7] rounded animate-pulse" />
          <div className="h-6 w-56 bg-[#E4EAE7] rounded animate-pulse" />
          <div className="h-24 w-full bg-[#F6F9F7] rounded animate-pulse" />
        </div>
      </div>
    );
  }

  // Unauthenticated -> Unified Role Login Portal
  if (!currentAccount) {
    return (
      <LoginPortalView
        demoAccounts={demoAccounts}
        onLoginSuccess={handleLoginSuccess}
      />
    );
  }

  if (loadingData && !db) {
    return (
      <div className="min-h-screen bg-[#F6F9F7] flex items-center justify-center p-6">
        <div className="bg-white border border-[#DDE5E0] rounded-lg p-8 max-w-md w-full space-y-3">
          <div className="text-xs text-[#0F6B4B] font-medium">
            正在加载「{currentAccount.displayName} · {getRoleLabel(currentAccount.role)}」工作台...
          </div>
          <div className="h-5 w-48 bg-[#E4EAE7] rounded animate-pulse" />
          <div className="h-24 w-full bg-[#F6F9F7] rounded animate-pulse" />
        </div>
      </div>
    );
  }

  if (loadError || !db) {
    return (
      <div className="min-h-screen bg-[#F6F9F7] flex items-center justify-center p-6">
        <div className="bg-white border border-[#C5D0CA] rounded-lg p-8 max-w-md w-full space-y-4">
          <h1 className="font-editorial text-xl font-semibold text-[#14211B]">工作台数据加载异常</h1>
          <p className="text-sm text-[#4A5850]">{loadError || '数据初始化失败。'}</p>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={refreshCurrentWorkspace}
              className="px-4 py-2 text-sm font-medium bg-[#0F6B4B] text-white rounded-md cursor-pointer"
            >
              重新加载
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="px-4 py-2 text-sm font-medium border border-[#C5D0CA] text-[#14211B] rounded-md cursor-pointer"
            >
              返回登录页
            </button>
          </div>
        </div>
      </div>
    );
  }

  const activeMember = db.members.find((m) => m.id === activeMemberId) ?? db.members[0];
  const openAlertsCount = db.alerts.filter((a) => a.status !== 'resolved').length;
  const activeMemberAlerts = activeMember
    ? db.alerts.filter((a) => a.memberId === activeMember.id)
    : [];
  const activeNavMeta = visibleNavItems.find((n) => n.id === activeTab) ?? visibleNavItems[0];
  const isClinicalMemberTab = CLINICAL_MEMBER_TABS.includes(activeTab);

  // ==================== CLINICAL / FAMILY HANDLERS ====================

  async function handleCreateMember(payload: {
    name: string;
    sex: 'M' | 'F';
    age: number;
    phone: string;
    relationLabel: string;
    receiveCriticalAlerts: boolean;
    viewFullReport: boolean;
    viewPsychSensitive: boolean;
    medicalNote?: string;
  }) {
    const res = await healthApi.createMember({
      ...payload,
      ...(currentAccount?.role === 'institution_admin' && activeMember
        ? {
            targetHouseholdId: activeMember.householdId,
            primaryMemberId: activeMember.id,
          }
        : {}),
    });
    setDb(res.state);
    flashNotice(`已为 ${payload.name}（${payload.relationLabel}）建立家庭健康档案并完成亲友授权关联。`);
  }

  async function handleUpdateLinkPermissions(
    linkId: string,
    permissions: Partial<FamilyLinkPermissions>
  ) {
    const res = await healthApi.updateFamilyLink(linkId, { permissions });
    setDb(res.state);
    flashNotice('亲友隐私与预警授权设置已更新并保存。');
  }

  async function handleRecordMeasurementForMember(
    memberId: string,
    payload: {
      code: string;
      value: number;
      date: string;
      source: string;
      method: string;
      pairedDbp?: number | '';
    }
  ) {
    const res = await healthApi.recordMeasurement(memberId, payload);
    setDb(res.state);
    const targetMember = res.state.members.find((m) => m.id === memberId) ?? activeMember;
    if (res.qualityFlag) {
      flashNotice(`质控拦截提示：${res.qualityFlag.note}`);
    } else if (res.createdAlerts.length > 0) {
      flashNotice(
        `已录入 ${res.indicator.name}，并自动触发「${res.createdAlerts[0].ruleName}」进入预警任务池！`
      );
    } else {
      flashNotice(`已录入 ${targetMember?.name || '成员'} 的 ${res.indicator.name} 新记录并同步更新趋势与安全闸。`);
    }
    return { qualityFlag: res.qualityFlag, alertCount: res.createdAlerts.length };
  }

  async function handleRecordMeasurement(payload: {
    code: string;
    value: number;
    date: string;
    source: string;
    method: string;
    pairedDbp?: number | '';
  }) {
    if (!activeMember) return { qualityFlag: null, alertCount: 0 };
    return handleRecordMeasurementForMember(activeMember.id, payload);
  }

  async function handleAlertAction(
    alertId: string,
    action: 'notify_family' | 'doctor_followup' | 'resolve'
  ) {
    const res = await healthApi.actOnAlert(alertId, action);
    setDb(res.state);
    const msgMap = {
      notify_family: '已向授权紧急亲友推送预警通知并写入随访留痕。',
      doctor_followup: '已登记主管医师介入跟进。',
      resolve: '该预警任务已完成闭环归档。',
    };
    flashNotice(msgMap[action]);
  }

  async function handleToggleRule(ruleId: string, enabled: boolean) {
    const res = await healthApi.updateAlertRule(ruleId, { enabled });
    setDb(res.state);
    flashNotice(`规则「${res.rule.name}」已${enabled ? '启用' : '停用'}。`);
  }

  async function handleCreateRule(payload: {
    name: string;
    indicatorCode: string;
    indicatorName: string;
    unit: string;
    operator: AlertRule['operator'];
    threshold: number;
    severity: AlertRule['severity'];
    dept: string;
    followUpPlan: string;
  }) {
    const res = await healthApi.createAlertRule(payload);
    setDb(res.state);
    flashNotice(`已新增自动化预警规则「${res.rule.name}」。`);
  }

  async function handleToggleRecheck(recheckId: string) {
    const res = await healthApi.toggleRecheck(recheckId);
    setDb(res.state);
  }

  async function handleCreateRecheck(payload: {
    memberId: string;
    timeframe: RecheckItem['timeframe'];
    dueDate: string;
    item: string;
    dept: string;
    reason: string;
  }) {
    const res = await healthApi.createRecheck(payload);
    setDb(res.state);
    flashNotice(`已将「${res.recheck.item}」加入 ${activeMember?.name || '成员'} 的随访日历。`);
  }

  async function handleToggleWeeklyDay(memberId: string, taskId: string, dayIndex: number) {
    const res = await healthApi.toggleWeeklyTaskDay(memberId, taskId, dayIndex);
    setDb(res.state);
  }

  async function handleSignReport(memberId: string, mode: 'sign' | 'revise') {
    const res = await healthApi.signReport(memberId, mode);
    setDb(res.state);
    flashNotice(
      mode === 'sign'
        ? `${activeMember?.name || '成员'} 的档案报告已电子签发并锁定版本。`
        : '已基于历史归档创建新版本草稿，旧版本留痕保留。'
    );
  }

  async function handleSubmitQuestionnaireForMember(
    memberId: string,
    payload: {
      entryChannel: QuestionnaireEntryChannel;
      recordedBy: string;
      answers: QuestionnaireAnswers;
      autoApplyPlan: boolean;
    }
  ) {
    const res = await healthApi.submitQuestionnaire(memberId, payload);
    setDb(res.state);
    const targetMember = res.state.members.find((m) => m.id === memberId) ?? activeMember;
    if (res.createdAlert) {
      flashNotice(
        `已完成 ${targetMember?.name || '成员'} 的问卷评估，心理筛查已触发独立隐私保护通道并通知主管医师。`
      );
    } else {
      flashNotice(
        `已完成 ${targetMember?.name || '成员'} 的问卷与体检联合评估（CDRS ${res.submission.assessment.cdrs.score} 分 · ${res.submission.assessment.cardiometabolic.stratumLabel}）。`
      );
    }
    return res.submission;
  }

  async function handleSubmitQuestionnaire(payload: {
    entryChannel: QuestionnaireEntryChannel;
    recordedBy: string;
    answers: QuestionnaireAnswers;
    autoApplyPlan: boolean;
  }) {
    return handleSubmitQuestionnaireForMember(activeMember.id, payload);
  }

  async function handleApplyQuestionnairePlan(submissionId: string) {
    const res = await healthApi.applyQuestionnairePlan(activeMember.id, submissionId);
    setDb(res.state);
    flashNotice(
      `已将联合干预建议同步至档案（新增打卡任务 ${res.addedTasks} 项、复查随访 ${res.addedRechecks} 项）。`
    );
  }

  // ==================== ENTERPRISE & INSTITUTION HANDLERS ====================

  async function handleUpdateFindingFollowUp(
    employeeId: string,
    findingId: string,
    status: PositiveFindingRecord['followUpStatus'],
    note?: string
  ) {
    await enterpriseApi.updateFindingFollowUp(employeeId, findingId, { status, note });
    await refreshCurrentWorkspace();
    flashNotice('已更新该员工阳性发现的随访复查状态，并同步至企业与小程序统计。');
  }

  async function handleCreateCampaign(payload: {
    enterpriseId: string;
    title: string;
    targetFindingCode?: string;
    targetDepartmentId?: string;
    targetEmployeeIds: string[];
    channel: EnterpriseCampaign['channel'];
    note?: string;
  }) {
    const res = await enterpriseApi.createCampaign(payload);
    await refreshCurrentWorkspace();
    flashNotice(
      `已下发随访计划「${res.campaign.title}」，覆盖 ${res.campaign.targetEmployeeIds.length} 位员工（${res.campaign.channel}）。`
    );
  }

  async function handleCreateEnterprise(payload: {
    name: string;
    shortName?: string;
    industry: string;
    city: string;
    checkupPackage: string;
    examQuota: number;
    departmentNames: string[];
  }) {
    const res = await institutionApi.createEnterprise(payload);
    await refreshCurrentWorkspace();
    flashNotice(`已新增合作企业「${res.enterprise.name}」（编码 ${res.enterprise.code}）。`);
  }

  async function handleUpdateEnterprise(
    enterpriseId: string,
    payload: {
      status?: 'active' | 'paused';
      checkupPackage?: string;
      examQuota?: number;
      addDepartmentName?: string;
      desensitizedMode?: boolean;
      groupReportIssuedAt?: string;
    }
  ) {
    const res = await institutionApi.updateEnterprise(enterpriseId, payload);
    await refreshCurrentWorkspace();
    if (typeof payload.desensitizedMode === 'boolean') {
      flashNotice(
        `已将「${res.enterprise.shortName}」切换为${
          payload.desensitizedMode ? '脱敏合规模式（企业端自动隐藏个人隐私明细）' : '实名协同模式'
        }。`
      );
    } else {
      flashNotice(`已更新合作企业「${res.enterprise.shortName}」配置。`);
    }
  }

  async function handleRecordSlaFollowUp(employeeId: string, note?: string) {
    const res = await institutionApi.recordSlaFollowUp(employeeId, note);
    await refreshCurrentWorkspace();
    flashNotice(
      `已登记 ${res.employee.name} 本年度慢病随访（累计 ${res.employee.slaTrack?.chronicFollowUpDone ?? 0}/${
        res.employee.slaTrack?.chronicFollowUpTarget ?? 4
      } 次）。`
    );
  }

  async function handleRecordSlaReeval(
    employeeId: string,
    reevalRiskLevel: 'critical' | 'high' | 'moderate' | 'low'
  ) {
    const res = await institutionApi.recordSlaReeval(employeeId, reevalRiskLevel);
    await refreshCurrentWorkspace();
    flashNotice(`已完成 ${res.employee.name} 的年度复评并更新风险分层统计。`);
  }

  async function handleAssignEnterpriseAdmin(payload: {
    enterpriseId: string;
    displayName: string;
    username: string;
    password: string;
    roleTitle: string;
    phone: string;
    permissions: EnterpriseAdminPermissions;
  }) {
    const res = await institutionApi.assignEnterpriseAdmin(payload);
    await refreshCurrentWorkspace();
    flashNotice(
      `已为「${res.account.enterpriseName}」分配健康负责人 ${res.account.displayName}（登录账号：${res.account.username}），可立即在 Web 与小程序登录！`
    );
  }

  async function handleUpdateEnterpriseAdmin(
    accountId: string,
    payload: {
      status?: 'active' | 'disabled';
      enterpriseId?: string;
      permissions?: Partial<EnterpriseAdminPermissions>;
      newPassword?: string;
    }
  ) {
    const res = await institutionApi.updateEnterpriseAdmin(accountId, payload);
    await refreshCurrentWorkspace();
    flashNotice(`已更新企业负责人 ${res.account.displayName} 的权限与账号状态。`);
  }

  async function handleCreateEmployee(payload: {
    enterpriseId: string;
    departmentId: string;
    name: string;
    sex: 'M' | 'F';
    age: number;
    jobTitle: string;
    phone: string;
  }) {
    const res = await institutionApi.createEmployee(payload);
    await refreshCurrentWorkspace();
    flashNotice(`已登记企业员工 ${res.employee.name}（${res.employee.departmentName}）。`);
  }

  async function handlePushEmployeeFinding(
    employeeId: string,
    payload: {
      code: string;
      severity: FindingSeverity;
      detail: string;
      metricText?: string;
    }
  ) {
    const res = await institutionApi.pushEmployeeFinding(employeeId, payload);
    await refreshCurrentWorkspace();
    flashNotice(
      `已为 ${res.employee.name} 回传阳性发现「${res.finding.name}」，企业多维统计与员工复查清单已实时同步。`
    );
  }

  // Standalone full-screen WeChat Mini Program Mode
  if (standaloneMiniProgram) {
    return (
      <div className="min-h-screen bg-[#E9EFEA]">
        <RoleMiniProgramApp
          currentAccount={currentAccount}
          liveDb={db}
          enterprisePortal={enterprisePortal}
          institutionPortal={institutionPortal}
          initialMemberId={activeMember?.id}
          standalone
          dataSourceMode={standaloneMiniMode}
          onChangeDataSourceMode={setStandaloneMiniMode}
          onExitStandalone={() => {
            setStandaloneMiniProgram(false);
            setActiveTab('miniprogram');
            const url = new URL(window.location.href);
            url.searchParams.delete('miniprogram');
            window.history.replaceState({}, '', url.pathname + url.search);
          }}
          onRefreshLive={refreshCurrentWorkspace}
          onLiveRecordMeasurement={handleRecordMeasurementForMember}
          onLiveToggleWeeklyDay={handleToggleWeeklyDay}
          onLiveToggleRecheck={handleToggleRecheck}
          onLiveNotifyAlert={(id) => handleAlertAction(id, 'notify_family')}
          onLiveSubmitQuestionnaire={(memberId, answers) =>
            handleSubmitQuestionnaireForMember(memberId, {
              entryChannel: 'h5_self',
              recordedBy: '微信小程序自填',
              answers,
              autoApplyPlan: true,
            })
          }
          onUpdateFindingFollowUp={handleUpdateFindingFollowUp}
        />
      </div>
    );
  }

  // Standalone full-screen Mobile H5 Survey Mode
  if (standaloneH5 && activeMember) {
    return (
      <H5MobileSurveyFlow
        key={`standalone-h5-${activeMember.id}`}
        member={activeMember}
        standalone
        onExitStandalone={() => {
          setStandaloneH5(false);
          setActiveTab('questionnaire');
          const url = new URL(window.location.href);
          url.searchParams.delete('h5_survey');
          window.history.replaceState({}, '', url.pathname + url.search);
        }}
        onSubmit={(answers) =>
          handleSubmitQuestionnaire({
            entryChannel: 'h5_self',
            recordedBy: `${activeMember.name}（手机 H5 自填）`,
            answers,
            autoApplyPlan: true,
          })
        }
      />
    );
  }

  const orgNavItems = visibleNavItems.filter((i) => i.group === 'org');
  const clinicalNavItems = visibleNavItems.filter((i) => i.group === 'clinical');

  return (
    <div className="min-h-screen bg-[#F6F9F7] text-[#14211B] flex">
      {/* Left Fixed Clinical Sidebar (Desktop) */}
      <aside className="no-print hidden lg:flex lg:flex-col w-64 shrink-0 bg-white border-r border-[#DDE5E0] sticky top-0 h-screen">
        {/* Brand Wordmark */}
        <div className="px-6 py-5 border-b border-[#DDE5E0]">
          <div className="font-editorial text-lg font-semibold text-[#0F6B4B] tracking-tight">
            万佳健康平台
          </div>
          <div className="text-[11px] text-[#5B6A62] mt-0.5 truncate">
            {getRoleLabel(currentAccount.role)} · {currentAccount.enterpriseName || '体检机构总控'}
          </div>
        </div>

        {/* Role-Scoped Navigation Links */}
        <nav aria-label="主导航" className="flex-1 p-3 space-y-4 overflow-y-auto">
          {orgNavItems.length > 0 && (
            <div className="space-y-1">
              <div className="px-3.5 text-[11px] font-medium text-[#5B6A62]">
                机构与企业健康管理
              </div>
              {orgNavItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'bg-[#EAF6F0] text-[#0F6B4B] font-semibold'
                        : 'text-[#4A5850] hover:bg-[#F6F9F7] hover:text-[#14211B]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-3">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {clinicalNavItems.length > 0 && (
            <div className="space-y-1">
              <div className="px-3.5 text-[11px] font-medium text-[#5B6A62]">
                {currentAccount.role === 'employee'
                  ? '个人与家庭健康档案'
                  : currentAccount.role === 'enterprise_admin'
                  ? '移动端与文档'
                  : '个人与家庭临床全量档案'}
              </div>
              {clinicalNavItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'bg-[#EAF6F0] text-[#0F6B4B] font-semibold'
                        : 'text-[#4A5850] hover:bg-[#F6F9F7] hover:text-[#14211B]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-3">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    {item.id === 'alerts' && openAlertsCount > 0 && (
                      <span className="text-xs font-semibold text-[#A11D2B] num-tabular">
                        {openAlertsCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </nav>

        {/* Family Member Quick Switcher (only for Employee personal/family workspace) */}
        {currentAccount.role === 'employee' && db.members.length > 0 && activeMember && (
          <div className="p-4 border-t border-[#DDE5E0] bg-[#F6F9F7]/70 space-y-2 max-h-52 overflow-y-auto">
            <div className="text-[11px] font-semibold text-[#5B6A62]">
              本人与家庭监护档案
            </div>
            <div className="space-y-1">
              {db.members.map((m) => {
                const hasCrit = db.alerts.some(
                  (a) => a.memberId === m.id && a.severity === 'critical' && a.status !== 'resolved'
                );
                const isSelected = m.id === activeMember.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setActiveMemberId(m.id);
                      if (!isClinicalMemberTab) setActiveTab('overview');
                    }}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 text-xs rounded transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-white border border-[#0F6B4B] text-[#0F6B4B] font-semibold'
                        : 'text-[#33433A] hover:bg-white/80'
                    }`}
                  >
                    <span className="truncate">
                      {m.name} · {m.relationToPrimary.split('（')[0]}
                    </span>
                    {hasCrit && (
                      <span className="text-[10px] font-semibold text-[#A11D2B] shrink-0">危急</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Account Identity Footer */}
        <div className="p-4 border-t border-[#DDE5E0] bg-white flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[#14211B] truncate">
              {currentAccount.displayName}
            </div>
            <div className="text-[11px] text-[#5B6A62] truncate num-tabular">
              {currentAccount.username}
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="px-2.5 py-1.5 text-xs font-medium text-[#4A5850] hover:text-[#A11D2B] hover:bg-[#FBE3E6]/60 rounded inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            切换账号
          </button>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-[#14211B]/40" onClick={() => setMobileNavOpen(false)} />
          <div className="relative bg-white w-64 max-w-[82vw] h-full border-r border-[#DDE5E0] flex flex-col z-10">
            <div className="px-5 py-4 border-b border-[#DDE5E0] flex items-center justify-between">
              <span className="font-editorial text-base font-semibold text-[#0F6B4B]">万佳健康平台</span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="关闭导航菜单"
                className="p-1.5 text-[#5B6A62]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="p-3 space-y-1 flex-1 overflow-y-auto">
              {visibleNavItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3.5 py-2.5 text-sm font-medium rounded-md ${
                      isActive ? 'bg-[#EAF6F0] text-[#0F6B4B] font-semibold' : 'text-[#4A5850]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-3">
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </span>
                    {item.id === 'alerts' && openAlertsCount > 0 && (
                      <span className="text-xs font-semibold text-[#A11D2B] num-tabular">
                        {openAlertsCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-[#DDE5E0]">
              <button
                type="button"
                onClick={handleLogout}
                className="w-full py-2 text-xs font-medium border border-[#C5D0CA] rounded-md text-[#14211B] inline-flex items-center justify-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" />
                退出 / 切换角色账号
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Breadcrumb Left — Contextual Action Right */}
        <header className="no-print sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-[#DDE5E0] px-4 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="打开导航菜单"
              className="lg:hidden p-2 -ml-1 text-[#14211B] rounded-md hover:bg-[#F6F9F7]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <span className="text-[#5B6A62] hidden sm:inline">
                {getRoleLabel(currentAccount.role)}
              </span>
              <span className="text-[#C5D0CA] hidden sm:inline" aria-hidden="true">/</span>
              <span className="font-semibold text-[#14211B] truncate">
                {activeNavMeta?.label || '工作台'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {isClinicalMemberTab && activeMember && (
              <>
                <label htmlFor="top-member-select" className="sr-only">
                  切换家庭成员档案
                </label>
                <select
                  id="top-member-select"
                  value={activeMember.id}
                  onChange={(e) => setActiveMemberId(e.target.value)}
                  className="px-3 py-1.5 text-xs sm:text-sm font-medium border border-[#C5D0CA] rounded-md bg-white text-[#14211B] focus:outline-none focus:border-[#0F6B4B] max-w-[180px]"
                >
                  {db.members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}（{m.relationToPrimary.split('（')[0]} · {m.age}岁）
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => setShowMeasureModal(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium bg-[#0F6B4B] text-white rounded-md hover:bg-[#0C5139] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span className="hidden sm:inline">录入检测数据</span>
                  <span className="sm:hidden">录入</span>
                </button>
              </>
            )}

            {!isClinicalMemberTab && (
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#C5D0CA] bg-white hover:bg-[#F6F9F7] text-[#14211B] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5 text-[#0F6B4B]" />
                <span>切换登录账号</span>
              </button>
            )}
          </div>
        </header>

        {/* Live Action Feedback Bar */}
        {notice && (
          <div
            role="status"
            className="no-print bg-[#EAF6F0] border-b border-[#B8E5D0] px-4 lg:px-8 py-2.5 text-xs sm:text-sm text-[#0F6B4B] font-medium flex items-center justify-between gap-4"
          >
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice('')}
              aria-label="关闭提示"
              className="text-[#0F6B4B] hover:opacity-75 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Active Workspace Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1320px] w-full mx-auto">
          {/* Employee Enterprise Context Strip when Employee is viewing personal/family overview */}
          {currentAccount.role === 'employee' && activeTab === 'overview' && (
            <div className="mb-5 bg-white border border-[#DDE5E0] rounded-lg px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[#33433A]">
                <Building2 className="w-4 h-4 text-[#0F6B4B]" />
                <span className="font-semibold text-[#14211B]">
                  {currentAccount.enterpriseName}
                </span>
                <span aria-hidden="true" className="text-[#C5D0CA]">·</span>
                <span>{currentAccount.departmentName}</span>
                <span aria-hidden="true" className="text-[#C5D0CA]">·</span>
                <span>当前登录权限仅限本人及关联家庭成员（{db.members.length} 人）</span>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('family')}
                className="text-[#0F6B4B] font-medium hover:underline cursor-pointer whitespace-nowrap"
              >
                管理家属健康档案
              </button>
            </div>
          )}

          {activeTab === 'institution_console' && institutionPortal && (
            <InstitutionAdminView
              portal={institutionPortal}
              onInspectEnterprise={async (entId) => {
                await handleSelectEnterprise(entId);
                setActiveTab('enterprise_dashboard');
              }}
              onCreateEnterprise={handleCreateEnterprise}
              onUpdateEnterprise={handleUpdateEnterprise}
              onAssignEnterpriseAdmin={handleAssignEnterpriseAdmin}
              onUpdateEnterpriseAdmin={handleUpdateEnterpriseAdmin}
              onCreateEmployee={handleCreateEmployee}
              onPushEmployeeFinding={handlePushEmployeeFinding}
            />
          )}

          {activeTab === 'enterprise_dashboard' && enterprisePortal && (
            <EnterpriseDashboardView
              portal={enterprisePortal}
              currentAccount={currentAccount}
              allEnterprises={institutionPortal?.enterprises}
              selectedEnterpriseId={selectedEnterpriseId}
              onSelectEnterprise={handleSelectEnterprise}
              onUpdateFindingFollowUp={handleUpdateFindingFollowUp}
              onCreateCampaign={handleCreateCampaign}
              onRecordSlaFollowUp={
                currentAccount.role === 'institution_admin' ? handleRecordSlaFollowUp : undefined
              }
              onRecordSlaReeval={
                currentAccount.role === 'institution_admin' ? handleRecordSlaReeval : undefined
              }
            />
          )}

          {activeTab === 'overview' && activeMember && (
            <OverviewView
              member={activeMember}
              memberAlerts={activeMemberAlerts}
              onNavigate={(tab) => setActiveTab(tab)}
              onOpenMeasureModal={() => setShowMeasureModal(true)}
              onNotifyAlert={(id) => handleAlertAction(id, 'notify_family')}
            />
          )}

          {activeTab === 'family' && activeMember && (
            <FamilyCareView
              members={db.members}
              familyLinks={db.familyLinks}
              alerts={db.alerts}
              activeMemberId={activeMember.id}
              onSelectMember={(id, jump) => {
                setActiveMemberId(id);
                if (jump) setActiveTab('overview');
              }}
              onCreateMember={handleCreateMember}
              onUpdateLinkPermissions={handleUpdateLinkPermissions}
            />
          )}

          {activeTab === 'monitoring' && activeMember && (
            <MonitoringView
              member={activeMember}
              onOpenMeasureModal={() => setShowMeasureModal(true)}
            />
          )}

          {activeTab === 'questionnaire' && activeMember && (
            <QuestionnaireView
              member={activeMember}
              onSubmitQuestionnaire={handleSubmitQuestionnaire}
              onApplyPlan={handleApplyQuestionnairePlan}
              onOpenStandaloneH5={() => setStandaloneH5(true)}
              onJumpToPrescriptions={() => setActiveTab('prescriptions')}
            />
          )}

          {activeTab === 'alerts' && activeMember && (
            <AlertsFollowUpView
              alerts={db.alerts}
              alertRules={db.alertRules}
              rechecks={db.rechecks}
              members={db.members}
              activeMember={activeMember}
              currentRole={currentAccount.role}
              onAlertAction={handleAlertAction}
              onToggleRule={handleToggleRule}
              onCreateRule={handleCreateRule}
              onToggleRecheck={handleToggleRecheck}
              onCreateRecheck={handleCreateRecheck}
            />
          )}

          {activeTab === 'prescriptions' && activeMember && (
            <PrescriptionsView
              member={activeMember}
              onToggleWeeklyDay={handleToggleWeeklyDay}
            />
          )}

          {activeTab === 'report' && activeMember && (
            <ReportStudioView
              member={activeMember}
              org={db.org}
              memberAlerts={activeMemberAlerts}
              currentRole={currentAccount.role}
              onSignReport={handleSignReport}
            />
          )}

          {activeTab === 'ai_interpretation' && activeMember && (
            <AiInterpretationView
              member={activeMember}
              currentAccount={currentAccount}
              onInterpretationCreated={() => {
                void refreshCurrentWorkspace();
              }}
            />
          )}

          {activeTab === 'miniprogram' && (
            <MiniProgramStudioView
              currentAccount={currentAccount}
              liveDb={db}
              enterprisePortal={enterprisePortal}
              institutionPortal={institutionPortal}
              activeMemberId={activeMember?.id || ''}
              onRefreshLive={refreshCurrentWorkspace}
              onOpenStandaloneMiniProgram={() => setStandaloneMiniProgram(true)}
              onLiveRecordMeasurement={handleRecordMeasurementForMember}
              onLiveToggleWeeklyDay={handleToggleWeeklyDay}
              onLiveToggleRecheck={handleToggleRecheck}
              onLiveNotifyAlert={(id) => handleAlertAction(id, 'notify_family')}
              onLiveSubmitQuestionnaire={(memberId, answers) =>
                handleSubmitQuestionnaireForMember(memberId, {
                  entryChannel: 'h5_self',
                  recordedBy: '微信小程序自填',
                  answers,
                  autoApplyPlan: true,
                })
              }
              onUpdateFindingFollowUp={handleUpdateFindingFollowUp}
            />
          )}

          {activeTab === 'brochure' && (
            <ProductBrochureView
              currentRole={currentAccount.role}
              members={db.members}
              onJumpToPage={(tab, memberId) => {
                if (memberId) setActiveMemberId(memberId);
                setActiveTab(tab);
              }}
              onSwitchAccount={handleLogout}
            />
          )}
        </main>

        <footer className="no-print border-t border-[#DDE5E0] px-4 lg:px-8 py-4 text-xs text-[#5B6A62] flex flex-wrap items-center justify-between gap-2">
          <span>万佳健康管理平台 · 体检机构 × 企业员工 × 家庭一体化健康管理系统</span>
          <span>健康风险提示与生活方式管理参考，不替代临床医疗诊断与处方。</span>
        </footer>
      </div>

      {/* Measurement Entry Modal */}
      {showMeasureModal && activeMember && (
        <MeasurementModal
          member={activeMember}
          onClose={() => setShowMeasureModal(false)}
          onSubmit={handleRecordMeasurement}
        />
      )}
    </div>
  );
}
