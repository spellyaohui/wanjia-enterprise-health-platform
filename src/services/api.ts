import type {
  AlertRule,
  FamilyLinkPermissions,
  HealthAlert,
  HealthDatabase,
  IndicatorRecord,
  QuestionnaireAnswers,
  QuestionnaireEntryChannel,
  QuestionnaireSubmission,
  RecheckItem,
} from '../types/health';
import type {
  DemoAccountOption,
  EmployeeSlaTrack,
  Enterprise,
  EnterpriseAdminPermissions,
  EnterpriseAnalyticsFilters,
  EnterpriseCampaign,
  EnterpriseEmployee,
  EnterprisePortalPayload,
  FindingSeverity,
  InstitutionPortalPayload,
  InterpretationRecord,
  PositiveFindingRecord,
  UserAccountPublic,
} from '../types/enterprise';

// Session token held exclusively in JS memory (never written to localStorage/sessionStorage)
let sessionToken: string | null = null;

export function setAuthToken(token: string | null): void {
  sessionToken = token;
}

export function getAuthToken(): string | null {
  return sessionToken;
}

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options?.headers as Record<string, string>) || {}),
  };
  if (sessionToken) {
    headers.Authorization = `Bearer ${sessionToken}`;
  }
  const res = await fetch(url, {
    ...options,
    headers,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `请求失败 (${res.status})`);
  }
  return data as T;
}

export const authApi = {
  getDemoAccounts: () => requestJson<{ accounts: DemoAccountOption[] }>('/api/auth/demo-accounts'),

  login: (payload: { username: string; password?: string; demoQuickSwitch?: boolean }) =>
    requestJson<{ token: string; account: UserAccountPublic }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  me: () => requestJson<{ account: UserAccountPublic }>('/api/auth/me'),

  logout: () =>
    requestJson<{ ok: boolean }>('/api/auth/logout', {
      method: 'POST',
    }),
};

export const enterpriseApi = {
  getPortal: (params?: EnterpriseAnalyticsFilters & { enterpriseId?: string }) => {
    const qs = new URLSearchParams();
    if (params?.enterpriseId) qs.set('enterpriseId', params.enterpriseId);
    if (params?.departmentId && params.departmentId !== 'all')
      qs.set('departmentId', params.departmentId);
    if (params?.sex && params.sex !== 'all') qs.set('sex', params.sex);
    if (params?.ageGroup && params.ageGroup !== 'all') qs.set('ageGroup', params.ageGroup);
    if (params?.severity && params.severity !== 'all') qs.set('severity', params.severity);
    if (params?.search) qs.set('search', params.search);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return requestJson<EnterprisePortalPayload>(`/api/enterprise/portal${suffix}`);
  },

  updateFindingFollowUp: (
    employeeId: string,
    findingId: string,
    payload: { status: PositiveFindingRecord['followUpStatus']; note?: string }
  ) =>
    requestJson<{ finding: PositiveFindingRecord; employee: EnterpriseEmployee }>(
      `/api/enterprise/findings/${encodeURIComponent(employeeId)}/${encodeURIComponent(findingId)}/followup`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  createCampaign: (payload: {
    enterpriseId?: string;
    title: string;
    targetFindingCode?: string;
    targetDepartmentId?: string;
    targetEmployeeIds: string[];
    channel: EnterpriseCampaign['channel'];
    note?: string;
  }) =>
    requestJson<{ campaign: EnterpriseCampaign }>('/api/enterprise/campaigns', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  exportCsv: async (
    params?: EnterpriseAnalyticsFilters & { enterpriseId?: string; filename?: string }
  ): Promise<void> => {
    const qs = new URLSearchParams();
    if (params?.enterpriseId) qs.set('enterpriseId', params.enterpriseId);
    if (params?.departmentId && params.departmentId !== 'all')
      qs.set('departmentId', params.departmentId);
    if (params?.sex && params.sex !== 'all') qs.set('sex', params.sex);
    if (params?.ageGroup && params.ageGroup !== 'all') qs.set('ageGroup', params.ageGroup);
    if (params?.severity && params.severity !== 'all') qs.set('severity', params.severity);
    if (params?.search) qs.set('search', params.search);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    const headers: Record<string, string> = {};
    if (sessionToken) {
      headers.Authorization = `Bearer ${sessionToken}`;
    }
    const res = await fetch(`/api/enterprise/export${suffix}`, { headers });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData?.error || `导出失败 (${res.status})`);
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = params?.filename || '企业员工健康统计_2026.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};

export const institutionApi = {
  getPortal: () => requestJson<InstitutionPortalPayload>('/api/institution/portal'),

  createEnterprise: (payload: {
    name: string;
    shortName?: string;
    industry: string;
    city: string;
    checkupPackage: string;
    examQuota: number;
    departmentNames: string[];
  }) =>
    requestJson<{ enterprise: Enterprise }>('/api/institution/enterprises', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateEnterprise: (
    enterpriseId: string,
    payload: {
      status?: 'active' | 'paused';
      desensitizedMode?: boolean;
      groupReportIssuedAt?: string;
      checkupPackage?: string;
      examQuota?: number;
      addDepartmentName?: string;
    }
  ) =>
    requestJson<{ enterprise: Enterprise }>(
      `/api/institution/enterprises/${encodeURIComponent(enterpriseId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    ),

  assignEnterpriseAdmin: (payload: {
    enterpriseId: string;
    displayName: string;
    username: string;
    password: string;
    roleTitle: string;
    phone: string;
    permissions: EnterpriseAdminPermissions;
  }) =>
    requestJson<{ account: UserAccountPublic }>('/api/institution/enterprise-admins', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateEnterpriseAdmin: (
    accountId: string,
    payload: {
      status?: 'active' | 'disabled';
      enterpriseId?: string;
      permissions?: Partial<EnterpriseAdminPermissions>;
      newPassword?: string;
    }
  ) =>
    requestJson<{ account: UserAccountPublic }>(
      `/api/institution/enterprise-admins/${encodeURIComponent(accountId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    ),

  createEmployee: (payload: {
    enterpriseId: string;
    departmentId: string;
    name: string;
    sex: 'M' | 'F';
    age: number;
    jobTitle: string;
    phone: string;
  }) =>
    requestJson<{ employee: EnterpriseEmployee }>('/api/institution/employees', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  pushEmployeeFinding: (
    employeeId: string,
    payload: {
      code: string;
      severity: FindingSeverity;
      detail: string;
      metricText?: string;
    }
  ) =>
    requestJson<{ finding: PositiveFindingRecord; employee: EnterpriseEmployee }>(
      `/api/institution/employees/${encodeURIComponent(employeeId)}/findings`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  recordSlaFollowUp: (employeeId: string, note?: string) =>
    requestJson<{ employee: EnterpriseEmployee; slaTrack: EmployeeSlaTrack }>(
      `/api/institution/employees/${encodeURIComponent(employeeId)}/sla-followup`,
      {
        method: 'POST',
        body: JSON.stringify({ note }),
      }
    ),

  recordSlaReeval: (employeeId: string, reevalRiskLevel: EnterpriseEmployee['riskLevel']) =>
    requestJson<{ employee: EnterpriseEmployee; slaTrack: EmployeeSlaTrack }>(
      `/api/institution/employees/${encodeURIComponent(employeeId)}/sla-reeval`,
      {
        method: 'POST',
        body: JSON.stringify({ reevalRiskLevel }),
      }
    ),

  getAuditLogs: (params?: { limit?: number; actorRole?: string; outcome?: 'allow' | 'deny' }) => {
    const qs = new URLSearchParams();
    if (params?.limit) qs.set('limit', String(params.limit));
    if (params?.actorRole) qs.set('actorRole', params.actorRole);
    if (params?.outcome) qs.set('outcome', params.outcome);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return requestJson<{
      logs: Array<{
        id: string;
        timestamp: string;
        actorId: string;
        actorUsername: string;
        actorRole: string;
        action: string;
        targetType: string;
        targetId: string;
        outcome: 'allow' | 'deny';
        ip: string;
        detail?: string;
      }>;
    }>(`/api/institution/audit-logs${suffix}`);
  },
};

export const interpretationApi = {
  list: (memberId?: string) => {
    const qs = memberId ? `?memberId=${encodeURIComponent(memberId)}` : '';
    return requestJson<{
      memberId: string;
      records: InterpretationRecord[];
      quota: { year: number; used: number; limit: number; remaining: number };
      deepseekLiveConfigured: boolean;
      deepseekModel: string;
    }>(`/api/interpretations${qs}`);
  },

  generate: (payload: {
    memberId: string;
    mode?: InterpretationRecord['mode'];
    focusQuestion?: string;
    manualSummary?: string;
  }) =>
    requestJson<{
      record: InterpretationRecord;
      quota: { year: number; used: number; limit: number; remaining: number };
    }>('/api/interpretations/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  doctorReview: (recordId: string, note?: string) =>
    requestJson<{ record: InterpretationRecord }>(
      `/api/interpretations/${encodeURIComponent(recordId)}/doctor-review`,
      {
        method: 'POST',
        body: JSON.stringify({ note }),
      }
    ),
};

export const healthApi = {
  getState: () => requestJson<HealthDatabase>('/api/health-state'),

  createMember: (payload: {
    name: string;
    sex: 'M' | 'F';
    age: number;
    phone: string;
    relationLabel: string;
    receiveCriticalAlerts: boolean;
    viewFullReport: boolean;
    viewPsychSensitive: boolean;
    medicalNote?: string;
    targetHouseholdId?: string;
    primaryMemberId?: string;
    createNewHousehold?: boolean;
  }) =>
    requestJson<{ state: HealthDatabase }>('/api/members', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateFamilyLink: (
    linkId: string,
    payload: { permissions?: Partial<FamilyLinkPermissions>; emergencyPriority?: number }
  ) =>
    requestJson<{ state: HealthDatabase }>(`/api/family-links/${encodeURIComponent(linkId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  recordMeasurement: (
    memberId: string,
    payload: {
      code: string;
      value: number;
      date: string;
      source: string;
      method: string;
      pairedDbp?: number | '';
    }
  ) =>
    requestJson<{
      indicator: IndicatorRecord;
      qualityFlag: { code: string; note: string } | null;
      createdAlerts: HealthAlert[];
      state: HealthDatabase;
    }>(`/api/members/${encodeURIComponent(memberId)}/measurements`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  actOnAlert: (alertId: string, action: 'notify_family' | 'doctor_followup' | 'resolve') =>
    requestJson<{ alert: HealthAlert; state: HealthDatabase }>(
      `/api/alerts/${encodeURIComponent(alertId)}/action`,
      {
        method: 'POST',
        body: JSON.stringify({ action }),
      }
    ),

  createAlertRule: (payload: {
    name: string;
    indicatorCode: string;
    indicatorName: string;
    unit: string;
    operator: AlertRule['operator'];
    threshold: number;
    severity: AlertRule['severity'];
    dept: string;
    followUpPlan: string;
  }) =>
    requestJson<{ rule: AlertRule; state: HealthDatabase }>('/api/alert-rules', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateAlertRule: (ruleId: string, payload: { enabled?: boolean; threshold?: number }) =>
    requestJson<{ rule: AlertRule; state: HealthDatabase }>(
      `/api/alert-rules/${encodeURIComponent(ruleId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    ),

  createRecheck: (payload: {
    memberId: string;
    timeframe: RecheckItem['timeframe'];
    dueDate: string;
    item: string;
    dept: string;
    reason: string;
  }) =>
    requestJson<{ recheck: RecheckItem; state: HealthDatabase }>('/api/rechecks', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  toggleRecheck: (recheckId: string) =>
    requestJson<{ recheck: RecheckItem; state: HealthDatabase }>(
      `/api/rechecks/${encodeURIComponent(recheckId)}`,
      {
        method: 'PATCH',
      }
    ),

  toggleWeeklyTaskDay: (memberId: string, taskId: string, dayIndex: number) =>
    requestJson<{ state: HealthDatabase }>(
      `/api/members/${encodeURIComponent(memberId)}/weekly-tasks/${encodeURIComponent(taskId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ dayIndex }),
      }
    ),

  signReport: (memberId: string, mode: 'sign' | 'revise') =>
    requestJson<{ state: HealthDatabase }>(
      `/api/reports/${encodeURIComponent(memberId)}/sign`,
      {
        method: 'POST',
        body: JSON.stringify({ mode }),
      }
    ),

  submitQuestionnaire: (
    memberId: string,
    payload: {
      entryChannel: QuestionnaireEntryChannel;
      recordedBy: string;
      answers: QuestionnaireAnswers;
      autoApplyPlan?: boolean;
    }
  ) =>
    requestJson<{
      submission: QuestionnaireSubmission;
      createdAlert: HealthAlert | null;
      state: HealthDatabase;
    }>(`/api/members/${encodeURIComponent(memberId)}/questionnaires`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  applyQuestionnairePlan: (memberId: string, submissionId: string) =>
    requestJson<{ addedTasks: number; addedRechecks: number; state: HealthDatabase }>(
      `/api/members/${encodeURIComponent(memberId)}/questionnaires/${encodeURIComponent(submissionId)}/apply-plan`,
      {
        method: 'POST',
      }
    ),
};
