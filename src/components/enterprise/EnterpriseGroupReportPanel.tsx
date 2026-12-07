import React, { useMemo } from 'react';
import {
  CheckCircle2,
  FileText,
  Printer,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import type {
  Enterprise,
  EnterpriseAnalyticsSummary,
  EnterpriseSlaSummary,
} from '../../types/enterprise';
import { buildEnterpriseGroupReportRecommendations } from '../../core/enterpriseEngine';

interface EnterpriseGroupReportPanelProps {
  enterprise: Enterprise;
  analytics: EnterpriseAnalyticsSummary;
  slaSummary: EnterpriseSlaSummary;
  canExport: boolean;
}

export const EnterpriseGroupReportPanel: React.FC<EnterpriseGroupReportPanelProps> = ({
  enterprise,
  analytics,
  slaSummary,
  canExport,
}) => {
  const recommendations = useMemo(
    () => buildEnterpriseGroupReportRecommendations(enterprise, analytics, slaSummary),
    [enterprise, analytics, slaSummary]
  );

  const issueDate = enterprise.groupReportIssuedAt || '2026-04-20';
  const highRiskShare =
    analytics.examinedCount > 0
      ? Math.round((analytics.criticalOrHighCount / analytics.examinedCount) * 1000) / 10
      : 0;

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="no-print bg-white border border-[#DDE5E0] rounded-lg px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <FileText className="w-5 h-5 text-[#0F6B4B]" />
          <div>
            <div className="text-sm font-semibold text-[#14211B]">
              {enterprise.name} · {enterprise.contractYear} 年度企业团体健康分析报告（1 份/年标准交付件）
            </div>
            <div className="text-xs text-[#5B6A62]">
              全量聚合大数据分析 · 数据完全脱敏，不涉及个人隐私明细 · 支持一键打印或浏览器另存 A4 PDF
            </div>
          </div>
        </div>
        <button
          type="button"
          disabled={!canExport}
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-[#0F6B4B] text-white hover:bg-[#0B553C] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Printer className="w-4 h-4" />
          <span>{canExport ? '打印 / 导出团体分析报告 PDF' : '未开启导出权限'}</span>
        </button>
      </div>

      {/* Printable A4 Executive Report Surface */}
      <article className="bg-white border border-[#C8D5CE] rounded-xl shadow-xs overflow-hidden max-w-5xl mx-auto">
        {/* Formal Report Header */}
        <header className="bg-gradient-to-r from-[#0A4D36] via-[#0F6B4B] to-[#135D43] text-white px-6 sm:px-8 py-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#CBEAD9]">
            <span className="font-semibold tracking-wider uppercase">
              WANJIA HEALTH · ENTERPRISE ANNUAL GROUP HEALTH REPORT
            </span>
            <span className="num-tabular">
              报告编号：{enterprise.code}-{enterprise.contractYear}-GRP
            </span>
          </div>
          <div className="space-y-1.5">
            <h2 className="font-editorial text-2xl sm:text-3xl font-bold tracking-tight">
              {enterprise.name} · {enterprise.contractYear} 年度员工健康管理团体分析报告
            </h2>
            <p className="text-sm text-[#DDF3E8]">
              出具机构：万佳医院健康管理中心 &nbsp;·&nbsp; 所属行业：{enterprise.industry}（{enterprise.city}） &nbsp;·&nbsp; 套餐规格：{enterprise.checkupPackage}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-1.5 pt-2 border-t border-white/15 text-xs text-[#D5EFE2]">
            <span>签发日期：{issueDate}</span>
            <span>统计样本：{analytics.totalEmployees} 名在册员工（实检 {analytics.examinedCount} 人）</span>
            <span>合规口径：全脱敏聚合统计 · 遵循《个保法》《数据安全法》</span>
          </div>
        </header>

        <div className="p-6 sm:p-8 space-y-7">
          {/* Section 1: Executive KPIs */}
          <section className="space-y-3">
            <div className="flex items-center justify-between border-b border-[#DDE5E0] pb-2">
              <h3 className="font-editorial text-lg font-semibold text-[#14211B]">
                一、全员健康总览与风险分层成效
              </h3>
              <span className="text-xs text-[#0F6B4B] font-medium">双维度（体检指标 × 问卷生活）综合评估</span>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className="bg-[#F6F9F7] border border-[#DDE5E0] rounded-lg p-4">
                <div className="text-xs text-[#5B6A62]">年度团检参检率</div>
                <div className="text-2xl font-bold text-[#0F6B4B] num-tabular mt-1">
                  {analytics.participationRate}%
                </div>
                <div className="text-xs text-[#5B6A62] mt-1 num-tabular">
                  实检 {analytics.examinedCount} / 在册 {analytics.totalEmployees} 人
                </div>
              </div>
              <div className="bg-[#FDF4F5] border border-[#E6B8BE] rounded-lg p-4">
                <div className="text-xs text-[#5B6A62]">总体阳性发现率</div>
                <div className="text-2xl font-bold text-[#A11D2B] num-tabular mt-1">
                  {analytics.positiveRate}%
                </div>
                <div className="text-xs text-[#5B6A62] mt-1 num-tabular">
                  高危/危急重点 {analytics.criticalOrHighCount} 人（占实检 {highRiskShare}%）
                </div>
              </div>
              <div className="bg-[#EDF4FA] border border-[#C4D8EC] rounded-lg p-4">
                <div className="text-xs text-[#5B6A62]">初评 → 年度复评改善</div>
                <div className="text-2xl font-bold text-[#244F7A] num-tabular mt-1">
                  {slaSummary.riskShift.downgradedCount} 人降级
                </div>
                <div className="text-xs text-[#5B6A62] mt-1 num-tabular">
                  高/中危复评风险降级率 {slaSummary.riskShift.improvementRate}%
                </div>
              </div>
              <div className="bg-[#F6F9F7] border border-[#DDE5E0] rounded-lg p-4">
                <div className="text-xs text-[#5B6A62]">年度合同履约率</div>
                <div className="text-2xl font-bold text-[#0F6B4B] num-tabular mt-1">
                  {slaSummary.overallSlaRate}%
                </div>
                <div className="text-xs text-[#5B6A62] mt-1 num-tabular">
                  家属连带建档 {analytics.totalFamilyMembersCovered} 位（覆盖 {analytics.familyCoverageRate}%）
                </div>
              </div>
            </div>
          </section>

          {/* Section 2: Top Positive Findings & 3-Year Trend */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 space-y-3">
              <h3 className="font-editorial text-lg font-semibold text-[#14211B] border-b border-[#DDE5E0] pb-2">
                二、群体高发阳性问题排行（Top 6）
              </h3>
              <div className="overflow-x-auto border border-[#DDE5E0] rounded-lg">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-[#F6F9F7] text-[#5B6A62] border-b border-[#DDE5E0]">
                    <tr>
                      <th className="py-2.5 px-3 font-medium">阳性项目</th>
                      <th className="py-2.5 px-3 font-medium">系统分类</th>
                      <th className="py-2.5 px-3 text-right font-medium">检出人数</th>
                      <th className="py-2.5 px-3 text-right font-medium">检出率</th>
                      <th className="py-2.5 px-3 text-right font-medium">较上年同比</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF2EF]">
                    {analytics.findingStats.slice(0, 6).map((f) => (
                      <tr key={f.code}>
                        <td className="py-2.5 px-3 font-semibold text-[#14211B]">{f.name}</td>
                        <td className="py-2.5 px-3 text-[#5B6A62]">{f.category}</td>
                        <td className="py-2.5 px-3 text-right num-tabular font-medium text-[#14211B]">
                          {f.count} 人
                        </td>
                        <td className="py-2.5 px-3 text-right num-tabular font-semibold text-[#A11D2B]">
                          {f.detectionRate}%
                        </td>
                        <td className="py-2.5 px-3 text-right num-tabular">
                          <span
                            className={`inline-flex items-center gap-0.5 font-medium ${
                              f.yoyDelta > 0 ? 'text-[#A93A14]' : 'text-[#0F6B4B]'
                            }`}
                          >
                            {f.yoyDelta > 0 ? (
                              <TrendingUp className="w-3 h-3" />
                            ) : (
                              <TrendingDown className="w-3 h-3" />
                            )}
                            {f.yoyDelta > 0 ? `+${f.yoyDelta}%` : `${f.yoyDelta}%`}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="lg:col-span-5 space-y-3">
              <h3 className="font-editorial text-lg font-semibold text-[#14211B] border-b border-[#DDE5E0] pb-2">
                三、近 3 年团体阳性趋势与部门风险
              </h3>
              <div className="bg-[#F6F9F7] border border-[#DDE5E0] rounded-lg p-4 space-y-3">
                <div className="text-xs font-semibold text-[#33433A]">3 年阳性率纵向变化</div>
                <div className="space-y-2">
                  {analytics.yearlyTrend.map((pt) => (
                    <div key={pt.year} className="space-y-1">
                      <div className="flex items-center justify-between text-xs num-tabular">
                        <span className="font-medium text-[#14211B]">{pt.year} 年度</span>
                        <span className="text-[#4A5850]">
                          阳性率 <strong>{pt.positiveRate}%</strong>（检出 {pt.positiveEmployeeCount}/{pt.examinedCount} 人）
                        </span>
                      </div>
                      <div className="h-2 bg-[#E2EAE6] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#0F6B4B] rounded-full"
                          style={{ width: `${Math.min(100, pt.positiveRate)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-[#DDE5E0] rounded-lg p-4 space-y-2">
                <div className="text-xs font-semibold text-[#33433A]">重点关注部门 Top 3（脱敏聚合）</div>
                {analytics.departmentStats.slice(0, 3).map((dept, i) => (
                  <div
                    key={dept.departmentId}
                    className="flex items-center justify-between text-xs py-1.5 border-b last:border-b-0 border-[#EEF2EF]"
                  >
                    <div>
                      <span className="font-semibold text-[#14211B]">
                        {i + 1}. {dept.departmentName}
                      </span>
                      <span className="text-[#5B6A62] ml-1.5">首发：{dept.topFindingName}</span>
                    </div>
                    <span className="font-bold text-[#A11D2B] num-tabular">{dept.positiveRate}%</span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Section 4: Enterprise Health Governance Recommendations */}
          <section className="space-y-3">
            <h3 className="font-editorial text-lg font-semibold text-[#14211B] border-b border-[#DDE5E0] pb-2">
              四、企业级健康管理与下年度干预建议
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {recommendations.map((rec, idx) => (
                <div
                  key={rec.title}
                  className="bg-[#F8FBF9] border border-[#DDE5E0] rounded-lg p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#0F6B4B]">
                      建议 0{idx + 1} · {rec.category}
                    </span>
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                        rec.priority === '高优先级'
                          ? 'bg-[#FDF4F5] text-[#A11D2B] border border-[#E6B8BE]'
                          : rec.priority === '重点推进'
                            ? 'bg-[#FEF7F3] text-[#A93A14] border border-[#F0D4C8]'
                            : 'bg-[#EAF6F0] text-[#0F6B4B] border border-[#B8E5D0]'
                      }`}
                    >
                      {rec.priority}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-[#14211B] leading-snug">{rec.title}</div>
                  <p className="text-xs text-[#4A5850] leading-relaxed">{rec.detail}</p>
                  <div className="text-[11px] text-[#5B6A62] pt-1 border-t border-[#E6EEE9] flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#0F6B4B] shrink-0" />
                    <span>覆盖对象：{rec.targetGroup}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Compliance Footer */}
          <footer className="pt-4 border-t border-[#DDE5E0] flex flex-wrap items-center justify-between gap-3 text-xs text-[#5B6A62]">
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#0F6B4B]" />
              <span>
                合规声明：本团体分析报告仅包含脱敏聚合健康统计与部门趋势，不包含员工个人病历及家属隐私明细。
              </span>
            </div>
            <span className="font-medium text-[#14211B]">万佳医院健康管理中心 · 签发章（电子）</span>
          </footer>
        </div>
      </article>
    </div>
  );
};
