import React, { useMemo, useState } from 'react';
import {
  Check,
  Cloud,
  Code2,
  Copy,
  Database,
  Download,
  ExternalLink,
  FolderTree,
  ShieldCheck,
} from 'lucide-react';
import type { HealthDatabase, QuestionnaireAnswers } from '../types/health';
import type {
  EnterprisePortalPayload,
  InstitutionPortalPayload,
  PositiveFindingRecord,
  UserAccountPublic,
} from '../types/enterprise';
import { getRoleLabel } from '../core/enterpriseEngine';
import { EditorialSectionHeader } from '../components/ui/ClinicalPrimitives';
import { RoleMiniProgramApp } from '../components/miniprogram/RoleMiniProgramApp';
import type { MiniDataSourceMode } from '../components/miniprogram/WeChatMiniProgramApp';

interface MiniProgramStudioViewProps {
  currentAccount: UserAccountPublic;
  liveDb: HealthDatabase;
  enterprisePortal: EnterprisePortalPayload | null;
  institutionPortal: InstitutionPortalPayload | null;
  activeMemberId: string;
  onRefreshLive: () => Promise<void>;
  onOpenStandaloneMiniProgram: () => void;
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

const NATIVE_FILES = [
  { path: 'miniprogram/project.config.json', desc: '微信开发者工具工程配置（AppID 占位与基础库设置）' },
  { path: 'miniprogram/app.json & app.wxss', desc: '多角色导航与临床编辑风全局设计令牌' },
  { path: 'miniprogram/utils/api.js', desc: '统一账号 Bearer Token 登录 + 三端角色共享 REST API 封装' },
  { path: 'miniprogram/utils/mockData.js', desc: '独立离线模拟数据（无后端或未配合法域名时即开即用）' },
  { path: 'miniprogram/pages/home/*', desc: '员工端健康首页（个人与家庭切换、危急横幅与居家快录）' },
  { path: 'miniprogram/pages/family/*', desc: '员工端亲友监护页（多代家庭状态卡与心理隐私隔离）' },
  { path: 'miniprogram/pages/survey/*', desc: '健康问卷页（CDRS / 生活方式 / PHQ-9 联合评估）' },
  { path: 'miniprogram/pages/plan/*', desc: '处方打卡页（7 天行动打卡、运动安全门控与复查日历）' },
];

const SHARED_APIS = [
  { method: 'POST', path: '/api/auth/login', purpose: 'Web 与小程序统一账号密码登录，返回角色与会话令牌' },
  { method: 'GET', path: '/api/miniprogram/bootstrap', purpose: '按登录账号自动隔离的个人与家庭聚合数据' },
  { method: 'GET', path: '/api/enterprise/portal', purpose: '企业管理员端阳性排行、部门阳性率与员工穿透数据' },
  { method: 'POST', path: '/api/enterprise/findings/:empId/:fid/followup', purpose: '企业负责人手机端一键发送阳性复查提醒' },
  { method: 'GET', path: '/api/institution/portal', purpose: '体检机构端合作企业总览与企业负责人分配台账' },
  { method: 'POST', path: '/api/members/:id/measurements', purpose: '居家血压/血糖快录 + 5层质控 + 自动预警' },
];

export const MiniProgramStudioView: React.FC<MiniProgramStudioViewProps> = ({
  currentAccount,
  liveDb,
  enterprisePortal,
  institutionPortal,
  activeMemberId,
  onRefreshLive,
  onOpenStandaloneMiniProgram,
  onLiveRecordMeasurement,
  onLiveToggleWeeklyDay,
  onLiveToggleRecheck,
  onLiveNotifyAlert,
  onLiveSubmitQuestionnaire,
  onUpdateFindingFollowUp,
}) => {
  const [dataSourceMode, setDataSourceMode] = useState<MiniDataSourceMode>('live');
  const [copiedUrl, setCopiedUrl] = useState(false);

  const standaloneUrl = useMemo(() => {
    const base = typeof window !== 'undefined' ? window.location.origin : '';
    return `${base}/?miniprogram=1&memberId=${encodeURIComponent(activeMemberId)}`;
  }, [activeMemberId]);

  async function handleCopyUrl() {
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(standaloneUrl);
      }
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2500);
    } catch {
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2500);
    }
  }

  function handleDownloadConfig() {
    const payload = {
      appName: '万佳健康管理一体化小程序（三端统一账号）',
      generatedAt: new Date().toISOString(),
      apiBaseUrl: typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000',
      currentRole: currentAccount.role,
      supportedRoles: ['employee', 'enterprise_admin', 'institution_admin'],
      sharedEndpoints: SHARED_APIS,
      miniprogramRoot: 'miniprogram/',
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'wanjia-miniprogram-config.json';
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <EditorialSectionHeader
        index="微信小程序一体化端"
        title="万佳健康微信小程序 · 三端统一账号联动工作台"
        subtitle={`当前小程序已自动同步您的登录身份「${currentAccount.displayName} · ${getRoleLabel(currentAccount.role)}」：Web 与小程序共用同一套后端接口与权限边界，切换登录账号即可自动切换对应移动工作台。`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyUrl}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-[#C5D0CA] bg-white text-[#14211B] rounded-md hover:bg-[#F6F9F7] cursor-pointer whitespace-nowrap"
            >
              {copiedUrl ? <Check className="w-3.5 h-3.5 text-[#0F6B4B]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedUrl ? '已复制独立端链接' : '复制独立小程序链接'}</span>
            </button>
            <button
              type="button"
              onClick={onOpenStandaloneMiniProgram}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#0F6B4B] text-white rounded-md hover:bg-[#0C5139] cursor-pointer whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>全屏打开小程序</span>
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        {/* Left 5 Columns: Role-Aware Interactive WeChat Mini Program */}
        <div className="xl:col-span-5 flex flex-col items-center space-y-3">
          <RoleMiniProgramApp
            currentAccount={currentAccount}
            liveDb={liveDb}
            enterprisePortal={enterprisePortal}
            institutionPortal={institutionPortal}
            initialMemberId={activeMemberId}
            dataSourceMode={dataSourceMode}
            onChangeDataSourceMode={setDataSourceMode}
            onRefreshLive={onRefreshLive}
            onLiveRecordMeasurement={onLiveRecordMeasurement}
            onLiveToggleWeeklyDay={onLiveToggleWeeklyDay}
            onLiveToggleRecheck={onLiveToggleRecheck}
            onLiveNotifyAlert={onLiveNotifyAlert}
            onLiveSubmitQuestionnaire={onLiveSubmitQuestionnaire}
            onUpdateFindingFollowUp={onUpdateFindingFollowUp}
          />
          <p className="text-xs text-[#5B6A62] text-center max-w-sm">
            {currentAccount.role === 'employee'
              ? '已自动同步本人年度体检报告与家庭成员档案，支持手机端居家快录、健康问卷与干预打卡。'
              : '员工账号进入个人+家庭 4 Tab；企业负责人账号进入阳性穿透与部门排行 4 Tab；体检机构账号进入全局与负责人管理 4 Tab。'}
          </p>
        </div>

        {/* Right 7 Columns: Role Sync Status & Shared Endpoints */}
        <div className="xl:col-span-7 space-y-5">
          <section className="bg-white border border-[#DDE5E0] rounded-lg p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EEF2EF] pb-3">
              <div className="flex items-center gap-2">
                {dataSourceMode === 'live' ? (
                  <Cloud className="w-4 h-4 text-[#0F6B4B]" />
                ) : (
                  <Database className="w-4 h-4 text-[#2F5A85]" />
                )}
                <h3 className="font-editorial text-lg font-semibold text-[#14211B]">
                  当前小程序登录会话与权限范围
                </h3>
              </div>

              {currentAccount.role === 'employee' && (
                <div className="flex items-center gap-1 p-1 bg-[#E4EAE7] rounded-lg">
                  <button
                    type="button"
                    onClick={() => setDataSourceMode('live')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                      dataSourceMode === 'live'
                        ? 'bg-white text-[#0F6B4B] shadow-2xs'
                        : 'text-[#4A5850]'
                    }`}
                  >
                    共享 Node 后端（实时）
                  </button>
                  <button
                    type="button"
                    onClick={() => setDataSourceMode('mock')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                      dataSourceMode === 'mock'
                        ? 'bg-white text-[#2F5A85] shadow-2xs'
                        : 'text-[#4A5850]'
                    }`}
                  >
                    独立模拟数据（Mock）
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="bg-[#F6F9F7] border border-[#DDE5E0] rounded-md p-3.5">
                <div className="text-xs text-[#5B6A62]">当前登录角色</div>
                <div className="text-base font-bold text-[#0F6B4B] mt-1">
                  {getRoleLabel(currentAccount.role)}
                </div>
                <div className="text-[11px] text-[#5B6A62] mt-0.5 num-tabular">
                  {currentAccount.displayName} ({currentAccount.username})
                </div>
              </div>

              <div className="bg-[#F6F9F7] border border-[#DDE5E0] rounded-md p-3.5">
                <div className="text-xs text-[#5B6A62]">归属组织范围</div>
                <div className="text-sm font-bold text-[#14211B] mt-1 truncate">
                  {currentAccount.enterpriseName || '万佳健康管理中心'}
                </div>
                <div className="text-[11px] text-[#5B6A62] mt-0.5">
                  服务端强校验租户与家庭隔离
                </div>
              </div>

              <div className="bg-[#F6F9F7] border border-[#DDE5E0] rounded-md p-3.5">
                <div className="text-xs text-[#5B6A62]">当前可见家庭档案</div>
                <div className="text-base font-bold text-[#14211B] mt-1 num-tabular">
                  {liveDb.members.length} 位成员
                </div>
                <div className="text-[11px] text-[#5B6A62] mt-0.5 inline-flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3 text-[#0F6B4B]" />
                  Bearer 会话令牌鉴权
                </div>
              </div>
            </div>
          </section>

          {currentAccount.role === 'employee' ? (
            <section className="bg-white border border-[#DDE5E0] rounded-lg p-5 space-y-4">
              <div className="flex items-center gap-2 border-b border-[#EEF2EF] pb-3">
                <ShieldCheck className="w-4 h-4 text-[#0F6B4B]" />
                <h3 className="font-editorial text-lg font-semibold text-[#14211B]">
                  员工与多代家庭移动健康权益说明
                </h3>
              </div>
              <div className="divide-y divide-[#EEF2EF] text-sm text-[#33433A]">
                <div className="py-3 flex items-start justify-between gap-4">
                  <div>
                    <div className="font-semibold text-[#14211B]">本人年度团检与慢病打卡</div>
                    <p className="text-xs text-[#5B6A62] mt-1">
                      实时同步企业年度体检结论、异常指标红黄绿标注、7天饮食运动干预打卡与复查日程提醒。
                    </p>
                  </div>
                  <span className="text-xs font-medium text-[#0F6B4B] shrink-0">已开通</span>
                </div>
                <div className="py-3 flex items-start justify-between gap-4">
                  <div>
                    <div className="font-semibold text-[#14211B]">员工家属多代家庭健康档案</div>
                    <p className="text-xs text-[#5B6A62] mt-1">
                      支持将父母、配偶、子女纳入同一家庭健康圈，远程关注长辈血压/血糖危急值与复查进度。
                    </p>
                  </div>
                  <span className="text-xs font-medium text-[#0F6B4B] shrink-0">
                    已建档 {liveDb.members.length} 人
                  </span>
                </div>
                <div className="py-3 flex items-start justify-between gap-4">
                  <div>
                    <div className="font-semibold text-[#14211B]">企业与家庭临床隐私严格隔离</div>
                    <p className="text-xs text-[#5B6A62] mt-1">
                      您的家属体检详情及本人心理问卷（PHQ-9/GAD-7）仅限本人及授权亲友可见，企业管理员不可查阅。
                    </p>
                  </div>
                  <span className="text-xs font-medium text-[#0F6B4B] shrink-0">隐私保护中</span>
                </div>
              </div>
            </section>
          ) : (
            <>
              {/* Native Mini Program Source Blueprint */}
              <section className="bg-white border border-[#DDE5E0] rounded-lg p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EEF2EF] pb-3">
                  <div className="flex items-center gap-2">
                    <FolderTree className="w-4 h-4 text-[#0F6B4B]" />
                    <h3 className="font-editorial text-lg font-semibold text-[#14211B]">
                      原生微信小程序工程源码清单（miniprogram/）
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={handleDownloadConfig}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#C5D0CA] text-[#14211B] rounded-md hover:bg-[#F6F9F7] cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>导出对接配置 JSON</span>
                  </button>
                </div>
                <div className="divide-y divide-[#EEF2EF] text-xs">
                  {NATIVE_FILES.map((item) => (
                    <div key={item.path} className="py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                      <span className="font-mono text-[#0F6B4B] font-medium">{item.path}</span>
                      <span className="text-[#4A5850]">{item.desc}</span>
                    </div>
                  ))}
                </div>
              </section>

              {/* Shared REST API Mapping */}
              <section className="bg-white border border-[#DDE5E0] rounded-lg p-5 space-y-3">
                <div className="flex items-center gap-2 border-b border-[#EEF2EF] pb-3">
                  <Code2 className="w-4 h-4 text-[#0F6B4B]" />
                  <h3 className="font-editorial text-lg font-semibold text-[#14211B]">
                    Web 与小程序共享一套 REST API 契约
                  </h3>
                </div>
                <div className="divide-y divide-[#EEF2EF] text-xs">
                  {SHARED_APIS.map((api) => (
                    <div key={api.path} className="py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                      <span className="font-mono text-[#14211B]">
                        <span className="text-[#0F6B4B] font-semibold mr-2">{api.method}</span>
                        {api.path}
                      </span>
                      <span className="text-[#5B6A62]">{api.purpose}</span>
                    </div>
                  ))}
                </div>
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
