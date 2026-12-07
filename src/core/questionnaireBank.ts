import type { QuestionnaireAnswers, QuestionnaireEntryChannel } from '../types/health';

export interface QuestionnaireSectionMeta {
  id: 'history' | 'diet' | 'activity' | 'sleep' | 'mental' | 'occupational';
  stepNumber: number;
  title: string;
  subtitle: string;
  standardSource: string;
  estimatedMinutes: string;
}

export const QUESTIONNAIRE_SECTIONS: QuestionnaireSectionMeta[] = [
  {
    id: 'history',
    stepNumber: 1,
    title: '既往史、家族史与用药',
    subtitle: '用于糖尿病 CDRS 及心脑血管联合风险分层',
    standardSource: '中国2型糖尿病防治指南 / China-PAR 风险因子',
    estimatedMinutes: '约 1 分钟',
  },
  {
    id: 'diet',
    stepNumber: 2,
    title: '膳食营养与烟酒习惯',
    subtitle: '评估钠盐、蔬果、全谷物摄入及烟酒暴露',
    standardSource: '中国居民膳食指南（2022）简化食物频次法',
    estimatedMinutes: '约 1.5 分钟',
  },
  {
    id: 'activity',
    stepNumber: 3,
    title: '体力活动与静态久坐',
    subtitle: '换算每周代谢当量（MET-分钟）与运动达标情况',
    standardSource: '国际体力活动问卷简化版（IPAQ-SF）',
    estimatedMinutes: '约 1 分钟',
  },
  {
    id: 'sleep',
    stepNumber: 4,
    title: '睡眠时长与睡眠质量',
    subtitle: '筛查失眠、入睡延迟、打鼾及日间精力影响',
    standardSource: '匹兹堡睡眠质量指数（PSQI）核心条目',
    estimatedMinutes: '约 1 分钟',
  },
  {
    id: 'mental',
    stepNumber: 5,
    title: '心理健康双量表筛查',
    subtitle: '评估近两周情绪与焦虑状态（数据默认对亲友隐藏）',
    standardSource: 'PHQ-9 抑郁筛查量表 + GAD-7 广泛性焦虑量表',
    estimatedMinutes: '约 2 分钟',
  },
  {
    id: 'occupational',
    stepNumber: 6,
    title: '职业暴露与岗位负荷',
    subtitle: '评估久坐视屏、夜班倒班、噪声粉尘及岗位防护状况',
    standardSource: 'GBZ 188 职业健康监护技术规范（企业团检核心维度）',
    estimatedMinutes: '约 1 分钟',
  },
];

export const ENTRY_CHANNEL_META: Record<
  QuestionnaireEntryChannel,
  { label: string; shortLabel: string; description: string }
> = {
  h5_self: {
    label: '手机端 H5 自填',
    shortLabel: 'H5 自填',
    description: '受检者通过手机微信/浏览器扫码自主完成填报',
  },
  staff_paper: {
    label: '后台代录 · 纸质问卷转录',
    shortLabel: '纸质转录',
    description: '适用于长辈或现场填写纸质体检表后由健管师后台录入',
  },
  staff_phone: {
    label: '后台代录 · 电话随访问询',
    shortLabel: '电话代录',
    description: '健康管理师电话随访问询并同步录入档案',
  },
  staff_clinic: {
    label: '后台代录 · 诊间面访评估',
    shortLabel: '诊间录入',
    description: '医生或护士在门诊/体检中心面访现场录入',
  },
};

export const CHRONIC_DISEASE_OPTIONS = [
  { value: 'none', label: '无明确慢病史' },
  { value: 'hypertension', label: '高血压' },
  { value: 'diabetes', label: '糖尿病 / 糖前期' },
  { value: 'dyslipidemia', label: '血脂异常' },
  { value: 'fatty_liver', label: '脂肪肝' },
  { value: 'cvd', label: '冠心病 / 脑卒中史' },
];

export const MEDICATION_ADHERENCE_OPTIONS: {
  value: QuestionnaireAnswers['medicationAdherence'];
  label: string;
  hint: string;
}[] = [
  { value: 'none_needed', label: '目前无需长期服药', hint: '未开具长期慢病处方药' },
  { value: 'regular', label: '规律按医嘱服药', hint: '几乎不漏服，定期复诊调药' },
  { value: 'occasional_miss', label: '偶尔漏服（每周 1–2 次）', hint: '偶有忘记或外出未带药' },
  { value: 'often_miss', label: '经常漏服或自行停药', hint: '指标正常就停药或经常漏服' },
];

export const DIET_OPTIONS = {
  saltOilPreference: [
    { value: 'light' as const, label: '清淡少油少盐', hint: '每日食盐约 ≤5g，少腌制重口' },
    { value: 'moderate' as const, label: '口味适中', hint: '家常菜为主，偶尔外卖聚餐' },
    { value: 'heavy' as const, label: '偏咸 / 偏油 / 常点外卖', hint: '喜腌制酱料、重油炒菜或频繁外卖' },
  ],
  dailyVegFruit: [
    { value: 'adequate' as const, label: '餐餐有蔬菜、天天吃水果', hint: '每日蔬菜 ≥300g、水果 200g' },
    { value: 'insufficient' as const, label: '蔬菜水果偏少', hint: '有时仅一餐有蔬菜，水果不固定' },
    { value: 'rare' as const, label: '很少吃新鲜蔬果', hint: '以主食肉类为主，蔬果摄入明显不足' },
  ],
  wholeGrainRatio: [
    { value: 'high' as const, label: '经常吃粗粮杂豆（≥1/3 主食）', hint: '燕麦、糙米、全麦、杂豆搭配' },
    { value: 'medium' as const, label: '偶尔搭配粗粮', hint: '每周吃 2–3 次杂粮' },
    { value: 'low' as const, label: '几乎全为精白米面', hint: '极少食用全谷物与杂豆' },
  ],
  sugaryFriedFreq: [
    { value: 'rare' as const, label: '极少或几乎不吃', hint: '每月不足 1–2 次' },
    { value: 'weekly_1_3' as const, label: '每周 1–3 次', hint: '偶尔奶茶、含糖饮料、油炸或夜宵' },
    { value: 'almost_daily' as const, label: '每周 ≥4 次或几乎每天', hint: '高频摄入含糖饮品、甜点或油炸食品' },
  ],
  smokingStatus: [
    { value: 'never' as const, label: '从不吸烟', hint: '无吸烟史' },
    { value: 'quit' as const, label: '已戒烟（持续 ≥6 个月）', hint: '曾有吸烟史，目前已戒除' },
    { value: 'current_light' as const, label: '目前吸烟（每日 <10 支）', hint: '轻度吸烟或社交吸烟' },
    { value: 'current_heavy' as const, label: '目前吸烟（每日 ≥10 支）', hint: '中重度吸烟，需重点戒烟干预' },
  ],
  alcoholFreq: [
    { value: 'never' as const, label: '从不饮酒', hint: '滴酒不沾' },
    { value: 'occasional' as const, label: '偶尔小酌（≤1 次/周）', hint: '每次不超量' },
    { value: 'weekly_excess' as const, label: '每周 2–4 次或应酬易过量', hint: '常有聚餐饮酒习惯' },
    { value: 'daily' as const, label: '几乎每天饮酒', hint: '每日摄入酒精 ≥25g' },
  ],
};

export const SLEEP_OPTIONS = {
  sleepHours: [
    { value: '7_to_8' as const, label: '7 – 8 小时（推荐区间）', score: 0 },
    { value: '6_to_7' as const, label: '6 – 7 小时（略偏短）', score: 1 },
    { value: 'under_6' as const, label: '不足 6 小时（明显不足）', score: 3 },
    { value: 'over_9' as const, label: '超过 9 小时（偏长嗜睡）', score: 2 },
  ],
  frequency4: [
    { value: 0 as const, label: '几乎没有' },
    { value: 1 as const, label: '每周 <1 次' },
    { value: 2 as const, label: '每周 1–2 次' },
    { value: 3 as const, label: '每周 ≥3 次' },
  ],
};

/**
 * Validated Chinese PHQ-9 (Patient Health Questionnaire-9)
 * Recall period: Past 2 weeks. 0=完全不会, 1=几天, 2=超过一半天数, 3=几乎每天
 */
export const PHQ9_QUESTIONS: { index: number; text: string; isSafetyItem?: boolean }[] = [
  { index: 0, text: '做事时提不起劲或没有兴趣' },
  { index: 1, text: '感到心情低落、沮丧或绝望' },
  { index: 2, text: '入睡困难、睡不安稳或睡眠过多' },
  { index: 3, text: '感觉疲倦或没有活力' },
  { index: 4, text: '食欲不振或吃太多' },
  { index: 5, text: '觉得自己很糟，或觉得自己很失败、让自己或家人失望' },
  { index: 6, text: '对事物专注有困难（例如看书、看手机或工作时）' },
  { index: 7, text: '动作或说话速度缓慢到别人已察觉，或正好相反——烦躁坐立不安' },
  { index: 8, text: '有不如死掉或用某种方式伤害自己的念头', isSafetyItem: true },
];

/**
 * Validated Chinese GAD-7 (Generalized Anxiety Disorder-7)
 * Recall period: Past 2 weeks. 0=完全不会, 1=几天, 2=超过一半天数, 3=几乎每天
 */
export const GAD7_QUESTIONS: { index: number; text: string }[] = [
  { index: 0, text: '感觉紧张、焦虑或急切' },
  { index: 1, text: '不能够停止或控制担忧' },
  { index: 2, text: '对各种各样的事情担忧过多' },
  { index: 3, text: '很难放松下来' },
  { index: 4, text: '由于不安而无法静坐' },
  { index: 5, text: '变得容易烦恼或急躁' },
  { index: 6, text: '感到似乎将有可怕的事情发生而害怕' },
];

export const MENTAL_FREQ_OPTIONS = [
  { value: 0, label: '完全不会', short: '0分' },
  { value: 1, label: '有几天', short: '1分' },
  { value: 2, label: '超过一半天数', short: '2分' },
  { value: 3, label: '几乎每天', short: '3分' },
];

export const OCCUPATIONAL_EXPOSURE_OPTIONS = [
  { value: 'none', label: '无明显特殊职业暴露', hint: '常规舒适办公或居家环境' },
  { value: 'sedentary_screen', label: '长期久坐与高频视屏（≥6小时/日）', hint: '研发/财务/客服等电脑伏案岗位' },
  { value: 'night_shift', label: '夜班、倒班或高频加班熬夜', hint: '生物钟紊乱、影响血压与糖脂代谢' },
  { value: 'noise', label: '生产车间噪声或机械振动', hint: '制造/工程现场，需关注听力与血压' },
  { value: 'dust_chemical', label: '粉尘、有机溶剂或化学试剂接触', hint: '实验室/制药/制造车间，需强化呼吸防护' },
  { value: 'heavy_manual', label: '重体力搬运或长期固定姿势负荷', hint: '易诱发颈腰椎退行性变与肌肉劳损' },
  { value: 'high_stress', label: '高强度绩效压力或频繁跨城出差', hint: '交感神经过度激活与作息饮食不规律' },
];

export const WORK_HOURS_OPTIONS: {
  value: 'under_8' | '8_to_10' | 'over_10';
  label: string;
}[] = [
  { value: 'under_8', label: '日均 ≤8 小时（节律规律）' },
  { value: '8_to_10', label: '日均 8–10 小时（轻度超时）' },
  { value: 'over_10', label: '日均 >10 小时（长期高负荷）' },
];

export const PROTECTIVE_GEAR_OPTIONS: {
  value: 'not_applicable' | 'always' | 'sometimes' | 'rarely';
  label: string;
}[] = [
  { value: 'not_applicable', label: '办公室岗位无需特殊护具' },
  { value: 'always', label: '规范佩戴防护装备 / 定时工间拉伸' },
  { value: 'sometimes', label: '偶尔采取防护或工间活动' },
  { value: 'rarely', label: '较少防护或几乎不间断连续工作' },
];

export function createDefaultAnswers(): QuestionnaireAnswers {
  return {
    chronicDiseases: ['none'],
    familyHistoryDiabetes: false,
    familyHistoryHypertension: false,
    familyHistoryCvd: false,
    medicationAdherence: 'none_needed',
    saltOilPreference: 'moderate',
    dailyVegFruit: 'insufficient',
    wholeGrainRatio: 'medium',
    sugaryFriedFreq: 'weekly_1_3',
    smokingStatus: 'never',
    alcoholFreq: 'occasional',
    moderateExerciseDays: 2,
    exerciseMinutesPerSession: 30,
    vigorousExerciseDays: 0,
    sedentaryHoursPerDay: 8,
    sleepHours: '6_to_7',
    sleepLatencyOver30: 1,
    nightWakeOrSnore: 1,
    daytimeFatigue: 1,
    phq9: [0, 0, 1, 1, 0, 0, 0, 0, 0],
    gad7: [1, 0, 1, 0, 0, 0, 0],
    occupationalExposure: {
      exposures: ['sedentary_screen'],
      workHoursPerDay: '8_to_10',
      protectiveGearUse: 'sometimes',
    },
    remarks: '',
  };
}

export function createHighRiskPresetAnswers(): QuestionnaireAnswers {
  return {
    chronicDiseases: ['hypertension', 'dyslipidemia'],
    familyHistoryDiabetes: true,
    familyHistoryHypertension: true,
    familyHistoryCvd: true,
    medicationAdherence: 'occasional_miss',
    saltOilPreference: 'heavy',
    dailyVegFruit: 'rare',
    wholeGrainRatio: 'low',
    sugaryFriedFreq: 'almost_daily',
    smokingStatus: 'current_light',
    alcoholFreq: 'weekly_excess',
    moderateExerciseDays: 1,
    exerciseMinutesPerSession: 20,
    vigorousExerciseDays: 0,
    sedentaryHoursPerDay: 10,
    sleepHours: 'under_6',
    sleepLatencyOver30: 2,
    nightWakeOrSnore: 3,
    daytimeFatigue: 2,
    phq9: [2, 2, 2, 2, 1, 1, 1, 0, 0], // Total 11 -> 中度抑郁倾向
    gad7: [2, 2, 2, 2, 1, 1, 0], // Total 10 -> 中度焦虑
    occupationalExposure: {
      exposures: ['sedentary_screen', 'night_shift', 'high_stress'],
      workHoursPerDay: 'over_10',
      protectiveGearUse: 'rarely',
    },
    remarks: '近期工作应酬多，夜间打鼾明显，偶有漏服降压药。',
  };
}

export function createHealthyPresetAnswers(): QuestionnaireAnswers {
  return {
    chronicDiseases: ['none'],
    familyHistoryDiabetes: false,
    familyHistoryHypertension: false,
    familyHistoryCvd: false,
    medicationAdherence: 'none_needed',
    saltOilPreference: 'light',
    dailyVegFruit: 'adequate',
    wholeGrainRatio: 'high',
    sugaryFriedFreq: 'rare',
    smokingStatus: 'never',
    alcoholFreq: 'never',
    moderateExerciseDays: 5,
    exerciseMinutesPerSession: 40,
    vigorousExerciseDays: 1,
    sedentaryHoursPerDay: 5,
    sleepHours: '7_to_8',
    sleepLatencyOver30: 0,
    nightWakeOrSnore: 0,
    daytimeFatigue: 0,
    phq9: [0, 0, 0, 1, 0, 0, 0, 0, 0], // Total 1
    gad7: [0, 0, 1, 0, 0, 0, 0], // Total 1
    occupationalExposure: {
      exposures: ['none'],
      workHoursPerDay: 'under_8',
      protectiveGearUse: 'always',
    },
    remarks: '规律锻炼与清淡饮食，作息稳定。',
  };
}
