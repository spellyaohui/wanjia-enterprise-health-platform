import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Lock,
  Smartphone,
  Type,
} from 'lucide-react';
import type {
  HealthMember,
  QuestionnaireAnswers,
  QuestionnaireSubmission,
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
  QUESTIONNAIRE_SECTIONS,
  SLEEP_OPTIONS,
  WORK_HOURS_OPTIONS,
  createDefaultAnswers,
} from '../../core/questionnaireBank';
import { CombinedAssessmentReport } from './CombinedAssessmentReport';

interface H5MobileSurveyFlowProps {
  member: HealthMember;
  standalone?: boolean;
  compactMobile?: boolean;
  onExitStandalone?: () => void;
  onSubmit: (answers: QuestionnaireAnswers) => Promise<QuestionnaireSubmission>;
}

export const H5MobileSurveyFlow: React.FC<H5MobileSurveyFlowProps> = ({
  member,
  standalone = false,
  compactMobile = false,
  onExitStandalone,
  onSubmit,
}) => {
  const [stepIndex, setStepIndex] = useState(0);
  const [largeFont, setLargeFont] = useState<boolean>(member.preferredLargeFont);
  const [answers, setAnswers] = useState<QuestionnaireAnswers>(() => {
    const latest = member.questionnaireHistory?.[0]?.answers;
    return latest ? { ...latest, phq9: [...latest.phq9], gad7: [...latest.gad7] } : createDefaultAnswers();
  });
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [resultSubmission, setResultSubmission] = useState<QuestionnaireSubmission | null>(null);

  const currentSection = QUESTIONNAIRE_SECTIONS[stepIndex];
  const progressPct = Math.round(((stepIndex + 1) / QUESTIONNAIRE_SECTIONS.length) * 100);

  // Pull key exam metrics for transparent H5 context strip
  const sbp = member.indicators.find((i) => i.code === 'SBP' && !i.needsReview);
  const fpg = member.indicators.find((i) => i.code === 'FPG' && !i.needsReview);
  const bmi = member.indicators.find((i) => i.code === 'BMI' && !i.needsReview);

  function toggleDisease(val: string) {
    setAnswers((prev) => {
      if (val === 'none') {
        return { ...prev, chronicDiseases: ['none'] };
      }
      const withoutNone = prev.chronicDiseases.filter((d) => d !== 'none');
      const exists = withoutNone.includes(val);
      const next = exists ? withoutNone.filter((d) => d !== val) : [...withoutNone, val];
      return { ...prev, chronicDiseases: next.length > 0 ? next : ['none'] };
    });
  }

  function updatePhq9(idx: number, val: number) {
    setAnswers((prev) => {
      const next = [...prev.phq9];
      next[idx] = val;
      return { ...prev, phq9: next };
    });
  }

  function updateGad7(idx: number, val: number) {
    setAnswers((prev) => {
      const next = [...prev.gad7];
      next[idx] = val;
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
      const withoutNone = cur.exposures.filter((e) => e !== 'none');
      const next = withoutNone.includes(val)
        ? withoutNone.filter((e) => e !== val)
        : [...withoutNone, val];
      return {
        ...prev,
        occupationalExposure: { ...cur, exposures: next.length > 0 ? next : ['none'] },
      };
    });
  }

  async function handleFinish() {
    try {
      setSubmitting(true);
      setErrorMsg('');
      const submission = await onSubmit(answers);
      setResultSubmission(submission);
      if (standalone) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '提交问卷失败，请稍后重试。');
    } finally {
      setSubmitting(false);
    }
  }

  const textBase = largeFont ? 'text-base' : 'text-sm';
  const headingSize = largeFont ? 'text-xl' : 'text-lg';

  if (resultSubmission) {
    return (
      <div className={standalone ? 'min-h-screen bg-[#F6F9F7] pb-10' : 'space-y-4'}>
        {standalone && (
          <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-[#DDE5E0] px-4 h-14 flex items-center justify-between gap-3">
            <span className="font-editorial text-base font-semibold text-[#0F6B4B] truncate">
              万佳 H5 健康风险评估结果
            </span>
            {onExitStandalone && (
              <button
                type="button"
                onClick={onExitStandalone}
                className="px-3 py-1.5 text-xs font-medium border border-[#C5D0CA] rounded-md text-[#14211B] whitespace-nowrap cursor-pointer"
              >
                返回管理端
              </button>
            )}
          </header>
        )}
        <div className={standalone ? 'max-w-2xl mx-auto px-4 pt-5 space-y-5' : 'space-y-5'}>
          <div className="bg-[#EAF6F0] border border-[#B8E5D0] rounded-lg p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-sm font-medium text-[#0F6B4B]">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span>问卷已提交并结合您的最新体检数据生成评估报告！</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setResultSubmission(null);
                setStepIndex(0);
              }}
              className="text-xs font-medium text-[#0F6B4B] underline whitespace-nowrap cursor-pointer"
            >
              重新填写
            </button>
          </div>
          <CombinedAssessmentReport
            member={member}
            submission={resultSubmission}
            compactMobile
          />
        </div>
      </div>
    );
  }

  return (
    <div
      className={
        standalone
          ? 'min-h-screen bg-[#F6F9F7] flex flex-col'
          : 'bg-[#F6F9F7] border border-[#DDE5E0] rounded-xl overflow-hidden flex flex-col'
      }
    >
      {/* Compact Sticky H5 Header (<= 56px, respects 15% mobile sticky cap) */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-[#DDE5E0] px-4 py-2.5">
        <div className="max-w-2xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            {standalone && onExitStandalone ? (
              <button
                type="button"
                onClick={onExitStandalone}
                aria-label="返回健康档案管理端"
                className="min-h-[40px] min-w-[40px] -ml-2 flex items-center justify-center text-[#33433A] rounded-md hover:bg-[#F6F9F7] cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            ) : (
              <Smartphone className="w-4 h-4 text-[#0F6B4B] shrink-0" />
            )}
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[#14211B] truncate">
                {member.name} · 在线健康评估问卷
              </div>
              <div className="text-[11px] text-[#5B6A62] num-tabular truncate">
                第 {stepIndex + 1}/{QUESTIONNAIRE_SECTIONS.length} 步 · {currentSection.title}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setLargeFont((v) => !v)}
            aria-pressed={largeFont}
            className={`inline-flex items-center gap-1 px-2.5 min-h-[36px] text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              largeFont
                ? 'bg-[#0F6B4B] text-white border-[#0F6B4B]'
                : 'bg-white text-[#33433A] border-[#C5D0CA]'
            }`}
          >
            <Type className="w-3.5 h-3.5" />
            <span>{largeFont ? '大字版已开' : '长辈大字'}</span>
          </button>
        </div>

        {/* Hairline Progress Bar */}
        <div className="max-w-2xl mx-auto mt-2 h-1.5 bg-[#E4EAE7] rounded-full overflow-hidden">
          <div
            className="h-full bg-[#0F6B4B] transition-all duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </header>

      {/* Scrollable H5 Survey Content */}
      <div className={`flex-1 w-full max-w-2xl mx-auto px-4 py-5 space-y-5 ${standalone ? 'pb-24' : 'pb-6'}`}>
        {/* Exam Auto-Link Context Banner */}
        <div className="bg-white border border-[#DDE5E0] rounded-lg px-4 py-3 text-xs text-[#4A5850] space-y-1">
          <div className="font-semibold text-[#0F6B4B]">已自动关联您的最新体检数据（无需重复填写）</div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 num-tabular text-[#33433A]">
            <span>{member.sex === 'M' ? '男' : '女'} · {member.age}岁</span>
            {sbp?.value != null && <span>收缩压 {sbp.value} mmHg</span>}
            {fpg?.value != null && <span>空腹血糖 {fpg.value} mmol/L</span>}
            {bmi?.value != null && <span>BMI {bmi.value}</span>}
          </div>
        </div>

        {/* Section Heading */}
        <div className="space-y-1">
          <h2 className={`font-editorial font-semibold text-[#14211B] ${headingSize}`}>
            0{currentSection.stepNumber}. {currentSection.title}
          </h2>
          <p className="text-xs text-[#5B6A62]">
            {currentSection.subtitle} · 量表依据：{currentSection.standardSource}
          </p>
        </div>

        {errorMsg && (
          <div role="alert" className="bg-[#FDF4F5] border border-[#E6B8BE] text-[#A11D2B] text-sm rounded-lg p-3.5">
            {errorMsg}
          </div>
        )}

        {/* STEP 1: History & Family History */}
        {currentSection.id === 'history' && (
          <div className="space-y-5">
            <div className="bg-white border border-[#DDE5E0] rounded-xl p-4 space-y-3">
              <div className={`font-semibold text-[#14211B] ${textBase}`}>
                1. 您本人既往是否被医院明确诊断过以下慢性疾病？（可多选）
              </div>
              <div className={`grid gap-2.5 ${compactMobile ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
                {CHRONIC_DISEASE_OPTIONS.map((opt) => {
                  const selected = answers.chronicDiseases.includes(opt.value);
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => toggleDisease(opt.value)}
                      className={`min-h-[48px] px-4 py-3 rounded-lg border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${textBase} ${
                        selected
                          ? 'bg-[#EAF6F0] border-[#0F6B4B] text-[#0F6B4B] font-semibold'
                          : 'bg-white border-[#DDE5E0] text-[#14211B] hover:border-[#9EB0A6]'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {selected && <Check className="w-4 h-4 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="bg-white border border-[#DDE5E0] rounded-xl p-4 space-y-3">
              <div className={`font-semibold text-[#14211B] ${textBase}`}>
                2. 一级亲属（父母、亲兄弟姐妹、子女）家族病史
              </div>
              {[
                {
                  key: 'familyHistoryDiabetes' as const,
                  label: '糖尿病家族史（用于中国糖尿病 CDRS 评分）',
                },
                { key: 'familyHistoryHypertension' as const, label: '高血压家族史' },
                { key: 'familyHistoryCvd' as const, label: '冠心病或脑卒中家族史' },
              ].map((item) => {
                const checked = answers[item.key];
                return (
                  <div
                    key={item.key}
                    className="flex items-center justify-between gap-3 py-2 border-b last:border-b-0 border-[#EEF2EF]"
                  >
                    <span className={`text-[#14211B] ${textBase}`}>{item.label}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      {[
                        { val: false, label: '无' },
                        { val: true, label: '有' },
                      ].map((choice) => (
                        <button
                          key={String(choice.val)}
                          type="button"
                          onClick={() => setAnswers((p) => ({ ...p, [item.key]: choice.val }))}
                          className={`min-h-[44px] min-w-[56px] px-3 rounded-lg border font-medium transition-colors cursor-pointer ${textBase} ${
                            checked === choice.val
                              ? 'bg-[#0F6B4B] text-white border-[#0F6B4B]'
                              : 'bg-white text-[#4A5850] border-[#C5D0CA]'
                          }`}
                        >
                          {choice.label}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="bg-white border border-[#DDE5E0] rounded-xl p-4 space-y-3">
              <div className={`font-semibold text-[#14211B] ${textBase}`}>
                3. 长期慢病处方药（降压/降糖/调脂）规律服药情况
              </div>
              <div className="space-y-2.5">
                {MEDICATION_ADHERENCE_OPTIONS.map((opt) => {
                  const selected = answers.medicationAdherence === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setAnswers((p) => ({ ...p, medicationAdherence: opt.value }))}
                      className={`w-full min-h-[52px] px-4 py-3 rounded-lg border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#EAF6F0] border-[#0F6B4B] text-[#0F6B4B]'
                          : 'bg-white border-[#DDE5E0] text-[#14211B]'
                      }`}
                    >
                      <div>
                        <div className={`font-medium ${textBase}`}>{opt.label}</div>
                        <div className="text-xs text-[#5B6A62] mt-0.5">{opt.hint}</div>
                      </div>
                      {selected && <Check className="w-4 h-4 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: Diet, Smoking & Alcohol */}
        {currentSection.id === 'diet' && (
          <div className="space-y-5">
            {(
              [
                { key: 'saltOilPreference', title: '1. 日常饮食口味偏好（食盐与烹调油）', opts: DIET_OPTIONS.saltOilPreference },
                { key: 'dailyVegFruit', title: '2. 每日新鲜蔬菜与水果摄入情况', opts: DIET_OPTIONS.dailyVegFruit },
                { key: 'wholeGrainRatio', title: '3. 主食中全谷物（燕麦/糙米/杂豆）占比', opts: DIET_OPTIONS.wholeGrainRatio },
                { key: 'sugaryFriedFreq', title: '4. 含糖饮料、油炸食品或夜宵频次', opts: DIET_OPTIONS.sugaryFriedFreq },
                { key: 'smokingStatus', title: '5. 吸烟与戒烟状况', opts: DIET_OPTIONS.smokingStatus },
                { key: 'alcoholFreq', title: '6. 饮酒频率', opts: DIET_OPTIONS.alcoholFreq },
              ] as const
            ).map((group) => (
              <div key={group.key} className="bg-white border border-[#DDE5E0] rounded-xl p-4 space-y-2.5">
                <div className={`font-semibold text-[#14211B] ${textBase}`}>{group.title}</div>
                <div className="space-y-2">
                  {group.opts.map((opt) => {
                    const selected = answers[group.key] === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setAnswers((p) => ({ ...p, [group.key]: opt.value }))}
                        className={`w-full min-h-[50px] px-4 py-2.5 rounded-lg border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#EAF6F0] border-[#0F6B4B] text-[#0F6B4B]'
                            : 'bg-white border-[#DDE5E0] text-[#14211B]'
                        }`}
                      >
                        <div>
                          <div className={`font-medium ${textBase}`}>{opt.label}</div>
                          <div className="text-xs text-[#5B6A62] mt-0.5">{opt.hint}</div>
                        </div>
                        {selected && <Check className="w-4 h-4 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* STEP 3: Physical Activity & Sedentary (IPAQ-SF) */}
        {currentSection.id === 'activity' && (
          <div className="space-y-5">
            <div className="bg-white border border-[#DDE5E0] rounded-xl p-4 space-y-3">
              <div className={`font-semibold text-[#14211B] ${textBase}`}>
                1. 过去 7 天，您有几天进行了中等强度运动（如快走、骑车、广场舞、慢游泳）？
              </div>
              <div className={`grid gap-2 ${compactMobile ? 'grid-cols-4' : 'grid-cols-4 sm:grid-cols-8'}`}>
                {[0, 1, 2, 3, 4, 5, 6, 7].map((day) => (
                  <button
                    key={day}
                    type="button"
                    onClick={() => setAnswers((p) => ({ ...p, moderateExerciseDays: day }))}
                    className={`min-h-[48px] rounded-lg border font-semibold num-tabular transition-colors cursor-pointer ${textBase} ${
                      answers.moderateExerciseDays === day
                        ? 'bg-[#0F6B4B] text-white border-[#0F6B4B]'
                        : 'bg-white text-[#14211B] border-[#C5D0CA]'
                    }`}
                  >
                    {day}天
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-white border border-[#DDE5E0] rounded-xl p-4 space-y-3">
              <div className={`font-semibold text-[#14211B] ${textBase}`}>
                2. 每次运动大约持续多少分钟？
              </div>
              <div className={`grid gap-2 ${compactMobile ? 'grid-cols-3' : 'grid-cols-3 sm:grid-cols-5'}`}>
                {[0, 15, 30, 45, 60].map((min) => (
                  <button
                    key={min}
                    type="button"
                    onClick={() => setAnswers((p) => ({ ...p, exerciseMinutesPerSession: min }))}
                    className={`min-h-[48px] px-1 rounded-lg border font-medium num-tabular transition-colors cursor-pointer ${
                      compactMobile ? 'text-xs' : textBase
                    } ${
                      answers.exerciseMinutesPerSession === min
                        ? 'bg-[#0F6B4B] text-white border-[#0F6B4B]'
                        : 'bg-white text-[#14211B] border-[#C5D0CA]'
                    }`}
                  >
                    {min === 0 ? '几乎不运动' : `${min} 分钟`}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-white border border-[#DDE5E0] rounded-xl p-4 space-y-3">
              <div className={`font-semibold text-[#14211B] ${textBase}`}>
                3. 过去 7 天，进行高强度运动（跑步、球类、爬山等呼吸明显急促）的天数
              </div>
              <div className={`grid gap-2 ${compactMobile ? 'grid-cols-4' : 'grid-cols-4 sm:grid-cols-8'}`}>
                {[0, 1, 2, 3, 4, 5, 6, 7].map((day) => (
                  <button
                    key={day}
                    type="button"
                    onClick={() => setAnswers((p) => ({ ...p, vigorousExerciseDays: day }))}
                    className={`min-h-[48px] rounded-lg border font-semibold num-tabular transition-colors cursor-pointer ${textBase} ${
                      answers.vigorousExerciseDays === day
                        ? 'bg-[#0F6B4B] text-white border-[#0F6B4B]'
                        : 'bg-white text-[#14211B] border-[#C5D0CA]'
                    }`}
                  >
                    {day}天
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-white border border-[#DDE5E0] rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="h5-sedentary" className={`font-semibold text-[#14211B] ${textBase}`}>
                  4. 除去睡眠，平均每天坐着或看屏幕的总时长
                </label>
                <span className="text-base font-bold text-[#0F6B4B] num-tabular">
                  {answers.sedentaryHoursPerDay} 小时/天
                </span>
              </div>
              <input
                id="h5-sedentary"
                type="range"
                min={2}
                max={14}
                step={1}
                value={answers.sedentaryHoursPerDay}
                onChange={(e) =>
                  setAnswers((p) => ({ ...p, sedentaryHoursPerDay: Number(e.target.value) }))
                }
                className="w-full accent-[#0F6B4B] h-2 cursor-pointer"
              />
              <div className="flex justify-between text-xs text-[#5B6A62] num-tabular">
                <span>2 小时（活跃）</span>
                <span>8 小时（警戒）</span>
                <span>14 小时（重度久坐）</span>
              </div>
            </div>
          </div>
        )}

        {/* STEP 4: Sleep Quality (PSQI Core) */}
        {currentSection.id === 'sleep' && (
          <div className="space-y-5">
            <div className="bg-white border border-[#DDE5E0] rounded-xl p-4 space-y-2.5">
              <div className={`font-semibold text-[#14211B] ${textBase}`}>
                1. 近一个月，您每晚实际入睡的平均时长约为？
              </div>
              <div className="space-y-2">
                {SLEEP_OPTIONS.sleepHours.map((opt) => {
                  const selected = answers.sleepHours === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setAnswers((p) => ({ ...p, sleepHours: opt.value }))}
                      className={`w-full min-h-[48px] px-4 py-3 rounded-lg border text-left flex items-center justify-between transition-colors cursor-pointer ${textBase} ${
                        selected
                          ? 'bg-[#EAF6F0] border-[#0F6B4B] text-[#0F6B4B] font-semibold'
                          : 'bg-white border-[#DDE5E0] text-[#14211B]'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {selected && <Check className="w-4 h-4 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {(
              [
                { key: 'sleepLatencyOver30', title: '2. 上床后超过 30 分钟仍无法入睡的频率' },
                { key: 'nightWakeOrSnore', title: '3. 夜间易醒、早醒或被家人反映明显打鼾/憋气的频率' },
                { key: 'daytimeFatigue', title: '4. 因睡眠不足导致白天犯困、精力或注意力下降的频率' },
              ] as const
            ).map((q) => (
              <div key={q.key} className="bg-white border border-[#DDE5E0] rounded-xl p-4 space-y-3">
                <div className={`font-semibold text-[#14211B] ${textBase}`}>{q.title}</div>
                <div className={`grid gap-2 ${compactMobile ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'}`}>
                  {SLEEP_OPTIONS.frequency4.map((opt) => {
                    const selected = answers[q.key] === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setAnswers((p) => ({ ...p, [q.key]: opt.value }))}
                        className={`min-h-[48px] px-2.5 py-2 rounded-lg border font-medium transition-colors cursor-pointer ${
                          compactMobile ? 'text-xs' : 'text-xs sm:text-sm'
                        } ${
                          selected
                            ? 'bg-[#0F6B4B] text-white border-[#0F6B4B]'
                            : 'bg-white text-[#14211B] border-[#C5D0CA]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* STEP 5: Mental Health Standard Scales (PHQ-9 & GAD-7) */}
        {currentSection.id === 'mental' && (
          <div className="space-y-5">
            <div className="bg-[#F6F9F7] border border-[#C5D0CA] rounded-lg p-3.5 flex items-start gap-2.5 text-xs text-[#33433A]">
              <Lock className="w-4 h-4 text-[#0F6B4B] shrink-0 mt-0.5" />
              <span>
                本模块采用国际标准 PHQ-9 与 GAD-7 量表，评估过去两周的情绪困扰频率。依据医疗隐私规范，您的心理作答默认对关联亲友隐藏，仅本人与主管医师可见。
              </span>
            </div>

            {/* PHQ-9 */}
            <div className="bg-white border border-[#DDE5E0] rounded-xl p-4 space-y-4">
              <div className="border-b border-[#EEF2EF] pb-2">
                <div className={`font-semibold text-[#14211B] ${textBase}`}>
                  一、PHQ-9 情绪健康自评（过去两周被以下问题困扰的频率）
                </div>
              </div>
              {PHQ9_QUESTIONS.map((q) => (
                <div key={q.index} className="space-y-2 pb-3 border-b last:border-b-0 border-[#EEF2EF]">
                  <div className={`text-[#14211B] font-medium ${textBase}`}>
                    {q.index + 1}. {q.text}
                  </div>
                  <div className={`grid gap-2 ${compactMobile ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'}`}>
                    {MENTAL_FREQ_OPTIONS.map((opt) => {
                      const active = answers.phq9[q.index] === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => updatePhq9(q.index, opt.value)}
                          className={`min-h-[44px] px-2 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#0F6B4B] text-white border-[#0F6B4B]'
                              : 'bg-white text-[#33433A] border-[#C5D0CA]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* GAD-7 */}
            <div className="bg-white border border-[#DDE5E0] rounded-xl p-4 space-y-4">
              <div className="border-b border-[#EEF2EF] pb-2">
                <div className={`font-semibold text-[#14211B] ${textBase}`}>
                  二、GAD-7 焦虑筛查自评（过去两周被以下问题困扰的频率）
                </div>
              </div>
              {GAD7_QUESTIONS.map((q) => (
                <div key={q.index} className="space-y-2 pb-3 border-b last:border-b-0 border-[#EEF2EF]">
                  <div className={`text-[#14211B] font-medium ${textBase}`}>
                    {q.index + 1}. {q.text}
                  </div>
                  <div className={`grid gap-2 ${compactMobile ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'}`}>
                    {MENTAL_FREQ_OPTIONS.map((opt) => {
                      const active = answers.gad7[q.index] === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => updateGad7(q.index, opt.value)}
                          className={`min-h-[44px] px-2 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#2F5A85] text-white border-[#2F5A85]'
                              : 'bg-white text-[#33433A] border-[#C5D0CA]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="bg-white border border-[#DDE5E0] rounded-xl p-4 space-y-2">
              <label htmlFor="h5-remarks" className={`block font-semibold text-[#14211B] ${textBase}`}>
                补充自述（选填：近期不适症状、用药困惑或希望医生关注的问题）
              </label>
              <textarea
                id="h5-remarks"
                rows={3}
                value={answers.remarks ?? ''}
                onChange={(e) => setAnswers((p) => ({ ...p, remarks: e.target.value }))}
                placeholder="例如：近期晚间入睡较慢，偶尔感觉头胀…"
                className="w-full px-3 py-2.5 text-sm border border-[#C5D0CA] rounded-lg focus:outline-none focus:border-[#0F6B4B]"
              />
            </div>
          </div>
        )}

        {/* STEP 6: Occupational Exposure & Job Strain */}
        {currentSection.id === 'occupational' && (
          <div className="space-y-5">
            <div className="bg-white border border-[#DDE5E0] rounded-xl p-4 space-y-3">
              <div className={`font-semibold text-[#14211B] ${textBase}`}>
                1. 您目前工作岗位是否存在以下职业暴露或负荷因素？（可多选）
              </div>
              <div className="space-y-2.5">
                {OCCUPATIONAL_EXPOSURE_OPTIONS.map((opt) => {
                  const occExposures = answers.occupationalExposure?.exposures ?? ['sedentary_screen'];
                  const active = occExposures.includes(opt.value);
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => toggleExposure(opt.value)}
                      className={`w-full text-left min-h-[48px] px-3.5 py-2.5 rounded-lg border transition-colors cursor-pointer flex items-start justify-between gap-2 ${
                        active
                          ? 'bg-[#EAF6F0] border-[#0F6B4B] text-[#0F6B4B]'
                          : 'bg-white border-[#C5D0CA] text-[#14211B]'
                      }`}
                    >
                      <div>
                        <div className={`font-medium ${textBase}`}>{opt.label}</div>
                        <div className="text-xs text-[#5B6A62] mt-0.5">{opt.hint}</div>
                      </div>
                      {active && <Check className="w-4 h-4 shrink-0 mt-0.5 text-[#0F6B4B]" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="bg-white border border-[#DDE5E0] rounded-xl p-4 space-y-3">
              <div className={`font-semibold text-[#14211B] ${textBase}`}>
                2. 近 3 个月您的日均实际工作时长？
              </div>
              <div className="space-y-2">
                {WORK_HOURS_OPTIONS.map((opt) => {
                  const active = (answers.occupationalExposure?.workHoursPerDay ?? '8_to_10') === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() =>
                        setAnswers((prev) => ({
                          ...prev,
                          occupationalExposure: {
                            exposures: prev.occupationalExposure?.exposures ?? ['sedentary_screen'],
                            protectiveGearUse: prev.occupationalExposure?.protectiveGearUse ?? 'sometimes',
                            workHoursPerDay: opt.value,
                          },
                        }))
                      }
                      className={`w-full text-left min-h-[44px] px-3.5 py-2 rounded-lg border font-medium transition-colors cursor-pointer ${textBase} ${
                        active
                          ? 'bg-[#0F6B4B] text-white border-[#0F6B4B]'
                          : 'bg-white text-[#14211B] border-[#C5D0CA]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="bg-white border border-[#DDE5E0] rounded-xl p-4 space-y-3">
              <div className={`font-semibold text-[#14211B] ${textBase}`}>
                3. 岗位防护措施或工间定时放松执行情况？
              </div>
              <div className="space-y-2">
                {PROTECTIVE_GEAR_OPTIONS.map((opt) => {
                  const active = (answers.occupationalExposure?.protectiveGearUse ?? 'sometimes') === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() =>
                        setAnswers((prev) => ({
                          ...prev,
                          occupationalExposure: {
                            exposures: prev.occupationalExposure?.exposures ?? ['sedentary_screen'],
                            workHoursPerDay: prev.occupationalExposure?.workHoursPerDay ?? '8_to_10',
                            protectiveGearUse: opt.value,
                          },
                        }))
                      }
                      className={`w-full text-left min-h-[44px] px-3.5 py-2 rounded-lg border font-medium transition-colors cursor-pointer ${textBase} ${
                        active
                          ? 'bg-[#0F6B4B] text-white border-[#0F6B4B]'
                          : 'bg-white text-[#14211B] border-[#C5D0CA]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Ergonomic Thumb-Zone Bottom CTA Bar */}
      <div
        className={`${
          standalone ? 'fixed bottom-0 left-0 right-0 z-30' : 'sticky bottom-0 z-20'
        } bg-white/95 backdrop-blur-xs border-t border-[#DDE5E0] px-4 py-3`}
      >
        <div className="max-w-2xl mx-auto flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={stepIndex === 0}
            onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
            className="min-h-[48px] px-4 rounded-lg border border-[#C5D0CA] text-sm font-medium text-[#14211B] disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>上一步</span>
          </button>

          {stepIndex < QUESTIONNAIRE_SECTIONS.length - 1 ? (
            <button
              type="button"
              onClick={() => setStepIndex((i) => Math.min(QUESTIONNAIRE_SECTIONS.length - 1, i + 1))}
              className="flex-1 min-h-[48px] px-5 rounded-lg bg-[#0F6B4B] text-white text-sm font-semibold hover:bg-[#0C5139] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>下一步：{QUESTIONNAIRE_SECTIONS[stepIndex + 1].title}</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={handleFinish}
              className="flex-1 min-h-[48px] px-5 rounded-lg bg-[#0F6B4B] text-white text-sm font-semibold hover:bg-[#0C5139] disabled:opacity-60 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{submitting ? '正在结合体检计算风险…' : '提交问卷并生成联合评估'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
