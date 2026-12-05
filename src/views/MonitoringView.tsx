import React, { useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import type { HealthMember, IndicatorStatus, IndicatorSystem } from '../types/health';
import {
  IconArray100,
  RangeBar,
  RiskMeter,
  TrendChart,
} from '../components/charts/ClinicalCharts';
import {
  ClinicalStatusTag,
  DeltaBadge,
  EditorialSectionHeader,
} from '../components/ui/ClinicalPrimitives';

interface MonitoringViewProps {
  member: HealthMember;
  onOpenMeasureModal: () => void;
}

const SYSTEM_TABS: { id: 'all' | IndicatorSystem; label: string }[] = [
  { id: 'all', label: '全部系统' },
  { id: 'glycemia', label: '血糖代谢' },
  { id: 'blood_pressure', label: '心血管血压' },
  { id: 'lipids', label: '血脂谱' },
  { id: 'weight_metabolic', label: '体重体格' },
  { id: 'hepatic_renal', label: '肝肾尿酸' },
  { id: 'bone_other', label: '骨骼专项' },
];

const STATUS_FILTERS: { id: 'all' | IndicatorStatus; label: string }[] = [
  { id: 'all', label: '全部状态' },
  { id: 'critical', label: '危急' },
  { id: 'abnormal', label: '异常' },
  { id: 'attention', label: '关注' },
  { id: 'review', label: '待复核' },
  { id: 'normal', label: '正常' },
];

export function MonitoringView({ member, onOpenMeasureModal }: MonitoringViewProps) {
  const [systemFilter, setSystemFilter] = useState<'all' | IndicatorSystem>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | IndicatorStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredIndicators = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return member.indicators.filter((ind) => {
      if (systemFilter !== 'all' && ind.system !== systemFilter) return false;
      if (statusFilter !== 'all' && ind.status !== statusFilter) return false;
      if (q && !ind.name.toLowerCase().includes(q) && !ind.code.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [member.indicators, systemFilter, statusFilter, searchQuery]);

  const trendIndicators = useMemo(
    () => member.indicators.filter((i) => !i.needsReview).slice(0, 8),
    [member.indicators]
  );

  const detailedRisks = useMemo(
    () => member.risks.filter((r) => r.applicable && (r.stratum === 'high' || r.stratum === 'moderate_high' || r.stratum === 'moderate')),
    [member.risks]
  );

  return (
    <div className="space-y-8">
      <EditorialSectionHeader
        index="03"
        title="多维健康数据监控与风险解析"
        subtitle={`${member.name}（档案 ${member.archiveNo}）连续性指标范围条、真实时间比例趋势曲线与绝对风险百人图。`}
        action={
          <button
            type="button"
            onClick={onOpenMeasureModal}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-[#0F6B4B] text-white rounded-md hover:bg-[#0C5139] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>录入新检测数据</span>
          </button>
        }
      />

      {/* Filter Toolbar */}
      <div className="bg-white border border-[#DDE5E0] rounded-lg p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F6F9F7] rounded-md">
          {SYSTEM_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSystemFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                systemFilter === tab.id
                  ? 'bg-white text-[#0F6B4B] border border-[#DDE5E0]'
                  : 'text-[#4A5850] hover:text-[#14211B]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="按指标状态筛选"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | IndicatorStatus)}
            className="px-3 py-1.5 text-xs font-medium border border-[#C5D0CA] rounded-md bg-white text-[#14211B] focus:outline-none focus:border-[#0F6B4B]"
          >
            {STATUS_FILTERS.map((st) => (
              <option key={st.id} value={st.id}>
                {st.label}
              </option>
            ))}
          </select>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#5B6A62] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜索指标名称或编码..."
              aria-label="搜索指标名称或编码"
              className="pl-8 pr-3 py-1.5 text-xs border border-[#C5D0CA] rounded-md bg-white w-48 focus:outline-none focus:border-[#0F6B4B]"
            />
          </div>
        </div>
      </div>

      {/* IndicatorCards Grid (Doc 2 §8.1) */}
      <section className="space-y-4">
        {filteredIndicators.length === 0 ? (
          <div className="bg-white border border-[#DDE5E0] rounded-lg p-10 text-center space-y-2">
            <p className="text-sm font-medium text-[#14211B]">未找到符合筛选条件的健康指标</p>
            <p className="text-xs text-[#5B6A62]">请切换系统分类、重置筛选条件或录入新检测数据。</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {filteredIndicators.map((ind) => (
              <article
                key={ind.code}
                className="bg-white border border-[#DDE5E0] rounded-lg p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  {/* Card Top Row */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-semibold text-[#14211B]">{ind.name}</h3>
                        <ClinicalStatusTag status={ind.status} direction={ind.direction} />
                      </div>
                      <div className="text-xs text-[#5B6A62] num-tabular">
                        编码 {ind.code} · {ind.examDate} · {ind.method}
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="flex items-baseline justify-end gap-1">
                        <span className="text-2xl font-semibold text-[#14211B] num-tabular">
                          {ind.value !== null ? ind.value.toFixed(ind.decimals) : '—'}
                        </span>
                        <span className="text-xs text-[#5B6A62]">{ind.unit}</span>
                      </div>
                      {ind.delta && (
                        <div className="mt-0.5 flex justify-end">
                          <DeltaBadge
                            abs={ind.delta.abs}
                            toward={ind.delta.toward}
                            unit={ind.unit}
                            decimals={ind.decimals}
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* RangeBar */}
                  <div className="py-1">
                    <RangeBar indicator={ind} />
                  </div>

                  {/* Interpretation + Advice */}
                  <p className="text-sm text-[#33433A] leading-relaxed">{ind.interpretation}</p>
                </div>

                {/* Footnote */}
                <div className="pt-3 border-t border-[#DDE5E0] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5B6A62]">
                  <span>
                    参考范围来源：{ind.ref.source}
                    {ind.ref.version && !ind.ref.source.includes(ind.ref.version) ? ` (${ind.ref.version})` : ''}
                  </span>
                  <span className="font-medium text-[#0F6B4B]">
                    复查：{ind.followUpDept} · {ind.followUpWhen}
                  </span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Multi-Indicator Trend Small Multiples (2x4 Grid, real date proportional X-axis) */}
      <section className="space-y-4">
        <EditorialSectionHeader
          title="重点指标连续趋势（真实日期比例）"
          subtitle="横轴严格按实际采样日期比例排布，浅绿带为参考范围；检测方法发生变更时自动断线标注，杜绝误导性连线。"
        />

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
          {trendIndicators.map((ind) => (
            <div key={ind.code} className="bg-white border border-[#DDE5E0] rounded-lg p-4 space-y-2">
              <div className="flex items-baseline justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#14211B] truncate">{ind.name}</div>
                  <div className="text-[11px] text-[#5B6A62]">{ind.unit}</div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-lg font-semibold text-[#14211B] num-tabular">
                    {ind.value !== null ? ind.value.toFixed(ind.decimals) : '—'}
                  </div>
                  {ind.delta && (
                    <DeltaBadge abs={ind.delta.abs} toward={ind.delta.toward} decimals={ind.decimals} />
                  )}
                </div>
              </div>
              <TrendChart indicator={ind} />
            </div>
          ))}
        </div>
      </section>

      {/* Disease Risk Deep Dive + IconArray100 + Modifiable Factor Contribution */}
      <section className="space-y-5">
        <EditorialSectionHeader
          title="慢病风险百人图与可改变因素贡献"
          subtitle="绝对风险优先展示（每 100 位相似人群中的预估发病人数），明确列出可改变与不可改变危险因素。"
        />

        {member.risks.length > 0 && (
          <div className="bg-white border border-[#DDE5E0] rounded-lg p-6 space-y-5">
            {member.risks.map((risk) => (
              <RiskMeter key={risk.id} risk={risk} />
            ))}
            <div className="text-xs text-[#5B6A62] pt-3 border-t border-[#DDE5E0]">
              图例说明：▼ 当前估算风险 · | 同龄同性别均值 · ◇ 控制可改变因素后的理想风险。本图为序数分层尺度。
            </div>
          </div>
        )}

        {detailedRisks.length > 0 && (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            {detailedRisks.slice(0, 2).map((risk) => (
              <article key={risk.id} className="bg-white border border-[#DDE5E0] rounded-lg p-6 space-y-4">
                <div className="flex items-baseline justify-between gap-3 border-b border-[#DDE5E0] pb-3">
                  <div>
                    <h3 className="font-editorial text-lg font-semibold text-[#14211B]">
                      {risk.diseaseName}
                    </h3>
                    <div className="text-xs text-[#5B6A62] mt-0.5">
                      {risk.model} · 未来 {risk.windowYears} 年 · {risk.stratumBasis}
                    </div>
                  </div>
                  <div className="text-right num-tabular">
                    <span className="text-xl font-semibold text-[#2F5A85]">
                      {(risk.absolute * 100).toFixed(1)}%
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-[150px_1fr] gap-5 items-start">
                  <IconArray100 risk={risk} />

                  <div className="overflow-x-auto">
                    <table className="w-full text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-[#14211B] text-[#4A5850]">
                          <th className="py-1.5 text-left">危险因素</th>
                          <th className="py-1.5 text-right">本次</th>
                          <th className="py-1.5 text-right">参考</th>
                          <th className="py-1.5 text-center">可改变</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#DDE5E0]">
                        {risk.factors.map((f) => (
                          <tr key={f.name}>
                            <td className="py-2 text-[#14211B] font-medium">{f.name}</td>
                            <td
                              className={`py-2 text-right num-tabular font-semibold ${
                                f.status === 'bad'
                                  ? 'text-[#A93A14]'
                                  : f.status === 'warn'
                                    ? 'text-[#8A5A00]'
                                    : 'text-[#1E7A54]'
                              }`}
                            >
                              {f.current}
                            </td>
                            <td className="py-2 text-right text-[#5B6A62] num-tabular">{f.reference}</td>
                            <td className="py-2 text-center text-[#33433A]">{f.modifiable ? '●' : '○'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="p-3 bg-[#EAF6F0] rounded text-xs text-[#0F6B4B]">
                  改善潜力：若将上述可改变危险因素控制至理想水平，估算风险约可降至{' '}
                  <span className="font-semibold num-tabular">{(risk.ideal * 100).toFixed(1)}%</span>（同龄均值{' '}
                  <span className="num-tabular">{(risk.peerAvg * 100).toFixed(1)}%</span>）。
                </div>
              </article>
            ))}
          </div>
        )}

        {/* Modifiable Factors Contribution Horizontal Bars (0-baseline!) */}
        {member.modifiableFactors.length > 0 && (
          <div className="bg-white border border-[#DDE5E0] rounded-lg p-6 space-y-4">
            <div className="flex items-baseline justify-between gap-4">
              <h3 className="font-editorial text-base font-semibold text-[#14211B]">
                各可改变因素预估风险降幅贡献
              </h3>
              <span className="text-xs text-[#5B6A62]">各因素间并非简单相加，数值为群体模型估算</span>
            </div>

            <div className="space-y-3">
              {member.modifiableFactors.map((mf, idx) => {
                const maxRed = Math.max(...member.modifiableFactors.map((m) => m.reductionPctPoints), 1);
                const widthPct = Math.max(8, (mf.reductionPctPoints / maxRed) * 100);
                return (
                  <div key={mf.factor} className="grid grid-cols-1 sm:grid-cols-[240px_1fr_140px] items-center gap-3">
                    <div className="text-sm text-[#14211B]">{mf.label}</div>
                    <div className="h-2.5 bg-[#E4EAE7] rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${widthPct}%`,
                          backgroundColor: idx === 0 ? '#0F6B4B' : '#2F5A85',
                        }}
                      />
                    </div>
                    <div className="text-xs font-semibold text-[#14211B] sm:text-right num-tabular">
                      预估降低 {mf.reductionPctPoints.toFixed(1)} 个百分点
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
