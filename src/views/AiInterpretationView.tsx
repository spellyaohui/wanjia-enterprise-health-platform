import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  MessageSquareText,
  PhoneCall,
  Send,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  UserCheck,
} from 'lucide-react';
import type { HealthMember } from '../types/health';
import type { InterpretationRecord, UserAccountPublic } from '../types/enterprise';
import { interpretationApi } from '../services/api';
import { evaluateIndicatorStatus } from '../core/healthEngine';
import { EditorialSectionHeader } from '../components/ui/ClinicalPrimitives';

interface AiInterpretationViewProps {
  member: HealthMember;
  currentAccount: UserAccountPublic;
  onInterpretationCreated?: () => void;
}

const QUICK_QUESTIONS = [
  '我这次体检最需要优先处理的 2 项指标是什么？需要先吃药还是先调整生活方式？',
  '结合我的血压、血糖与岗位久坐/加班情况，未来 90 天应该怎么安排饮食和运动？',
  '哪些阳性发现需要去医院专科复查？大概什么时间节点复查最合适？',
];

export const AiInterpretationView: React.FC<AiInterpretationViewProps> = ({
  member,
  currentAccount,
  onInterpretationCreated,
}) => {
  const [records, setRecords] = useState<InterpretationRecord[]>([]);
  const [quota, setQuota] = useState({ year: 2026, used: 0, limit: 2, remaining: 2 });
  const [deepseekLive, setDeepseekLive] = useState(false);
  const [deepseekModel, setDeepseekModel] = useState('deepseek-chat');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [mode, setMode] = useState<InterpretationRecord['mode']>('ai_deepseek');
  const [focusQuestion, setFocusQuestion] = useState('');
  const [manualSummary, setManualSummary] = useState('');
  const [reviewingId, setReviewingId] = useState<string | null>(null);

  const isDoctor = currentAccount.role === 'institution_admin';

  const loadRecords = useCallback(async () => {
    try {
      setLoading(true);
      setErrorMsg('');
      const res = await interpretationApi.list(member.id);
      setRecords(res.records);
      setQuota(res.quota);
      setDeepseekLive(res.deepseekLiveConfigured);
      setDeepseekModel(res.deepseekModel);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '加载解读记录失败。');
    } finally {
      setLoading(false);
    }
  }, [member.id]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (quota.remaining <= 0) return;
    if (mode !== 'ai_deepseek' && !manualSummary.trim()) {
      setErrorMsg('请填写专家面对面或电话解读纪要后再保存。');
      return;
    }

    try {
      setSubmitting(true);
      setErrorMsg('');
      setSuccessMsg('');
      const res = await interpretationApi.generate({
        memberId: member.id,
        mode,
        focusQuestion: focusQuestion.trim() || undefined,
        manualSummary: mode !== 'ai_deepseek' ? manualSummary.trim() : undefined,
      });
      setRecords((prev) => [res.record, ...prev]);
      setQuota(res.quota);
      setFocusQuestion('');
      setManualSummary('');
      setSuccessMsg(
        `已完成 ${member.name} ${res.quota.year} 年度第 ${res.record.quotaIndex}/${res.record.quotaLimit} 次 1 对 1 报告解读，并同步回写个人电子健康档案。`
      );
      onInterpretationCreated?.();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '发起报告解读失败，请稍后重试。');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDoctorReview(recordId: string) {
    try {
      setReviewingId(recordId);
      const res = await interpretationApi.doctorReview(
        recordId,
        '经万佳医院主检医师临床复核，认同 DeepSeek AI 解读结论、90 天干预清单及专科复查建议。'
      );
      setRecords((prev) => prev.map((r) => (r.id === recordId ? res.record : r)));
      setSuccessMsg('已完成主检医师复核签章并留痕归档。');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '医师复核失败。');
    } finally {
      setReviewingId(null);
    }
  }

  const abnormalIndicators = member.indicators.filter((ind) => {
    const { status: st } = evaluateIndicatorStatus(
      ind.code,
      ind.value,
      ind.ref,
      ind.needsReview
    );
    return st === 'critical' || st === 'abnormal' || st === 'attention';
  });

  return (
    <div className="space-y-6">
      {/* Top Executive Header & Quota Card */}
      <section className="bg-white border border-[#DDE5E0] rounded-lg p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="flex-1 min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1 font-semibold text-[#0F6B4B] bg-[#EAF6F0] border border-[#B8E5D0] px-2.5 py-0.5 rounded">
                <Sparkles className="w-3.5 h-3.5" />
                <span>DeepSeek 大模型 × 万佳医师复核</span>
              </span>
              <span className="text-[#5B6A62]">
                {deepseekLive
                  ? `实时推理已接通 (${deepseekModel})`
                  : `服务端安全代理就绪 (${deepseekModel} · 临床结构化模式)`}
              </span>
            </div>
            <h1 className="font-editorial text-2xl font-semibold text-[#14211B]">
              {member.name} · 专家 1 对 1 体检报告深度解读
            </h1>
            <p className="text-sm text-[#4A5850] leading-relaxed">
              按甲方方案标准提供每人每年 <strong>2 次</strong> 1 对 1 报告解读（支持 DeepSeek AI 秒级深度解析、面对面/电话专家答疑与主检医师二次复核），结果自动回写电子健康档案。
            </p>
          </div>

          <div className="bg-[#F6F9F7] border border-[#DDE5E0] rounded-lg px-4 py-3 min-w-[220px] shrink-0 space-y-1">
            <div className="text-xs text-[#5B6A62]">{quota.year} 年度免费 1 对 1 解读额度</div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold text-[#0F6B4B] num-tabular">
                {quota.used} / {quota.limit} 次
              </span>
              <span className="text-xs font-medium text-[#33433A]">
                {quota.remaining > 0 ? `剩余 ${quota.remaining} 次` : '本年额度已用完'}
              </span>
            </div>
            <div className="h-1.5 bg-[#E2EAE6] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#0F6B4B]"
                style={{ width: `${Math.min(100, (quota.used / Math.max(1, quota.limit)) * 100)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Context strip showing what clinical data is fed into DeepSeek */}
        <div className="bg-[#FAFDFB] border border-[#E2EAE6] rounded-md px-4 py-3 text-xs text-[#4A5850] flex flex-wrap items-center gap-x-4 gap-y-1.5">
          <span className="font-semibold text-[#14211B]">本次自动带入解读上下文：</span>
          <span>
            {member.sex === 'M' ? '男' : '女'} · {member.age}岁 · 档案号 {member.archiveNo}
          </span>
          <span>
            异常/关注指标 <strong>{abnormalIndicators.length}</strong> 项
            {abnormalIndicators.length > 0
              ? `（${abnormalIndicators
                  .slice(0, 3)
                  .map((i) => `${i.name} ${i.value}${i.unit}`)
                  .join('、')}）`
              : ''}
          </span>
          <span>
            问卷与职业暴露：{member.questionnaireHistory?.length ? '已关联最新评估' : '待补录'}
          </span>
        </div>
      </section>

      {errorMsg && (
        <div
          role="alert"
          className="bg-[#FDF4F5] border border-[#E6B8BE] text-[#A11D2B] text-xs font-medium rounded-lg px-4 py-3"
        >
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div className="bg-[#EAF6F0] border border-[#B8E5D0] text-[#0F6B4B] text-xs font-medium rounded-lg px-4 py-3 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* New Interpretation Composer */}
      <form
        onSubmit={handleGenerate}
        className="bg-white border border-[#DDE5E0] rounded-lg p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EEF2EF] pb-3">
          <EditorialSectionHeader
            index="发起 1 对 1 报告解读"
            title="向 DeepSeek 健管专家提问或留存医师解读纪要"
            subtitle="服务端自动融合体检数值、阳性发现、职业暴露与生活方式量表，生成结构化个人解读与 90 天行动方案"
          />

          {isDoctor && (
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'ai_deepseek', label: 'DeepSeek AI 解读', icon: Sparkles },
                  { id: 'face_to_face', label: '面对面解读留痕', icon: Stethoscope },
                  { id: 'phone', label: '电话解读留痕', icon: PhoneCall },
                ] as const
              ).map((m) => {
                const Icon = m.icon;
                const active = mode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMode(m.id)}
                    className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#0F6B4B] text-white border-[#0F6B4B]'
                        : 'bg-white text-[#33433A] border-[#C5D0CA] hover:bg-[#F6F9F7]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Quick Question Suggestions */}
        <div className="space-y-2">
          <div className="text-xs font-medium text-[#5B6A62]">快捷咨询问题（点击一键填入）：</div>
          <div className="flex flex-wrap gap-2">
            {QUICK_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setFocusQuestion(q)}
                className="text-left text-xs px-3 py-1.5 rounded-md bg-[#F6F9F7] border border-[#DDE5E0] text-[#33433A] hover:border-[#0F6B4B] hover:text-[#0F6B4B] transition-colors cursor-pointer"
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="ai-focus-question" className="block text-xs font-medium text-[#33433A]">
            您本次最想重点咨询的健康或报告问题（选填）
          </label>
          <textarea
            id="ai-focus-question"
            rows={2}
            value={focusQuestion}
            onChange={(e) => setFocusQuestion(e.target.value)}
            placeholder="例如：我的空腹血糖 6.8 和中度脂肪肝需要马上去内分泌科开药吗？平时加班久坐怎么调理？"
            className="w-full px-3.5 py-2.5 text-sm border border-[#C5D0CA] rounded-md bg-white text-[#14211B] focus:outline-none focus:border-[#0F6B4B]"
          />
        </div>

        {mode !== 'ai_deepseek' && isDoctor && (
          <div className="space-y-1.5">
            <label htmlFor="manual-doc-summary" className="block text-xs font-medium text-[#33433A]">
              专家面对面 / 电话解读核心纪要（必填）
            </label>
            <textarea
              id="manual-doc-summary"
              rows={3}
              value={manualSummary}
              onChange={(e) => setManualSummary(e.target.value)}
              placeholder="记录本次一对一面对面或电话沟通的指标分析结论、用药核对及复查指导…"
              className="w-full px-3.5 py-2.5 text-sm border border-[#C5D0CA] rounded-md bg-white text-[#14211B] focus:outline-none focus:border-[#0F6B4B]"
            />
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="text-xs text-[#5B6A62] flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#0F6B4B] shrink-0" />
            <span>
              隐私保护：解读内容仅本人与万佳医院医生工作站可见，绝不向企业管理端暴露个人疾病明细。
            </span>
          </div>
          <button
            type="submit"
            disabled={submitting || quota.remaining <= 0}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-md bg-[#0F6B4B] text-white hover:bg-[#0B533A] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Send className="w-4 h-4" />
            <span>
              {submitting
                ? 'DeepSeek 正在深度解析体检报告…'
                : quota.remaining <= 0
                  ? '本年度 2/2 次免费额度已用完'
                  : mode === 'ai_deepseek'
                    ? `发起 DeepSeek 1对1 解读（第 ${quota.used + 1}/${quota.limit} 次）`
                    : `保存专家解读纪要（第 ${quota.used + 1}/${quota.limit} 次）`}
            </span>
          </button>
        </div>
      </form>

      {/* Saved Interpretation Records */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-editorial text-lg font-semibold text-[#14211B] flex items-center gap-2">
            <MessageSquareText className="w-5 h-5 text-[#0F6B4B]" />
            <span>历史 1 对 1 报告解读档案（{records.length} 份）</span>
          </h2>
        </div>

        {loading ? (
          <div className="bg-white border border-[#DDE5E0] rounded-lg p-8 text-center text-sm text-[#5B6A62]">
            正在加载 1 对 1 报告解读档案…
          </div>
        ) : records.length === 0 ? (
          <div className="bg-white border border-[#DDE5E0] rounded-lg p-8 text-center text-sm text-[#5B6A62]">
            {member.name} 本年度尚未发起过 1 对 1 报告解读，上方可直接使用年度免费 2 次额度发起 DeepSeek AI 专家解读。
          </div>
        ) : (
          <div className="space-y-4">
            {records.map((rec) => (
              <article
                key={rec.id}
                className="bg-white border border-[#DDE5E0] rounded-lg overflow-hidden"
              >
                <header className="bg-[#F6F9F7] border-b border-[#DDE5E0] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold px-2 py-0.5 rounded bg-[#0F6B4B] text-white num-tabular">
                      {rec.year} 年度 · 第 {rec.quotaIndex}/{rec.quotaLimit} 次
                    </span>
                    <span className="text-xs font-semibold text-[#14211B]">{rec.engineLabel}</span>
                    <span className="text-xs text-[#5B6A62] num-tabular">· {rec.createdAt}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    {rec.doctorReviewedAt ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#0F6B4B] bg-[#EAF6F0] border border-[#B8E5D0] px-2.5 py-1 rounded">
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>已由 {rec.doctorReviewedBy} 复核签章</span>
                      </span>
                    ) : isDoctor ? (
                      <button
                        type="button"
                        disabled={reviewingId === rec.id}
                        onClick={() => handleDoctorReview(rec.id)}
                        className="inline-flex items-center gap-1 px-3 py-1 text-xs font-medium rounded border border-[#0F6B4B] text-[#0F6B4B] hover:bg-[#EAF6F0] disabled:opacity-50 cursor-pointer"
                      >
                        <ClipboardCheck className="w-3.5 h-3.5" />
                        <span>{reviewingId === rec.id ? '复核中…' : '主检医师复核签章'}</span>
                      </button>
                    ) : (
                      <span className="text-xs text-[#8A5A00] bg-[#FFF9EB] border border-[#F0D9A0] px-2.5 py-0.5 rounded">
                        AI 解读已归档 · 待医师例行复核
                      </span>
                    )}
                  </div>
                </header>

                <div className="p-5 space-y-4">
                  {rec.focusQuestion && (
                    <div className="bg-[#EDF4FA] border border-[#C4D8EC] rounded-md px-3.5 py-2.5 text-xs text-[#244F7A]">
                      <strong>受检者重点提问：</strong>
                      {rec.focusQuestion}
                    </div>
                  )}

                  <div className="bg-[#FAFDFB] border-l-4 border-[#0F6B4B] rounded-r-md px-4 py-3 text-sm text-[#14211B] leading-relaxed">
                    <div className="text-xs font-semibold text-[#0F6B4B] mb-1">总体解读结论</div>
                    {rec.executiveSummary}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                    {rec.sections.map((sec) => (
                      <div
                        key={sec.title}
                        className="bg-white border border-[#E2EAE6] rounded-lg p-4 space-y-2"
                      >
                        <h3 className="text-xs font-bold text-[#0F6B4B] border-b border-[#EEF2EF] pb-1.5">
                          {sec.title}
                        </h3>
                        <ul className="space-y-1.5 text-xs text-[#33433A] leading-relaxed list-disc pl-4">
                          {sec.points.map((pt, idx) => (
                            <li key={idx}>{pt}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>

                  <div className="bg-[#FEF7F3] border border-[#F0D4C8] rounded-md px-4 py-2.5 text-xs text-[#7A3516] leading-relaxed">
                    <strong>复查与随访提醒：</strong>
                    {rec.followUpAdvice}
                  </div>

                  {rec.doctorReviewNote && (
                    <div className="text-xs text-[#4A5850] pt-2 border-t border-[#EEF2EF] flex flex-wrap items-center justify-between gap-2">
                      <span>
                        <strong className="text-[#0F6B4B]">医师复核意见：</strong>
                        {rec.doctorReviewNote}
                      </span>
                      <span className="text-[#5B6A62] num-tabular">
                        {rec.doctorReviewedBy} · {rec.doctorReviewedAt}
                      </span>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
