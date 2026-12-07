import React, { useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  HeartPulse,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  TrendingDown,
} from 'lucide-react';
import type {
  Enterprise,
  EnterpriseEmployee,
  EnterpriseSlaSummary,
  UserAccountPublic,
} from '../../types/enterprise';
import { deriveDefaultEmployeeSlaTrack } from '../../core/enterpriseEngine';

interface EnterpriseSlaPanelProps {
  enterprise: Enterprise;
  employees: EnterpriseEmployee[];
  slaSummary: EnterpriseSlaSummary;
  desensitizedActive: boolean;
  currentAccount: UserAccountPublic;
  onRecordFollowUp?: (employeeId: string, note?: string) => Promise<void>;
  onRecordReeval?: (
    employeeId: string,
    reevalRiskLevel: EnterpriseEmployee['riskLevel']
  ) => Promise<void>;
}

const RISK_LABEL: Record<EnterpriseEmployee['riskLevel'], { text: string; tone: string }> = {
  critical: { text: '危急高危', tone: 'text-[#A11D2B] bg-[#FDF4F5] border-[#E6B8BE]' },
  high: { text: '高危重点', tone: 'text-[#A93A14] bg-[#FEF7F3] border-[#F0D4C8]' },
  moderate: { text: '中危关注', tone: 'text-[#8A5A00] bg-[#FFF9EB] border-[#F0D9A0]' },
  low: { text: '低危常规', tone: 'text-[#0F6B4B] bg-[#EAF6F0] border-[#B8E5D0]' },
};

export const EnterpriseSlaPanel: React.FC<EnterpriseSlaPanelProps> = ({
  enterprise,
  employees,
  slaSummary,
  desensitizedActive,
  currentAccount,
  onRecordFollowUp,
  onRecordReeval,
}) => {
  const [busyEmpId, setBusyEmpId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState('');
  const [tierFilter, setTierFilter] = useState<'all' | 'high' | 'routine'>('all');

  const isInstitution = currentAccount.role === 'institution_admin';

  const visibleEmployees = employees.filter((emp, idx) => {
    const sla = deriveDefaultEmployeeSlaTrack(emp, idx);
    if (tierFilter === 'high') return sla.chronicFollowUpTarget === 8;
    if (tierFilter === 'routine') return sla.chronicFollowUpTarget === 4;
    return true;
  });

  async function handleFollowUp(emp: EnterpriseEmployee) {
    if (!onRecordFollowUp) return;
    try {
      setBusyEmpId(emp.id);
      await onRecordFollowUp(
        emp.id,
        `万佳健管中心完成 ${emp.name} 本次慢病分级随访（血压/代谢指标追踪与生活方式指导）。`
      );
      setToastMsg(`已为 ${emp.name} 登记 1 次慢病随访，电子档案动态更新次数同步 +1。`);
      setTimeout(() => setToastMsg(''), 3500);
    } finally {
      setBusyEmpId(null);
    }
  }

  async function handleReeval(emp: EnterpriseEmployee) {
    if (!onRecordReeval) return;
    const nextRisk: EnterpriseEmployee['riskLevel'] =
      emp.riskLevel === 'critical'
        ? 'high'
        : emp.riskLevel === 'high'
          ? 'moderate'
          : 'low';
    try {
      setBusyEmpId(emp.id);
      await onRecordReeval(emp.id, nextRisk);
      setToastMsg(`已完成 ${emp.name} 年度复评，风险等级更新为「${RISK_LABEL[nextRisk].text}」。`);
      setTimeout(() => setToastMsg(''), 3500);
    } finally {
      setBusyEmpId(null);
    }
  }

  return (
    <div className="space-y-5">
      {toastMsg && (
        <div className="bg-[#EAF6F0] border border-[#B8E5D0] text-[#0F6B4B] text-xs font-medium rounded-lg px-4 py-2.5 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Top 4 SLA Contract Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white border border-[#DDE5E0] rounded-lg p-4 space-y-1">
          <div className="text-xs text-[#5B6A62]">年度合同 8 项综合履约率</div>
          <div className="text-2xl font-bold text-[#0F6B4B] num-tabular">
            {slaSummary.overallSlaRate}%
          </div>
          <div className="text-xs text-[#5B6A62]">
            {enterprise.contractYear} 年度基础版实行方案全项追踪
          </div>
        </div>

        <div className="bg-white border border-[#DDE5E0] rounded-lg p-4 space-y-1">
          <div className="text-xs text-[#5B6A62] flex items-center gap-1">
            <TrendingDown className="w-3.5 h-3.5 text-[#0F6B4B]" />
            <span>初评 → 年度复评降级成效</span>
          </div>
          <div className="text-2xl font-bold text-[#244F7A] num-tabular">
            {slaSummary.riskShift.downgradedCount} 人风险降级
          </div>
          <div className="text-xs text-[#5B6A62] num-tabular">
            已完成复评 {slaSummary.riskShift.reevalCompletedCount} 人 · 改善率{' '}
            {slaSummary.riskShift.improvementRate}%
          </div>
        </div>

        <div className="bg-white border border-[#DDE5E0] rounded-lg p-4 space-y-1">
          <div className="text-xs text-[#5B6A62] flex items-center gap-1">
            <HeartPulse className="w-3.5 h-3.5 text-[#A93A14]" />
            <span>慢病分级随访（高危8次/常规4次）</span>
          </div>
          <div className="text-2xl font-bold text-[#14211B] num-tabular">
            {slaSummary.followUpSummary.highRiskDoneTotal +
              slaSummary.followUpSummary.routineDoneTotal}{' '}
            <span className="text-sm font-normal text-[#5B6A62]">
              / {slaSummary.followUpSummary.highRiskTargetTotal + slaSummary.followUpSummary.routineTargetTotal} 次
            </span>
          </div>
          <div className="text-xs text-[#5B6A62] num-tabular">
            高危组 {slaSummary.followUpSummary.highRiskDoneTotal}/
            {slaSummary.followUpSummary.highRiskTargetTotal} · 常规组{' '}
            {slaSummary.followUpSummary.routineDoneTotal}/
            {slaSummary.followUpSummary.routineTargetTotal}
          </div>
        </div>

        <div className="bg-white border border-[#DDE5E0] rounded-lg p-4 space-y-1">
          <div className="text-xs text-[#5B6A62] flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-[#0F6B4B]" />
            <span>DeepSeek AI / 专家 1对1 解读</span>
          </div>
          <div className="text-2xl font-bold text-[#0F6B4B] num-tabular">
            {slaSummary.interpretationSummary.usedCount}{' '}
            <span className="text-sm font-normal text-[#5B6A62]">
              / {slaSummary.interpretationSummary.totalQuota} 次
            </span>
          </div>
          <div className="text-xs text-[#5B6A62]">
            每人每年 2 次标准额度 · 自动回写电子档案
          </div>
        </div>
      </div>

      {/* 8 Contract Standards Matrix */}
      <section className="bg-white border border-[#DDE5E0] rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EEF2EF] pb-3">
          <div>
            <h3 className="font-editorial text-base font-semibold text-[#14211B]">
              甲方《企业员工健康管理实行方案》8 项量化服务履约台账
            </h3>
            <p className="text-xs text-[#5B6A62] mt-0.5">
              实时核对系统账号、问卷、档案动态更新（≥4次）、团报、1对1解读（2次）、初复评、慢病分级随访（4次/8次）及定期提醒达标率
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F6B4B] bg-[#EAF6F0] border border-[#B8E5D0] px-3 py-1 rounded-md">
            <ClipboardCheck className="w-3.5 h-3.5" />
            <span>合同年度：{enterprise.contractYear}</span>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {slaSummary.standards.map((st) => (
            <div
              key={st.key}
              className="border border-[#E2EAE6] bg-[#FAFDFB] rounded-lg p-3.5 space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-[#14211B]">{st.label}</div>
                  <div className="text-[11px] text-[#5B6A62]">{st.standardText}</div>
                </div>
                <span
                  className={`text-sm font-bold num-tabular shrink-0 ${
                    st.completionRate >= 85
                      ? 'text-[#0F6B4B]'
                      : st.completionRate >= 60
                        ? 'text-[#244F7A]'
                        : 'text-[#A93A14]'
                  }`}
                >
                  {st.completionRate}%
                </span>
              </div>
              <div className="h-1.5 bg-[#E4ECE8] rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    st.completionRate >= 85
                      ? 'bg-[#0F6B4B]'
                      : st.completionRate >= 60
                        ? 'bg-[#244F7A]'
                        : 'bg-[#A93A14]'
                  }`}
                  style={{ width: `${Math.min(100, st.completionRate)}%` }}
                />
              </div>
              <div className="text-xs text-[#4A5850]">{st.detailText}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Stratified Follow-Up & Re-eval Workbench */}
      <section className="bg-white border border-[#DDE5E0] rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EEF2EF] pb-3">
          <div>
            <h3 className="font-editorial text-base font-semibold text-[#14211B]">
              人群分层管理与慢病专项随访明细台账
            </h3>
            <p className="text-xs text-[#5B6A62] mt-0.5">
              {desensitizedActive
                ? '当前已启用企业端脱敏合规模式：仅展示脱敏编号、部门及履约进度，隐藏真实姓名与临床隐私明细。'
                : isInstitution
                  ? '医疗端工作站可直接为员工登记慢病分级随访（+1次）或完成年度复评，实时更新企业履约率。'
                  : '展示本企业员工分级随访频次、初复评状态与档案更新达标进度。'}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {(
              [
                { id: 'all', label: `全部 (${employees.length})` },
                { id: 'high', label: '高危 8次/年组' },
                { id: 'routine', label: '常规 4次/年组' },
              ] as const
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => setTierFilter(btn.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                  tierFilter === btn.id
                    ? 'bg-[#0F6B4B] text-white border-[#0F6B4B]'
                    : 'bg-white text-[#33433A] border-[#C5D0CA] hover:bg-[#F6F9F7]'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#DDE5E0] text-[#5B6A62] bg-[#F6F9F7]">
                <th className="py-2.5 px-3 font-medium">员工 / 部门</th>
                <th className="py-2.5 px-3 font-medium">责任健管师</th>
                <th className="py-2.5 px-3 font-medium">初评 → 复评风险</th>
                <th className="py-2.5 px-3 text-right font-medium">档案更新(≥4)</th>
                <th className="py-2.5 px-3 text-right font-medium">AI/专家解读</th>
                <th className="py-2.5 px-3 text-right font-medium">慢病分级随访</th>
                {isInstitution && <th className="py-2.5 px-3 text-right font-medium">医疗端履约操作</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2EF]">
              {visibleEmployees.map((emp, idx) => {
                const sla = deriveDefaultEmployeeSlaTrack(emp, idx);
                const initBadge = RISK_LABEL[sla.initialRiskLevel];
                const reevalBadge = sla.reevalRiskLevel ? RISK_LABEL[sla.reevalRiskLevel] : null;
                const busy = busyEmpId === emp.id;

                return (
                  <tr key={emp.id} className="hover:bg-[#FAFDFB]">
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-[#14211B] flex items-center gap-1.5">
                        <span>{emp.name}</span>
                        {desensitizedActive && (
                          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#EDF4FA] text-[#244F7A]">
                            脱敏
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#5B6A62]">
                        {emp.departmentName} · {emp.employeeNo}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-[#33433A]">{sla.assignedManager}</td>
                    <td className="py-2.5 px-3">
                      <div className="flex flex-wrap items-center gap-1">
                        <span className={`px-1.5 py-0.5 rounded border text-[11px] font-medium ${initBadge.tone}`}>
                          初评:{initBadge.text}
                        </span>
                        <span className="text-[#8A9A91]">→</span>
                        {reevalBadge ? (
                          <span className={`px-1.5 py-0.5 rounded border text-[11px] font-medium ${reevalBadge.tone}`}>
                            复评:{reevalBadge.text}
                          </span>
                        ) : (
                          <span className="text-[11px] text-[#8A9A91]">待年度复评</span>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right num-tabular">
                      <span
                        className={`font-semibold ${
                          sla.archiveUpdatesCount >= 4 ? 'text-[#0F6B4B]' : 'text-[#8A5A00]'
                        }`}
                      >
                        {sla.archiveUpdatesCount} / 4 次
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right num-tabular font-medium text-[#14211B]">
                      {sla.interpretationsUsed} / 2 次
                    </td>
                    <td className="py-2.5 px-3 text-right num-tabular">
                      <span
                        className={`font-semibold ${
                          sla.chronicFollowUpDone >= sla.chronicFollowUpTarget
                            ? 'text-[#0F6B4B]'
                            : sla.chronicFollowUpTarget === 8
                              ? 'text-[#A93A14]'
                              : 'text-[#244F7A]'
                        }`}
                      >
                        {sla.chronicFollowUpDone} / {sla.chronicFollowUpTarget} 次
                      </span>
                    </td>
                    {isInstitution && (
                      <td className="py-2.5 px-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busy || sla.chronicFollowUpDone >= sla.chronicFollowUpTarget}
                            onClick={() => handleFollowUp(emp)}
                            className="px-2.5 py-1 text-[11px] font-medium rounded border border-[#0F6B4B] text-[#0F6B4B] hover:bg-[#EAF6F0] disabled:opacity-40 cursor-pointer whitespace-nowrap"
                          >
                            +1 随访
                          </button>
                          <button
                            type="button"
                            disabled={busy || sla.annualReevalDone}
                            onClick={() => handleReeval(emp)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded border border-[#C4D8EC] text-[#244F7A] hover:bg-[#EDF4FA] disabled:opacity-40 cursor-pointer whitespace-nowrap"
                          >
                            <RefreshCw className="w-3 h-3" />
                            <span>{sla.annualReevalDone ? '已复评' : '完成复评'}</span>
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {desensitizedActive && (
          <div className="bg-[#EDF4FA] border border-[#C4D8EC] rounded-md px-3.5 py-2.5 text-xs text-[#244F7A] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>
              本台账已执行服务端脱敏（遵循《个人信息保护法》），员工真实姓名与具体疾病诊断已由服务端自动屏蔽，仅保留履约考核统计口径。
            </span>
          </div>
        )}
      </section>
    </div>
  );
};
