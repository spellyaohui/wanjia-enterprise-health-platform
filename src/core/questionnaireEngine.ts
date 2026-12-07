import type {
  CdrsBreakdownItem,
  CombinedIntervention,
  CombinedRiskAssessment,
  HealthMember,
  LifestyleItem,
  QuestionnaireAnswers,
  RiskStratum,
} from '../types/health';
import { evaluateExerciseSafety } from './healthEngine';

function getExamValue(member: HealthMember, code: string): number | null {
  const ind = member.indicators.find((i) => i.code === code && !i.needsReview);
  return ind && ind.value !== null ? ind.value : null;
}

/**
 * Official Chinese Diabetes Risk Score (CDRS, 0-51 points, >=25 = High Risk)
 * Reference: 中华医学会糖尿病学分会《中国2型糖尿病防治指南》
 */
export function computeChineseDiabetesRiskScore(params: {
  age: number;
  sex: 'M' | 'F';
  bmi: number | null;
  waist: number | null;
  sbp: number | null;
  fpg: number | null;
  familyHistoryDiabetes: boolean;
}): CombinedRiskAssessment['cdrs'] {
  const { age, sex, bmi, waist, sbp, fpg, familyHistoryDiabetes } = params;

  // 1. Age points (0..18)
  let agePts = 0;
  if (age >= 65) agePts = 18;
  else if (age >= 60) agePts = 16;
  else if (age >= 55) agePts = 15;
  else if (age >= 50) agePts = 13;
  else if (age >= 45) agePts = 12;
  else if (age >= 40) agePts = 11;
  else if (age >= 35) agePts = 8;
  else if (age >= 25) agePts = 4;

  // 2. Sex points (0..2)
  const sexPts = sex === 'M' ? 2 : 0;

  // 3. BMI points (0..5)
  let bmiPts = 0;
  if (bmi !== null) {
    if (bmi >= 30.0) bmiPts = 5;
    else if (bmi >= 24.0) bmiPts = 3;
    else if (bmi >= 22.0) bmiPts = 1;
  }

  // 4. Waist points (0..10), sex-specific
  let waistPts = 0;
  if (waist !== null) {
    if (sex === 'M') {
      if (waist >= 95) waistPts = 10;
      else if (waist >= 90) waistPts = 8;
      else if (waist >= 85) waistPts = 7;
      else if (waist >= 80) waistPts = 5;
      else if (waist >= 75) waistPts = 3;
    } else {
      if (waist >= 90) waistPts = 10;
      else if (waist >= 85) waistPts = 8;
      else if (waist >= 80) waistPts = 7;
      else if (waist >= 75) waistPts = 5;
      else if (waist >= 70) waistPts = 3;
    }
  }

  // 5. SBP points (0..10)
  let sbpPts = 0;
  if (sbp !== null) {
    if (sbp >= 160) sbpPts = 10;
    else if (sbp >= 150) sbpPts = 8;
    else if (sbp >= 140) sbpPts = 7;
    else if (sbp >= 130) sbpPts = 6;
    else if (sbp >= 120) sbpPts = 3;
    else if (sbp >= 110) sbpPts = 1;
  }

  // 6. Family history of diabetes (0 or 6)
  const famPts = familyHistoryDiabetes ? 6 : 0;

  const score = agePts + sexPts + bmiPts + waistPts + sbpPts + famPts;
  const isHighRisk = score >= 25;

  const breakdown: CdrsBreakdownItem[] = [
    { label: '年龄', valueText: `${age} 岁`, source: '基础档案', points: agePts, maxPoints: 18 },
    { label: '性别', valueText: sex === 'M' ? '男性' : '女性', source: '基础档案', points: sexPts, maxPoints: 2 },
    {
      label: '体重指数 (BMI)',
      valueText: bmi !== null ? `${bmi.toFixed(1)} kg/m²` : '未检（按 0 分计）',
      source: '体检数据',
      points: bmiPts,
      maxPoints: 5,
    },
    {
      label: '腰围',
      valueText: waist !== null ? `${waist.toFixed(0)} cm` : '未检（按 0 分计）',
      source: '体检数据',
      points: waistPts,
      maxPoints: 10,
    },
    {
      label: '收缩压 (SBP)',
      valueText: sbp !== null ? `${sbp.toFixed(0)} mmHg` : '未检（按 0 分计）',
      source: '体检数据',
      points: sbpPts,
      maxPoints: 10,
    },
    {
      label: '一级亲属糖尿病家族史',
      valueText: familyHistoryDiabetes ? '有家族史' : '无家族史',
      source: '问卷自报',
      points: famPts,
      maxPoints: 6,
    },
  ];

  let examCrossCheckNote = '';
  if (fpg !== null && fpg >= 7.0) {
    examCrossCheckNote = `体检空腹血糖已达 ${fpg.toFixed(1)} mmol/L（≥7.0），结合 CDRS ${score} 分，请尽快前往内分泌科行 OGTT 与糖化血红蛋白（HbA1c）明确诊断。`;
  } else if (fpg !== null && fpg >= 6.1) {
    examCrossCheckNote = `体检空腹血糖 ${fpg.toFixed(1)} mmol/L 已处于空腹血糖受损（IFG）区间，叠加 CDRS ${score} 分，强烈建议 1 个月内加做 75g OGTT 与 HbA1c 筛查。`;
  } else if (isHighRisk) {
    examCrossCheckNote = `虽然当前体检空腹血糖${fpg !== null ? `为 ${fpg.toFixed(1)} mmol/L` : '暂未异常'}，但 CDRS 总分 ≥25 分提示隐匿性餐后血糖异常风险较高，建议 3 个月内行 OGTT 筛查。`;
  } else {
    examCrossCheckNote = `CDRS 总分 <25 分且当前体检空腹血糖${fpg !== null ? `（${fpg.toFixed(1)} mmol/L）` : ''}平稳，保持健康生活方式并按年度常规复查即可。`;
  }

  return {
    score,
    maxScore: 51,
    isHighRisk,
    levelLabel: score >= 32 ? '极高风险（需立即筛查）' : isHighRisk ? '高风险人群（≥25 分）' : score >= 18 ? '中低风险（注意预防）' : '低风险人群',
    breakdown,
    examCrossCheckNote,
  };
}

/**
 * Computes validated PHQ-9 (0-27) and GAD-7 (0-21) scores & clinical safety routing.
 */
export function evaluateMentalHealthScales(phq9Raw: number[], gad7Raw: number[]): CombinedRiskAssessment['mentalHealth'] {
  const phq9 = Array.from({ length: 9 }, (_, i) => {
    const v = Number(phq9Raw[i] ?? 0);
    return Number.isFinite(v) ? Math.max(0, Math.min(3, Math.round(v))) : 0;
  });
  const gad7 = Array.from({ length: 7 }, (_, i) => {
    const v = Number(gad7Raw[i] ?? 0);
    return Number.isFinite(v) ? Math.max(0, Math.min(3, Math.round(v))) : 0;
  });

  const phq9Score = phq9.reduce((s, n) => s + n, 0);
  const gad7Score = gad7.reduce((s, n) => s + n, 0);
  const item9Alert = phq9[8] > 0;

  let phq9Level: CombinedRiskAssessment['mentalHealth']['phq9Level'] = '无明显症状';
  if (phq9Score >= 20) phq9Level = '重度抑郁倾向';
  else if (phq9Score >= 15) phq9Level = '中重度抑郁倾向';
  else if (phq9Score >= 10) phq9Level = '中度抑郁倾向';
  else if (phq9Score >= 5) phq9Level = '轻度抑郁倾向';

  let gad7Level: CombinedRiskAssessment['mentalHealth']['gad7Level'] = '无明显焦虑';
  if (gad7Score >= 15) gad7Level = '重度焦虑';
  else if (gad7Score >= 10) gad7Level = '中度焦虑';
  else if (gad7Score >= 5) gad7Level = '轻度焦虑';

  let psychFlag: 'none' | 'mild_notice' | 'protected_channel' = 'none';
  let guidance = '近期情绪与压力整体处于良好稳定区间，建议继续保持规律作息与社交放松。';

  if (item9Alert || phq9Score >= 15 || gad7Score >= 15) {
    psychFlag = 'protected_channel';
    guidance = item9Alert
      ? '筛查提示存在自伤或极端消极念头（PHQ-9 第9题阳性），系统已启动独立安全保护通道（默认对亲友隐藏），请立即联系心身医学科/心理危机热线 400-161-9995 获取专业支持。'
      : 'PHQ-9/GAD-7 评分达到中重度以上阈值，系统已启用隐私保护通道并通知值班心身医学科医师安排一对一评估。';
  } else if (phq9Score >= 10 || gad7Score >= 10) {
    psychFlag = 'mild_notice';
    guidance = '量表评分达到中度关注临界值（≥10 分），建议 2 周内预约临床心理/心身医学门诊进行结构化评估，配合每日 15 分钟正念呼吸与睡眠调整。';
  } else if (phq9Score >= 5 || gad7Score >= 5) {
    psychFlag = 'mild_notice';
    guidance = '提示轻度情绪疲惫或压力累积（5–9 分），建议优化睡眠节律、增加日间户外步行并与家人保持温和沟通，1 个月后复评。';
  }

  return {
    phq9Score,
    phq9Level,
    gad7Score,
    gad7Level,
    item9Alert,
    psychFlag,
    guidance,
  };
}

/**
 * Full Combined Clinical Risk Assessment & Intervention Engine:
 * Fuses Questionnaire Answers (History, Diet, IPAQ, PSQI, PHQ-9/GAD-7) with Member Physical Exam Data.
 */
export function evaluateCombinedAssessment(
  member: HealthMember,
  answers: QuestionnaireAnswers,
  generatedAt = new Date().toISOString().slice(0, 16).replace('T', ' ')
): CombinedRiskAssessment {
  const sbp = getExamValue(member, 'SBP');
  const dbp = getExamValue(member, 'DBP');
  const fpg = getExamValue(member, 'FPG');
  const bmi = getExamValue(member, 'BMI');
  const waist = getExamValue(member, 'WAIST');
  const ldlc = getExamValue(member, 'LDLC');
  const tg = getExamValue(member, 'TG');
  const ua = getExamValue(member, 'UA');

  // 1. Official CDRS
  const cdrs = computeChineseDiabetesRiskScore({
    age: member.age,
    sex: member.sex,
    bmi,
    waist,
    sbp,
    fpg,
    familyHistoryDiabetes: answers.familyHistoryDiabetes,
  });

  // 2. Lifestyle Scoring
  // Diet Score (0..100)
  let dietScore = 100;
  if (answers.saltOilPreference === 'heavy') dietScore -= 25;
  else if (answers.saltOilPreference === 'moderate') dietScore -= 10;
  if (answers.dailyVegFruit === 'rare') dietScore -= 25;
  else if (answers.dailyVegFruit === 'insufficient') dietScore -= 12;
  if (answers.wholeGrainRatio === 'low') dietScore -= 15;
  else if (answers.wholeGrainRatio === 'medium') dietScore -= 6;
  if (answers.sugaryFriedFreq === 'almost_daily') dietScore -= 20;
  else if (answers.sugaryFriedFreq === 'weekly_1_3') dietScore -= 8;
  if (answers.alcoholFreq === 'daily') dietScore -= 15;
  else if (answers.alcoholFreq === 'weekly_excess') dietScore -= 8;
  dietScore = Math.max(10, Math.min(100, dietScore));

  const dietGrade: CombinedRiskAssessment['lifestyleScores']['dietGrade'] =
    dietScore >= 85 ? '优' : dietScore >= 70 ? '良好' : dietScore >= 50 ? '一般' : '差';

  // Activity MET-min/week (IPAQ-SF: Moderate = 4.0 METs, Vigorous = 8.0 METs)
  const modDays = Math.max(0, Math.min(7, answers.moderateExerciseDays));
  const vigDays = Math.max(0, Math.min(7, answers.vigorousExerciseDays));
  const minsPer = Math.max(0, Math.min(180, answers.exerciseMinutesPerSession));
  const modMinutes = modDays * minsPer;
  const vigMinutes = vigDays * Math.min(minsPer, 45);
  const weeklyModerateEqMinutes = modMinutes + vigMinutes * 2;
  const activityMetPerWeek = Math.round(modMinutes * 4.0 + vigMinutes * 8.0);
  const activityMeetsGuideline = weeklyModerateEqMinutes >= 150 && answers.sedentaryHoursPerDay <= 8;

  let activityGrade: CombinedRiskAssessment['lifestyleScores']['activityGrade'] = '差';
  if (weeklyModerateEqMinutes >= 210 && answers.sedentaryHoursPerDay <= 6) activityGrade = '优';
  else if (weeklyModerateEqMinutes >= 150) activityGrade = '良好';
  else if (weeklyModerateEqMinutes >= 75) activityGrade = '一般';

  // Sleep Quality Index (0..12, higher = worse)
  const sleepDurPts =
    answers.sleepHours === '7_to_8'
      ? 0
      : answers.sleepHours === '6_to_7'
        ? 1
        : answers.sleepHours === 'over_9'
          ? 2
          : 3;
  const sleepScore =
    sleepDurPts + answers.sleepLatencyOver30 + answers.nightWakeOrSnore + answers.daytimeFatigue;
  const sleepGrade: CombinedRiskAssessment['lifestyleScores']['sleepGrade'] =
    sleepScore <= 2 ? '优' : sleepScore <= 4 ? '良好' : sleepScore <= 7 ? '一般' : '差';

  // 3. Mental Health (PHQ-9 & GAD-7)
  const mentalHealth = evaluateMentalHealthScales(answers.phq9, answers.gad7);

  // 4. Exercise Safety Gate fused from Physical Exam
  const safetyEval = evaluateExerciseSafety(member.indicators, member.exercisePrescription);
  const exerciseGate = {
    eligible: safetyEval.eligible,
    reason: safetyEval.blockReason,
  };

  // 5. Cardiometabolic Fusion (Exam x Questionnaire)
  const examFactors: string[] = [];
  const questionnaireFactors: string[] = [];
  const synergyFindings: string[] = [];
  let cvdPoints = 0;

  if (member.age >= 60) cvdPoints += 3;
  else if (member.age >= 45) cvdPoints += 1;

  if (sbp !== null && sbp >= 160) {
    cvdPoints += 4;
    examFactors.push(`体检收缩压显著升高（${sbp} mmHg）`);
  } else if (sbp !== null && sbp >= 140) {
    cvdPoints += 2;
    examFactors.push(`体检收缩压偏高（${sbp} mmHg）`);
  }
  if (dbp !== null && dbp >= 90) {
    cvdPoints += 1;
    examFactors.push(`体检舒张压偏高（${dbp} mmHg）`);
  }
  if (fpg !== null && fpg >= 7.0) {
    cvdPoints += 3;
    examFactors.push(`体检空腹血糖达到糖尿病警戒线（${fpg.toFixed(1)} mmol/L）`);
  } else if (fpg !== null && fpg >= 6.1) {
    cvdPoints += 2;
    examFactors.push(`体检空腹血糖偏高（${fpg.toFixed(1)} mmol/L）`);
  }
  if (ldlc !== null && ldlc >= 3.4) {
    cvdPoints += 2;
    examFactors.push(`体检低密度脂蛋白偏高（LDL-C ${ldlc.toFixed(2)} mmol/L）`);
  }
  if (tg !== null && tg >= 1.7) {
    cvdPoints += 1;
    examFactors.push(`体检甘油三酯升高（TG ${tg.toFixed(2)} mmol/L）`);
  }
  if (bmi !== null && bmi >= 28) {
    cvdPoints += 2;
    examFactors.push(`体检提示肥胖（BMI ${bmi.toFixed(1)}）`);
  } else if (bmi !== null && bmi >= 24) {
    cvdPoints += 1;
    examFactors.push(`体检提示超重（BMI ${bmi.toFixed(1)}）`);
  }

  // Questionnaire Risk Factors
  if (answers.smokingStatus === 'current_heavy' || answers.smokingStatus === 'current_light') {
    cvdPoints += answers.smokingStatus === 'current_heavy' ? 3 : 2;
    questionnaireFactors.push(
      answers.smokingStatus === 'current_heavy' ? '问卷自报中重度吸烟（≥10 支/日）' : '问卷自报目前仍有吸烟习惯'
    );
  }
  if (answers.saltOilPreference === 'heavy') {
    cvdPoints += 2;
    questionnaireFactors.push('问卷自报高盐重油/频繁外卖饮食');
  }
  if (answers.familyHistoryCvd || answers.familyHistoryHypertension) {
    cvdPoints += 1;
    questionnaireFactors.push('问卷自报一级亲属高血压/心脑血管病家族史');
  }
  if (answers.medicationAdherence === 'occasional_miss' || answers.medicationAdherence === 'often_miss') {
    cvdPoints += 2;
    questionnaireFactors.push('问卷自报慢病用药存在漏服/停药现象');
  }
  if (!activityMeetsGuideline) {
    cvdPoints += 1;
    questionnaireFactors.push(`每周中等强度运动等效 ${weeklyModerateEqMinutes} 分钟（低于 150 分钟推荐量）或日均久坐 ${answers.sedentaryHoursPerDay} 小时`);
  }
  if (answers.nightWakeOrSnore >= 2) {
    cvdPoints += 1;
    questionnaireFactors.push('问卷自报频繁夜醒或明显打鼾（需排查阻塞性睡眠呼吸暂停）');
  }

  // Cross-domain Synergy Findings (Exam x Questionnaire)
  if (sbp !== null && sbp >= 140 && answers.saltOilPreference === 'heavy') {
    synergyFindings.push(
      `【体检×饮食叠加】体检收缩压 ${sbp} mmHg 与问卷“高盐重油”叠加，会显著削弱降压效果，限盐至 <5g/日预计可助收缩压下降 4–6 mmHg。`
    );
  }
  if (sbp !== null && sbp >= 140 && (answers.medicationAdherence === 'occasional_miss' || answers.medicationAdherence === 'often_miss')) {
    synergyFindings.push(
      `【体检×用药叠加】血压未达标（${sbp} mmHg）且存在漏服药情况，是血压波动与心脑事件的首要可控风险。`
    );
  }
  if (sbp !== null && sbp >= 140 && answers.nightWakeOrSnore >= 2) {
    synergyFindings.push(
      `【体检×睡眠叠加】高血压合并频繁打鼾/夜醒，提示可能存在睡眠呼吸暂停相关继发性血压升高，建议加测夜间血氧或睡眠监测。`
    );
  }
  if ((fpg !== null && fpg >= 6.1 || cdrs.isHighRisk) && (answers.sugaryFriedFreq !== 'rare' || answers.wholeGrainRatio === 'low')) {
    synergyFindings.push(
      `【体检×糖代谢叠加】${fpg !== null ? `空腹血糖 ${fpg.toFixed(1)} mmol/L` : 'CDRS 高分'}叠加精制主食/含糖饮食，餐后血糖峰值易持续攀升，需立即置换粗粮并减少精制糖。`
    );
  }
  if (bmi !== null && bmi >= 24 && answers.sedentaryHoursPerDay >= 8) {
    synergyFindings.push(
      `【体检×久坐叠加】超重/肥胖（BMI ${bmi.toFixed(1)}）叠加日均久坐 ${answers.sedentaryHoursPerDay} 小时，会加重内脏脂肪堆积与胰岛素抵抗。`
    );
  }
  if (ua !== null && ua > 428 && (answers.alcoholFreq === 'weekly_excess' || answers.alcoholFreq === 'daily')) {
    synergyFindings.push(
      `【体检×饮酒叠加】血尿酸偏高（${ua} μmol/L）且饮酒频繁，酒精抑制尿酸排泄，痛风急性发作风险显著升高。`
    );
  }
  if (synergyFindings.length === 0) {
    synergyFindings.push('体检客观指标与自填问卷行为习惯总体一致，暂未发现高危叠加放大效应，建议继续保持定期监测。');
  }

  let stratum: RiskStratum = 'low';
  let stratumLabel = '低风险';
  if (cvdPoints >= 11 || (sbp !== null && sbp >= 180)) {
    stratum = 'high';
    stratumLabel = '高危';
  } else if (cvdPoints >= 8) {
    stratum = 'moderate_high';
    stratumLabel = '中高危';
  } else if (cvdPoints >= 5) {
    stratum = 'moderate';
    stratumLabel = '中危';
  } else if (cvdPoints >= 3) {
    stratum = 'low_moderate';
    stratumLabel = '低中危';
  }

  // 6. Generate Structured Lifestyle Items (syncs directly with HealthMember.lifestyle)
  const gradeToLevel = (g: '优' | '良好' | '一般' | '差'): 1 | 2 | 3 | 4 =>
    g === '优' ? 4 : g === '良好' ? 3 : g === '一般' ? 2 : 1;

  const smokeLevel: 1 | 2 | 3 | 4 =
    answers.smokingStatus === 'never' ? 4 : answers.smokingStatus === 'quit' ? 4 : answers.smokingStatus === 'current_light' ? 2 : 1;
  const alcoholLevel: 1 | 2 | 3 | 4 =
    answers.alcoholFreq === 'never' ? 4 : answers.alcoholFreq === 'occasional' ? 3 : answers.alcoholFreq === 'weekly_excess' ? 2 : 1;
  const stressLevel: 1 | 2 | 3 | 4 =
    mentalHealth.phq9Score >= 15 || mentalHealth.gad7Score >= 15
      ? 1
      : mentalHealth.phq9Score >= 10 || mentalHealth.gad7Score >= 10
        ? 2
        : mentalHealth.phq9Score >= 5 || mentalHealth.gad7Score >= 5
          ? 3
          : 4;

  const updatedLifestyle: LifestyleItem[] = [
    {
      key: 'diet',
      label: '膳食结构',
      level: gradeToLevel(dietGrade),
      levelLabel: dietGrade,
      gapText: `膳食评分 ${dietScore}/100；${answers.saltOilPreference === 'heavy' ? '需重点控盐控油、减少外卖' : answers.wholeGrainRatio === 'low' ? '建议将全谷杂豆比例提升至主食 1/3' : '整体结构较均衡，继续保持每日深色蔬菜'}。`,
      source: '在线健康问卷（FFQ）',
    },
    {
      key: 'activity',
      label: '体力活动',
      level: gradeToLevel(activityGrade),
      levelLabel: activityGrade,
      gapText: `等效中等强度运动 ${weeklyModerateEqMinutes} 分钟/周（${activityMetPerWeek} MET-min），日均静坐 ${answers.sedentaryHoursPerDay} 小时。`,
      source: '国际体力活动问卷（IPAQ-SF）',
    },
    {
      key: 'smoking',
      label: '烟草暴露',
      level: smokeLevel,
      levelLabel: smokeLevel === 4 ? '优' : smokeLevel === 2 ? '一般' : '差',
      gapText:
        answers.smokingStatus === 'never'
          ? '无吸烟习惯，持续保持远离二手烟。'
          : answers.smokingStatus === 'quit'
            ? '已成功戒烟，心脑血管保护效益持续累积。'
            : '存在烟草暴露，建议预约戒烟门诊制定减量与替代方案。',
      source: '健康行为问卷',
    },
    {
      key: 'alcohol',
      label: '饮酒控制',
      level: alcoholLevel,
      levelLabel: alcoholLevel === 4 ? '优' : alcoholLevel === 3 ? '良好' : alcoholLevel === 2 ? '一般' : '差',
      gapText:
        alcoholLevel >= 3
          ? '饮酒控制良好，继续避免空腹及过量饮酒。'
          : '饮酒频次偏高，建议逐步减量至每周不超过 1 次并避免烈酒。',
      source: '健康行为问卷',
    },
    {
      key: 'sleep',
      label: '睡眠质量',
      level: gradeToLevel(sleepGrade),
      levelLabel: sleepGrade,
      gapText: `睡眠困扰指数 ${sleepScore}/12；${answers.nightWakeOrSnore >= 2 ? '存在频繁夜醒/打鼾，建议排查睡眠呼吸暂停' : sleepScore >= 5 ? '建议固定就寝时间并睡前 1 小时远离屏幕' : '睡眠节律与恢复质量较佳'}。`,
      source: 'PSQI 核心睡眠筛查',
    },
    {
      key: 'stress',
      label: '情绪与心理',
      level: stressLevel,
      levelLabel: stressLevel === 4 ? '优' : stressLevel === 3 ? '良好' : stressLevel === 2 ? '一般' : '差',
      gapText: `PHQ-9 ${mentalHealth.phq9Score} 分（${mentalHealth.phq9Level}）、GAD-7 ${mentalHealth.gad7Score} 分（${mentalHealth.gad7Level}）。`,
      source: 'PHQ-9 / GAD-7 标准量表',
    },
  ];

  // 7. Build Actionable Combined Interventions
  const interventions: CombinedIntervention[] = [];

  // 7a. Urgent Medical Follow-up (Safety Gate / Critical BP / High CDRS + FPG / Mental Health Flag)
  if (!exerciseGate.eligible) {
    interventions.push({
      id: 'int-safety-gate',
      category: 'medical_followup',
      priority: 'urgent',
      title: '暂缓进阶运动并优先完成心血管/代谢专科评估',
      rationale: `${exerciseGate.reason} 结合本次问卷结果，需在血压或血糖平稳控制后再启动结构化运动处方。`,
      actionSteps: [
        '24–48 小时内联系心血管内科或内分泌科复诊调整方案',
        '每日早晚各静坐 5 分钟测量家庭血压并拍照/同步记录',
        '当前仅保留室内平地缓步活动，避免晨起急剧用力与负重屏气',
      ],
      targetDept: sbp !== null && sbp >= 160 ? '心血管内科' : '内分泌科',
      targetTimeframe: '1周',
      weeklyTaskTemplate: {
        goalTitle: '血压安全监测',
        actionText: '每日早晚静坐 5 分钟测量并记录血压，遵医嘱规律服药',
      },
    });
  }

  if (cdrs.isHighRisk || (fpg !== null && fpg >= 6.1)) {
    interventions.push({
      id: 'int-diabetes-ogtt',
      category: 'medical_followup',
      priority: fpg !== null && fpg >= 6.8 ? 'urgent' : 'high',
      title: '启动糖尿病高危两步法精准筛查（OGTT + HbA1c）',
      rationale: `中国糖尿病风险评分（CDRS）达 ${cdrs.score} 分（≥25 分为高危），${cdrs.examCrossCheckNote}`,
      actionSteps: [
        '1 个月内前往内分泌科完成 75g 口服葡萄糖耐量试验（OGTT）与糖化血红蛋白检测',
        '将白米饭/白面条的 1/3–1/2 替换为燕麦、糙米或杂豆类低升糖主食',
        '主餐遵循“先吃蔬菜 → 再吃蛋白质 → 最后吃主食”进餐顺序平缓餐后血糖',
      ],
      targetDept: '内分泌科',
      targetTimeframe: '1月',
      weeklyTaskTemplate: {
        goalTitle: '控糖主食置换',
        actionText: '每日至少两餐用全谷杂豆替代 1/3 精白主食，不喝含糖饮料',
      },
    });
  }

  if (mentalHealth.psychFlag !== 'none') {
    interventions.push({
      id: 'int-mental-support',
      category: 'sleep_mental',
      priority: mentalHealth.psychFlag === 'protected_channel' ? 'urgent' : 'high',
      title:
        mentalHealth.psychFlag === 'protected_channel'
          ? '心理安全保护通道 · 心身医学科优先支持'
          : '情绪压力疏导与两周心理复评',
      rationale: `PHQ-9 得分为 ${mentalHealth.phq9Score} 分（${mentalHealth.phq9Level}），GAD-7 得分为 ${mentalHealth.gad7Score} 分（${mentalHealth.gad7Level}）。本项数据默认仅本人与医师可见。`,
      actionSteps:
        mentalHealth.psychFlag === 'protected_channel'
          ? [
              '尽快预约三甲医院心身医学科或临床心理门诊接受规范评估',
              '如情绪剧烈波动请随时拨打心理援助热线 400-161-9995（24小时）',
              '避免独处熬夜，允许自己暂缓高压事务并寻求信任的专业人员陪伴',
            ]
          : [
              '每日睡前进行 10–15 分钟腹式呼吸或正念冥想降低交感神经兴奋',
              '固定每日户外日照与轻快步 20 分钟，减少睡前社交媒体刷屏',
              '2 周后再次完成 PHQ-9 / GAD-7 自评追踪变化趋势',
            ],
      targetDept: '心身医学科',
      targetTimeframe: mentalHealth.psychFlag === 'protected_channel' ? '1周' : '1月',
      weeklyTaskTemplate: {
        goalTitle: '情绪减压与正念放松',
        actionText: '每日完成 15 分钟腹式呼吸放松，记录情绪平稳度',
      },
    });
  }

  // 7b. Diet & Metabolic Interventions
  if (dietScore < 75 || (sbp !== null && sbp >= 140) || (ldlc !== null && ldlc >= 3.4)) {
    const isBpHigh = sbp !== null && sbp >= 140;
    interventions.push({
      id: 'int-diet-dash',
      category: 'diet_metabolic',
      priority: 'high',
      title: isBpHigh ? 'DASH 得舒低钠饮食与餐盘重构' : '中国居民平衡膳食与控脂优化',
      rationale: `本次膳食得分 ${dietScore}/100，${answers.saltOilPreference === 'heavy' ? '高盐重油饮食与血压/血脂偏高形成明显叠加。' : '通过提升蔬果、全谷物并减少隐形盐糖可进一步降低代谢负担。'}`,
      actionSteps: [
        '使用定量限盐勺将每日食盐控制在 5g 以内，外卖选择清汤/酱料分装',
        '每日保证深色绿叶蔬菜 ≥300g，每周摄入深海鱼或豆制品 ≥3 次',
        answers.alcoholFreq === 'weekly_excess' || answers.alcoholFreq === 'daily'
          ? '严格限酒：本周饮酒不超过 1 次且不喝高度白酒，保护血压与尿酸'
          : '用白开水或淡茶替代含糖饮料与奶茶，晚餐距睡眠间隔 ≥3 小时',
      ],
      weeklyTaskTemplate: {
        goalTitle: '低钠高纤餐盘达标',
        actionText: '每日食盐 ≤5g 且深色蔬菜 ≥300g，晚餐不吃夜宵',
      },
    });
  }

  // 7c. Exercise & Sedentary Behavior (only if Safety Gate passes!)
  if (exerciseGate.eligible && (!activityMeetsGuideline || (bmi !== null && bmi >= 24))) {
    interventions.push({
      id: 'int-exercise-ipaq',
      category: 'exercise_behavior',
      priority: 'high',
      title: '12 周渐进有氧处方与“每小时起身”反久坐计划',
      rationale: `问卷显示每周中等强度等效运动 ${weeklyModerateEqMinutes} 分钟（目标 ≥150 分钟），日均静坐 ${answers.sedentaryHoursPerDay} 小时；您已通过运动前心血管安全筛查。`,
      actionSteps: [
        '每周安排 4–5 次、每次 30–40 分钟快走、骑行或游泳（能说话但不能唱歌的强度）',
        '每周增加 2 次抗阻训练（弹力带、靠墙静蹲或俯卧撑），提升基础代谢率',
        '工作日设置每 50 分钟起身拉伸或走动 3 分钟的提醒，打破连续久坐',
      ],
      weeklyTaskTemplate: {
        goalTitle: '有氧运动与反久坐打卡',
        actionText: '当日完成 30 分钟中等强度快走，且久坐每小时起身活动',
      },
    });
  }

  // 7d. Sleep & Medication Adherence
  if (sleepScore >= 5 || answers.nightWakeOrSnore >= 2) {
    interventions.push({
      id: 'int-sleep-hygiene',
      category: 'sleep_mental',
      priority: answers.nightWakeOrSnore >= 2 && sbp !== null && sbp >= 140 ? 'high' : 'routine',
      title: answers.nightWakeOrSnore >= 2 ? '打鼾/睡眠呼吸暂停排查与节律重建' : '睡眠卫生优化与作息节律重建',
      rationale: `PSQI 核心困扰指数 ${sleepScore}/12，${answers.nightWakeOrSnore >= 2 ? '夜间频繁打鼾或醒来易导致隐匿性缺氧与晨峰血压升高。' : '睡眠不足会升高皮质醇并削弱次日血糖与食欲控制。'}`,
      actionSteps: [
        '固定每日 23:00 前就寝与起床时间（含周末），午睡不超过 30 分钟',
        '下午 14:00 后避免咖啡与浓茶，睡前 1 小时关闭强光电子屏幕',
        answers.nightWakeOrSnore >= 2
          ? '采取侧卧睡姿并减重 5%，必要时至呼吸/睡眠门诊行多导睡眠监测（PSG）'
          : '若入睡超过 30 分钟仍清醒，可起身阅读纸质书待有睡意再回床',
      ],
      targetDept: answers.nightWakeOrSnore >= 2 ? '睡眠医学/呼吸科' : undefined,
      targetTimeframe: answers.nightWakeOrSnore >= 2 ? '1月' : undefined,
    });
  }

  if (answers.medicationAdherence === 'occasional_miss' || answers.medicationAdherence === 'often_miss') {
    interventions.push({
      id: 'int-med-adherence',
      category: 'medical_followup',
      priority: 'high',
      title: '慢病规律用药管理与亲友提醒联动',
      rationale: '问卷提示存在漏服或自行停药现象，容易引发血压/血糖反跳性波动。',
      actionSteps: [
        '使用七日分格药盒并在手机/家庭档案设置固定服药闹钟',
        '切勿因单次自测数值正常而自行停药，任何调量需由主诊医生确认',
        '可将服药提醒同步给家庭照护人共同督促',
      ],
      weeklyTaskTemplate: {
        goalTitle: '规律遵医嘱服药',
        actionText: '按时完成当日慢病处方用药，无漏服与自行减量',
      },
    });
  }

  // 7e. Occupational Exposure Evaluation (职业暴露与岗位负荷评估)
  const occ = answers.occupationalExposure;
  const OCC_LABEL_MAP: Record<string, string> = {
    sedentary_screen: '长期久坐与高频视屏',
    night_shift: '夜班/倒班作息紊乱',
    noise: '生产噪声/机械振动',
    dust_chemical: '粉尘/化学试剂接触',
    heavy_manual: '重体力/颈腰椎负荷',
    high_stress: '高压脑力与频繁出差',
  };
  const activeExposures = (occ?.exposures ?? []).filter((e) => e !== 'none');
  const exposureLabels = activeExposures.map((e) => OCC_LABEL_MAP[e] || e);
  const workHoursLabel =
    occ?.workHoursPerDay === 'over_10'
      ? '日均 >10 小时（长期高负荷）'
      : occ?.workHoursPerDay === '8_to_10'
        ? '日均 8–10 小时（轻度超时）'
        : '日均 ≤8 小时（节律规律）';

  const hasHazardExposure =
    activeExposures.includes('dust_chemical') ||
    activeExposures.includes('noise') ||
    activeExposures.includes('night_shift');
  const occScore =
    activeExposures.length * 2 +
    (hasHazardExposure ? 2 : 0) +
    (occ?.workHoursPerDay === 'over_10' ? 2 : occ?.workHoursPerDay === '8_to_10' ? 1 : 0) +
    (occ?.protectiveGearUse === 'rarely' ? 2 : occ?.protectiveGearUse === 'sometimes' ? 1 : 0);

  const occLevel: '低负荷' | '中度职业暴露' | '高风险职业暴露' =
    occScore >= 6 ? '高风险职业暴露' : occScore >= 3 ? '中度职业暴露' : '低负荷';

  const protectionNote =
    occ?.protectiveGearUse === 'rarely'
      ? '当前防护与工间放松明显不足，需立即建立岗位防护习惯。'
      : occ?.protectiveGearUse === 'sometimes'
        ? '防护执行尚不规律，建议结合小程序定时提醒固化防护动作。'
        : '岗位基础防护意识良好，请持续保持。';

  const synergyAdvice =
    occLevel === '高风险职业暴露'
      ? '多项职业暴露与代谢/心血管或呼吸骨骼负担高度叠加，建议列入企业重点岗位护航并定期执行专项职业健康复查。'
      : occLevel === '中度职业暴露'
        ? '存在久坐、超时或轻度环境负荷，建议工间每 50 分钟起身拉伸 3 分钟并优化下班后恢复节律。'
        : '当前职业暴露负荷较低，维持规律作息与常规年度体检即可。';

  const occupationalHealth = {
    level: occLevel,
    exposureLabels: exposureLabels.length > 0 ? exposureLabels : ['无明显特殊职业暴露'],
    workHoursLabel,
    protectionNote,
    synergyAdvice,
  };

  if (occLevel !== '低负荷') {
    questionnaireFactors.push(`职业暴露：${occLevel}（${exposureLabels.join('、') || workHoursLabel}）`);
    interventions.push({
      id: 'int-occupational-protect',
      category: 'exercise_behavior',
      priority: occLevel === '高风险职业暴露' ? 'high' : 'routine',
      title: `职业暴露防护与岗位负荷减压（${occLevel}）`,
      rationale: `问卷检出「${exposureLabels.join('、') || workHoursLabel}」，${protectionNote}`,
      actionSteps: [
        activeExposures.includes('dust_chemical') || activeExposures.includes('noise')
          ? '作业期间全程规范佩戴防尘口罩/防噪耳塞，并按年度完成专项职业健康体检（肺功能/纯音测听）'
          : '优化显示器高度与腰靠支撑，严格执行“连续伏案 50 分钟起身拉伸 3 分钟”防颈腰椎劳损',
        activeExposures.includes('night_shift')
          ? '倒班后采用遮光眼罩保证连续补觉，夜班期间避免高糖油炸夜宵以保护血压与血糖'
          : '下班后保留 30 分钟无工作消息的过渡减压时段，降低交感神经持续亢奋',
      ],
      targetDept:
        activeExposures.includes('dust_chemical') || activeExposures.includes('noise')
          ? '职业病与呼吸/耳鼻喉专科'
          : '康复医学科 / 健康管理科',
      targetTimeframe: occLevel === '高风险职业暴露' ? '3月' : '6月',
    });
  }

  if (interventions.length === 0) {
    interventions.push({
      id: 'int-keep-healthy',
      category: 'exercise_behavior',
      priority: 'routine',
      title: '继续保持优质健康习惯并按年度复查',
      rationale: '本次问卷评分与体检客观指标均表现优异，生活方式各维度处于健康保护区间。',
      actionSteps: [
        '继续维持每周 ≥150 分钟有氧运动与清淡高纤膳食结构',
        '每 6–12 个月复查一次血压、空腹血糖及血脂四项',
      ],
      targetDept: '健康管理科',
      targetTimeframe: '6月',
    });
  }

  return {
    generatedAt,
    cdrs,
    cardiometabolic: {
      stratum,
      stratumLabel,
      examFactors: examFactors.length > 0 ? examFactors : ['近期核心体检指标均在参考范围内'],
      questionnaireFactors: questionnaireFactors.length > 0 ? questionnaireFactors : ['未检出显著高危生活方式风险因子'],
      synergyFindings,
    },
    lifestyleScores: {
      dietScore,
      dietGrade,
      activityMetPerWeek,
      weeklyModerateEqMinutes,
      activityMeetsGuideline,
      activityGrade,
      sleepScore,
      sleepGrade,
    },
    mentalHealth,
    exerciseGate,
    occupationalHealth,
    updatedLifestyle,
    interventions,
  };
}
