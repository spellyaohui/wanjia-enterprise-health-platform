import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardEdit,
  FileCheck2,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import type {
  HealthMember,
  QuestionnaireAnswers,
  QuestionnaireEntryChannel,
} from '../../types/health';
import {
  CHRONIC_DISEASE_OPTIONS,
  DIET_OPTIONS,
  GAD7_QUESTIONS,
  MEDICATION_ADHERENCE_OPTIONS,
  MENTAL_FREQ_OPTIONS,
  OCCUPATIONAL_EXPOSURE_OPTIONS,
  PHQ9_QUESTIONS,
  PROTECTIVE_GEAR_OPTIONS,
  SLEEP_OPTIONS,
  WORK_HOURS_OPTIONS,
  createDefaultAnswers,
  createHealthyPresetAnswers,
  createHighRiskPresetAnswers,
} from '../../core/questionnaireBank';
import { evaluateCombinedAssessment } from '../../core/questionnaireEngine';
import { RiskStratumBar } from '../charts/ClinicalCharts';

interface StaffBackendEntryFormProps {
  member: HealthMember;
  onSubmit: (payload: {
    entryChannel: QuestionnaireEntryChannel;
    recordedBy: string;
    answers: QuestionnaireAnswers;
    autoApplyPlan: boolean;
  }) => Promise<void>;
}

const STAFF_CHANNELS: { value: QuestionnaireEntryChannel; label: string }[] = [
  { value: 'staff_paper', label: '纸质问卷转录' },
  { value: 'staff_phone', label: '电话随访问询代录' },
  { value: 'staff_clinic', label: '诊间 / 体检现场面访录入' },
];

export const StaffBackendEntryForm: React.FC<StaffBackendEntryFormProps> = ({
  member,
  onSubmit,
}) => {
  const [entryChannel, setEntryChannel] = useState<QuestionnaireEntryChannel>('staff_paper');
  const [recordedBy, setRecordedBy] = useState('李雪 健管师');
  const [autoApplyPlan, setAutoApplyPlan] = useState(true);
  const [answers, setAnswers] = useState<QuestionnaireAnswers>(() => {
    const latest = member.questionnaireHistory?.[0]?.answers;
    return latest
      ? { ...latest, phq9: [...latest.phq9], gad7: [...latest.gad7] }
      : createDefaultAnswers();
  });
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Live deterministic combined preview (Exam x Current Form Answers)
  const livePreview = useMemo(
    () => evaluateCombinedAssessment(member, answers, '实时预览'),
    [member, answers]
  );

  function toggleDisease(val: string) {
    setAnswers((prev) => {
      if (val === 'none') return { ...prev, chronicDiseases: ['none'] };
      const cleaned = prev.chronicDiseases.filter((d) => d !== 'none');
      const next = cleaned.includes(val) ? cleaned.filter((d) => d !== val) : [...cleaned, val];
      return { ...prev, chronicDiseases: next.length > 0 ? next : ['none'] };
    });
  }

  function setPhq9Item(index: number, value: number) {
    setAnswers((prev) => {
      const next = [...prev.phq9];
      next[index] = value;
      return { ...prev, phq9: next };
    });
  }

  function setGad7Item(index: number, value: number) {
    setAnswers((prev) => {
      const next = [...prev.gad7];
      next[index] = value;
      return { ...prev, gad7: next };
    });
  }

  function toggleExposure(val: string) {
    setAnswers((prev) => {
      const cur = prev.occupationalExposure ?? {
        exposures: ['none'],
        workHoursPerDay: '8_to_10' as const,
        protectiveGearUse: 'sometimes' as const,
      };
      if (val === 'none') {
        return { ...prev, occupationalExposure: { ...cur, exposures: ['none'] } };
      }
      const cleaned = cur.exposures.filter((e) => e !== 'none');
      const next = cleaned.includes(val) ? cleaned.filter((e) => e !== val) : [...cleaned, val];
      return {
        ...prev,
        occupationalExposure: { ...cur, exposures: next.length > 0 ? next : ['none'] },
      };
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!recordedBy.trim()) {
      setErrorMsg('请填写录入医护或健康管理师姓名，确保医疗档案留痕规范。');
      return;
    }
    try {
      setSubmitting(true);
      setErrorMsg('');
      await onSubmit({
        entryChannel,
        recordedBy: recordedBy.trim(),
        answers,
        autoApplyPlan,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '后台代录保存失败，请检查网络或表单内容。');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left 8 Columns: Structured Staff Rapid Transcription Sheet */}
      <div className="lg:col-span-8 space-y-5">
        {/* Staff Metadata & Quick Preset Bar */}
        <section className="bg-white border border-[#DDE5E0] rounded-lg p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EEF2EF] pb-3">
            <div className="flex items-center gap-2">
              <ClipboardEdit className="w-4 h-4 text-[#0F6B4B]" />
              <h3 className="font-editorial text-lg font-semibold text-[#14211B]">
                后台代录工作台 · 为 {member.name}（{member.age}岁）录入健康问卷
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setAnswers(createHighRiskPresetAnswers())}
                className="px-2.5 py-1.5 text-xs font-medium border border-[#F0D4C8] bg-[#FEF7F3] text-[#A93A14] rounded-md hover:bg-[#FCECE4] cursor-pointer whitespace-nowrap"
              >
                填入高危代谢样板
              </button>
              <button
                type="button"
                onClick={() => setAnswers(createHealthyPresetAnswers())}
                className="px-2.5 py-1.5 text-xs font-medium border border-[#B8E5D0] bg-[#EAF6F0] text-[#0F6B4B] rounded-md hover:bg-[#DCF0E6] cursor-pointer whitespace-nowrap"
              >
                填入健康达标样板
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="staff-channel" className="block text-xs font-medium text-[#4A5850]">
                代录渠道（用于长辈/不便使用手机场景留痕）
              </label>
              <select
                id="staff-channel"
                value={entryChannel}
                onChange={(e) => setEntryChannel(e.target.value as QuestionnaireEntryChannel)}
                className="w-full px-3 py-2 text-sm border border-[#C5D0CA] rounded-md bg-white text-[#14211B] focus:outline-none focus:border-[#0F6B4B]"
              >
                {STAFF_CHANNELS.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="staff-recorder" className="block text-xs font-medium text-[#4A5850]">
                录入医护 / 健管师姓名（必填）
              </label>
              <div className="relative">
                <UserCheck className="w-4 h-4 text-[#5B6A62] absolute left-3 top-2.5" />
                <input
                  id="staff-recorder"
                  type="text"
                  value={recordedBy}
                  onChange={(e) => setRecordedBy(e.target.value)}
                  placeholder="例如：李雪 健管师 / 王医生"
                  className="w-full pl-9 pr-3 py-2 text-sm border border-[#C5D0CA] rounded-md bg-white text-[#14211B] focus:outline-none focus:border-[#0F6B4B]"
                />
              </div>
            </div>
          </div>

          {errorMsg && (
            <div role="alert" className="bg-[#FDF4F5] border border-[#E6B8BE] text-[#A11D2B] text-xs rounded-md p-3">
              {errorMsg}
            </div>
          )}
        </section>

        {/* Block 1: Medical History & Family History */}
        <section className="bg-white border border-[#DDE5E0] rounded-lg p-5 space-y-4">
          <h4 className="text-sm font-semibold text-[#14211B] border-b border-[#EEF2EF] pb-2">
            01. 既往史、家族史与用药依从性（用于 CDRS 与慢病分层）
          </h4>

          <div className="space-y-2">
            <div className="text-xs font-medium text-[#5B6A62]">既往确诊慢病（可多选）</div>
            <div className="flex flex-wrap gap-2">
              {CHRONIC_DISEASE_OPTIONS.map((opt) => {
                const active = answers.chronicDiseases.includes(opt.value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => toggleDisease(opt.value)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#0F6B4B] text-white border-[#0F6B4B]'
                        : 'bg-white text-[#33433A] border-[#C5D0CA] hover:bg-[#F6F9F7]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            {[
              { key: 'familyHistoryDiabetes' as const, label: '糖尿病家族史（+6分）' },
              { key: 'familyHistoryHypertension' as const, label: '高血压家族史' },
              { key: 'familyHistoryCvd' as const, label: '心脑血管病家族史' },
            ].map((item) => (
              <label
                key={item.key}
                className={`flex items-center gap-2.5 p-3 rounded-md border cursor-pointer text-xs font-medium transition-colors ${
                  answers[item.key]
                    ? 'bg-[#EAF6F0] border-[#0F6B4B] text-[#0F6B4B]'
                    : 'bg-[#F6F9F7] border-[#DDE5E0] text-[#33433A]'
                }`}
              >
                <input
                  type="checkbox"
                  checked={answers[item.key]}
                  onChange={(e) => setAnswers((p) => ({ ...p, [item.key]: e.target.checked }))}
                  className="accent-[#0F6B4B] w-4 h-4"
                />
                <span>{item.label}</span>
              </label>
            ))}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="staff-med-adherence" className="block text-xs font-medium text-[#5B6A62]">
              长期慢病用药依从性
            </label>
            <select
              id="staff-med-adherence"
              value={answers.medicationAdherence}
              onChange={(e) =>
                setAnswers((p) => ({
                  ...p,
                  medicationAdherence: e.target.value as QuestionnaireAnswers['medicationAdherence'],
                }))
              }
              className="w-full px-3 py-2 text-sm border border-[#C5D0CA] rounded-md bg-white text-[#14211B] focus:outline-none focus:border-[#0F6B4B]"
            >
              {MEDICATION_ADHERENCE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label} — {opt.hint}
                </option>
              ))}
            </select>
          </div>
        </section>

        {/* Block 2: Diet, Smoking & Alcohol */}
        <section className="bg-white border border-[#DDE5E0] rounded-lg p-5 space-y-4">
          <h4 className="text-sm font-semibold text-[#14211B] border-b border-[#EEF2EF] pb-2">
            02. 膳食营养与烟酒行为（FFQ 简化项）
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {(
              [
                { id: 'salt', key: 'saltOilPreference', label: '食盐与油腻口味', opts: DIET_OPTIONS.saltOilPreference },
                { id: 'veg', key: 'dailyVegFruit', label: '新鲜蔬果摄入', opts: DIET_OPTIONS.dailyVegFruit },
                { id: 'grain', key: 'wholeGrainRatio', label: '全谷物杂豆占比', opts: DIET_OPTIONS.wholeGrainRatio },
                { id: 'sugar', key: 'sugaryFriedFreq', label: '含糖饮料 / 油炸夜宵', opts: DIET_OPTIONS.sugaryFriedFreq },
                { id: 'smoke', key: 'smokingStatus', label: '吸烟状况', opts: DIET_OPTIONS.smokingStatus },
                { id: 'alcohol', key: 'alcoholFreq', label: '饮酒频率', opts: DIET_OPTIONS.alcoholFreq },
              ] as const
            ).map((field) => (
              <div key={field.id} className="space-y-1.5">
                <label htmlFor={`staff-${field.id}`} className="block text-xs font-medium text-[#5B6A62]">
                  {field.label}
                </label>
                <select
                  id={`staff-${field.id}`}
                  value={answers[field.key]}
                  onChange={(e) => setAnswers((p) => ({ ...p, [field.key]: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-[#C5D0CA] rounded-md bg-white text-[#14211B] focus:outline-none focus:border-[#0F6B4B]"
                >
                  {field.opts.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </section>

        {/* Block 3: IPAQ Activity & PSQI Sleep */}
        <section className="bg-white border border-[#DDE5E0] rounded-lg p-5 space-y-4">
          <h4 className="text-sm font-semibold text-[#14211B] border-b border-[#EEF2EF] pb-2">
            03. 体力活动（IPAQ-SF）与睡眠质量（PSQI 核心）
          </h4>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="space-y-1">
              <label htmlFor="staff-mod-days" className="block text-xs font-medium text-[#5B6A62]">
                中等运动天数/周
              </label>
              <input
                id="staff-mod-days"
                type="number"
                min={0}
                max={7}
                value={answers.moderateExerciseDays}
                onChange={(e) =>
                  setAnswers((p) => ({ ...p, moderateExerciseDays: Number(e.target.value) }))
                }
                className="w-full px-3 py-2 text-sm num-tabular border border-[#C5D0CA] rounded-md"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="staff-mins" className="block text-xs font-medium text-[#5B6A62]">
                每次时长(分钟)
              </label>
              <input
                id="staff-mins"
                type="number"
                min={0}
                max={180}
                step={5}
                value={answers.exerciseMinutesPerSession}
                onChange={(e) =>
                  setAnswers((p) => ({ ...p, exerciseMinutesPerSession: Number(e.target.value) }))
                }
                className="w-full px-3 py-2 text-sm num-tabular border border-[#C5D0CA] rounded-md"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="staff-vig-days" className="block text-xs font-medium text-[#5B6A62]">
                高强度天数/周
              </label>
              <input
                id="staff-vig-days"
                type="number"
                min={0}
                max={7}
                value={answers.vigorousExerciseDays}
                onChange={(e) =>
                  setAnswers((p) => ({ ...p, vigorousExerciseDays: Number(e.target.value) }))
                }
                className="w-full px-3 py-2 text-sm num-tabular border border-[#C5D0CA] rounded-md"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="staff-sed" className="block text-xs font-medium text-[#5B6A62]">
                日均静坐(小时)
              </label>
              <input
                id="staff-sed"
                type="number"
                min={1}
                max={18}
                value={answers.sedentaryHoursPerDay}
                onChange={(e) =>
                  setAnswers((p) => ({ ...p, sedentaryHoursPerDay: Number(e.target.value) }))
                }
                className="w-full px-3 py-2 text-sm num-tabular border border-[#C5D0CA] rounded-md"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
            <div className="space-y-1">
              <label htmlFor="staff-sleep-hrs" className="block text-xs font-medium text-[#5B6A62]">
                每晚平均睡眠
              </label>
              <select
                id="staff-sleep-hrs"
                value={answers.sleepHours}
                onChange={(e) =>
                  setAnswers((p) => ({
                    ...p,
                    sleepHours: e.target.value as QuestionnaireAnswers['sleepHours'],
                  }))
                }
                className="w-full px-2.5 py-2 text-xs border border-[#C5D0CA] rounded-md bg-white"
              >
                {SLEEP_OPTIONS.sleepHours.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            {(
              [
                { id: 'lat', key: 'sleepLatencyOver30', label: '入睡 >30 分钟' },
                { id: 'snore', key: 'nightWakeOrSnore', label: '夜醒 / 明显打鼾' },
                { id: 'fatigue', key: 'daytimeFatigue', label: '日间犯困乏力' },
              ] as const
            ).map((sq) => (
              <div key={sq.id} className="space-y-1">
                <label htmlFor={`staff-${sq.id}`} className="block text-xs font-medium text-[#5B6A62]">
                  {sq.label}
                </label>
                <select
                  id={`staff-${sq.id}`}
                  value={answers[sq.key]}
                  onChange={(e) =>
                    setAnswers((p) => ({
                      ...p,
                      [sq.key]: Number(e.target.value) as 0 | 1 | 2 | 3,
                    }))
                  }
                  className="w-full px-2.5 py-2 text-xs border border-[#C5D0CA] rounded-md bg-white"
                >
                  {SLEEP_OPTIONS.frequency4.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </section>

        {/* Block 4: Rapid PHQ-9 & GAD-7 Transcription Matrix */}
        <section className="bg-white border border-[#DDE5E0] rounded-lg p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EEF2EF] pb-2">
            <h4 className="text-sm font-semibold text-[#14211B]">
              04. 心理双量表快速转录（PHQ-9 & GAD-7 · 0=完全不会 / 1=几天 / 2=过半天数 / 3=几乎每天）
            </h4>
            <span className="text-xs text-[#5B6A62]">数据默认对亲友隐私隔离</span>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-[#0F6B4B]">PHQ-9 抑郁筛查（9 题）</div>
            <div className="divide-y divide-[#EEF2EF] border border-[#DDE5E0] rounded-md">
              {PHQ9_QUESTIONS.map((q) => (
                <div
                  key={q.index}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3 py-2 text-xs"
                >
                  <span className={q.isSafetyItem ? 'text-[#A11D2B] font-medium' : 'text-[#33433A]'}>
                    {q.index + 1}. {q.text}
                    {q.isSafetyItem ? '（安全红旗项）' : ''}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    {MENTAL_FREQ_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setPhq9Item(q.index, opt.value)}
                        aria-label={`PHQ9第${q.index + 1}题选${opt.short}`}
                        className={`w-9 h-7 rounded text-xs font-medium num-tabular transition-colors cursor-pointer ${
                          answers.phq9[q.index] === opt.value
                            ? 'bg-[#0F6B4B] text-white'
                            : 'bg-[#F6F9F7] text-[#4A5850] hover:bg-[#E4EAE7]'
                        }`}
                      >
                        {opt.value}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2 pt-2">
            <div className="text-xs font-semibold text-[#2F5A85]">GAD-7 焦虑筛查（7 题）</div>
            <div className="divide-y divide-[#EEF2EF] border border-[#DDE5E0] rounded-md">
              {GAD7_QUESTIONS.map((q) => (
                <div
                  key={q.index}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3 py-2 text-xs"
                >
                  <span className="text-[#33433A]">
                    {q.index + 1}. {q.text}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    {MENTAL_FREQ_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setGad7Item(q.index, opt.value)}
                        aria-label={`GAD7第${q.index + 1}题选${opt.short}`}
                        className={`w-9 h-7 rounded text-xs font-medium num-tabular transition-colors cursor-pointer ${
                          answers.gad7[q.index] === opt.value
                            ? 'bg-[#2F5A85] text-white'
                            : 'bg-[#F6F9F7] text-[#4A5850] hover:bg-[#E4EAE7]'
                        }`}
                      >
                        {opt.value}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-1.5 pt-2">
            <label htmlFor="staff-remarks" className="block text-xs font-medium text-[#5B6A62]">
              医护面访 / 纸质问卷补充备注
            </label>
            <textarea
              id="staff-remarks"
              rows={2}
              value={answers.remarks ?? ''}
              onChange={(e) => setAnswers((p) => ({ ...p, remarks: e.target.value }))}
              placeholder="记录纸质卷上的补充主诉、药物名称或特殊生活情况…"
              className="w-full px-3 py-2 text-sm border border-[#C5D0CA] rounded-md focus:outline-none focus:border-[#0F6B4B]"
            />
          </div>
        </section>

        {/* Block 6: Occupational Exposure */}
        <section className="bg-white border border-[#DDE5E0] rounded-lg p-5 space-y-4">
          <h4 className="text-sm font-semibold text-[#14211B] border-b border-[#EEF2EF] pb-2">
            06. 职业暴露与岗位负荷（企业健康管理核心维度 · GBZ 188）
          </h4>

          <div className="space-y-2">
            <div className="text-xs font-medium text-[#5B6A62]">岗位职业暴露因素（可多选）</div>
            <div className="flex flex-wrap gap-2">
              {OCCUPATIONAL_EXPOSURE_OPTIONS.map((opt) => {
                const active = (answers.occupationalExposure?.exposures ?? ['sedentary_screen']).includes(
                  opt.value
                );
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => toggleExposure(opt.value)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#0F6B4B] text-white border-[#0F6B4B]'
                        : 'bg-white text-[#33433A] border-[#C5D0CA] hover:bg-[#F6F9F7]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="staff-work-hours" className="block text-xs font-medium text-[#5B6A62]">
                日均工作时长
              </label>
              <select
                id="staff-work-hours"
                value={answers.occupationalExposure?.workHoursPerDay ?? '8_to_10'}
                onChange={(e) =>
                  setAnswers((prev) => ({
                    ...prev,
                    occupationalExposure: {
                      exposures: prev.occupationalExposure?.exposures ?? ['sedentary_screen'],
                      protectiveGearUse: prev.occupationalExposure?.protectiveGearUse ?? 'sometimes',
                      workHoursPerDay: e.target.value as 'under_8' | '8_to_10' | 'over_10',
                    },
                  }))
                }
                className="w-full px-3 py-2 text-sm border border-[#C5D0CA] rounded-md bg-white text-[#14211B]"
              >
                {WORK_HOURS_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="staff-gear" className="block text-xs font-medium text-[#5B6A62]">
                防护与工间拉伸执行
              </label>
              <select
                id="staff-gear"
                value={answers.occupationalExposure?.protectiveGearUse ?? 'sometimes'}
                onChange={(e) =>
                  setAnswers((prev) => ({
                    ...prev,
                    occupationalExposure: {
                      exposures: prev.occupationalExposure?.exposures ?? ['sedentary_screen'],
                      workHoursPerDay: prev.occupationalExposure?.workHoursPerDay ?? '8_to_10',
                      protectiveGearUse: e.target.value as
                        | 'not_applicable'
                        | 'always'
                        | 'sometimes'
                        | 'rarely',
                    },
                  }))
                }
                className="w-full px-3 py-2 text-sm border border-[#C5D0CA] rounded-md bg-white text-[#14211B]"
              >
                {PROTECTIVE_GEAR_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>
      </div>

      {/* Right 4 Columns: Live Clinical Assessment Preview & Submit Anchor */}
      <aside className="lg:col-span-4 lg:sticky lg:top-20 space-y-4">
        <div className="bg-white border border-[#DDE5E0] rounded-lg p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-[#EEF2EF] pb-3">
            <FileCheck2 className="w-4 h-4 text-[#0F6B4B]" />
            <h3 className="text-sm font-semibold text-[#14211B]">
              实时联合测算预览（体检 × 问卷）
            </h3>
          </div>

          {!livePreview.exerciseGate.eligible && (
            <div className="bg-[#FDF4F5] border border-[#E6B8BE] rounded-md p-3 text-xs text-[#A11D2B] flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>已触发体检运动安全门控，生成的干预建议将自动暂缓进阶运动。</span>
            </div>
          )}

          <div className="space-y-3 text-sm">
            <div className="flex items-baseline justify-between">
              <span className="text-xs text-[#5B6A62]">中国糖尿病 CDRS 评分</span>
              <span
                className={`font-bold num-tabular ${
                  livePreview.cdrs.isHighRisk ? 'text-[#A93A14]' : 'text-[#0F6B4B]'
                }`}
              >
                {livePreview.cdrs.score} / 51 分（{livePreview.cdrs.isHighRisk ? '高危' : '中低危'}）
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-baseline justify-between">
                <span className="text-xs text-[#5B6A62]">心脑血管联合分层</span>
                <span className="font-semibold text-[#14211B]">
                  {livePreview.cardiometabolic.stratumLabel}
                </span>
              </div>
              <RiskStratumBar stratum={livePreview.cardiometabolic.stratum} />
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
              <div className="bg-[#F6F9F7] border border-[#DDE5E0] rounded p-2.5">
                <div className="text-[#5B6A62]">膳食 / 活动</div>
                <div className="font-semibold text-[#14211B] mt-0.5 num-tabular">
                  {livePreview.lifestyleScores.dietScore}分 · {livePreview.lifestyleScores.weeklyModerateEqMinutes}分/周
                </div>
              </div>
              <div className="bg-[#F6F9F7] border border-[#DDE5E0] rounded p-2.5">
                <div className="text-[#5B6A62]">PHQ-9 / GAD-7</div>
                <div className="font-semibold text-[#14211B] mt-0.5 num-tabular">
                  {livePreview.mentalHealth.phq9Score}分 / {livePreview.mentalHealth.gad7Score}分
                </div>
              </div>
            </div>

            <div className="text-xs text-[#4A5850] bg-[#F6F9F7] border border-[#DDE5E0] rounded p-3 space-y-1">
              <div className="font-semibold text-[#14211B]">
                预计生成 {livePreview.interventions.length} 条联合干预建议：
              </div>
              <ul className="list-disc pl-4 space-y-0.5">
                {livePreview.interventions.slice(0, 4).map((item) => (
                  <li key={item.id}>{item.title}</li>
                ))}
              </ul>
            </div>
          </div>

          <label className="flex items-start gap-2.5 text-xs text-[#33433A] cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={autoApplyPlan}
              onChange={(e) => setAutoApplyPlan(e.target.checked)}
              className="accent-[#0F6B4B] mt-0.5"
            />
            <span>保存后自动将干预建议同步至成员“本周打卡处方”与“复查随访日历”</span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 bg-[#0F6B4B] text-white text-sm font-semibold rounded-md hover:bg-[#0C5139] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{submitting ? '正在保存并评估…' : '保存后台代录并生成评估'}</span>
          </button>
        </div>
      </aside>
    </form>
  );
};
