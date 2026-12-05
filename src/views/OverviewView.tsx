import React, { useMemo } from 'react';
import { ArrowRight, CheckCircle2, FileText, Plus, ShieldAlert } from 'lucide-react';
import { computeMemberSummary } from '../core/healthEngine';
import type { HealthAlert, HealthMember } from '../types/health';
import { RangeBar, RiskMeter, StatusRing } from '../components/charts/ClinicalCharts';
import {
  ClinicalStatusTag,
  DeltaBadge,
  EditorialSectionHeader,
} from '../components/ui/ClinicalPrimitives';

interface OverviewViewProps {
  member: HealthMember;
  memberAlerts: HealthAlert[];
  onNavigate: (tab: 'overview' | 'family' | 'monitoring' | 'alerts' | 'prescriptions' | 'report') => void;
  onOpenMeasureModal: () => void;
  onNotifyAlert: (alertId: string) => void;
}

export function OverviewView({
  member,
  memberAlerts,
  onNavigate,
  onOpenMeasureModal,
  onNotifyAlert,
}: OverviewViewProps) {
  const summary = useMemo(() => computeMemberSummary(member), [member]);
  const activeCriticalAlerts = memberAlerts.filter(
    (a) => a.severity === 'critical' && a.status !== 'resolved'
  );

  // Top 5 indicators ordered by clinical urgency
  const topIndicators = useMemo(() => {
    const order = { critical: 0, abnormal: 1, attention: 2, low: 3, review: 4, normal: 5, missing: 6 };
    return [...member.indicators]
      .sort((a, b) => order[a.status] - order[b.status])
      .slice(0, 5);
  }, [member.indicators]);

  const allNormal = summary.needAttentionCount === 0;

  return (
    <div className="space-y-8">
      {/* Critical Alert Banner (Doc 1 §6.7 & Doc 2 §8.3 — Solid #B3202F ONLY for critical values) */}
      {activeCriticalAlerts.map((alert) => (
        <div
          key={alert.id}
          role="alert"
          className="rounded-lg bg-[#B3202F] text-white p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3.5">
            <ShieldAlert className="w-6 h-6 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm font-semibold">
                <span>危急值处理提示：{alert.indicatorName} {alert.valueText}</span>
                <span aria-hidden="true">·</span>
                <span>{alert.dept}</span>
                <span aria-hidden="true">·</span>
                <span>{alert.status === 'pending' ? '待通知紧急亲友' : '已启动通知随访'}</span>
              </div>
              <p className="text-sm text-white/90 mt-1 leading-relaxed">
                {alert.recommendedAction}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            {alert.status === 'pending' && (
              <button
                type="button"
                onClick={() => onNotifyAlert(alert.id)}
                className="px-4 py-2 text-xs font-semibold bg-white text-[#A11D2B] rounded-md hover:bg-[#FBE3E6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                立即通知亲友
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('alerts')}
              className="px-4 py-2 text-xs font-medium border border-white/40 text-white rounded-md hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              查看预警中心
            </button>
          </div>
        </div>
      ))}

      {/* Section 01: Health One-Pager Hero Strip (Doc 2 §9 P3) */}
      <section className="bg-white border border-[#DDE5E0] rounded-lg p-6 lg:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6 flex-1 min-w-0">
            <StatusRing counts={summary.counts} size={148} />

            <div className="min-w-0 flex-1 space-y-3">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#5B6A62]">
                <span>档案号 {member.archiveNo}</span>
                <span aria-hidden="true">·</span>
                <span>{member.sex === 'M' ? '男' : '女'} {member.age} 岁</span>
                <span aria-hidden="true">·</span>
                <span>最近评估 {member.examDate}</span>
                <span aria-hidden="true">·</span>
                <span>主管医师 {member.doctorName}</span>
              </div>

              <h1 className="font-editorial text-xl lg:text-2xl font-semibold text-[#14211B] leading-snug">
                {summary.oneLiner}
              </h1>

              {/* Comparison vs Last Exam + Status Counts */}
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-1 text-xs text-[#4A5850]">
                <div className="flex items-center gap-3 num-tabular">
                  <span>较上次：</span>
                  <span className="font-semibold text-[#1E7A54]">改善 {summary.vsLast.improved}</span>
                  <span aria-hidden="true" className="text-[#C5D0CA]">/</span>
                  <span className="text-[#5B6A62]">持平 {summary.vsLast.unchanged}</span>
                  <span aria-hidden="true" className="text-[#C5D0CA]">/</span>
                  <span className="font-semibold text-[#A93A14]">需留意 {summary.vsLast.worsened}</span>
                </div>
                <div className="flex items-center gap-3 num-tabular">
                  <span>分布：</span>
                  {summary.counts.critical > 0 && (
                    <span className="font-semibold text-[#A11D2B]">危急 {summary.counts.critical}</span>
                  )}
                  <span className="text-[#A93A14]">异常 {summary.counts.abnormal}</span>
                  <span className="text-[#8A5A00]">关注 {summary.counts.attention}</span>
                  <span className="text-[#1E7A54]">正常 {summary.counts.normal}</span>
                  {summary.counts.review > 0 && (
                    <span className="text-[#4A5850]">待复核 {summary.counts.review}</span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Primary Actions */}
          <div className="flex sm:flex-row lg:flex-col gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenMeasureModal}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium bg-[#0F6B4B] text-white rounded-md hover:bg-[#0C5139] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>录入新检测数据</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('report')}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium bg-white text-[#14211B] border border-[#C5D0CA] rounded-md hover:bg-[#F6F9F7] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileText className="w-4 h-4 text-[#0F6B4B]" aria-hidden="true" />
              <span>预览临床档案报告</span>
            </button>
          </div>
        </div>
      </section>

      {/* Section 02: Top 3 Priorities OR Keep-It-Up List (Doc 1 §4.P4 & §9.2) */}
      <section className="space-y-4">
        <EditorialSectionHeader
          index="01"
          title={allNormal ? '健康保持清单' : '最需要优先处理的三件事'}
          subtitle={
            allNormal
              ? '本次全部核心指标均在参考范围内，建议延续良好习惯并按年度节点复评。'
              : '规则引擎已按生理系统自动聚类并按危急度、风险贡献与可改变性排序，每项对应明确行动与复查科室。'
          }
          action={
            <button
              type="button"
              onClick={() => onNavigate('prescriptions')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F6B4B] hover:underline whitespace-nowrap cursor-pointer"
            >
              <span>查看干预处方与打卡</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          }
        />

        {allNormal ? (
          <div className="bg-white border border-[#DDE5E0] rounded-lg p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3">
              <div className="text-sm font-semibold text-[#1E7A54]">继续保持的优势</div>
              <ul className="space-y-2 text-sm text-[#33433A]">
                {member.positiveHighlights.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#2E9D6F] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="space-y-3 md:border-l md:border-[#DDE5E0] md:pl-6">
              <div className="text-sm font-semibold text-[#14211B]">下次周期性体检建议</div>
              <p className="text-sm text-[#4A5850] leading-relaxed">
                建议于 12 个月后复查基础代谢与常规项目，并在年度体检前更新家庭生活方式问卷，持续沉淀个人纵向连续健康档案。
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {summary.priorities.map((p) => (
              <article
                key={p.clusterId}
                className="bg-white border border-[#DDE5E0] rounded-lg p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-baseline gap-2.5 min-w-0">
                      <span className="font-editorial text-2xl font-semibold text-[#0F6B4B] num-tabular shrink-0">
                        0{p.rank}
                      </span>
                      <h3 className="text-base font-semibold text-[#14211B] leading-snug">
                        {p.title}
                      </h3>
                    </div>
                    <ClinicalStatusTag status={p.status} direction={p.primaryIndicator.direction} />
                  </div>

                  <p className="text-sm text-[#4A5850] leading-relaxed">{p.why}</p>

                  <div className="pt-1">
                    <div className="text-xs font-semibold text-[#5B6A62] mb-2">您可以这样做</div>
                    <ul className="space-y-1.5 text-sm text-[#14211B]">
                      {p.actions.map((act, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span
                            className="inline-block w-1.5 h-1.5 bg-[#0F6B4B] mt-2 shrink-0"
                            aria-hidden="true"
                          />
                          <span className="leading-snug">{act}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#DDE5E0] space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#5B6A62]">建议复查</span>
                    <span className="font-semibold text-[#0F6B4B]">
                      {p.followUp.dept} · {p.followUp.when}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#5B6A62] num-tabular">
                    依据：{p.evidence.map((e) => `${e.indicator} ${e.valueText} (${e.refSource})`).join('；')}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Section 03: Two-Column Split — Key RangeBars + Risk Panorama */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Left 7 cols: Top 5 Indicator RangeBars */}
        <section className="xl:col-span-7 bg-white border border-[#DDE5E0] rounded-lg p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4 pb-3 border-b border-[#DDE5E0]">
              <div>
                <h2 className="font-editorial text-lg font-semibold text-[#14211B]">重点指标范围条速览</h2>
                <p className="text-xs text-[#5B6A62] mt-0.5">
                  浅绿带为参考区间 · 空心圆为上次值 · 实心点为本次结果
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('monitoring')}
                className="text-xs font-semibold text-[#0F6B4B] hover:underline whitespace-nowrap cursor-pointer"
              >
                全部 {member.indicators.length} 项指标 →
              </button>
            </div>

            <div className="divide-y divide-[#DDE5E0]">
              {topIndicators.map((ind) => (
                <div key={ind.code} className="py-3.5 first:pt-1 last:pb-1 grid grid-cols-1 sm:grid-cols-[150px_1fr_108px] items-center gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-[#14211B] truncate">{ind.name}</span>
                    </div>
                    <div className="text-[11px] text-[#5B6A62] num-tabular mt-0.5">
                      参考 {ind.ref.low ?? '—'}–{ind.ref.high ?? '—'} {ind.unit}
                    </div>
                  </div>

                  <div className="min-w-0">
                    <RangeBar indicator={ind} />
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1">
                    <ClinicalStatusTag status={ind.status} direction={ind.direction} />
                    {ind.delta && (
                      <DeltaBadge
                        abs={ind.delta.abs}
                        toward={ind.delta.toward}
                        decimals={ind.decimals}
                      />
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Data quality flags reminder if present */}
          {member.qualityFlags.length > 0 && (
            <div className="p-3.5 bg-[#F6F9F7] border border-dashed border-[#5B6A62] rounded text-xs text-[#33433A]">
              <span className="font-semibold text-[#14211B]">质控复核提醒：</span>
              {member.qualityFlags[0].indicatorName}（{member.qualityFlags[0].value} {member.qualityFlags[0].unit}）— {member.qualityFlags[0].note}
            </div>
          )}
        </section>

        {/* Right 5 cols: Risk Panorama + Positive Highlights */}
        <div className="xl:col-span-5 flex flex-col gap-6">
          <section className="bg-white border border-[#DDE5E0] rounded-lg p-6 flex-1 space-y-4">
            <div className="flex items-center justify-between gap-4 pb-3 border-b border-[#DDE5E0]">
              <div>
                <h2 className="font-editorial text-lg font-semibold text-[#14211B]">未来疾病风险概览（估算）</h2>
                <p className="text-xs text-[#5B6A62] mt-0.5">
                  石板蓝单色阶序数分层 · 避免红绿灯式误导
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('monitoring')}
                className="text-xs font-semibold text-[#0F6B4B] hover:underline whitespace-nowrap cursor-pointer"
              >
                查看百人图 →
              </button>
            </div>

            {member.risks.length === 0 ? (
              <div className="py-6 text-sm text-[#5B6A62]">
                当前成员尚未录入风险评估问卷，补充问卷后将自动计算多病种绝对风险与同龄对比。
              </div>
            ) : (
              <div className="space-y-4">
                {member.risks.map((risk) => (
                  <RiskMeter key={risk.id} risk={risk} compact />
                ))}
              </div>
            )}

            <p className="text-[11px] text-[#5B6A62] pt-2 border-t border-[#DDE5E0]">
              声明：风险概率基于群体统计模型估算，不代表个人必然发生；部分输入项源自问卷自述。
            </p>
          </section>

          {/* Positive Highlights Bar (Doc 1 §4.P3 F — Positive reinforcement!) */}
          <section className="bg-[#EAF6F0] border border-[#B8E5D0] rounded-lg p-5 space-y-2.5">
            <div className="text-xs font-semibold text-[#0F6B4B]">做得好的方面</div>
            <ul className="space-y-2 text-sm text-[#14211B]">
              {member.positiveHighlights.map((hl, idx) => (
                <li key={idx} className="flex items-start gap-2 leading-relaxed">
                  <CheckCircle2 className="w-4 h-4 text-[#1E7A54] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{hl}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
