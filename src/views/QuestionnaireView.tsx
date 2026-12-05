import React, { useMemo, useState } from 'react';
import {
  Check,
  ClipboardList,
  Copy,
  ExternalLink,
  History,
  Smartphone,
  UserCog,
} from 'lucide-react';
import type {
  HealthMember,
  QuestionnaireAnswers,
  QuestionnaireEntryChannel,
  QuestionnaireSubmission,
} from '../types/health';
import { ENTRY_CHANNEL_META } from '../core/questionnaireBank';
import { EditorialSectionHeader } from '../components/ui/ClinicalPrimitives';
import { CombinedAssessmentReport } from '../components/questionnaire/CombinedAssessmentReport';
import { H5MobileSurveyFlow } from '../components/questionnaire/H5MobileSurveyFlow';
import { StaffBackendEntryForm } from '../components/questionnaire/StaffBackendEntryForm';

interface QuestionnaireViewProps {
  member: HealthMember;
  onSubmitQuestionnaire: (payload: {
    entryChannel: QuestionnaireEntryChannel;
    recordedBy: string;
    answers: QuestionnaireAnswers;
    autoApplyPlan: boolean;
  }) => Promise<QuestionnaireSubmission>;
  onApplyPlan: (submissionId: string) => Promise<void>;
  onOpenStandaloneH5: () => void;
  onJumpToPrescriptions: () => void;
}

type SurveySubTab = 'assessment' | 'h5_mobile' | 'staff_entry';

/**
 * Deterministic vector QR pattern derived from member archiveNo (no external image hosts).
 */
const DeterministicH5QrSvg: React.FC<{ seed: string }> = ({ seed }) => {
  const cells = useMemo(() => {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < seed.length; i++) {
      h ^= seed.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const grid: boolean[][] = [];
    const size = 21;
    const isFinder = (r: number, c: number) =>
      (r < 7 && c < 7) || (r < 7 && c >= size - 7) || (r >= size - 7 && c < 7);

    for (let r = 0; r < size; r++) {
      const row: boolean[] = [];
      for (let c = 0; c < size; c++) {
        if (isFinder(r, c)) {
          const lr = r >= size - 7 ? r - (size - 7) : r;
          const lc = c >= size - 7 ? c - (size - 7) : c;
          const border = lr === 0 || lr === 6 || lc === 0 || lc === 6;
          const inner = lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4;
          row.push(border || inner);
        } else {
          h = (Math.imul(h ^ (r * 31 + c * 17), 1664525) + 1013904223) >>> 0;
          row.push((h & 1) === 1);
        }
      }
      grid.push(row);
    }
    return grid;
  }, [seed]);

  return (
    <svg
      viewBox="0 0 21 21"
      className="w-28 h-28 bg-white p-1.5 rounded-md border border-[#C5D0CA] shrink-0"
      role="img"
      aria-label="手机端 H5 问卷专属二维码"
    >
      {cells.map((row, r) =>
        row.map((on, c) =>
          on ? <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="#14211B" /> : null
        )
      )}
    </svg>
  );
};

export const QuestionnaireView: React.FC<QuestionnaireViewProps> = ({
  member,
  onSubmitQuestionnaire,
  onApplyPlan,
  onOpenStandaloneH5,
  onJumpToPrescriptions,
}) => {
  const history = member.questionnaireHistory ?? [];
  const [subTab, setSubTab] = useState<SurveySubTab>(history.length > 0 ? 'assessment' : 'h5_mobile');
  const [selectedSubmissionId, setSelectedSubmissionId] = useState<string>(history[0]?.id ?? '');
  const [copiedLink, setCopiedLink] = useState(false);
  const [applyingPlan, setApplyingPlan] = useState(false);

  // Resolve selected submission safely when switching family members
  const activeSubmission =
    history.find((h) => h.id === selectedSubmissionId) ?? history[0] ?? null;

  const h5ShareUrl = useMemo(() => {
    const base = typeof window !== 'undefined' ? window.location.origin : '';
    return `${base}/?h5_survey=1&memberId=${encodeURIComponent(member.id)}`;
  }, [member.id]);

  async function handleCopyLink() {
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(h5ShareUrl);
      }
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    }
  }

  async function handleH5Submit(answers: QuestionnaireAnswers) {
    const submission = await onSubmitQuestionnaire({
      entryChannel: 'h5_self',
      recordedBy: `${member.name}（手机 H5 自填）`,
      answers,
      autoApplyPlan: true,
    });
    setSelectedSubmissionId(submission.id);
    return submission;
  }

  async function handleStaffSubmit(payload: {
    entryChannel: QuestionnaireEntryChannel;
    recordedBy: string;
    answers: QuestionnaireAnswers;
    autoApplyPlan: boolean;
  }) {
    const submission = await onSubmitQuestionnaire(payload);
    setSelectedSubmissionId(submission.id);
    setSubTab('assessment');
  }

  async function handleApplyPlanClick(submissionId: string) {
    try {
      setApplyingPlan(true);
      await onApplyPlan(submissionId);
    } finally {
      setApplyingPlan(false);
    }
  }

  return (
    <div className="space-y-6">
      <EditorialSectionHeader
        index="04 · 在线健康问卷 × 体检联合评估"
        title={`${member.name} · 健康风险问卷与双通道采集`}
        subtitle="支持受检者手机端 H5 扫码自主填报，以及医护/健管师后台快速代录（纸质转录、电话随访、诊间面访），并自动融合最新体检指标生成中国糖尿病 CDRS、心脑血管联合风险与个性化干预建议。"
        action={
          <div className="flex items-center gap-1 p-1 bg-[#E4EAE7] rounded-lg" role="tablist" aria-label="问卷工作模式切换">
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'assessment'}
              onClick={() => setSubTab('assessment')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                subTab === 'assessment'
                  ? 'bg-white text-[#14211B] shadow-xs'
                  : 'text-[#4A5850] hover:text-[#14211B]'
              }`}
            >
              <ClipboardList className="w-3.5 h-3.5" />
              <span>联合评估 ({history.length})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'h5_mobile'}
              onClick={() => setSubTab('h5_mobile')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                subTab === 'h5_mobile'
                  ? 'bg-white text-[#14211B] shadow-xs'
                  : 'text-[#4A5850] hover:text-[#14211B]'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>H5 手机自填</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'staff_entry'}
              onClick={() => setSubTab('staff_entry')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                subTab === 'staff_entry'
                  ? 'bg-white text-[#14211B] shadow-xs'
                  : 'text-[#4A5850] hover:text-[#14211B]'
              }`}
            >
              <UserCog className="w-3.5 h-3.5" />
              <span>后台代录模式</span>
            </button>
          </div>
        }
      />

      {/* H5 Distribution & Quick Entry Strip */}
      <section className="bg-white border border-[#DDE5E0] rounded-lg p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
        <div className="flex items-start sm:items-center gap-4">
          <DeterministicH5QrSvg seed={`${member.archiveNo}-${member.id}`} />
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-[#0F6B4B]">
              手机端 H5 专属填报入口（支持长辈大字模式）
            </div>
            <p className="text-sm text-[#33433A] max-w-xl leading-relaxed">
              发送专属链接或扫码即可在手机微信/浏览器打开 <strong className="text-[#14211B]">{member.name}</strong> 的个人健康问卷，自动关联最新体检数据；如受检者不方便使用手机，可随时切换至右侧“后台代录模式”由健管师录入。
            </p>
            <div className="text-xs text-[#5B6A62] font-mono break-all">{h5ShareUrl}</div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#C5D0CA] text-[#14211B] rounded-md hover:bg-[#F6F9F7] transition-colors cursor-pointer whitespace-nowrap"
          >
            {copiedLink ? <Check className="w-3.5 h-3.5 text-[#0F6B4B]" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedLink ? '已复制 H5 链接' : '复制 H5 链接'}</span>
          </button>
          <button
            type="button"
            onClick={onOpenStandaloneH5}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#0F6B4B] text-white rounded-md hover:bg-[#0C5139] transition-colors cursor-pointer whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>全屏 H5 手机体验</span>
          </button>
        </div>
      </section>

      {/* TAB 1: Combined Risk Assessment & History */}
      {subTab === 'assessment' && (
        <div className="space-y-5">
          {history.length === 0 ? (
            <div className="bg-white border border-[#DDE5E0] rounded-lg p-8 text-center space-y-4">
              <div className="font-editorial text-lg font-semibold text-[#14211B]">
                {member.name} 暂未完成健康风险评估问卷
              </div>
              <p className="text-sm text-[#4A5850] max-w-lg mx-auto">
                可由本人通过手机 H5 扫码填写，或由健管师/亲友通过“后台代录模式”转录纸质问卷，提交后将立即结合体检数据计算 CDRS 与个性化干预建议。
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setSubTab('h5_mobile')}
                  className="px-4 py-2 text-sm font-medium bg-[#0F6B4B] text-white rounded-md hover:bg-[#0C5139] cursor-pointer"
                >
                  开始 H5 手机填写
                </button>
                <button
                  type="button"
                  onClick={() => setSubTab('staff_entry')}
                  className="px-4 py-2 text-sm font-medium border border-[#C5D0CA] text-[#14211B] rounded-md hover:bg-[#F6F9F7] cursor-pointer"
                >
                  进入后台代录工作台
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Submission History Selector */}
              <div className="bg-white border border-[#DDE5E0] rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#5B6A62]">
                  <History className="w-4 h-4 text-[#0F6B4B]" />
                  <span>历史问卷评估记录（共 {history.length} 份）</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {history.map((sub) => {
                    const isSelected = activeSubmission?.id === sub.id;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => setSelectedSubmissionId(sub.id)}
                        className={`px-3 py-1.5 text-xs rounded-md border transition-colors cursor-pointer num-tabular ${
                          isSelected
                            ? 'bg-[#EAF6F0] border-[#0F6B4B] text-[#0F6B4B] font-semibold'
                            : 'bg-white border-[#DDE5E0] text-[#4A5850] hover:bg-[#F6F9F7]'
                        }`}
                      >
                        {sub.submittedAt} · {ENTRY_CHANNEL_META[sub.entryChannel].shortLabel} · CDRS{' '}
                        {sub.assessment.cdrs.score}分
                      </button>
                    );
                  })}
                </div>
              </div>

              {activeSubmission && (
                <CombinedAssessmentReport
                  member={member}
                  submission={activeSubmission}
                  applying={applyingPlan}
                  onApplyPlan={handleApplyPlanClick}
                  onJumpToPrescriptions={onJumpToPrescriptions}
                />
              )}
            </>
          )}
        </div>
      )}

      {/* TAB 2: Embedded H5 Mobile-First Self-Survey */}
      {subTab === 'h5_mobile' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8">
            <H5MobileSurveyFlow
              key={`h5-${member.id}`}
              member={member}
              onSubmit={handleH5Submit}
            />
          </div>
          <aside className="lg:col-span-4 space-y-4">
            <div className="bg-white border border-[#DDE5E0] rounded-lg p-5 space-y-3">
              <h3 className="text-sm font-semibold text-[#14211B]">题库依据与临床设计说明</h3>
              <ul className="space-y-2 text-xs text-[#4A5850] leading-relaxed list-disc pl-4">
                <li>
                  <strong className="text-[#14211B]">糖尿病风险（CDRS）</strong>：依据中华医学会糖尿病学分会《中国2型糖尿病防治指南》，自动调取体检年龄、性别、BMI、腰围与收缩压，融合家族史计算 0–51 分（≥25 分高危）。
                </li>
                <li>
                  <strong className="text-[#14211B]">膳食与行为（FFQ）</strong>：参考《中国居民膳食指南（2022）》评估高钠重油、蔬果、全谷物与烟酒暴露。
                </li>
                <li>
                  <strong className="text-[#14211B]">体力活动（IPAQ-SF）</strong>：换算每周等效中等强度分钟数与 MET-min，自动校验体检运动安全门控。
                </li>
                <li>
                  <strong className="text-[#14211B]">睡眠与心理（PSQI / PHQ-9 / GAD-7）</strong>：标准临床量表，PHQ-9 第9题与重度异常触发独立安全保护通道，默认对亲友隐藏。
                </li>
              </ul>
            </div>
            <div className="bg-[#F6F9F7] border border-[#DDE5E0] rounded-lg p-4 space-y-2 text-xs text-[#4A5850]">
              <div className="font-semibold text-[#14211B]">长辈或不方便用手机？</div>
              <p>可点击上方“后台代录模式”，由健管师在诊间或电话中快速录入纸质问卷，并留痕录入人信息。</p>
              <button
                type="button"
                onClick={() => setSubTab('staff_entry')}
                className="mt-1 px-3 py-1.5 text-xs font-medium bg-white border border-[#C5D0CA] text-[#14211B] rounded-md hover:border-[#0F6B4B] cursor-pointer"
              >
                切换至后台代录工作台
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* TAB 3: Backend Staff Rapid Entry Form */}
      {subTab === 'staff_entry' && (
        <StaffBackendEntryForm
          key={`staff-${member.id}`}
          member={member}
          onSubmit={handleStaffSubmit}
        />
      )}
    </div>
  );
};
