import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeChineseDiabetesRiskScore,
  evaluateCombinedAssessment,
  evaluateMentalHealthScales,
} from './questionnaireEngine';
import {
  createDefaultAnswers,
  createHealthyPresetAnswers,
  createHighRiskPresetAnswers,
} from './questionnaireBank';
import { createSeedDatabase } from '../../server/seedData';

test('official Chinese Diabetes Risk Score (CDRS) calculates exact itemized points', () => {
  // 41M (+11 age, +2 sex), BMI 27.4 (+3), Waist 96cm (+10), SBP 146 (+7), family history yes (+6) => 39 (>=25 high risk)
  const high = computeChineseDiabetesRiskScore({
    age: 41,
    sex: 'M',
    bmi: 27.4,
    waist: 96,
    sbp: 146,
    fpg: 6.8,
    familyHistoryDiabetes: true,
  });
  assert.equal(high.score, 39);
  assert.equal(high.isHighRisk, true);
  assert.equal(high.breakdown.length, 6);

  // 39F (+8 age, +0 sex), BMI 21.2 (+0), Waist 71cm (+3), SBP 114 (+1), family history no (+0) => 12 (<25 low risk)
  const low = computeChineseDiabetesRiskScore({
    age: 39,
    sex: 'F',
    bmi: 21.2,
    waist: 71,
    sbp: 114,
    fpg: 4.9,
    familyHistoryDiabetes: false,
  });
  assert.equal(low.score, 12);
  assert.equal(low.isHighRisk, false);
});

test('PHQ-9 and GAD-7 scoring triggers protected channel on item 9 positive regardless of total score', () => {
  // Low total score (2), but item 9 = 1 -> MUST trigger protected_channel safety flag
  const item9Positive = evaluateMentalHealthScales([0, 0, 1, 0, 0, 0, 0, 0, 1], [0, 0, 0, 0, 0, 0, 0]);
  assert.equal(item9Positive.phq9Score, 2);
  assert.equal(item9Positive.item9Alert, true);
  assert.equal(item9Positive.psychFlag, 'protected_channel');

  // Moderate PHQ-9 (11) & GAD-7 (10), item 9 = 0 -> mild_notice
  const moderate = evaluateMentalHealthScales([2, 2, 2, 2, 1, 1, 1, 0, 0], [2, 2, 2, 2, 1, 1, 0]);
  assert.equal(moderate.phq9Score, 11);
  assert.equal(moderate.phq9Level, '中度抑郁倾向');
  assert.equal(moderate.gad7Score, 10);
  assert.equal(moderate.gad7Level, '中度焦虑');
  assert.equal(moderate.item9Alert, false);
  assert.equal(moderate.psychFlag, 'mild_notice');
});

test('combined assessment fuses physical exam Exercise Safety Gate with sedentary questionnaire', () => {
  const db = createSeedDatabase();
  const father = db.members.find((m) => m.id === 'mem-chen-jianguo');
  assert.ok(father, 'Seed father record must exist');

  // Even when questionnaire shows low activity, father's exam SBP=184 MUST block exercise prescription
  const answers = createHighRiskPresetAnswers();
  const result = evaluateCombinedAssessment(father, answers);

  assert.equal(result.exerciseGate.eligible, false);
  assert.ok(result.exerciseGate.reason?.includes('184'));
  assert.equal(result.cardiometabolic.stratum, 'high');
  assert.ok(result.interventions.some((i) => i.id === 'int-safety-gate' && i.priority === 'urgent'));
  assert.ok(!result.interventions.some((i) => i.id === 'int-exercise-ipaq'));
});

test('combined assessment detects exam x questionnaire synergy findings and keeps healthy member low risk', () => {
  const db = createSeedDatabase();
  const primary = db.members.find((m) => m.id === 'mem-chen-huier');
  const spouse = db.members.find((m) => m.id === 'mem-lin-wanqing');
  assert.ok(primary && spouse);

  // Primary has exam SBP=146 & FPG=6.8; heavy salt + sugary diet should trigger synergy notes
  const primaryAnswers = {
    ...createDefaultAnswers(),
    familyHistoryDiabetes: true,
    saltOilPreference: 'heavy' as const,
    sugaryFriedFreq: 'almost_daily' as const,
    wholeGrainRatio: 'low' as const,
  };
  const primaryEval = evaluateCombinedAssessment(primary, primaryAnswers);
  assert.equal(primaryEval.cdrs.isHighRisk, true);
  assert.ok(primaryEval.cardiometabolic.synergyFindings.some((s) => s.includes('体检×饮食叠加')));
  assert.ok(primaryEval.cardiometabolic.synergyFindings.some((s) => s.includes('体检×糖代谢叠加')));
  assert.equal(primaryEval.updatedLifestyle.length, 6);

  // Healthy spouse with healthy answers -> low cardiometabolic risk & meets exercise guideline
  const spouseEval = evaluateCombinedAssessment(spouse, createHealthyPresetAnswers());
  assert.equal(spouseEval.cdrs.isHighRisk, false);
  assert.equal(spouseEval.cardiometabolic.stratum, 'low');
  assert.equal(spouseEval.lifestyleScores.activityMeetsGuideline, true);
  assert.equal(spouseEval.mentalHealth.psychFlag, 'none');
});

test('combined assessment evaluates occupational exposure dimension and emits protection intervention', () => {
  const db = createSeedDatabase();
  const primary = db.members.find((m) => m.id === 'mem-chen-huier');
  assert.ok(primary);

  const highOccAnswers = {
    ...createDefaultAnswers(),
    occupationalExposure: {
      exposures: ['night_shift', 'noise', 'sedentary_screen'] as const,
      workHoursPerDay: 'over_10' as const,
      protectiveGearUse: 'rarely' as const,
    },
  };
  const evalResult = evaluateCombinedAssessment(primary, highOccAnswers as unknown as ReturnType<typeof createDefaultAnswers>);
  assert.ok(evalResult.occupationalHealth);
  assert.equal(evalResult.occupationalHealth.level, '高风险职业暴露');
  assert.ok(evalResult.occupationalHealth.exposureLabels.includes('夜班/倒班作息紊乱'));
  assert.ok(evalResult.interventions.some((i) => i.id === 'int-occupational-protect' && i.priority === 'high'));
});
