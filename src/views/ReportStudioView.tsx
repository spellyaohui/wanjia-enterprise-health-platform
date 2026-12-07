import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileCheck2,
  Printer,
  RotateCcw,
  Scissors,
  ShieldAlert,
} from 'lucide-react';
import {
  buildReportViewModel,
  computeMemberSummary,
} from '../core/healthEngine';
import type { HealthAlert, HealthDatabase, HealthMember } from '../types/health';
import {
  CoverPetalsSvg,
  IconArray100,
  RangeBar,
  RiskMeter,
  StatusRing,
} from '../components/charts/ClinicalCharts';
import type { AccountRole } from '../types/enterprise';
import { ClinicalStatusTag, DeltaBadge } from '../components/ui/ClinicalPrimitives';

interface ReportStudioViewProps {
  member: HealthMember;
  org: HealthDatabase['org'];
  memberAlerts: HealthAlert[];
  currentRole?: AccountRole;
  onSignReport: (memberId: string, mode: 'sign' | 'revise') => Promise<void>;
}

export function ReportStudioView({
  member,
  org,
  memberAlerts,
  currentRole = 'employee',
  onSignReport,
}: ReportStudioViewProps) {
  const canSignReport = currentRole === 'institution_admin';
  const [reportType, setReportType] = useState<'R1' | 'R3' | 'R5'>('R1');
  const [typeScale, setTypeScale] = useState<'standard' | 'large'>(
    member.preferredLargeFont ? 'large' : 'standard'
  );
  const [colorMode, setColorMode] = useState<'color' | 'mono'>('color');
  const [signing, setSigning] = useState(false);

  const summary = useMemo(() => computeMemberSummary(member), [member]);
  const viewModel = useMemo(
    () =>
      buildReportViewModel(member, {
        reportType,
        typeScale,
        mode: colorMode,
        orgVersions: {
          rules: org.ruleVersion,
          content: org.contentVersion,
          template: org.templateVersion,
        },
      }),
    [member, reportType, typeScale, colorMode, org]
  );

  const isDraft = member.reportSignState.status === 'draft';
  const activeCriticals = memberAlerts.filter(
    (a) => a.severity === 'critical' && a.status !== 'resolved'
  );

  function handleExportJson() {
    const blob = new Blob([JSON.stringify(viewModel, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${viewModel.meta.reportId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleSignAction(mode: 'sign' | 'revise') {
    setSigning(true);
    try {
      await onSignReport(member.id, mode);
    } finally {
      setSigning(false);
    }
  }

  const reportTitleMap = {
    R1: '个人健康管理报告',
    R3: '检后复评动态对比报告',
    R5: '危急值与优先复查单页通知',
  };

  return (
    <div className="space-y-6">
      {/* Studio Control Toolbar (hidden when printing) */}
      <div className="no-print bg-white border border-[#DDE5E0] rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-[#5B6A62]">
              <span className="font-semibold text-[#0F6B4B]">06</span>
              <span className="w-5 h-[2px] bg-[#0F6B4B]" aria-hidden="true" />
              <span>临床编辑风 PDF 报告输出中心 · 视图模型驱动</span>
            </div>
            <h2 className="font-editorial text-xl font-semibold text-[#14211B] mt-1">
              {member.name} · {reportTitleMap[reportType]}（v{member.reportSignState.version}）
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {canSignReport &&
              (isDraft ? (
                <button
                  type="button"
                  disabled={signing}
                  onClick={() => handleSignAction('sign')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#0F6B4B] text-white rounded-md hover:bg-[#0C5139] cursor-pointer whitespace-nowrap"
                >
                  <FileCheck2 className="w-4 h-4" aria-hidden="true" />
                  <span>{signing ? '签发中...' : '医生电子签发（锁定版本）'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={signing}
                  onClick={() => handleSignAction('revise')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white text-[#14211B] border border-[#C5D0CA] rounded-md hover:bg-[#F6F9F7] cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>更正生成 v{member.reportSignState.version + 1}</span>
                </button>
              ))}

            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white text-[#14211B] border border-[#C5D0CA] rounded-md hover:bg-[#F6F9F7] cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-[#0F6B4B]" aria-hidden="true" />
              <span>导出视图模型 JSON</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#14211B] text-white rounded-md hover:bg-[#33433A] cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>打印 / 导出 PDF</span>
            </button>
          </div>
        </div>

        {/* Variant Selectors */}
        <div className="pt-3 border-t border-[#DDE5E0] flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[#5B6A62] font-medium">报告类型：</span>
            <div className="inline-flex p-0.5 bg-[#F6F9F7] border border-[#DDE5E0] rounded-md">
              {(['R1', 'R3', 'R5'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setReportType(t)}
                  className={`px-3 py-1 rounded text-xs font-medium cursor-pointer ${
                    reportType === t ? 'bg-white text-[#0F6B4B] border border-[#DDE5E0]' : 'text-[#4A5850]'
                  }`}
                >
                  {t === 'R1' ? 'R1 主报告' : t === 'R3' ? 'R3 复评对比' : 'R5 单页通知'}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="text-[#5B6A62]">版式字号：</span>
              <button
                type="button"
                onClick={() => setTypeScale((s) => (s === 'standard' ? 'large' : 'standard'))}
                className={`px-3 py-1 rounded border font-medium cursor-pointer ${
                  typeScale === 'large'
                    ? 'bg-[#EAF6F0] border-[#0F6B4B] text-[#0F6B4B]'
                    : 'bg-white border-[#C5D0CA] text-[#33433A]'
                }`}
              >
                {typeScale === 'large' ? '适老化大字版 (12pt)' : '标准临床版 (10.5pt)'}
              </button>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[#5B6A62]">色彩模式：</span>
              <button
                type="button"
                onClick={() => setColorMode((m) => (m === 'color' ? 'mono' : 'color'))}
                className={`px-3 py-1 rounded border font-medium cursor-pointer ${
                  colorMode === 'mono'
                    ? 'bg-[#14211B] border-[#14211B] text-white'
                    : 'bg-white border-[#C5D0CA] text-[#33433A]'
                }`}
              >
                {colorMode === 'mono' ? '单色激光打印版' : '临床全彩版'}
              </button>
            </div>

            <span className="text-[#5B6A62] num-tabular">
              签发状态：{isDraft ? '草稿（含水印）' : `已签发 · ${member.reportSignState.signedAt}`}
            </span>
          </div>
        </div>
      </div>

      {/* A4 Editorial Sheets Preview Stack */}
      <div className="space-y-8 max-w-[860px] mx-auto">
        {/* SHEET 1: P1 COVER (Only for R1 & R3 — ZERO disease names/risks per privacy rule!) */}
        {reportType !== 'R5' && (
          <article
            data-scale={typeScale}
            data-mode={colorMode}
            className="report-sheet relative bg-white border border-[#C5D0CA] rounded-sm p-10 lg:p-14 min-h-[780px] flex flex-col justify-between overflow-hidden"
            style={{
              backgroundImage:
                colorMode === 'color'
                  ? 'linear-gradient(180deg, #EAF6F0 0%, #FFFFFF 36%, #FFFFFF 100%)'
                  : undefined,
            }}
          >
            {isDraft && (
              <div
                aria-hidden="true"
                className="pointer-events-none select-none absolute inset-0 flex items-center justify-center -rotate-30 text-5xl font-bold tracking-widest text-[#14211B]/[0.05]"
              >
                草稿 · 未签发
              </div>
            )}

            {/* Top Header & Editorial Title */}
            <div className="space-y-6 relative z-10">
              <div className="flex items-center justify-between text-xs text-[#4A5850]">
                <span className="font-semibold text-[#0F6B4B] tracking-wide">{org.name}</span>
                <span className="num-tabular">{viewModel.meta.reportId}</span>
              </div>

              <div className="pt-6 space-y-2">
                <div className="text-[11px] tracking-[0.22em] text-[#5B6A62] font-medium">
                  HEALTH MANAGEMENT REPORT
                </div>
                <h1 className="font-editorial text-4xl font-semibold text-[#14211B] tracking-tight">
                  {reportTitleMap[reportType]}
                </h1>
                <p className="text-sm text-[#4A5850]">
                  检后健康管理与连续性档案 · {member.examDate.slice(0, 7).replace('-', ' 年 ')} 月
                </p>
              </div>
            </div>

            {/* Center Deterministic Generative Petals (Strictly Decorative, Zero Health Data Encoded) */}
            <div className="my-8 flex flex-col items-center justify-center relative z-10">
              <CoverPetalsSvg
                archiveNo={member.archiveNo}
                mono={colorMode === 'mono'}
                className="w-64 h-64"
              />
            </div>

            {/* Bottom Subject Metadata Grid (Privacy-safe: zero disease/risk labels) */}
            <div className="space-y-5 relative z-10">
              <div className="h-px bg-[#C5D0CA]" />
              <div className="grid grid-cols-3 gap-y-4 gap-x-6 text-sm">
                <div>
                  <div className="text-[11px] text-[#5B6A62]">受检者姓名</div>
                  <div className="font-semibold text-[#14211B] mt-0.5">{member.name}</div>
                </div>
                <div>
                  <div className="text-[11px] text-[#5B6A62]">性别 · 年龄</div>
                  <div className="font-semibold text-[#14211B] mt-0.5 num-tabular">
                    {member.sex === 'M' ? '男' : '女'} · {member.age} 岁
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#5B6A62]">评估日期</div>
                  <div className="font-semibold text-[#14211B] mt-0.5 num-tabular">{member.examDate}</div>
                </div>
                <div>
                  <div className="text-[11px] text-[#5B6A62]">个人档案编号</div>
                  <div className="font-semibold text-[#14211B] mt-0.5 num-tabular">{member.archiveNo}</div>
                </div>
                <div>
                  <div className="text-[11px] text-[#5B6A62]">签发医生</div>
                  <div className="font-semibold text-[#14211B] mt-0.5">{member.doctorName}</div>
                </div>
                <div>
                  <div className="text-[11px] text-[#5B6A62]">咨询服务电话</div>
                  <div className="font-semibold text-[#14211B] mt-0.5 num-tabular">{org.consultPhone}</div>
                </div>
              </div>
              <div className="text-[11px] text-[#5B6A62] pt-2">
                本报告包含个人敏感健康信息，封面隐去疾病与风险分级以保护隐私，请妥善保管。
              </div>
            </div>
          </article>
        )}

        {/* SHEET 2: P3 ONE-PAGER (OR R5 SINGLE-PAGE NOTICE) */}
        <article
          data-scale={typeScale}
          data-mode={colorMode}
          className="report-sheet relative bg-white border border-[#C5D0CA] rounded-sm p-8 lg:p-12 space-y-6 overflow-hidden"
        >
          {isDraft && (
            <div
              aria-hidden="true"
              className="pointer-events-none select-none absolute inset-0 flex items-center justify-center -rotate-30 text-5xl font-bold tracking-widest text-[#14211B]/[0.05]"
            >
              草稿 · 未签发
            </div>
          )}

          {/* Running Report Header */}
          <header className="flex items-center justify-between pb-2.5 border-b border-[#DDE5E0] text-[11px] text-[#5B6A62]">
            <span className="font-semibold text-[#0F6B4B]">{org.name}</span>
            <span className="num-tabular">
              {member.name} · 档案 {member.archiveNo} · {reportType === 'R5' ? '危急与复查通知' : '健康一页通'}
            </span>
          </header>

          {/* Critical Callout if applicable */}
          {activeCriticals.length > 0 && (
            <div className="p-4 bg-[#B3202F] text-white rounded flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-xs leading-relaxed">
                <div className="font-semibold text-sm">
                  需尽快处理：{activeCriticals[0].indicatorName} {activeCriticals[0].valueText}（{activeCriticals[0].dept}）
                </div>
                <p className="mt-1 opacity-95">
                  {activeCriticals[0].recommendedAction} 通知状态：
                  {activeCriticals[0].status === 'pending' ? '待电话确认' : '已通知亲友与主管医师'}。
                </p>
              </div>
            </div>
          )}

          {/* Summary Band */}
          <div className="flex flex-col sm:flex-row items-center gap-6 py-2">
            <StatusRing counts={summary.counts} size={132} />
            <div className="flex-1 space-y-2">
              <div className="text-xs font-semibold text-[#0F6B4B]">一页通核心结论</div>
              <h2 className="font-editorial text-lg font-semibold text-[#14211B] leading-snug">
                {summary.oneLiner}
              </h2>
              <div className="text-xs text-[#4A5850] num-tabular">
                较上次复评：改善 {summary.vsLast.improved} 项 · 持平 {summary.vsLast.unchanged} 项 · 需留意 {summary.vsLast.worsened} 项
              </div>
            </div>
          </div>

          {/* Top 3 Priority Rows */}
          <div className="space-y-2.5">
            <div className="text-xs font-semibold text-[#5B6A62] tracking-wide">
              {summary.priorities.length === 0 ? '健康优势保持' : '三件优先事项'}
            </div>
            {summary.priorities.length === 0 ? (
              <div className="p-4 bg-[#EAF6F0] rounded text-sm text-[#14211B] space-y-1.5">
                {member.positiveHighlights.map((h, i) => (
                  <div key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#1E7A54] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{h}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="divide-y divide-[#DDE5E0] border-t border-b border-[#DDE5E0]">
                {summary.priorities.map((p) => (
                  <div key={p.clusterId} className="py-3 grid grid-cols-1 sm:grid-cols-[36px_1fr_140px] gap-2 items-start">
                    <span className="font-editorial text-xl font-semibold text-[#0F6B4B] num-tabular">
                      0{p.rank}
                    </span>
                    <div>
                      <div className="text-sm font-semibold text-[#14211B]">{p.title}</div>
                      <div className="text-xs text-[#4A5850] mt-0.5">{p.actions[0]}</div>
                    </div>
                    <div className="sm:text-right space-y-1">
                      <ClinicalStatusTag status={p.status} direction={p.primaryIndicator.direction} />
                      <div className="text-[11px] text-[#0F6B4B] font-medium">
                        {p.followUp.dept} · {p.followUp.when}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Risk Overview + Top RangeBars */}
          {reportType !== 'R5' && member.risks.length > 0 && (
            <div className="space-y-2.5">
              <div className="text-xs font-semibold text-[#5B6A62]">未来疾病风险分层（石板蓝估算尺度）</div>
              <div className="space-y-2.5">
                {member.risks.slice(0, 4).map((r) => (
                  <RiskMeter key={r.id} risk={r} compact />
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2.5">
            <div className="text-xs font-semibold text-[#5B6A62]">核心指标范围条与历次变化</div>
            <div className="divide-y divide-[#DDE5E0] border-t border-b border-[#DDE5E0]">
              {member.indicators.slice(0, 5).map((ind) => (
                <div key={ind.code} className="py-2.5 grid grid-cols-[120px_1fr_92px] items-center gap-3">
                  <div>
                    <div className="text-xs font-semibold text-[#14211B]">{ind.name}</div>
                    <div className="text-[10px] text-[#5B6A62] num-tabular">
                      {ind.value !== null ? ind.value.toFixed(ind.decimals) : '—'} {ind.unit}
                    </div>
                  </div>
                  <RangeBar indicator={ind} compact mono={colorMode === 'mono'} />
                  <div className="flex justify-end">
                    {ind.delta ? (
                      <DeltaBadge abs={ind.delta.abs} toward={ind.delta.toward} decimals={ind.decimals} />
                    ) : (
                      <ClinicalStatusTag status={ind.status} />
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Running Report Footer */}
          <footer className="pt-3 border-t border-[#DDE5E0] flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#5B6A62] report-note">
            <span className="num-tabular">{viewModel.meta.reportId}</span>
            <span>本报告为健康风险提示，不构成疾病诊断或治疗建议。如有疑问请咨询医生。</span>
            <span className="num-tabular">第 {reportType === 'R5' ? '1 / 1' : '2 / 3'} 页</span>
          </footer>
        </article>

        {/* SHEET 3: P8 RISK ICON ARRAY + P13 TEAR-OFF WEEKLY CARD + P18 APPENDIX & SIGNATURE */}
        {reportType !== 'R5' && (
          <article
            data-scale={typeScale}
            data-mode={colorMode}
            className="report-sheet relative bg-white border border-[#C5D0CA] rounded-sm p-8 lg:p-12 space-y-6 overflow-hidden"
          >
            <header className="flex items-center justify-between pb-2.5 border-b border-[#DDE5E0] text-[11px] text-[#5B6A62]">
              <span className="font-semibold text-[#0F6B4B]">{org.name}</span>
              <span className="num-tabular">{member.name} · 风险百人图、一周行动卡与附录签发</span>
            </header>

            {/* IconArray100 Highlight */}
            {member.risks.some((r) => r.applicable && r.absolute >= 0.01) && (
              <div className="space-y-3">
                <div className="text-xs font-semibold text-[#5B6A62]">重点疾病绝对风险 · 百人图沟通</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {member.risks
                    .filter((r) => r.applicable && r.absolute >= 0.01)
                    .slice(0, 2)
                    .map((r) => (
                      <div key={r.id} className="p-4 border border-[#DDE5E0] rounded flex items-start gap-4">
                        <IconArray100 risk={r} />
                      </div>
                    ))}
                </div>
              </div>
            )}

            {/* Tear-off Weekly Card (Doc 2 §8.4 — print-friendly zero background fill) */}
            <div className="p-4 border border-dashed border-[#5B6A62] rounded space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#14211B]">
                  <Scissors className="w-3.5 h-3.5" aria-hidden="true" />
                  一周行动卡（沿虚线裁切贴于冰箱或书桌）
                </span>
                <span className="text-[#5B6A62]">每日完成打勾</span>
              </div>
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#14211B] text-[#4A5850]">
                    <th className="py-1.5 text-left">行动项</th>
                    {['一', '二', '三', '四', '五', '六', '日'].map((d) => (
                      <th key={d} className="py-1.5 text-center w-7">{d}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DDE5E0]">
                  {member.weeklyTasks.map((t) => (
                    <tr key={t.id}>
                      <td className="py-2 text-[#14211B]">{t.actionText}</td>
                      {t.days.map((done, i) => (
                        <td key={i} className="py-2 text-center">
                          <span className="inline-block w-4 h-4 border border-[#5B6A62] rounded-[2px] text-[10px] leading-4">
                            {done ? '✓' : ''}
                          </span>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Appendix: Quality Flags + Method & Disclaimer + Electronic Signature */}
            <div className="space-y-4 pt-2 border-t border-[#DDE5E0]">
              {member.qualityFlags.length > 0 && (
                <div className="p-3 bg-[#F6F9F7] border border-dashed border-[#5B6A62] rounded text-xs space-y-1">
                  <div className="font-semibold text-[#14211B]">附录 · 数据质控待复核清单</div>
                  {member.qualityFlags.map((qf) => (
                    <div key={qf.id} className="text-[#4A5850]">
                      · {qf.indicatorName}（{qf.value} {qf.unit}，{qf.date}）：{qf.note}
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-[11px] text-[#4A5850] leading-relaxed report-note">
                <div className="space-y-1.5">
                  <div className="font-semibold text-[#14211B]">方法说明与免责声明</div>
                  <p>
                    1. 参考范围统一遵循“检验科 LIS &gt; 机构配置 &gt; 最新临床指南”优先级，全报告口径一致。
                  </p>
                  <p>
                    2. 风险评估结果为群体统计模型估算，不代表个人必然发生；膳食、运动及中医调养建议仅作一般健康指导。
                  </p>
                  <p className="num-tabular text-[#5B6A62]">
                    规则库 v{org.ruleVersion} · 内容库 v{org.contentVersion} · 模板 v{org.templateVersion}
                  </p>
                </div>

                {/* Electronic Signature Area (Doc 2 §8.6) */}
                <div className="border border-[#DDE5E0] rounded p-4 flex items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="text-[11px] text-[#5B6A62]">签发医生</div>
                    <div className="font-editorial text-lg font-semibold text-[#14211B]">
                      {member.doctorName}
                    </div>
                    <div className="text-[11px] text-[#5B6A62] num-tabular">
                      {isDraft ? '状态：草稿待审核签发' : `已签发：${member.reportSignState.signedAt}`}
                    </div>
                  </div>
                  {!isDraft && (
                    <div className="w-16 h-16 rounded-full border-2 border-[#B3202F]/80 text-[#B3202F] flex flex-col items-center justify-center text-[9px] font-semibold text-center leading-tight shrink-0 rotate-[-12deg]">
                      <span>万佳健康</span>
                      <span>报告专章</span>
                      <span className="num-tabular">v{member.reportSignState.version}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <footer className="pt-3 border-t border-[#DDE5E0] flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#5B6A62] report-note">
              <span className="num-tabular">{viewModel.meta.reportId}</span>
              <span>本报告为健康风险提示，不构成疾病诊断或治疗建议。如有疑问请咨询医生。</span>
              <span className="num-tabular">第 3 / 3 页</span>
            </footer>
          </article>
        )}
      </div>
    </div>
  );
}
