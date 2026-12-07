export type IndicatorStatus =
  | 'normal'
  | 'attention'
  | 'abnormal'
  | 'critical'
  | 'low'
  | 'review'
  | 'missing';

export type IndicatorDirection = 'high' | 'low' | 'normal';

export type DeltaToward = 'toward_target' | 'away_from_target' | 'neutral';

export type IndicatorSystem =
  | 'glycemia'
  | 'blood_pressure'
  | 'lipids'
  | 'weight_metabolic'
  | 'hepatic_renal'
  | 'bone_other';

export type RiskStratum = 'low' | 'low_moderate' | 'moderate' | 'moderate_high' | 'high';

export interface HistoryPoint {
  date: string; // YYYY-MM-DD
  value: number;
  method?: string;
  source?: string; // e.g. '体检中心 LIS' | '家用血压计' | '门诊化验'
}

export interface IndicatorReference {
  low: number | null;
  high: number | null;
  target?: number | null;
  source: string;
  version: string;
  /** 'higher_better' for HDL-C; 'lower_better' for FPG/SBP/LDL/TG/UA; 'range' for BMI */
  polarity: 'lower_better' | 'higher_better' | 'range';
}

export interface QualityFlag {
  id: string;
  code: 'HARD_LIMIT' | 'SOFT_LIMIT' | 'CONSISTENCY' | 'TIME_SERIES';
  indicatorCode: string;
  indicatorName: string;
  value: number;
  unit: string;
  date: string;
  note: string;
}

export interface IndicatorRecord {
  code: string;
  name: string;
  unit: string;
  system: IndicatorSystem;
  decimals: number;
  value: number | null;
  ref: IndicatorReference;
  status: IndicatorStatus;
  direction: IndicatorDirection;
  prev?: { value: number; date: string };
  delta?: { abs: number; toward: DeltaToward };
  history: HistoryPoint[];
  method: string;
  examDate: string;
  interpretation: string;
  advice: string[];
  followUpDept: string;
  followUpWhen: string;
  modifiable: boolean;
  needsReview?: boolean;
  reviewNote?: string;
}

export interface DiseaseRisk {
  id: string;
  disease: string;
  diseaseName: string;
  model: string;
  windowYears: number;
  absolute: number; // e.g., 0.0200 = 2.0%
  peerAvg: number;
  ideal: number;
  stratum: RiskStratum;
  stratumBasis: string;
  applicable: boolean;
  inapplicableReason?: string;
  selfReported: string[];
  factors: {
    name: string;
    current: string;
    previous: string;
    reference: string;
    modifiable: boolean;
    status: 'good' | 'warn' | 'bad';
  }[];
}

export interface ModifiableFactorContribution {
  factor: string;
  label: string;
  currentRisk: number;
  ifImproved: number;
  reductionPctPoints: number;
}

export interface LifestyleItem {
  key: 'diet' | 'activity' | 'smoking' | 'alcohol' | 'sleep' | 'stress';
  label: string;
  level: 1 | 2 | 3 | 4; // 1=差, 2=一般, 3=良好, 4=优
  levelLabel: string;
  gapText: string;
  source: string;
}

export interface TcmConstitutionItem {
  name: string;
  score: number;
  verdict: 'yes' | 'tendency' | 'no';
}

export interface DietExchangeRow {
  meal: '早餐' | '午餐' | '晚餐' | '加餐';
  category: string;
  portions: number;
  examples: string;
}

export interface ExercisePrescription {
  eligible: boolean;
  blockReason?: string;
  alternativeAdvice?: string;
  currentWeek: number;
  weeklyMinutesTarget: number;
  phases: { name: string; weeks: string; targetMinutes: number[] }[];
  details: {
    type: string;
    frequency: string;
    duration: string;
    intensity: string;
  }[];
  stopSignals: string[];
}

export interface RecheckItem {
  id: string;
  memberId: string;
  timeframe: '1周' | '1月' | '3月' | '6月' | '12月';
  dueDate: string;
  item: string;
  dept: string;
  reason: string;
  status: 'pending' | 'completed';
}

export interface WeeklyCheckinTask {
  id: string;
  goalTitle: string;
  actionText: string;
  days: boolean[]; // length 7: Mon..Sun
}

export interface FamilyLinkPermissions {
  viewBasicMetrics: boolean;
  receiveCriticalAlerts: boolean;
  viewFullReport: boolean;
  viewPsychSensitive: boolean; // Default false per Doc 1 §6.7
  bookFollowUp: boolean;
}

export interface FamilyLink {
  id: string;
  fromMemberId: string;
  toMemberId: string;
  relationLabel: string; // e.g., 配偶, 父亲, 母亲, 儿子, 岳母, 家庭医生
  contactPhone: string;
  emergencyPriority: number; // 1 = primary emergency contact
  permissions: FamilyLinkPermissions;
  createdAt: string;
}

export interface HealthMember {
  id: string;
  archiveNo: string;
  householdId?: string;
  enterpriseId?: string;
  enterpriseName?: string;
  departmentName?: string;
  employeeId?: string;
  isEmployeeSelf?: boolean;
  name: string;
  sex: 'M' | 'F';
  age: number;
  birthDate: string;
  phone: string;
  relationToPrimary: string;
  groupTags: string[]; // e.g. ['慢病高血压组', '糖尿病前期关注']
  examDate: string;
  doctorName: string;
  orgName: string;
  preferredLargeFont: boolean;
  medicalHistory: string[];
  positiveHighlights: string[];
  indicators: IndicatorRecord[];
  qualityFlags: QualityFlag[];
  risks: DiseaseRisk[];
  modifiableFactors: ModifiableFactorContribution[];
  lifestyle: LifestyleItem[];
  tcmConstitution: {
    primaryType: string;
    items: TcmConstitutionItem[];
    careTips: { area: string; tip: string }[];
  };
  dietPrescription: {
    kcalBand: [number, number];
    variant: string;
    plateRatios: { label: string; pct: number; color: string }[];
    exchanges: DietExchangeRow[];
    eatMore: string[];
    eatLess: string[];
    avoid: string[];
    specialNote?: string;
  };
  exercisePrescription: ExercisePrescription;
  weeklyTasks: WeeklyCheckinTask[];
  reportSignState: {
    status: 'draft' | 'signed';
    version: number;
    signedAt?: string;
    signedBy?: string;
  };
  psychScreeningFlag: 'none' | 'mild_notice' | 'protected_channel';
  questionnaireHistory?: QuestionnaireSubmission[];
}

export type QuestionnaireEntryChannel =
  | 'h5_self'
  | 'staff_paper'
  | 'staff_phone'
  | 'staff_clinic';

export interface QuestionnaireAnswers {
  // Module 1: Medical & Family History
  chronicDiseases: string[]; // 'none' | 'hypertension' | 'diabetes' | 'dyslipidemia' | 'cvd' | 'fatty_liver'
  familyHistoryDiabetes: boolean;
  familyHistoryHypertension: boolean;
  familyHistoryCvd: boolean;
  medicationAdherence: 'none_needed' | 'regular' | 'occasional_miss' | 'often_miss';

  // Module 2: Diet, Smoking & Alcohol (Chinese Dietary Guidelines FFQ)
  saltOilPreference: 'light' | 'moderate' | 'heavy';
  dailyVegFruit: 'adequate' | 'insufficient' | 'rare';
  wholeGrainRatio: 'high' | 'medium' | 'low';
  sugaryFriedFreq: 'rare' | 'weekly_1_3' | 'almost_daily';
  smokingStatus: 'never' | 'quit' | 'current_light' | 'current_heavy';
  alcoholFreq: 'never' | 'occasional' | 'weekly_excess' | 'daily';

  // Module 3: Physical Activity & Sedentary (IPAQ-SF simplified)
  moderateExerciseDays: number; // 0-7 days/week
  exerciseMinutesPerSession: number; // 0, 15, 30, 45, 60
  vigorousExerciseDays: number; // 0-7 days/week
  sedentaryHoursPerDay: number; // 2-14 hours/day

  // Module 4: Sleep Quality (PSQI core 4 items)
  sleepHours: 'under_6' | '6_to_7' | '7_to_8' | 'over_9';
  sleepLatencyOver30: 0 | 1 | 2 | 3; // 0=无, 1=<1次/周, 2=1-2次/周, 3=>=3次/周
  nightWakeOrSnore: 0 | 1 | 2 | 3;
  daytimeFatigue: 0 | 1 | 2 | 3;

  // Module 5: Mental Health Standard Scales (PHQ-9 & GAD-7, each 0..3)
  phq9: number[]; // length 9
  gad7: number[]; // length 7

  // Module 6: Occupational Exposure & Job Strain (职业暴露维度 - 甲方方案必备)
  occupationalExposure?: {
    exposures: string[]; // 'none' | 'sedentary_screen' | 'night_shift' | 'noise' | 'dust_chemical' | 'heavy_manual' | 'high_stress'
    workHoursPerDay: 'under_8' | '8_to_10' | 'over_10';
    protectiveGearUse: 'not_applicable' | 'always' | 'sometimes' | 'rarely';
  };

  // Optional notes from patient or staff recorder
  remarks?: string;
}

export interface CdrsBreakdownItem {
  label: string;
  valueText: string;
  source: '体检数据' | '问卷自报' | '基础档案';
  points: number;
  maxPoints: number;
}

export interface CombinedIntervention {
  id: string;
  category: 'medical_followup' | 'diet_metabolic' | 'exercise_behavior' | 'sleep_mental';
  priority: 'urgent' | 'high' | 'routine';
  title: string;
  rationale: string;
  actionSteps: string[];
  targetDept?: string;
  targetTimeframe?: '1周' | '1月' | '3月' | '6月';
  weeklyTaskTemplate?: {
    goalTitle: string;
    actionText: string;
  };
}

export interface CombinedRiskAssessment {
  generatedAt: string;
  // 1. Official Chinese Diabetes Risk Score (CDRS 0-51, >=25 high risk)
  cdrs: {
    score: number;
    maxScore: number;
    isHighRisk: boolean;
    levelLabel: string;
    breakdown: CdrsBreakdownItem[];
    examCrossCheckNote: string;
  };
  // 2. Integrated Cardiometabolic Risk (Exam x Questionnaire synergy)
  cardiometabolic: {
    stratum: RiskStratum;
    stratumLabel: string;
    examFactors: string[];
    questionnaireFactors: string[];
    synergyFindings: string[];
  };
  // 3. Lifestyle Dimension Scores
  lifestyleScores: {
    dietScore: number; // 0-100
    dietGrade: '优' | '良好' | '一般' | '差';
    activityMetPerWeek: number;
    weeklyModerateEqMinutes: number;
    activityMeetsGuideline: boolean;
    activityGrade: '优' | '良好' | '一般' | '差';
    sleepScore: number; // 0-12 (higher = worse)
    sleepGrade: '优' | '良好' | '一般' | '差';
  };
  // 4. Standardized Mental Health Screening (PHQ-9 & GAD-7)
  mentalHealth: {
    phq9Score: number; // 0-27
    phq9Level: '无明显症状' | '轻度抑郁倾向' | '中度抑郁倾向' | '中重度抑郁倾向' | '重度抑郁倾向';
    gad7Score: number; // 0-21
    gad7Level: '无明显焦虑' | '轻度焦虑' | '中度焦虑' | '重度焦虑';
    item9Alert: boolean; // PHQ-9 question 9 > 0 -> protected safety channel
    psychFlag: 'none' | 'mild_notice' | 'protected_channel';
    guidance: string;
  };
  // 5. Exercise Safety Gate status fused from physical exam
  exerciseGate: {
    eligible: boolean;
    reason?: string;
  };
  // 5b. Occupational Exposure Assessment (职业暴露评估)
  occupationalHealth?: {
    level: '低负荷' | '中度职业暴露' | '高风险职业暴露';
    exposureLabels: string[];
    workHoursLabel: string;
    protectionNote: string;
    synergyAdvice: string;
  };
  // 6. Generated Lifestyle summary items (compatible with HealthMember.lifestyle)
  updatedLifestyle: LifestyleItem[];
  // 7. Actionable Combined Interventions
  interventions: CombinedIntervention[];
}

export interface QuestionnaireSubmission {
  id: string;
  memberId: string;
  submittedAt: string;
  entryChannel: QuestionnaireEntryChannel;
  recordedBy: string; // '本人 H5 填报' or staff name
  answers: QuestionnaireAnswers;
  assessment: CombinedRiskAssessment;
  appliedToPlan?: boolean;
}

export interface AlertNotificationLog {
  id: string;
  recipientName: string;
  relation: string;
  channel: '短信' | '电话' | 'App推送' | '医生工作站';
  sentAt: string;
  summary: string;
}

export interface HealthAlert {
  id: string;
  memberId: string;
  memberName: string;
  archiveNo: string;
  indicatorCode: string;
  indicatorName: string;
  valueText: string;
  refRangeText: string;
  severity: 'critical' | 'abnormal' | 'quality_review';
  ruleName: string;
  dept: string;
  triggeredAt: string;
  status: 'pending' | 'notified' | 'doctor_following' | 'resolved';
  recommendedAction: string;
  notifications: AlertNotificationLog[];
}

export interface AlertRule {
  id: string;
  name: string;
  indicatorCode: string;
  indicatorName: string;
  unit: string;
  operator: '>=' | '<=' | '<' | '>';
  threshold: number;
  severity: 'critical' | 'abnormal' | 'quality_review';
  targetGroup: string;
  followUpPlan: string;
  dept: string;
  notifyChannels: ('短信' | '电话' | 'App推送' | '紧急亲友')[];
  enabled: boolean;
}

export interface PriorityItem {
  rank: number;
  tier: 'T0' | 'T1' | 'T2';
  clusterId: IndicatorSystem;
  title: string;
  status: IndicatorStatus;
  why: string;
  actions: string[];
  followUp: { when: string; dept: string };
  evidence: { indicator: string; valueText: string; date: string; refSource: string }[];
  score: number;
  primaryIndicator: IndicatorRecord;
}

export interface HealthDatabase {
  org: {
    name: string;
    consultPhone: string;
    ruleVersion: string;
    contentVersion: string;
    templateVersion: string;
  };
  members: HealthMember[];
  familyLinks: FamilyLink[];
  alerts: HealthAlert[];
  alertRules: AlertRule[];
  rechecks: RecheckItem[];
}
