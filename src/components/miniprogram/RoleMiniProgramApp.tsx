import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Building2,
  CheckCircle2,
  ChevronRight,
  Send,
  ShieldCheck,
  TrendingUp,
  UserCog,
  Users,
} from 'lucide-react';
import type {
  EnterprisePortalPayload,
  InstitutionPortalPayload,
  PositiveFindingRecord,
  UserAccountPublic,
} from '../../types/enterprise';
import type { HealthDatabase, QuestionnaireAnswers } from '../../types/health';
import {
  getEmployeesByPositiveFinding,
  getRoleLabel,
  getSeverityLabel,
} from '../../core/enterpriseEngine';
import {
  WeChatMiniProgramApp,
  type MiniDataSourceMode,
} from './WeChatMiniProgramApp';

interface RoleMiniProgramAppProps {
  currentAccount: UserAccountPublic;
  liveDb: HealthDatabase;
  enterprisePortal: EnterprisePortalPayload | null;
  institutionPortal: InstitutionPortalPayload | null;
  initialMemberId?: string;
  standalone?: boolean;
  dataSourceMode: MiniDataSourceMode;
  onChangeDataSourceMode: (mode: MiniDataSourceMode) => void;
  onExitStandalone?: () => void;
  onRefreshLive: () => Promise<void>;
  onLiveRecordMeasurement: (
    memberId: string,
    payload: {
      code: string;
      value: number;
      date: string;
      source: string;
      method: string;
      pairedDbp?: number | '';
    }
  ) => Promise<{ qualityFlag: { code: string; note: string } | null; alertCount: number }>;
  onLiveToggleWeeklyDay: (memberId: string, taskId: string, dayIndex: number) => Promise<void>;
  onLiveToggleRecheck: (recheckId: string) => Promise<void>;
  onLiveNotifyAlert: (alertId: string) => Promise<void>;
  onLiveSubmitQuestionnaire: (
    memberId: string,
    answers: QuestionnaireAnswers
  ) => Promise<
    HealthDatabase['members'][number]['questionnaireHistory'] extends (infer U)[] | undefined
      ? U
      : never
  >;
  onUpdateFindingFollowUp?: (
    employeeId: string,
    findingId: string,
    status: PositiveFindingRecord['followUpStatus']
  ) => Promise<void>;
}

type EntMiniTab = 'overview' | 'findings' | 'departments' | 'campaigns';
type InstMiniTab = 'overview' | 'admins' | 'findings' | 'family';

export const RoleMiniProgramApp: React.FC<RoleMiniProgramAppProps> = ({
  currentAccount,
  liveDb,
  enterprisePortal,
  institutionPortal,
  initialMemberId,
  standalone = false,
  dataSourceMode,
  onChangeDataSourceMode,
  onExitStandalone,
  onRefreshLive,
  onLiveRecordMeasurement,
  onLiveToggleWeeklyDay,
  onLiveToggleRecheck,
  onLiveNotifyAlert,
  onLiveSubmitQuestionnaire,
  onUpdateFindingFollowUp,
}) => {
  const [entTab, setEntTab] = useState<EntMiniTab>('overview');
  const [instTab, setInstTab] = useState<InstMiniTab>('overview');
  const [drillFindingCode, setDrillFindingCode] = useState<string | null>(null);
  const [remindingKey, setRemindingKey] = useState<string | null>(null);

  const matchedMobileEmployees = useMemo(() => {
    if (!enterprisePortal || !drillFindingCode) return [];
    return getEmployeesByPositiveFinding(enterprisePortal.employees, drillFindingCode);
  }, [enterprisePortal, drillFindingCode]);

  // Employee role OR Institution Admin previewing the Family tab -> render full personal/family Mini Program
  if (
    currentAccount.role === 'employee' ||
    (currentAccount.role === 'institution_admin' && instTab === 'family')
  ) {
    return (
      <div className="space-y-2">
        {currentAccount.role === 'institution_admin' && (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => setInstTab('overview')}
              className="text-xs text-[#0F6B4B] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              返回体检机构端小程序视角
            </button>
          </div>
        )}
        <WeChatMiniProgramApp
          liveDb={liveDb}
          initialMemberId={initialMemberId}
          standalone={standalone}
          dataSourceMode={dataSourceMode}
          onChangeDataSourceMode={onChangeDataSourceMode}
          onExitStandalone={onExitStandalone}
          onRefreshLive={onRefreshLive}
          onLiveRecordMeasurement={onLiveRecordMeasurement}
          onLiveToggleWeeklyDay={onLiveToggleWeeklyDay}
          onLiveToggleRecheck={onLiveToggleRecheck}
          onLiveNotifyAlert={onLiveNotifyAlert}
          onLiveSubmitQuestionnaire={onLiveSubmitQuestionnaire}
        />
      </div>
    );
  }

  // Enterprise Admin Mobile Mini Program Frame
  if (currentAccount.role === 'enterprise_admin' && enterprisePortal) {
    const { enterprise, analytics, campaigns } = enterprisePortal;
    const drillStat = drillFindingCode
      ? analytics.findingStats.find((f) => f.code === drillFindingCode)
      : null;

    return (
      <div
        className={`bg-[#F3F6F4] flex flex-col overflow-hidden ${
          standalone
            ? 'min-h-screen max-w-[430px] mx-auto border-x border-[#DDE5E0]'
            : 'w-full max-w-[390px] h-[740px] rounded-[28px] border-[6px] border-[#1F2D27] shadow-lg'
        }`}
      >
        {/* WeChat Mini Program Nav Bar */}
        <div className="bg-[#0F6B4B] text-white px-4 pt-3 pb-3 shrink-0">
          <div className="flex items-center justify-between text-[11px] opacity-85 mb-1">
            <span>微信小程序 · {getRoleLabel(currentAccount.role)}</span>
            {standalone && onExitStandalone ? (
              <button type="button" onClick={onExitStandalone} className="underline cursor-pointer">
                返回 Web
              </button>
            ) : (
              <span className="num-tabular">{currentAccount.username}</span>
            )}
          </div>
          <div className="flex items-center justify-between">
            <div className="font-semibold text-sm truncate">
              {enterprise.shortName} · 企业健康管理
            </div>
            <span className="text-[11px] bg-white/15 px-2 py-0.5 rounded">实时同步</span>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-3.5 space-y-3 text-[#14211B]">
          {entTab === 'overview' && (
            <>
              <div className="bg-white border border-[#DDE5E0] rounded-lg p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#14211B]">{enterprise.name}</span>
                  <span className="text-[11px] text-[#0F6B4B]">{currentAccount.displayName}</span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="bg-[#F6F9F7] p-2.5 rounded-md">
                    <div className="text-[11px] text-[#5B6A62]">本年度参检率</div>
                    <div className="text-lg font-bold num-tabular text-[#0F6B4B]">
                      {analytics.participationRate}%
                    </div>
                    <div className="text-[10px] text-[#5B6A62] num-tabular">
                      {analytics.examinedCount}/{analytics.totalEmployees} 人已检
                    </div>
                  </div>
                  <div className="bg-[#F6F9F7] p-2.5 rounded-md">
                    <div className="text-[11px] text-[#5B6A62]">阳性发现率</div>
                    <div className="text-lg font-bold num-tabular text-[#A93A14]">
                      {analytics.positiveRate}%
                    </div>
                    <div className="text-[10px] text-[#A11D2B] num-tabular">
                      高危重点 {analytics.criticalOrHighCount} 人
                    </div>
                  </div>
                  <div className="bg-[#F6F9F7] p-2.5 rounded-md">
                    <div className="text-[11px] text-[#5B6A62]">随访闭环率</div>
                    <div className="text-lg font-bold num-tabular text-[#1F5A99]">
                      {analytics.followUpClosureRate}%
                    </div>
                  </div>
                  <div className="bg-[#F6F9F7] p-2.5 rounded-md">
                    <div className="text-[11px] text-[#5B6A62]">员工家属关怀</div>
                    <div className="text-lg font-bold num-tabular text-[#1E7A54]">
                      {analytics.totalFamilyMembersCovered} 人
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-white border border-[#DDE5E0] rounded-lg p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">高发阳性 Top 4（点击穿透员工）</span>
                  <button
                    type="button"
                    onClick={() => setEntTab('findings')}
                    className="text-[11px] text-[#0F6B4B] cursor-pointer"
                  >
                    全部
                  </button>
                </div>
                <div className="divide-y divide-[#EEF2EF]">
                  {analytics.findingStats.slice(0, 4).map((f) => (
                    <button
                      key={f.code}
                      type="button"
                      onClick={() => {
                        setDrillFindingCode(f.code);
                        setEntTab('findings');
                      }}
                      className="w-full py-2.5 flex items-center justify-between text-left cursor-pointer"
                    >
                      <div>
                        <div className="text-xs font-semibold text-[#14211B]">{f.name}</div>
                        <div className="text-[11px] text-[#5B6A62]">
                          {f.category} · 待复查 {f.pendingFollowUpCount} 人
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 num-tabular">
                        <span className="text-xs font-bold text-[#A93A14]">{f.detectionRate}%</span>
                        <span className="text-[11px] text-[#5B6A62]">({f.count}人)</span>
                        <ChevronRight className="w-3.5 h-3.5 text-[#5B6A62]" />
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {entTab === 'findings' && (
            <div className="space-y-2.5">
              {drillStat ? (
                <div className="bg-white border border-[#DDE5E0] rounded-lg p-3.5 space-y-3">
                  <div className="flex items-center justify-between border-b border-[#EEF2EF] pb-2">
                    <button
                      type="button"
                      onClick={() => setDrillFindingCode(null)}
                      className="text-xs text-[#0F6B4B] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      返回阳性列表
                    </button>
                    <span className="text-xs font-semibold num-tabular">
                      {drillStat.name} ({matchedMobileEmployees.length}人)
                    </span>
                  </div>

                  <div className="divide-y divide-[#EEF2EF]">
                    {matchedMobileEmployees.map(({ employee, finding }) => {
                      const key = `${employee.id}:${finding.id}`;
                      return (
                        <div key={key} className="py-2.5 space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold">
                              {employee.name} · {employee.departmentName}
                            </span>
                            <span className="text-[11px] text-[#A93A14]">
                              {getSeverityLabel(finding.severity)}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#4A5850]">{finding.detail}</div>
                          <div className="flex items-center justify-between pt-0.5">
                            <span className="text-[10px] text-[#5B6A62]">
                              状态：{finding.followUpStatus === 'pending' ? '待跟进' : finding.followUpStatus === 'reminded' ? '已提醒' : finding.followUpStatus === 'scheduled' ? '已约复查' : '已复查'}
                            </span>
                            {finding.followUpStatus === 'pending' && onUpdateFindingFollowUp && (
                              <button
                                type="button"
                                disabled={remindingKey === key}
                                onClick={async () => {
                                  setRemindingKey(key);
                                  try {
                                    await onUpdateFindingFollowUp(
                                      employee.id,
                                      finding.id,
                                      'reminded'
                                    );
                                  } finally {
                                    setRemindingKey(null);
                                  }
                                }}
                                className="px-2 py-0.5 text-[11px] bg-[#0F6B4B] text-white rounded cursor-pointer"
                              >
                                {remindingKey === key ? '发送中' : '发送复查提醒'}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="bg-white border border-[#DDE5E0] rounded-lg p-3.5 space-y-2">
                  <div className="text-xs font-semibold">本企业阳性发现排行（点按查看员工）</div>
                  <div className="divide-y divide-[#EEF2EF]">
                    {analytics.findingStats.map((f) => (
                      <button
                        key={f.code}
                        type="button"
                        onClick={() => setDrillFindingCode(f.code)}
                        className="w-full py-2.5 flex items-center justify-between text-left cursor-pointer"
                      >
                        <div>
                          <div className="text-xs font-semibold">{f.name}</div>
                          <div className="text-[11px] text-[#5B6A62]">
                            {f.category} · 检出 {f.count} 人
                          </div>
                        </div>
                        <div className="flex items-center gap-1 num-tabular text-xs font-bold text-[#0F6B4B]">
                          {f.detectionRate}%
                          <ChevronRight className="w-3.5 h-3.5 text-[#5B6A62]" />
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {entTab === 'departments' && (
            <div className="bg-white border border-[#DDE5E0] rounded-lg p-3.5 space-y-3">
              <div className="text-xs font-semibold">各部门阳性发现率排行</div>
              <div className="space-y-3">
                {analytics.departmentStats.map((d) => (
                  <div key={d.departmentId} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold">{d.departmentName}</span>
                      <span className="num-tabular text-[#A93A14] font-semibold">
                        阳性率 {d.positiveRate}%
                      </span>
                    </div>
                    <div className="h-1.5 bg-[#E4EAE7] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#0F6B4B]"
                        style={{ width: `${Math.min(100, d.positiveRate)}%` }}
                      />
                    </div>
                    <div className="text-[11px] text-[#5B6A62] num-tabular">
                      已检 {d.examinedCount}/{d.totalEmployees} 人 · 高发：{d.topFindingName}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {entTab === 'campaigns' && (
            <div className="bg-white border border-[#DDE5E0] rounded-lg p-3.5 space-y-2.5">
              <div className="text-xs font-semibold">企业随访催办记录 ({campaigns.length})</div>
              <div className="divide-y divide-[#EEF2EF]">
                {campaigns.map((c) => (
                  <div key={c.id} className="py-2.5 space-y-1">
                    <div className="text-xs font-semibold">{c.title}</div>
                    <div className="text-[11px] text-[#4A5850]">{c.note}</div>
                    <div className="text-[10px] text-[#5B6A62] num-tabular">
                      {c.channel} · 覆盖 {c.targetEmployeeIds.length} 人 · {c.createdAt}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Bottom Tab Bar (Enterprise Admin 4 Tabs) */}
        <nav className="bg-white border-t border-[#DDE5E0] grid grid-cols-4 py-1.5 shrink-0">
          {(
            [
              { id: 'overview', label: '企业概览', icon: Building2 },
              { id: 'findings', label: '阳性穿透', icon: Activity },
              { id: 'departments', label: '部门统计', icon: TrendingUp },
              { id: 'campaigns', label: '随访催办', icon: Send },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = entTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setEntTab(t.id)}
                className={`flex flex-col items-center gap-0.5 py-1 text-[10px] cursor-pointer ${
                  active ? 'text-[#0F6B4B] font-semibold' : 'text-[#5B6A62]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    );
  }

  // Institution Admin Mobile Mini Program Frame
  const overview = institutionPortal?.overview;
  const adminAccounts = (institutionPortal?.accounts || []).filter(
    (a) => a.role === 'enterprise_admin'
  );

  return (
    <div
      className={`bg-[#F3F6F4] flex flex-col overflow-hidden ${
        standalone
          ? 'min-h-screen max-w-[430px] mx-auto border-x border-[#DDE5E0]'
          : 'w-full max-w-[390px] h-[740px] rounded-[28px] border-[6px] border-[#1F2D27] shadow-lg'
      }`}
    >
      <div className="bg-[#0F6B4B] text-white px-4 pt-3 pb-3 shrink-0">
        <div className="flex items-center justify-between text-[11px] opacity-85 mb-1">
          <span>微信小程序 · 体检机构管理端</span>
          {standalone && onExitStandalone ? (
            <button type="button" onClick={onExitStandalone} className="underline cursor-pointer">
              返回 Web
            </button>
          ) : (
            <span className="num-tabular">{currentAccount.username}</span>
          )}
        </div>
        <div className="flex items-center justify-between">
          <div className="font-semibold text-sm">万佳体检机构 · 全局移动工作台</div>
          <span className="text-[11px] bg-white/15 px-2 py-0.5 rounded">全权限</span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-3 text-[#14211B]">
        {instTab === 'overview' && overview && (
          <>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="bg-white border border-[#DDE5E0] rounded-lg p-3">
                <div className="text-[11px] text-[#5B6A62]">签约合作企业</div>
                <div className="text-lg font-bold num-tabular text-[#0F6B4B]">
                  {overview.activeEnterprises} 家
                </div>
              </div>
              <div className="bg-white border border-[#DDE5E0] rounded-lg p-3">
                <div className="text-[11px] text-[#5B6A62]">全局阳性率</div>
                <div className="text-lg font-bold num-tabular text-[#A93A14]">
                  {overview.overallPositiveRate}%
                </div>
              </div>
              <div className="bg-white border border-[#DDE5E0] rounded-lg p-3">
                <div className="text-[11px] text-[#5B6A62]">企业健康负责人</div>
                <div className="text-lg font-bold num-tabular text-[#1F5A99]">
                  {overview.totalEnterpriseAdmins} 位
                </div>
              </div>
              <div className="bg-white border border-[#DDE5E0] rounded-lg p-3">
                <div className="text-[11px] text-[#5B6A62]">纳管家属总数</div>
                <div className="text-lg font-bold num-tabular text-[#1E7A54]">
                  {overview.totalFamilyMembersCovered} 人
                </div>
              </div>
            </div>

            <div className="bg-white border border-[#DDE5E0] rounded-lg p-3.5 space-y-2.5">
              <div className="text-xs font-semibold">签约企业健康对比</div>
              <div className="divide-y divide-[#EEF2EF]">
                {overview.enterpriseMetrics.map((m) => (
                  <div key={m.enterprise.id} className="py-2.5 space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold">{m.enterprise.shortName}</span>
                      <span className="num-tabular text-[#A93A14] font-semibold">
                        阳性率 {m.positiveRate}%
                      </span>
                    </div>
                    <div className="text-[11px] text-[#5B6A62] num-tabular">
                      参检 {m.examinedCount}/{m.totalEmployees} · 负责人{' '}
                      {m.assignedAdmins.map((a) => a.displayName).join('、') || '未分配'}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {instTab === 'admins' && (
          <div className="bg-white border border-[#DDE5E0] rounded-lg p-3.5 space-y-2.5">
            <div className="text-xs font-semibold">已分配企业负责人 ({adminAccounts.length})</div>
            <div className="divide-y divide-[#EEF2EF]">
              {adminAccounts.map((acc) => (
                <div key={acc.id} className="py-2.5 space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold">{acc.displayName}</span>
                    <span
                      className={`text-[11px] ${
                        acc.status === 'active' ? 'text-[#1E7A54]' : 'text-[#A11D2B]'
                      }`}
                    >
                      {acc.status === 'active' ? '已启用' : '已停用'}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#4A5850]">{acc.enterpriseName}</div>
                  <div className="text-[10px] text-[#5B6A62] num-tabular">
                    账号 {acc.username} · {acc.phone}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {instTab === 'findings' && overview && (
          <div className="bg-white border border-[#DDE5E0] rounded-lg p-3.5 space-y-2.5">
            <div className="text-xs font-semibold">全机构跨企业高发阳性排行</div>
            <div className="divide-y divide-[#EEF2EF]">
              {overview.globalTopFindings.map((item) => (
                <div key={item.code} className="py-2 flex items-center justify-between text-xs">
                  <span>
                    {item.name} <span className="text-[11px] text-[#5B6A62]">· {item.category}</span>
                  </span>
                  <span className="num-tabular font-semibold text-[#0F6B4B]">
                    {item.count}人 ({item.rate}%)
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <nav className="bg-white border-t border-[#DDE5E0] grid grid-cols-4 py-1.5 shrink-0">
        {(
          [
            { id: 'overview', label: '机构总览', icon: ShieldCheck },
            { id: 'admins', label: '企业负责人', icon: UserCog },
            { id: 'findings', label: '全局阳性', icon: CheckCircle2 },
            { id: 'family', label: '家庭端预览', icon: Users },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = instTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setInstTab(t.id)}
              className={`flex flex-col items-center gap-0.5 py-1 text-[10px] cursor-pointer ${
                active ? 'text-[#0F6B4B] font-semibold' : 'text-[#5B6A62]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
