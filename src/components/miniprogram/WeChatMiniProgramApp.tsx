import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  CalendarCheck2,
  Check,
  CheckCircle2,
  ClipboardList,
  Cloud,
  Database,
  HeartPulse,
  Home,
  Lock,
  Plus,
  RefreshCw,
  ShieldAlert,
  Type,
  Users,
  X,
} from 'lucide-react';
import type {
  HealthDatabase,
  QuestionnaireAnswers,
} from '../../types/health';
import {
  buildMiniProgramFamilyCards,
  buildMiniProgramMemberSummary,
  createMiniProgramMockDatabase,
} from '../../miniprogram/miniProgramAdapter';
import {
  evaluateDeltaToward,
  evaluateExerciseSafety,
  evaluateIndicatorStatus,
  validateMeasurement,
} from '../../core/healthEngine';
import { evaluateCombinedAssessment } from '../../core/questionnaireEngine';
import { StatusRing, RangeBar, RiskStratumBar } from '../charts/ClinicalCharts';
import { ClinicalStatusTag } from '../ui/ClinicalPrimitives';
import { H5MobileSurveyFlow } from '../questionnaire/H5MobileSurveyFlow';
import { CombinedAssessmentReport } from '../questionnaire/CombinedAssessmentReport';

export type MiniProgramTab = 'home' | 'family' | 'survey' | 'plan';
export type MiniDataSourceMode = 'live' | 'mock';

interface WeChatMiniProgramAppProps {
  liveDb: HealthDatabase;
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
  ) => Promise<HealthDatabase['members'][number]['questionnaireHistory'] extends (infer U)[] | undefined ? U : never>;
}

const WEEK_LABELS = ['一', '二', '三', '四', '五', '六', '日'];

export const WeChatMiniProgramApp: React.FC<WeChatMiniProgramAppProps> = ({
  liveDb,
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
}) => {
  const [mockDb, setMockDb] = useState<HealthDatabase>(() => createMiniProgramMockDatabase());
  const [activeTab, setActiveTab] = useState<MiniProgramTab>('home');
  const [selectedMemberId, setSelectedMemberId] = useState<string>(
    initialMemberId || liveDb.members[0]?.id || ''
  );
  const [largeFont, setLargeFont] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState('');

  // Quick measurement bottom sheet state
  const [showQuickSheet, setShowQuickSheet] = useState(false);
  const [quickCode, setQuickCode] = useState<'SBP' | 'FPG' | 'BMI' | 'TG'>('SBP');
  const [quickValue, setQuickValue] = useState('132');
  const [quickDbp, setQuickDbp] = useState('84');
  const [quickError, setQuickError] = useState('');
  const [quickSubmitting, setQuickSubmitting] = useState(false);

  // Survey sub-mode inside Mini Program Survey Tab
  const [surveyMode, setSurveyMode] = useState<'result' | 'fill'>('result');

  const activeDb = dataSourceMode === 'live' ? liveDb : mockDb;
  const activeMember =
    activeDb.members.find((m) => m.id === selectedMemberId) ?? activeDb.members[0];

  const homeSummary = useMemo(
    () => (activeMember ? buildMiniProgramMemberSummary(activeDb, activeMember.id) : null),
    [activeDb, activeMember]
  );

  const familyCards = useMemo(() => buildMiniProgramFamilyCards(activeDb), [activeDb]);

  const memberCriticalAlerts = useMemo(
    () =>
      activeMember
        ? activeDb.alerts.filter(
            (a) =>
              a.memberId === activeMember.id &&
              a.severity === 'critical' &&
              a.status !== 'resolved' &&
              a.indicatorCode !== 'PHQ9'
          )
        : [],
    [activeDb.alerts, activeMember]
  );

  const memberRechecks = useMemo(
    () => (activeMember ? activeDb.rechecks.filter((r) => r.memberId === activeMember.id) : []),
    [activeDb.rechecks, activeMember]
  );

  if (!activeMember || !homeSummary) {
    return (
      <div className="mx-auto w-[375px] rounded-[28px] border border-[#DDE5E0] bg-white p-6 text-center text-sm text-[#4A5550]">
        当前账号暂无可展示的个人或家庭档案，请联系体检机构或切换体验账号。
      </div>
    );
  }

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? '' : curr));
    }, 3200);
  }

  async function handleRefresh() {
    setRefreshing(true);
    try {
      if (dataSourceMode === 'live') {
        await onRefreshLive();
        showToast('已与共享后端完成实时数据同步');
      } else {
        setMockDb(createMiniProgramMockDatabase());
        showToast('已重置微信小程序离线模拟数据');
      }
    } finally {
      setRefreshing(false);
    }
  }

  async function handleQuickRecord(e: React.FormEvent) {
    e.preventDefault();
    const numericVal = Number(quickValue);
    const numericDbp = quickCode === 'SBP' && quickDbp !== '' ? Number(quickDbp) : undefined;
    if (!Number.isFinite(numericVal)) {
      setQuickError('请输入有效的检测数值');
      return;
    }

    const today = new Date().toISOString().slice(0, 10);

    if (dataSourceMode === 'live') {
      try {
        setQuickSubmitting(true);
        setQuickError('');
        const res = await onLiveRecordMeasurement(activeMember.id, {
          code: quickCode,
          value: numericVal,
          date: today,
          source: '微信小程序居家快录',
          method: quickCode === 'SBP' ? '家用上臂蓝牙血压计' : '居家自测/便携仪',
          pairedDbp: numericDbp ?? '',
        });
        setShowQuickSheet(false);
        if (res.qualityFlag) {
          showToast(`质控提示：${res.qualityFlag.note}`);
        } else if (res.alertCount > 0) {
          showToast('已同步至共享后端，并触发自动预警规则');
        } else {
          showToast('已录入并实时同步至 Web 管理后台');
        }
      } catch (err) {
        setQuickError(err instanceof Error ? err.message : '录入失败，请检查数值范围');
      } finally {
        setQuickSubmitting(false);
      }
      return;
    }

    // Local Mock Mode mutation (uses exact same 5-layer clinical validator!)
    const ind = activeMember.indicators.find((i) => i.code === quickCode);
    const name = ind?.name ?? quickCode;
    const unit = ind?.unit ?? (quickCode === 'SBP' ? 'mmHg' : quickCode === 'BMI' ? 'kg/m²' : 'mmol/L');
    const validation = validateMeasurement({
      code: quickCode,
      name,
      value: numericVal,
      unit,
      date: today,
      pairedDbp: numericDbp,
      previous: ind && ind.value !== null ? { value: ind.value, date: ind.examDate } : undefined,
    });

    if (validation.blocked) {
      setQuickError(validation.flag?.note ?? '数值超出物理合理范围，已拦截');
      return;
    }

    setMockDb((prev) => {
      const cloned: HealthDatabase = JSON.parse(JSON.stringify(prev));
      const m = cloned.members.find((x) => x.id === activeMember.id);
      if (!m) return prev;
      const target = m.indicators.find((i) => i.code === quickCode);
      if (target) {
        const prevVal = target.value;
        if (prevVal !== null) {
          target.prev = { value: prevVal, date: target.examDate };
          target.delta = evaluateDeltaToward(numericVal, prevVal, target.ref);
        }
        const evalRes = evaluateIndicatorStatus(
          quickCode,
          numericVal,
          target.ref,
          Boolean(validation.flag)
        );
        target.value = numericVal;
        target.status = evalRes.status;
        target.direction = evalRes.direction;
        target.examDate = today;
        target.needsReview = Boolean(validation.flag);
        target.history.push({
          date: today,
          value: numericVal,
          method: '小程序离线模拟录入',
          source: '本地 Mock',
        });
      }
      m.examDate = today;
      m.exercisePrescription = evaluateExerciseSafety(m.indicators, m.exercisePrescription);
      return cloned;
    });

    setShowQuickSheet(false);
    setQuickError('');
    showToast('已在本地模拟库更新记录（未改动后端档案）');
  }

  async function handleToggleDay(taskId: string, dayIdx: number) {
    if (dataSourceMode === 'live') {
      await onLiveToggleWeeklyDay(activeMember.id, taskId, dayIdx);
      showToast('打卡进度已同步至共享后端');
      return;
    }
    setMockDb((prev) => {
      const cloned: HealthDatabase = JSON.parse(JSON.stringify(prev));
      const m = cloned.members.find((x) => x.id === activeMember.id);
      const t = m?.weeklyTasks.find((x) => x.id === taskId);
      if (t) t.days[dayIdx] = !t.days[dayIdx];
      return cloned;
    });
    showToast('本地模拟打卡已更新');
  }

  async function handleToggleRecheck(recheckId: string) {
    if (dataSourceMode === 'live') {
      await onLiveToggleRecheck(recheckId);
      showToast('复查状态已同步至共享后端');
      return;
    }
    setMockDb((prev) => {
      const cloned: HealthDatabase = JSON.parse(JSON.stringify(prev));
      const rc = cloned.rechecks.find((r) => r.id === recheckId);
      if (rc) rc.status = rc.status === 'completed' ? 'pending' : 'completed';
      return cloned;
    });
    showToast('本地模拟复查状态已更新');
  }

  async function handleNotifyCritical(alertId: string) {
    if (dataSourceMode === 'live') {
      await onLiveNotifyAlert(alertId);
      showToast('已向授权紧急亲友发送危急提醒');
      return;
    }
    setMockDb((prev) => {
      const cloned: HealthDatabase = JSON.parse(JSON.stringify(prev));
      const al = cloned.alerts.find((a) => a.id === alertId);
      if (al) al.status = 'notified';
      return cloned;
    });
    showToast('模拟模式：已标记通知紧急亲友');
  }

  async function handleMiniSurveySubmit(answers: QuestionnaireAnswers) {
    if (dataSourceMode === 'live') {
      const sub = await onLiveSubmitQuestionnaire(activeMember.id, answers);
      showToast('问卷评估已保存并同步至共享后端');
      setSurveyMode('result');
      return sub;
    }

    const ts = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const assessment = evaluateCombinedAssessment(activeMember, answers, ts);
    const sub = {
      id: `qsub-mock-${Date.now()}`,
      memberId: activeMember.id,
      submittedAt: ts,
      entryChannel: 'h5_self' as const,
      recordedBy: `${activeMember.name}（小程序模拟填报）`,
      answers,
      assessment,
      appliedToPlan: true,
    };
    setMockDb((prev) => {
      const cloned: HealthDatabase = JSON.parse(JSON.stringify(prev));
      const m = cloned.members.find((x) => x.id === activeMember.id);
      if (m) {
        m.questionnaireHistory = [sub, ...(m.questionnaireHistory ?? [])];
        m.lifestyle = assessment.updatedLifestyle;
        m.psychScreeningFlag = assessment.mentalHealth.psychFlag;
      }
      return cloned;
    });
    showToast('模拟模式：已结合模拟体检生成联合评估');
    setSurveyMode('result');
    return sub;
  }

  const fontBody = largeFont ? 'text-[15px]' : 'text-[13px]';
  const latestSubmission = activeMember.questionnaireHistory?.[0] ?? null;

  return (
    <div
      className={
        standalone
          ? 'min-h-screen bg-[#F3F6F4] flex flex-col max-w-md mx-auto relative'
          : 'w-full max-w-[402px] h-[790px] bg-[#F3F6F4] rounded-[28px] border-[6px] border-[#1F2D27] shadow-xl overflow-hidden flex flex-col relative mx-auto'
      }
    >
      {/* Authentic WeChat Mini Program Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-[#0F6B4B] text-white px-4 h-13 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          {standalone && onExitStandalone && (
            <button
              type="button"
              onClick={onExitStandalone}
              aria-label="返回 Web 管理后台"
              className="min-h-[36px] min-w-[36px] -ml-1.5 flex items-center justify-center rounded-full hover:bg-white/10 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <span className="font-editorial text-[15px] font-semibold tracking-tight truncate">
            万佳健康档案
          </span>
        </div>

        {/* WeChat Standard Top-Right Capsule Control (··· | ◎) */}
        <div className="flex items-center bg-black/20 border border-white/25 rounded-full h-7 px-2.5 gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleRefresh}
            aria-label="同步刷新数据"
            title="同步刷新数据"
            className="flex items-center justify-center text-white/95 hover:text-white cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
          <span className="w-[1px] h-3.5 bg-white/30" aria-hidden="true" />
          <button
            type="button"
            onClick={() => setLargeFont((v) => !v)}
            aria-label={largeFont ? '关闭长辈大字模式' : '开启长辈大字模式'}
            title={largeFont ? '关闭大字版' : '长辈大字版'}
            className="flex items-center justify-center text-white/95 hover:text-white cursor-pointer"
          >
            <Type className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Lightweight WeChat Toast Feedback */}
      {toast && (
        <div
          role="status"
          className="absolute top-16 left-4 right-4 z-40 bg-[#14211B]/92 text-white text-xs px-3.5 py-2.5 rounded-lg text-center shadow-md"
        >
          {toast}
        </div>
      )}

      {/* Scrollable Mini Program Page Body */}
      <div className={`flex-1 overflow-y-auto overflow-x-hidden px-3.5 pt-3 space-y-3.5 ${standalone ? 'pb-22' : 'pb-6'}`}>
        {/* Data Source Mode Switch Strip (Shared Live Backend vs Standalone Mock) */}
        <div className="bg-white border border-[#DDE5E0] rounded-xl p-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[11px] text-[#4A5850] pl-1 truncate">
            {dataSourceMode === 'live' ? (
              <Cloud className="w-3.5 h-3.5 text-[#0F6B4B] shrink-0" />
            ) : (
              <Database className="w-3.5 h-3.5 text-[#2F5A85] shrink-0" />
            )}
            <span className="truncate font-medium">
              {dataSourceMode === 'live' ? '共享 Node 后端实时同步' : '小程序本地模拟数据'}
            </span>
          </div>
          <div className="flex items-center bg-[#EEF2EF] p-0.5 rounded-lg shrink-0">
            <button
              type="button"
              onClick={() => {
                onChangeDataSourceMode('live');
                showToast('已切换至共享后端实时模式');
              }}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                dataSourceMode === 'live'
                  ? 'bg-white text-[#0F6B4B] shadow-2xs'
                  : 'text-[#5B6A62]'
              }`}
            >
              共享后端
            </button>
            <button
              type="button"
              onClick={() => {
                onChangeDataSourceMode('mock');
                showToast('已切换至本地模拟数据模式');
              }}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                dataSourceMode === 'mock'
                  ? 'bg-white text-[#2F5A85] shadow-2xs'
                  : 'text-[#5B6A62]'
              }`}
            >
              模拟数据
            </button>
          </div>
        </div>

        {/* Family Member Horizontal Switcher */}
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
          {activeDb.members.map((m) => {
            const active = m.id === activeMember.id;
            const hasCrit = activeDb.alerts.some(
              (a) =>
                a.memberId === m.id &&
                a.severity === 'critical' &&
                a.status !== 'resolved' &&
                a.indicatorCode !== 'PHQ9'
            );
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setSelectedMemberId(m.id);
                  setLargeFont(m.preferredLargeFont);
                }}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                  active
                    ? 'bg-[#0F6B4B] text-white border-[#0F6B4B]'
                    : 'bg-white text-[#33433A] border-[#DDE5E0]'
                }`}
              >
                <span>
                  {m.name} · {m.relationToPrimary.split('（')[0]}
                </span>
                {hasCrit && (
                  <span
                    className={`text-[10px] font-semibold ${
                      active ? 'text-[#FFD6D9]' : 'text-[#A11D2B]'
                    }`}
                  >
                    危急
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* ==================== TAB 1: HOME ==================== */}
        {activeTab === 'home' && (
          <div className="space-y-3.5">
            {/* Critical Alert Banner */}
            {memberCriticalAlerts.length > 0 && (
              <div className="bg-[#FDF4F5] border border-[#E6B8BE] rounded-2xl p-3.5 space-y-2.5">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-[#A11D2B] shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <div className="text-xs font-semibold text-[#A11D2B]">
                      危急预警：{memberCriticalAlerts[0].indicatorName} {memberCriticalAlerts[0].valueText}
                    </div>
                    <p className="text-xs text-[#4A5850] leading-relaxed">
                      {memberCriticalAlerts[0].recommendedAction}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleNotifyCritical(memberCriticalAlerts[0].id)}
                  className="w-full min-h-[40px] rounded-xl bg-[#B3202F] text-white text-xs font-semibold cursor-pointer"
                >
                  {memberCriticalAlerts[0].status === 'notified'
                    ? '已通知紧急亲友（点击再次推送）'
                    : '一键通知紧急亲友并预约心内科'}
                </button>
              </div>
            )}

            {/* Hero Health One-Pager Card */}
            <section className="bg-white border border-[#DDE5E0] rounded-2xl p-4 space-y-3.5">
              <div className="flex items-center gap-3.5">
                <StatusRing counts={homeSummary.counts} size={96} />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="text-[11px] text-[#5B6A62] num-tabular">
                    档案 {homeSummary.archiveNo} · {homeSummary.sex === 'M' ? '男' : '女'} {homeSummary.age}岁
                  </div>
                  <p className={`font-semibold text-[#14211B] leading-snug ${fontBody}`}>
                    {homeSummary.oneLiner}
                  </p>
                </div>
              </div>

              {/* Quick Actions Row */}
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setQuickError('');
                    setShowQuickSheet(true);
                  }}
                  className="min-h-[44px] px-3 rounded-xl bg-[#0F6B4B] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>居家快录指标</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSurveyMode('fill');
                    setActiveTab('survey');
                  }}
                  className="min-h-[44px] px-3 rounded-xl bg-[#EAF6F0] text-[#0F6B4B] border border-[#B8E5D0] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ClipboardList className="w-4 h-4" />
                  <span>做健康问卷评估</span>
                </button>
              </div>
            </section>

            {/* Quick Summary Strip: CDRS + Weekly Checkin Progress */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setActiveTab('survey')}
                className="bg-white border border-[#DDE5E0] rounded-2xl p-3.5 text-left space-y-1 cursor-pointer"
              >
                <div className="text-[11px] text-[#5B6A62]">糖尿病 CDRS / 联合风险</div>
                <div className="text-lg font-bold text-[#14211B] num-tabular">
                  {homeSummary.latestCdrsScore !== null ? `${homeSummary.latestCdrsScore} 分` : '待评估'}
                </div>
                <div className="text-[11px] text-[#0F6B4B] font-medium">
                  {homeSummary.latestCardioStratum ?? '点击完成 H5 问卷'}
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('plan')}
                className="bg-white border border-[#DDE5E0] rounded-2xl p-3.5 text-left space-y-1 cursor-pointer"
              >
                <div className="text-[11px] text-[#5B6A62]">本周处方打卡进度</div>
                <div className="text-lg font-bold text-[#14211B] num-tabular">
                  {homeSummary.weeklyProgress.completed}/{homeSummary.weeklyProgress.total} 次
                </div>
                <div className="text-[11px] text-[#0F6B4B] font-medium num-tabular">
                  完成度 {homeSummary.weeklyProgress.pct}% · 待复查 {homeSummary.pendingRechecks.length} 项
                </div>
              </button>
            </div>

            {/* Key Indicators Mini RangeBar List */}
            <section className="bg-white border border-[#DDE5E0] rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#14211B]">核心体检与居家指标</h2>
                <span className="text-[11px] text-[#5B6A62] num-tabular">{homeSummary.examDate}</span>
              </div>
              <div className="divide-y divide-[#EEF2EF]">
                {homeSummary.keyIndicators.map((ind) => (
                  <div key={ind.code} className="py-2.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`font-medium text-[#14211B] ${fontBody}`}>{ind.name}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-[#14211B] num-tabular">
                          {ind.value !== null ? ind.value.toFixed(ind.decimals) : '—'}{' '}
                          <span className="text-[11px] font-normal text-[#5B6A62]">{ind.unit}</span>
                        </span>
                        <ClinicalStatusTag status={ind.status} direction={ind.direction} />
                      </div>
                    </div>
                    <RangeBar indicator={ind} compact />
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* ==================== TAB 2: FAMILY ==================== */}
        {activeTab === 'family' && (
          <div className="space-y-3.5">
            <div className="bg-white border border-[#DDE5E0] rounded-2xl p-4 space-y-1.5">
              <h2 className="text-sm font-semibold text-[#14211B]">家庭成员健康监护圈</h2>
              <p className="text-xs text-[#5B6A62] leading-relaxed">
                点击任意亲友即可切换查看其体检指标与打卡处方；心理健康筛查数据遵循临床隐私规范默认隐藏。
              </p>
            </div>

            <div className="space-y-2.5">
              {familyCards.map((card) => {
                const isCurrent = card.memberId === activeMember.id;
                return (
                  <div
                    key={card.memberId}
                    className={`bg-white border rounded-2xl p-4 space-y-2.5 ${
                      isCurrent ? 'border-[#0F6B4B]' : 'border-[#DDE5E0]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-base font-semibold text-[#14211B]">{card.name}</span>
                          <span className="text-xs text-[#5B6A62]">
                            {card.relation} · {card.sex === 'M' ? '男' : '女'} {card.age}岁
                          </span>
                        </div>
                        <div className="text-xs text-[#4A5850] mt-1 num-tabular">{card.keyMetricText}</div>
                      </div>
                      {card.criticalCount > 0 ? (
                        <span className="text-xs font-semibold text-[#A11D2B] bg-[#FDF4F5] px-2 py-0.5 rounded">
                          危急 {card.criticalCount}
                        </span>
                      ) : card.needAttentionCount > 0 ? (
                        <span className="text-xs font-semibold text-[#A93A14] bg-[#FEF7F3] px-2 py-0.5 rounded">
                          需关注 {card.needAttentionCount}
                        </span>
                      ) : (
                        <span className="text-xs font-semibold text-[#0F6B4B] bg-[#EAF6F0] px-2 py-0.5 rounded">
                          指标正常
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-[#EEF2EF] text-[11px] text-[#5B6A62]">
                      <span className="inline-flex items-center gap-1">
                        <Lock className="w-3 h-3 text-[#0F6B4B]" />
                        {card.receiveCriticalAlerts ? '已开启危急预警联动 · 心理数据隔离' : '常规查看 · 心理数据隔离'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedMemberId(card.memberId);
                          setActiveTab('home');
                          showToast(`已切换至 ${card.name} 的健康档案`);
                        }}
                        className="text-xs font-semibold text-[#0F6B4B] cursor-pointer whitespace-nowrap"
                      >
                        {isCurrent ? '当前档案' : '切换查看 →'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ==================== TAB 3: SURVEY ==================== */}
        {activeTab === 'survey' && (
          <div className="space-y-3.5">
            <div className="bg-white border border-[#DDE5E0] rounded-2xl p-3 flex items-center justify-between gap-2">
              <div className="text-xs font-semibold text-[#14211B] pl-1">
                {activeMember.name} · 问卷与体检联合评估
              </div>
              {latestSubmission ? (
                <div className="flex items-center bg-[#EEF2EF] p-0.5 rounded-lg shrink-0">
                  <button
                    type="button"
                    onClick={() => setSurveyMode('result')}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                      surveyMode === 'result' ? 'bg-white text-[#14211B] shadow-2xs' : 'text-[#5B6A62]'
                    }`}
                  >
                    评估结论
                  </button>
                  <button
                    type="button"
                    onClick={() => setSurveyMode('fill')}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                      surveyMode === 'fill' ? 'bg-white text-[#0F6B4B] shadow-2xs' : 'text-[#5B6A62]'
                    }`}
                  >
                    重新填答
                  </button>
                </div>
              ) : (
                <span className="text-xs font-medium text-[#0F6B4B] bg-[#EAF6F0] px-2.5 py-1 rounded-md shrink-0">
                  首次填答
                </span>
              )}
            </div>

            {surveyMode === 'result' && latestSubmission ? (
              <div className="space-y-3">
                <div className="bg-white border border-[#DDE5E0] rounded-2xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between text-xs text-[#5B6A62]">
                    <span>最近一次评估</span>
                    <span className="num-tabular">{latestSubmission.submittedAt}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs text-[#5B6A62]">中国糖尿病 CDRS</div>
                      <div className="text-xl font-bold text-[#A93A14] num-tabular">
                        {latestSubmission.assessment.cdrs.score} / 51 分
                      </div>
                    </div>
                    <div className="text-right space-y-1">
                      <div className="text-xs text-[#5B6A62]">心脑血管联合分层</div>
                      <div className="text-sm font-bold text-[#14211B]">
                        {latestSubmission.assessment.cardiometabolic.stratumLabel}
                      </div>
                    </div>
                  </div>
                  <RiskStratumBar stratum={latestSubmission.assessment.cardiometabolic.stratum} />
                </div>
                <CombinedAssessmentReport
                  member={activeMember}
                  submission={latestSubmission}
                  compactMobile
                />
              </div>
            ) : (
              <H5MobileSurveyFlow
                key={`mini-survey-${activeMember.id}-${dataSourceMode}`}
                member={activeMember}
                compactMobile
                onSubmit={handleMiniSurveySubmit}
              />
            )}
          </div>
        )}

        {/* ==================== TAB 4: PLAN & CHECK-IN ==================== */}
        {activeTab === 'plan' && (
          <div className="space-y-3.5">
            {/* Exercise Safety Gate Notice */}
            {!homeSummary.exerciseGateEligible ? (
              <div className="bg-[#FDF4F5] border border-[#E6B8BE] rounded-2xl p-4 flex items-start gap-2.5">
                <ShieldAlert className="w-5 h-5 text-[#A11D2B] shrink-0 mt-0.5" />
                <div className="space-y-1 text-xs">
                  <div className="font-semibold text-[#A11D2B]">运动前心血管安全门控已拦截</div>
                  <p className="text-[#4A5850] leading-relaxed">{homeSummary.exerciseGateReason}</p>
                </div>
              </div>
            ) : (
              <div className="bg-[#EAF6F0] border border-[#B8E5D0] rounded-2xl p-3.5 flex items-center justify-between gap-2 text-xs text-[#0F6B4B]">
                <span className="font-semibold">
                  已通过运动安全筛查 · 第 {activeMember.exercisePrescription.currentWeek} 周目标
                </span>
                <span className="font-bold num-tabular">
                  {activeMember.exercisePrescription.weeklyMinutesTarget} 分钟/周
                </span>
              </div>
            )}

            {/* 7-Day Weekly Check-in Tasks */}
            <section className="bg-white border border-[#DDE5E0] rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#14211B]">本周行动打卡</h2>
                <span className="text-xs text-[#0F6B4B] font-semibold num-tabular">
                  {homeSummary.weeklyProgress.completed}/{homeSummary.weeklyProgress.total}
                </span>
              </div>

              <div className="space-y-3">
                {activeMember.weeklyTasks.map((task) => (
                  <div
                    key={task.id}
                    className="bg-[#F6F9F7] border border-[#DDE5E0] rounded-xl p-3 space-y-2.5"
                  >
                    <div>
                      <div className="text-xs font-semibold text-[#14211B]">{task.goalTitle}</div>
                      <div className="text-[11px] text-[#5B6A62] mt-0.5">{task.actionText}</div>
                    </div>
                    <div className="grid grid-cols-7 gap-1.5">
                      {task.days.map((done, dIdx) => (
                        <button
                          key={dIdx}
                          type="button"
                          onClick={() => handleToggleDay(task.id, dIdx)}
                          aria-label={`${task.goalTitle} 星期${WEEK_LABELS[dIdx]} ${done ? '已打卡' : '未打卡'}`}
                          className={`min-h-[38px] rounded-lg border text-xs font-semibold flex flex-col items-center justify-center transition-colors cursor-pointer ${
                            done
                              ? 'bg-[#0F6B4B] text-white border-[#0F6B4B]'
                              : 'bg-white text-[#5B6A62] border-[#C5D0CA]'
                          }`}
                        >
                          <span>{WEEK_LABELS[dIdx]}</span>
                          {done && <Check className="w-3 h-3 mt-0.5" />}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Recheck Calendar Checklist */}
            <section className="bg-white border border-[#DDE5E0] rounded-2xl p-4 space-y-3">
              <div className="flex items-center gap-2">
                <CalendarCheck2 className="w-4 h-4 text-[#0F6B4B]" />
                <h2 className="text-sm font-semibold text-[#14211B]">复查随访日程</h2>
              </div>
              {memberRechecks.length === 0 ? (
                <p className="text-xs text-[#5B6A62]">暂无待办复查计划。</p>
              ) : (
                <div className="space-y-2">
                  {memberRechecks.map((rc) => (
                    <button
                      key={rc.id}
                      type="button"
                      onClick={() => handleToggleRecheck(rc.id)}
                      className="w-full text-left p-3 rounded-xl border border-[#DDE5E0] bg-[#F6F9F7] flex items-start justify-between gap-2.5 cursor-pointer"
                    >
                      <div className="space-y-0.5">
                        <div
                          className={`text-xs font-semibold ${
                            rc.status === 'completed'
                              ? 'line-through text-[#5B6A62]'
                              : 'text-[#14211B]'
                          }`}
                        >
                          {rc.item}
                        </div>
                        <div className="text-[11px] text-[#5B6A62] num-tabular">
                          {rc.timeframe} · {rc.dept} · 截止 {rc.dueDate}
                        </div>
                      </div>
                      <CheckCircle2
                        className={`w-4 h-4 shrink-0 mt-0.5 ${
                          rc.status === 'completed' ? 'text-[#0F6B4B]' : 'text-[#C5D0CA]'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </div>

      {/* Authentic WeChat 4-Tab Fixed Bottom TabBar (height 60px, respects <=15% sticky cap) */}
      <nav
        aria-label="微信小程序底部导航"
        className={`${
          standalone ? 'fixed bottom-0 left-0 right-0 max-w-md mx-auto z-30' : 'shrink-0 z-20'
        } bg-white/95 backdrop-blur-xs border-t border-[#DDE5E0] grid grid-cols-4 h-[60px]`}
      >
        {(
          [
            { id: 'home', label: '健康首页', icon: Home },
            { id: 'family', label: '亲友监护', icon: Users },
            { id: 'survey', label: '健康问卷', icon: ClipboardList },
            { id: 'plan', label: '处方打卡', icon: HeartPulse },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                active ? 'text-[#0F6B4B] font-semibold' : 'text-[#5B6A62]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] leading-tight">{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Mobile Bottom Sheet: Quick Measurement Entry */}
      {showQuickSheet && (
        <div className="absolute inset-0 z-50 flex flex-col justify-end bg-black/45 backdrop-blur-[1px]">
          <form
            onSubmit={handleQuickRecord}
            className="bg-white rounded-t-3xl p-5 space-y-4 shadow-2xl"
          >
            <div className="w-10 h-1 bg-[#C5D0CA] rounded-full mx-auto -mt-1" />
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#0F6B4B]" />
                <h3 className="text-sm font-semibold text-[#14211B]">
                  居家快速录入 · {activeMember.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowQuickSheet(false)}
                aria-label="关闭快速录入"
                className="p-1.5 text-[#5B6A62] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {(
                [
                  { code: 'SBP', label: '收缩压', def: '132' },
                  { code: 'FPG', label: '空腹血糖', def: '5.8' },
                  { code: 'BMI', label: 'BMI', def: '24.2' },
                  { code: 'TG', label: '甘油三酯', def: '1.45' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => {
                    setQuickCode(opt.code);
                    setQuickValue(opt.def);
                    setQuickError('');
                  }}
                  className={`min-h-[40px] rounded-xl border text-xs font-medium cursor-pointer ${
                    quickCode === opt.code
                      ? 'bg-[#0F6B4B] text-white border-[#0F6B4B]'
                      : 'bg-[#F6F9F7] text-[#33433A] border-[#DDE5E0]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="mini-quick-val" className="block text-xs text-[#5B6A62]">
                  测量数值
                </label>
                <input
                  id="mini-quick-val"
                  type="number"
                  step="any"
                  value={quickValue}
                  onChange={(e) => setQuickValue(e.target.value)}
                  className="w-full min-h-[44px] px-3 text-base font-semibold num-tabular border border-[#C5D0CA] rounded-xl focus:outline-none focus:border-[#0F6B4B]"
                />
              </div>
              {quickCode === 'SBP' && (
                <div className="space-y-1">
                  <label htmlFor="mini-quick-dbp" className="block text-xs text-[#5B6A62]">
                    配对舒张压 (校验)
                  </label>
                  <input
                    id="mini-quick-dbp"
                    type="number"
                    step="any"
                    value={quickDbp}
                    onChange={(e) => setQuickDbp(e.target.value)}
                    className="w-full min-h-[44px] px-3 text-base font-semibold num-tabular border border-[#C5D0CA] rounded-xl focus:outline-none focus:border-[#0F6B4B]"
                  />
                </div>
              )}
            </div>

            {quickError && (
              <div role="alert" className="text-xs text-[#A11D2B] bg-[#FDF4F5] border border-[#E6B8BE] rounded-lg p-2.5">
                {quickError}
              </div>
            )}

            <button
              type="submit"
              disabled={quickSubmitting}
              className="w-full min-h-[48px] rounded-xl bg-[#0F6B4B] text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
            >
              {quickSubmitting
                ? '正在校验并保存…'
                : dataSourceMode === 'live'
                  ? '保存并实时同步至共享后端'
                  : '保存至小程序本地模拟库'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
