import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  HeartPulse,
  Lock,
  ShieldAlert,
  Sparkles,
  Stethoscope,
} from 'lucide-react';
import type { HealthMember, QuestionnaireSubmission } from '../../types/health';
import { ENTRY_CHANNEL_META } from '../../core/questionnaireBank';
import { RiskStratumBar } from '../charts/ClinicalCharts';

interface CombinedAssessmentReportProps {
  member: HealthMember;
  submission: QuestionnaireSubmission;
  compactMobile?: boolean;
  applying?: boolean;
  onApplyPlan?: (submissionId: string) => Promise<void>;
  onJumpToPrescriptions?: () => void;
}

const PRIORITY_STYLE = {
  urgent: {
    label: '优先医疗处理',
    border: 'border-[#E6B8BE]',
    bg: 'bg-[#FDF4F5]',
    text: 'text-[#A11D2B]',
  },
  high: {
    label: '重点干预',
    border: 'border-[#F0D4C8]',
    bg: 'bg-[#FEF7F3]',
    text: 'text-[#A93A14]',
  },
  routine: {
    label: '持续巩固',
    border: 'border-[#DDE5E0]',
    bg: 'bg-[#F6F9F7]',
    text: 'text-[#0F6B4B]',
  },
};

const CATEGORY_LABEL = {
  medical_followup: '医学随访与筛查',
  diet_metabolic: '膳食与代谢管理',
  exercise_behavior: '运动与行为习惯',
  sleep_mental: '睡眠与心理关怀',
};

export const CombinedAssessmentReport: React.FC<CombinedAssessmentReportProps> = ({
  member,
  submission,
  compactMobile = false,
  applying = false,
  onApplyPlan,
  onJumpToPrescriptions,
}) => {
  const { assessment } = submission;
  const channelMeta = ENTRY_CHANNEL_META[submission.entryChannel];

  return (
    <div className={compactMobile ? 'space-y-3.5 min-w-0' : 'space-y-6 min-w-0'}>
      {/* Header Summary Card */}
      <section
        className={
          compactMobile
            ? 'bg-white border border-[#DDE5E0] rounded-2xl p-4 space-y-4 overflow-hidden'
            : 'bg-white border border-[#DDE5E0] rounded-lg p-5 sm:p-6 space-y-5'
        }
      >
        <div
          className={`flex flex-wrap items-start justify-between border-b border-[#DDE5E0] ${
            compactMobile ? 'gap-3 pb-3.5' : 'gap-4 pb-4'
          }`}
        >
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#5B6A62]">
              <span>{channelMeta.label}</span>
              <span aria-hidden="true">·</span>
              <span>录入：{submission.recordedBy}</span>
              <span aria-hidden="true">·</span>
              <span className="num-tabular">{submission.submittedAt}</span>
            </div>
            <h2
              className={
                compactMobile
                  ? 'font-editorial text-base font-semibold text-[#14211B] leading-snug'
                  : 'font-editorial text-xl sm:text-2xl font-semibold text-[#14211B]'
              }
            >
              {member.name} · 问卷与体检联合风险评估结论
            </h2>
            <p className={compactMobile ? 'text-xs text-[#4A5850] leading-relaxed' : 'text-sm text-[#4A5850]'}>
              已自动关联最新体检档案（体检日期 <span className="num-tabular">{member.examDate}</span>），融合中国糖尿病风险评分（CDRS）、心脑血管因子、生活方式与心理双量表生成干预方案。
            </p>
          </div>

          {onApplyPlan && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {submission.appliedToPlan ? (
                <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F6B4B] bg-[#EAF6F0] border border-[#B8E5D0] px-3 py-2 rounded-md">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>已同步至处方打卡与复查日历</span>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={applying}
                  onClick={() => onApplyPlan(submission.id)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-medium bg-[#0F6B4B] text-white rounded-md hover:bg-[#0C5139] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <ClipboardCheck className="w-4 h-4" />
                  <span>{applying ? '正在同步…' : '一键同步至干预处方'}</span>
                </button>
              )}
              {onJumpToPrescriptions && (
                <button
                  type="button"
                  onClick={onJumpToPrescriptions}
                  className="px-3 py-2 text-xs sm:text-sm font-medium border border-[#C5D0CA] text-[#14211B] rounded-md hover:bg-[#F6F9F7] transition-colors cursor-pointer whitespace-nowrap"
                >
                  查看打卡处方
                </button>
              )}
            </div>
          )}
        </div>

        {/* Exercise Safety Gate Warning (if physical exam blocks structured exercise) */}
        {!assessment.exerciseGate.eligible && (
          <div className="bg-[#FDF4F5] border border-[#E6B8BE] rounded-lg p-4 flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-[#A11D2B] shrink-0 mt-0.5" />
            <div className="space-y-1 text-sm">
              <div className="font-semibold text-[#A11D2B]">
                体检×问卷联合安全门控：已自动暂缓中高强度运动建议
              </div>
              <p className="text-[#4A5850] leading-relaxed">{assessment.exerciseGate.reason}</p>
            </div>
          </div>
        )}

        {/* Top 4 Quantitative Risk & Scale Overview Cards */}
        <div
          className={`grid ${
            compactMobile ? 'grid-cols-1 gap-3' : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4'
          }`}
        >
          {/* CDRS */}
          <div
            className={`bg-[#F6F9F7] border border-[#DDE5E0] space-y-2 min-w-0 overflow-hidden ${
              compactMobile ? 'rounded-xl p-3.5' : 'rounded-lg p-4'
            }`}
          >
            <div className="text-xs font-medium text-[#5B6A62]">中国糖尿病风险评分（CDRS）</div>
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span
                className={`text-2xl font-bold num-tabular ${
                  assessment.cdrs.isHighRisk ? 'text-[#A93A14]' : 'text-[#0F6B4B]'
                }`}
              >
                {assessment.cdrs.score}
              </span>
              <span className="text-xs text-[#5B6A62] num-tabular">/ 51 分（切点 ≥25）</span>
            </div>
            <div
              className={`text-xs font-semibold ${
                assessment.cdrs.isHighRisk ? 'text-[#A93A14]' : 'text-[#0F6B4B]'
              }`}
            >
              {assessment.cdrs.levelLabel}
            </div>
          </div>

          {/* Cardiometabolic Stratum */}
          <div
            className={`bg-[#F6F9F7] border border-[#DDE5E0] space-y-2 min-w-0 overflow-hidden ${
              compactMobile ? 'rounded-xl p-3.5' : 'rounded-lg p-4'
            }`}
          >
            <div className="text-xs font-medium text-[#5B6A62]">心脑血管联合风险分层</div>
            <div className="text-xl font-bold text-[#14211B]">{assessment.cardiometabolic.stratumLabel}</div>
            <RiskStratumBar stratum={assessment.cardiometabolic.stratum} />
          </div>

          {/* Diet & IPAQ Activity */}
          <div
            className={`bg-[#F6F9F7] border border-[#DDE5E0] space-y-2 min-w-0 overflow-hidden ${
              compactMobile ? 'rounded-xl p-3.5' : 'rounded-lg p-4'
            }`}
          >
            <div className="text-xs font-medium text-[#5B6A62]">膳食与体力活动（FFQ / IPAQ）</div>
            <div
              className={`flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 ${
                compactMobile ? 'text-xs' : 'text-sm'
              }`}
            >
              <span className="text-[#4A5850] shrink-0">膳食健康分</span>
              <span className="font-semibold text-[#14211B] num-tabular text-right">
                {assessment.lifestyleScores.dietScore} 分（{assessment.lifestyleScores.dietGrade}）
              </span>
            </div>
            <div
              className={`flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 ${
                compactMobile ? 'text-xs' : 'text-sm'
              }`}
            >
              <span className="text-[#4A5850] shrink-0">等效中等运动</span>
              <span className="font-semibold text-[#14211B] num-tabular text-right">
                {assessment.lifestyleScores.weeklyModerateEqMinutes} 分钟/周
              </span>
            </div>
            <div className="text-[11px] text-[#5B6A62] num-tabular leading-relaxed break-words">
              活动量 {assessment.lifestyleScores.activityMetPerWeek} MET-min/周 · 睡眠困扰 {assessment.lifestyleScores.sleepScore}/12
            </div>
          </div>

          {/* Mental Health PHQ-9 / GAD-7 */}
          <div
            className={`bg-[#F6F9F7] border border-[#DDE5E0] space-y-2 min-w-0 overflow-hidden ${
              compactMobile ? 'rounded-xl p-3.5' : 'rounded-lg p-4'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
              <span className="text-xs font-medium text-[#5B6A62]">心理双量表筛查</span>
              <span className="inline-flex items-center gap-1 text-[11px] text-[#5B6A62] shrink-0">
                <Lock className="w-3 h-3 shrink-0" />
                仅本人/医师
              </span>
            </div>
            <div
              className={`flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 ${
                compactMobile ? 'text-xs' : 'text-xs sm:text-sm'
              }`}
            >
              <span className="text-[#4A5850] shrink-0">PHQ-9 抑郁</span>
              <span
                className={`font-semibold num-tabular text-right ${
                  assessment.mentalHealth.phq9Score >= 10 || assessment.mentalHealth.item9Alert
                    ? 'text-[#A11D2B]'
                    : 'text-[#14211B]'
                }`}
              >
                {assessment.mentalHealth.phq9Score}分 · {assessment.mentalHealth.phq9Level.replace('倾向', '')}
              </span>
            </div>
            <div
              className={`flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 ${
                compactMobile ? 'text-xs' : 'text-xs sm:text-sm'
              }`}
            >
              <span className="text-[#4A5850] shrink-0">GAD-7 焦虑</span>
              <span
                className={`font-semibold num-tabular text-right ${
                  assessment.mentalHealth.gad7Score >= 10 ? 'text-[#A93A14]' : 'text-[#14211B]'
                }`}
              >
                {assessment.mentalHealth.gad7Score}分 · {assessment.mentalHealth.gad7Level}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Exam x Questionnaire Synergy Analysis */}
      <section
        className={
          compactMobile
            ? 'bg-white border border-[#DDE5E0] rounded-2xl p-4 space-y-3.5 overflow-hidden'
            : 'bg-white border border-[#DDE5E0] rounded-lg p-5 sm:p-6 space-y-4'
        }
      >
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#0F6B4B] shrink-0" />
          <h3
            className={
              compactMobile
                ? 'font-editorial text-sm font-semibold text-[#14211B]'
                : 'font-editorial text-lg font-semibold text-[#14211B]'
            }
          >
            体检数据 × 问卷习惯联合风险拆解
          </h3>
        </div>

        <div className={`grid ${compactMobile ? 'grid-cols-1 gap-3' : 'grid-cols-1 lg:grid-cols-2 gap-4'}`}>
          <div className="bg-[#F6F9F7] border border-[#DDE5E0] rounded-lg p-3.5 sm:p-4 space-y-2 min-w-0">
            <div className="text-xs font-semibold text-[#0F6B4B]">一、来自体检档案的客观风险因子</div>
            <ul
              className={`space-y-1.5 text-[#33433A] list-disc pl-4 break-words ${
                compactMobile ? 'text-xs leading-relaxed' : 'text-sm'
              }`}
            >
              {assessment.cardiometabolic.examFactors.map((f, idx) => (
                <li key={idx}>{f}</li>
              ))}
            </ul>
          </div>

          <div className="bg-[#F6F9F7] border border-[#DDE5E0] rounded-lg p-3.5 sm:p-4 space-y-2 min-w-0">
            <div className="text-xs font-semibold text-[#2F5A85]">二、来自本次问卷的行为与家族因子</div>
            <ul
              className={`space-y-1.5 text-[#33433A] list-disc pl-4 break-words ${
                compactMobile ? 'text-xs leading-relaxed' : 'text-sm'
              }`}
            >
              {assessment.cardiometabolic.questionnaireFactors.map((f, idx) => (
                <li key={idx}>{f}</li>
              ))}
            </ul>
          </div>
        </div>

        <div className="bg-[#FEF7F3] border border-[#F0D4C8] rounded-lg p-3.5 sm:p-4 space-y-2 min-w-0">
          <div className="text-xs font-semibold text-[#A93A14]">三、双源叠加放大效应识别</div>
          <ul className={`space-y-1.5 text-[#33433A] break-words ${compactMobile ? 'text-xs' : 'text-sm'}`}>
            {assessment.cardiometabolic.synergyFindings.map((finding, idx) => (
              <li key={idx} className="leading-relaxed">
                {finding}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* CDRS Official Score Breakdown Table */}
      <section
        className={
          compactMobile
            ? 'bg-white border border-[#DDE5E0] rounded-2xl p-4 space-y-3.5 overflow-hidden'
            : 'bg-white border border-[#DDE5E0] rounded-lg p-5 sm:p-6 space-y-4'
        }
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3
            className={
              compactMobile
                ? 'font-editorial text-sm font-semibold text-[#14211B]'
                : 'font-editorial text-lg font-semibold text-[#14211B]'
            }
          >
            中国2型糖尿病风险评分表（CDRS）明细
          </h3>
          <span className="text-[11px] sm:text-xs text-[#5B6A62]">依据：中华医学会糖尿病学分会《中国2型糖尿病防治指南》</span>
        </div>

        {compactMobile ? (
          <div className="divide-y divide-[#EEF2EF] border border-[#DDE5E0] rounded-xl overflow-hidden">
            {assessment.cdrs.breakdown.map((row) => (
              <div
                key={row.label}
                className="px-3 py-2.5 bg-white flex items-start justify-between gap-3 text-xs"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="font-semibold text-[#14211B]">{row.label}</div>
                  <div className="text-[11px] text-[#5B6A62] break-words">
                    {row.valueText} · {row.source}
                  </div>
                </div>
                <div className="shrink-0 font-semibold num-tabular text-[#14211B] text-right">
                  +{row.points}
                  <span className="text-[11px] font-normal text-[#5B6A62]"> / {row.maxPoints}</span>
                </div>
              </div>
            ))}
            <div className="px-3 py-2.5 bg-[#F6F9F7] flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#14211B]">CDRS 综合总分（≥25 高危）</span>
              <span
                className={`font-bold num-tabular shrink-0 ${
                  assessment.cdrs.isHighRisk ? 'text-[#A93A14]' : 'text-[#0F6B4B]'
                }`}
              >
                {assessment.cdrs.score} / 51 分
              </span>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#DDE5E0] text-xs text-[#5B6A62]">
                  <th className="py-2.5 pr-4 font-medium">评估维度</th>
                  <th className="py-2.5 px-3 font-medium">当前取值</th>
                  <th className="py-2.5 px-3 font-medium">数据来源</th>
                  <th className="py-2.5 pl-3 text-right font-medium">得分 / 满分</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2EF]">
                {assessment.cdrs.breakdown.map((row) => (
                  <tr key={row.label}>
                    <td className="py-2.5 pr-4 font-medium text-[#14211B]">{row.label}</td>
                    <td className="py-2.5 px-3 text-[#33433A] num-tabular">{row.valueText}</td>
                    <td className="py-2.5 px-3 text-xs text-[#5B6A62]">{row.source}</td>
                    <td className="py-2.5 pl-3 text-right font-semibold num-tabular text-[#14211B]">
                      +{row.points} <span className="text-xs font-normal text-[#5B6A62]">/ {row.maxPoints}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-[#C5D0CA] bg-[#F6F9F7]">
                  <td colSpan={3} className="py-2.5 px-2 font-semibold text-[#14211B]">
                    CDRS 综合总分（≥25 分为糖尿病高风险人群）
                  </td>
                  <td
                    className={`py-2.5 px-2 text-right font-bold num-tabular ${
                      assessment.cdrs.isHighRisk ? 'text-[#A93A14]' : 'text-[#0F6B4B]'
                    }`}
                  >
                    {assessment.cdrs.score} / 51 分
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        <p
          className={`text-[#33433A] bg-[#F6F9F7] border border-[#DDE5E0] rounded-md p-3.5 leading-relaxed break-words ${
            compactMobile ? 'text-xs' : 'text-sm'
          }`}
        >
          <strong className="text-[#14211B]">体检空腹血糖交叉结论：</strong>
          {assessment.cdrs.examCrossCheckNote}
        </p>
      </section>

      {/* Occupational Exposure Evaluation Card */}
      {assessment.occupationalHealth && (
        <section
          className={`bg-white border border-[#DDE5E0] space-y-2.5 overflow-hidden ${
            compactMobile ? 'rounded-2xl p-4' : 'rounded-lg p-5'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-editorial text-base font-semibold text-[#14211B]">
              职业暴露与岗位负荷评估（GBZ 188 职业健康维度）
            </h3>
            <span
              className={`text-xs font-semibold px-2.5 py-1 rounded ${
                assessment.occupationalHealth.level === '高风险职业暴露'
                  ? 'bg-[#FDF4F5] text-[#A11D2B] border border-[#E6B8BE]'
                  : assessment.occupationalHealth.level === '中度职业暴露'
                    ? 'bg-[#FEF7F3] text-[#A93A14] border border-[#F0D4C8]'
                    : 'bg-[#EAF6F0] text-[#0F6B4B] border border-[#B8E5D0]'
              }`}
            >
              {assessment.occupationalHealth.level}
            </span>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            {assessment.occupationalHealth.exposureLabels.map((lbl) => (
              <span
                key={lbl}
                className="px-2.5 py-1 rounded bg-[#F6F9F7] border border-[#DDE5E0] text-[#33433A]"
              >
                {lbl}
              </span>
            ))}
            <span className="px-2.5 py-1 rounded bg-[#EDF4FA] border border-[#C4D8EC] text-[#244F7A]">
              {assessment.occupationalHealth.workHoursLabel}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-[#4A5850] leading-relaxed">
            {assessment.occupationalHealth.synergyAdvice} {assessment.occupationalHealth.protectionNote}
          </p>
        </section>
      )}

      {/* Mental Health Protected Notice if triggered */}
      {assessment.mentalHealth.psychFlag !== 'none' && (
        <section
          className={`border space-y-2 overflow-hidden ${
            compactMobile ? 'rounded-2xl p-4' : 'rounded-lg p-5'
          } ${
            assessment.mentalHealth.psychFlag === 'protected_channel'
              ? 'bg-[#FDF4F5] border-[#E6B8BE]'
              : 'bg-[#FFF9EB] border-[#F0D9A0]'
          }`}
        >
          <div className="flex items-start gap-2 text-xs sm:text-sm font-semibold text-[#14211B]">
            <AlertTriangle
              className={`w-4 h-4 shrink-0 mt-0.5 ${
                assessment.mentalHealth.psychFlag === 'protected_channel'
                  ? 'text-[#A11D2B]'
                  : 'text-[#8A5A00]'
              }`}
            />
            <span>心理健康筛查隐私说明与关怀指引（PHQ-9 / GAD-7）</span>
          </div>
          <p
            className={`text-[#33433A] leading-relaxed break-words ${
              compactMobile ? 'text-xs' : 'text-sm'
            }`}
          >
            {assessment.mentalHealth.guidance}
          </p>
        </section>
      )}

      {/* Actionable Combined Interventions */}
      <section
        className={
          compactMobile
            ? 'bg-white border border-[#DDE5E0] rounded-2xl p-4 space-y-3.5 overflow-hidden'
            : 'bg-white border border-[#DDE5E0] rounded-lg p-5 sm:p-6 space-y-4'
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <HeartPulse className="w-4 h-4 text-[#0F6B4B] shrink-0" />
            <h3
              className={
                compactMobile
                  ? 'font-editorial text-sm font-semibold text-[#14211B]'
                  : 'font-editorial text-lg font-semibold text-[#14211B]'
              }
            >
              个性化联合干预建议与临床随访路径（共 {assessment.interventions.length} 项）
            </h3>
          </div>
          <span className="text-[11px] sm:text-xs text-[#5B6A62]">按临床紧迫度排序 · 结合运动安全门控生成</span>
        </div>

        <div className={compactMobile ? 'space-y-3' : 'space-y-4'}>
          {assessment.interventions.map((item, idx) => {
            const pStyle = PRIORITY_STYLE[item.priority];
            return (
              <article
                key={item.id}
                className={`border space-y-2.5 min-w-0 overflow-hidden ${
                  compactMobile ? 'rounded-xl p-3.5' : 'rounded-lg p-4 sm:p-5 space-y-3'
                } ${pStyle.border} ${pStyle.bg}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className={`font-semibold ${pStyle.text}`}>{pStyle.label}</span>
                    <span className="text-[#5B6A62]" aria-hidden="true">·</span>
                    <span className="text-[#5B6A62]">{CATEGORY_LABEL[item.category]}</span>
                  </div>
                  {item.targetDept && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-[#14211B]">
                      <Stethoscope className="w-3.5 h-3.5 text-[#0F6B4B] shrink-0" />
                      建议科室：{item.targetDept}（{item.targetTimeframe ?? '按期'}）
                    </span>
                  )}
                </div>

                <h4 className={compactMobile ? 'text-sm font-semibold text-[#14211B]' : 'text-base font-semibold text-[#14211B]'}>
                  {idx + 1}. {item.title}
                </h4>
                <p className={`text-[#4A5850] leading-relaxed break-words ${compactMobile ? 'text-xs' : 'text-sm'}`}>
                  {item.rationale}
                </p>

                <ul
                  className={`space-y-1.5 text-[#14211B] bg-white/90 border border-[#DDE5E0] rounded-md p-3 break-words ${
                    compactMobile ? 'text-xs' : 'text-sm p-3.5'
                  }`}
                >
                  {item.actionSteps.map((step, sIdx) => (
                    <li key={sIdx} className="flex items-start gap-2">
                      <span className="text-[#0F6B4B] font-semibold num-tabular shrink-0">{sIdx + 1}.</span>
                      <span className="leading-relaxed">{step}</span>
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
};
