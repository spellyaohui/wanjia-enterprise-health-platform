import React, { useState } from 'react';
import {
  BellRing,
  CalendarCheck,
  Check,
  Plus,
  ShieldAlert,
  SlidersHorizontal,
  Stethoscope,
} from 'lucide-react';
import type {
  AlertRule,
  HealthAlert,
  HealthMember,
  RecheckItem,
} from '../types/health';
import type { AccountRole } from '../types/enterprise';
import {
  ClinicalStatusTag,
  EditorialSectionHeader,
} from '../components/ui/ClinicalPrimitives';

interface AlertsFollowUpViewProps {
  alerts: HealthAlert[];
  alertRules: AlertRule[];
  rechecks: RecheckItem[];
  members: HealthMember[];
  activeMember: HealthMember;
  currentRole?: AccountRole;
  onAlertAction: (alertId: string, action: 'notify_family' | 'doctor_followup' | 'resolve') => Promise<void>;
  onToggleRule: (ruleId: string, enabled: boolean) => Promise<void>;
  onCreateRule: (payload: {
    name: string;
    indicatorCode: string;
    indicatorName: string;
    unit: string;
    operator: AlertRule['operator'];
    threshold: number;
    severity: AlertRule['severity'];
    dept: string;
    followUpPlan: string;
  }) => Promise<void>;
  onToggleRecheck: (recheckId: string) => Promise<void>;
  onCreateRecheck: (payload: {
    memberId: string;
    timeframe: RecheckItem['timeframe'];
    dueDate: string;
    item: string;
    dept: string;
    reason: string;
  }) => Promise<void>;
}

const ALERT_STATUS_LABEL: Record<HealthAlert['status'], string> = {
  pending: '待通知处理',
  notified: '已通知亲友/本人',
  doctor_following: '医生随访中',
  resolved: '已闭环归档',
};

const TIMEFRAMES: RecheckItem['timeframe'][] = ['1周', '1月', '3月', '6月', '12月'];

export function AlertsFollowUpView({
  alerts,
  alertRules,
  rechecks,
  members,
  activeMember,
  currentRole = 'employee',
  onAlertAction,
  onToggleRule,
  onCreateRule,
  onToggleRecheck,
  onCreateRecheck,
}: AlertsFollowUpViewProps) {
  const isInstitutionDoctor = currentRole === 'institution_admin';
  const [alertFilter, setAlertFilter] = useState<'active' | 'all'>('active');
  const [showNewRule, setShowNewRule] = useState(false);
  const [ruleName, setRuleName] = useState('');
  const [ruleCode, setRuleCode] = useState('FPG');
  const [ruleOp, setRuleOp] = useState<AlertRule['operator']>('>=');
  const [ruleThreshold, setRuleThreshold] = useState('11.1');
  const [ruleSeverity, setRuleSeverity] = useState<AlertRule['severity']>('critical');
  const [ruleDept, setRuleDept] = useState('内分泌科');
  const [rulePlan, setRulePlan] = useState('自动推送紧急亲友并预约 48 小时内专科复查');

  const [showNewRecheck, setShowNewRecheck] = useState(false);
  const [rcTimeframe, setRcTimeframe] = useState<RecheckItem['timeframe']>('1月');
  const [rcItem, setRcItem] = useState('');
  const [rcDept, setRcDept] = useState('内分泌科');
  const [rcReason, setRcReason] = useState('');

  const visibleAlerts = alerts.filter((a) => (alertFilter === 'active' ? a.status !== 'resolved' : true));
  const memberRechecks = rechecks.filter((r) => r.memberId === activeMember.id);

  const INDICATOR_PRESETS: Record<string, { name: string; unit: string }> = {
    SBP: { name: '收缩压', unit: 'mmHg' },
    DBP: { name: '舒张压', unit: 'mmHg' },
    FPG: { name: '空腹血糖', unit: 'mmol/L' },
    TG: { name: '甘油三酯 (TG)', unit: 'mmol/L' },
    UA: { name: '血尿酸 (UA)', unit: 'μmol/L' },
    BMD_T: { name: '骨密度 T 值', unit: 'SD' },
  };

  async function handleRuleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const num = Number(ruleThreshold);
    if (!ruleName.trim() || !Number.isFinite(num)) return;
    const preset = INDICATOR_PRESETS[ruleCode] ?? { name: ruleCode, unit: '' };
    await onCreateRule({
      name: ruleName.trim(),
      indicatorCode: ruleCode,
      indicatorName: preset.name,
      unit: preset.unit,
      operator: ruleOp,
      threshold: num,
      severity: ruleSeverity,
      dept: ruleDept.trim() || '健康管理科',
      followUpPlan: rulePlan.trim() || '自动加入随访任务池',
    });
    setRuleName('');
    setShowNewRule(false);
  }

  async function handleRecheckSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!rcItem.trim() || !rcDept.trim()) return;
    await onCreateRecheck({
      memberId: activeMember.id,
      timeframe: rcTimeframe,
      dueDate: '2027-01-15',
      item: rcItem.trim(),
      dept: rcDept.trim(),
      reason: rcReason.trim() || '阶段性随访复评',
    });
    setRcItem('');
    setRcReason('');
    setShowNewRecheck(false);
  }

  return (
    <div className="space-y-8">
      <EditorialSectionHeader
        index="04"
        title="自动化预警通知与随访任务池"
        subtitle="危急值独立于报告生成即时触发，自动联动紧急亲友通知与医生随访任务池；同时管理自定义规则阈值与周期复查日历。"
      />

      {/* Section A: Family-wide Active Alerts Queue */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#14211B]">
            <ShieldAlert className="w-4 h-4 text-[#B3202F]" aria-hidden="true" />
            <span>全家实时预警任务池</span>
          </div>

          <div className="flex items-center gap-1 p-1 bg-white border border-[#DDE5E0] rounded-md">
            <button
              type="button"
              onClick={() => setAlertFilter('active')}
              className={`px-3 py-1 text-xs font-medium rounded cursor-pointer ${
                alertFilter === 'active' ? 'bg-[#0F6B4B] text-white' : 'text-[#4A5850]'
              }`}
            >
              待处理 / 跟进中 ({alerts.filter((a) => a.status !== 'resolved').length})
            </button>
            <button
              type="button"
              onClick={() => setAlertFilter('all')}
              className={`px-3 py-1 text-xs font-medium rounded cursor-pointer ${
                alertFilter === 'all' ? 'bg-[#0F6B4B] text-white' : 'text-[#4A5850]'
              }`}
            >
              全部历史 ({alerts.length})
            </button>
          </div>
        </div>

        {visibleAlerts.length === 0 ? (
          <div className="bg-white border border-[#DDE5E0] rounded-lg p-8 text-center text-sm text-[#5B6A62]">
            当前无待处理的预警任务，所有异常与危急记录均已闭环。
          </div>
        ) : (
          <div className="space-y-4">
            {visibleAlerts.map((alert) => {
              const mappedStatus =
                alert.severity === 'critical'
                  ? 'critical'
                  : alert.severity === 'quality_review'
                    ? 'review'
                    : 'abnormal';
              return (
                <article
                  key={alert.id}
                  className="bg-white border border-[#DDE5E0] rounded-lg p-5 space-y-4"
                >
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <ClinicalStatusTag status={mappedStatus} />
                        <h3 className="text-base font-semibold text-[#14211B]">
                          {alert.memberName} · {alert.indicatorName}{' '}
                          <span className="num-tabular">{alert.valueText}</span>
                        </h3>
                        <span className="text-xs text-[#5B6A62] num-tabular">
                          参考 {alert.refRangeText}
                        </span>
                      </div>

                      <div className="text-xs text-[#5B6A62]">
                        触发规则：{alert.ruleName} · 对应科室：{alert.dept} · 触发时间 {alert.triggeredAt} · 当前状态：
                        <span className="font-semibold text-[#14211B]">{ALERT_STATUS_LABEL[alert.status]}</span>
                      </div>

                      <p className="text-sm text-[#33433A] pt-1">{alert.recommendedAction}</p>
                    </div>

                    {alert.status !== 'resolved' && (
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onAlertAction(alert.id, 'notify_family')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#0F6B4B] text-white rounded-md hover:bg-[#0C5139] transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <BellRing className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>通知亲友</span>
                        </button>
                        {isInstitutionDoctor && (
                          <>
                            <button
                              type="button"
                              onClick={() => onAlertAction(alert.id, 'doctor_followup')}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white text-[#14211B] border border-[#C5D0CA] rounded-md hover:bg-[#F6F9F7] transition-colors whitespace-nowrap cursor-pointer"
                            >
                              <Stethoscope className="w-3.5 h-3.5 text-[#0F6B4B]" aria-hidden="true" />
                              <span>医生跟进</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onAlertAction(alert.id, 'resolve')}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white text-[#4A5850] border border-[#C5D0CA] rounded-md hover:bg-[#F6F9F7] transition-colors whitespace-nowrap cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>完成闭环</span>
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Notification Audit Trail */}
                  {alert.notifications.length > 0 && (
                    <div className="pt-3 border-t border-[#DDE5E0] space-y-1.5">
                      <div className="text-[11px] font-semibold text-[#5B6A62]">通知与随访留痕</div>
                      <ul className="space-y-1 text-xs text-[#4A5850]">
                        {alert.notifications.map((n) => (
                          <li key={n.id} className="flex flex-wrap items-center gap-x-2">
                            <span className="num-tabular text-[#5B6A62]">{n.sentAt}</span>
                            <span className="font-medium text-[#14211B]">
                              [{n.channel}] {n.recipientName}（{n.relation}）
                            </span>
                            <span>— {n.summary}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Section B: Configurable Automated Alert Rules Engine (Doc 3 P26 Modernization) */}
      <section className="bg-white border border-[#DDE5E0] rounded-lg overflow-hidden">
        <div className="p-6 border-b border-[#DDE5E0] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-2.5">
            <SlidersHorizontal className="w-5 h-5 text-[#0F6B4B] mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <h3 className="font-editorial text-lg font-semibold text-[#14211B]">
                自动化预警与分群规则配置引擎
              </h3>
              <p className="text-xs text-[#5B6A62] mt-0.5">
                录入新检测数据时实时匹配启用规则；命中危急值自动触发亲友联动与医生工作站提示。
              </p>
            </div>
          </div>

          {isInstitutionDoctor && (
            <button
              type="button"
              onClick={() => setShowNewRule((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#0F6B4B] text-white rounded-md hover:bg-[#0C5139] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{showNewRule ? '收起规则表单' : '新增预警规则'}</span>
            </button>
          )}
        </div>

        {isInstitutionDoctor && showNewRule && (
          <form onSubmit={handleRuleSubmit} className="p-5 bg-[#F6F9F7] border-b border-[#DDE5E0] space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
              <div className="md:col-span-2">
                <label htmlFor="rule-name" className="block text-xs font-semibold text-[#33433A] mb-1">
                  规则名称 *
                </label>
                <input
                  id="rule-name"
                  type="text"
                  value={ruleName}
                  onChange={(e) => setRuleName(e.target.value)}
                  placeholder="例如：餐后/空腹显著高血糖提醒"
                  className="w-full px-3 py-1.5 text-sm border border-[#C5D0CA] rounded bg-white"
                />
              </div>
              <div>
                <label htmlFor="rule-code" className="block text-xs font-semibold text-[#33433A] mb-1">
                  指标
                </label>
                <select
                  id="rule-code"
                  value={ruleCode}
                  onChange={(e) => setRuleCode(e.target.value)}
                  className="w-full px-3 py-1.5 text-sm border border-[#C5D0CA] rounded bg-white"
                >
                  {Object.entries(INDICATOR_PRESETS).map(([code, meta]) => (
                    <option key={code} value={code}>
                      {meta.name} ({code})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="rule-op" className="block text-xs font-semibold text-[#33433A] mb-1">
                  触发条件
                </label>
                <div className="flex gap-1.5">
                  <select
                    id="rule-op"
                    value={ruleOp}
                    onChange={(e) => setRuleOp(e.target.value as AlertRule['operator'])}
                    className="w-20 px-2 py-1.5 text-sm border border-[#C5D0CA] rounded bg-white num-tabular"
                  >
                    <option value=">=">≥</option>
                    <option value=">">&gt;</option>
                    <option value="<=">≤</option>
                    <option value="<">&lt;</option>
                  </select>
                  <input
                    aria-label="触发阈值"
                    type="number"
                    step="0.1"
                    value={ruleThreshold}
                    onChange={(e) => setRuleThreshold(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-sm border border-[#C5D0CA] rounded bg-white num-tabular"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="rule-sev" className="block text-xs font-semibold text-[#33433A] mb-1">
                  预警级别
                </label>
                <select
                  id="rule-sev"
                  value={ruleSeverity}
                  onChange={(e) => setRuleSeverity(e.target.value as AlertRule['severity'])}
                  className="w-full px-3 py-1.5 text-sm border border-[#C5D0CA] rounded bg-white"
                >
                  <option value="critical">危急值</option>
                  <option value="abnormal">异常随访</option>
                  <option value="quality_review">质控复核</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
              <div>
                <label htmlFor="rule-dept" className="block text-xs font-semibold text-[#33433A] mb-1">
                  推荐科室
                </label>
                <input
                  id="rule-dept"
                  type="text"
                  value={ruleDept}
                  onChange={(e) => setRuleDept(e.target.value)}
                  className="w-full px-3 py-1.5 text-sm border border-[#C5D0CA] rounded bg-white"
                />
              </div>
              <div>
                <label htmlFor="rule-plan" className="block text-xs font-semibold text-[#33433A] mb-1">
                  自动随访计划
                </label>
                <input
                  id="rule-plan"
                  type="text"
                  value={rulePlan}
                  onChange={(e) => setRulePlan(e.target.value)}
                  className="w-full px-3 py-1.5 text-sm border border-[#C5D0CA] rounded bg-white"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewRule(false)}
                  className="px-3.5 py-1.5 text-xs border border-[#C5D0CA] rounded bg-white text-[#4A5850] cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs font-medium bg-[#0F6B4B] text-white rounded hover:bg-[#0C5139] cursor-pointer"
                >
                  保存规则
                </button>
              </div>
            </div>
          </form>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#14211B] text-xs font-semibold text-[#4A5850] bg-[#F6F9F7]">
                <th className="py-3 px-5">规则名称</th>
                <th className="py-3 px-4">监测指标与阈值</th>
                <th className="py-3 px-4">级别</th>
                <th className="py-3 px-4">自动归组与随访计划</th>
                <th className="py-3 px-4">触达通道</th>
                <th className="py-3 px-5 text-right">启用状态</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DDE5E0] text-sm">
              {alertRules.map((rule) => (
                <tr key={rule.id} className={!rule.enabled ? 'opacity-55' : ''}>
                  <td className="py-3.5 px-5 font-medium text-[#14211B]">{rule.name}</td>
                  <td className="py-3.5 px-4 num-tabular text-xs text-[#33433A]">
                    {rule.indicatorName} {rule.operator} {rule.threshold} {rule.unit}
                  </td>
                  <td className="py-3.5 px-4">
                    <ClinicalStatusTag
                      status={
                        rule.severity === 'critical'
                          ? 'critical'
                          : rule.severity === 'quality_review'
                            ? 'review'
                            : 'abnormal'
                      }
                    />
                  </td>
                  <td className="py-3.5 px-4 text-xs text-[#4A5850]">
                    <div className="font-medium text-[#14211B]">{rule.targetGroup}</div>
                    <div>{rule.followUpPlan}</div>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-[#5B6A62]">
                    {rule.notifyChannels.join(' · ')}
                  </td>
                  <td className="py-3.5 px-5 text-right">
                    {isInstitutionDoctor ? (
                      <button
                        type="button"
                        role="switch"
                        aria-checked={rule.enabled}
                        aria-label={`切换规则 ${rule.name}`}
                        onClick={() => onToggleRule(rule.id, !rule.enabled)}
                        className={`px-3 py-1 text-xs font-medium rounded border cursor-pointer ${
                          rule.enabled
                            ? 'bg-[#E8F5EE] border-[#2E9D6F] text-[#1E7A54]'
                            : 'bg-white border-[#C5D0CA] text-[#5B6A62]'
                        }`}
                      >
                        {rule.enabled ? '运行中' : '已停用'}
                      </button>
                    ) : (
                      <span
                        className={`inline-block px-3 py-1 text-xs font-medium rounded border ${
                          rule.enabled
                            ? 'bg-[#E8F5EE] border-[#2E9D6F] text-[#1E7A54]'
                            : 'bg-white border-[#C5D0CA] text-[#5B6A62]'
                        }`}
                      >
                        {rule.enabled ? '医院运行中' : '已停用'}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section C: 5-Node Recheck & Follow-Up Calendar (Doc 2 §9 P16) */}
      <section className="bg-white border border-[#DDE5E0] rounded-lg p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-[#DDE5E0]">
          <div className="flex items-center gap-2.5">
            <CalendarCheck className="w-5 h-5 text-[#0F6B4B]" aria-hidden="true" />
            <div>
              <h3 className="font-editorial text-lg font-semibold text-[#14211B]">
                {activeMember.name} 的周期复查与随访日历
              </h3>
              <p className="text-xs text-[#5B6A62]">
                五阶段时间轴（1 周 / 1 月 / 3 月 / 6 月 / 12 月），支持标记复查完成或追加计划。
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowNewRecheck((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#C5D0CA] text-[#14211B] rounded-md hover:bg-[#F6F9F7] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>新增复查节点</span>
          </button>
        </div>

        {showNewRecheck && (
          <form onSubmit={handleRecheckSubmit} className="p-4 bg-[#F6F9F7] rounded border border-[#DDE5E0] grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
            <div>
              <label htmlFor="rc-tf" className="block text-xs font-semibold text-[#33433A] mb-1">
                时间节点
              </label>
              <select
                id="rc-tf"
                value={rcTimeframe}
                onChange={(e) => setRcTimeframe(e.target.value as RecheckItem['timeframe'])}
                className="w-full px-2.5 py-1.5 text-sm border border-[#C5D0CA] rounded bg-white"
              >
                {TIMEFRAMES.map((tf) => (
                  <option key={tf} value={tf}>{tf}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="rc-item" className="block text-xs font-semibold text-[#33433A] mb-1">
                复查项目 *
              </label>
              <input
                id="rc-item"
                type="text"
                value={rcItem}
                onChange={(e) => setRcItem(e.target.value)}
                placeholder="例如：糖化血红蛋白"
                className="w-full px-2.5 py-1.5 text-sm border border-[#C5D0CA] rounded bg-white"
              />
            </div>
            <div>
              <label htmlFor="rc-dept" className="block text-xs font-semibold text-[#33433A] mb-1">
                对应科室 *
              </label>
              <input
                id="rc-dept"
                type="text"
                value={rcDept}
                onChange={(e) => setRcDept(e.target.value)}
                className="w-full px-2.5 py-1.5 text-sm border border-[#C5D0CA] rounded bg-white"
              />
            </div>
            <div>
              <label htmlFor="rc-reason" className="block text-xs font-semibold text-[#33433A] mb-1">
                复查原因
              </label>
              <input
                id="rc-reason"
                type="text"
                value={rcReason}
                onChange={(e) => setRcReason(e.target.value)}
                placeholder="例如：血糖干预效果评估"
                className="w-full px-2.5 py-1.5 text-sm border border-[#C5D0CA] rounded bg-white"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-1.5 text-xs font-medium bg-[#0F6B4B] text-white rounded hover:bg-[#0C5139] cursor-pointer"
            >
              加入日历
            </button>
          </form>
        )}

        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          {TIMEFRAMES.map((tf) => {
            const items = memberRechecks.filter((r) => r.timeframe === tf);
            return (
              <div key={tf} className="space-y-3">
                <div className="flex items-center gap-2">
                  <span
                    className={`w-3 h-3 rounded-full border-2 ${
                      items.length > 0 ? 'bg-[#0F6B4B] border-[#0F6B4B]' : 'bg-white border-[#C5D0CA]'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="text-sm font-semibold text-[#14211B]">{tf}</span>
                  <span className="flex-1 h-px bg-[#DDE5E0]" aria-hidden="true" />
                </div>

                {items.length === 0 ? (
                  <div className="p-3 border border-dashed border-[#DDE5E0] rounded text-xs text-[#5B6A62]">
                    本周期无安排
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {items.map((rc) => (
                      <div
                        key={rc.id}
                        className={`p-3 border rounded space-y-2 ${
                          rc.status === 'completed'
                            ? 'bg-[#F6F9F7] border-[#DDE5E0] opacity-70'
                            : 'bg-white border-[#C5D0CA]'
                        }`}
                      >
                        <div className="text-xs font-semibold text-[#14211B] leading-snug">
                          {rc.item}
                        </div>
                        <div className="text-[11px] text-[#0F6B4B] font-medium">
                          {rc.dept} · {rc.dueDate}
                        </div>
                        <div className="text-[11px] text-[#5B6A62]">{rc.reason}</div>
                        <button
                          type="button"
                          onClick={() => onToggleRecheck(rc.id)}
                          className="text-[11px] font-semibold text-[#33433A] hover:text-[#0F6B4B] underline cursor-pointer"
                        >
                          {rc.status === 'completed' ? '已完成（点击恢复）' : '标记已完成'}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Psychological Screening Safety Channel Statement (Doc 1 §6.7) */}
        <div className="p-4 bg-[#EAF6F0]/60 border border-[#B8E5D0] rounded text-xs text-[#33433A] leading-relaxed">
          <span className="font-semibold text-[#0F6B4B]">心理评估安全通道说明：</span>
          SCL-90 等心理量表结果默认隔离，不直接进入常规体检主报告；若筛查存在情绪困扰或高危条目，系统将直接触发人工心理师/医生即时电话跟进并提供支持性求助渠道，保障隐私与生命安全。
        </div>
      </section>
    </div>
  );
}
