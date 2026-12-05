import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computePriorities,
  computeRangeBarGeometry,
  evaluateDeltaToward,
  evaluateExerciseSafety,
  evaluateIndicatorStatus,
  generateCoverPetals,
  matchAlertRules,
  validateMeasurement,
} from './healthEngine';
import type { AlertRule, HealthMember, IndicatorRecord } from '../types/health';

const makeIndicator = (overrides: Partial<IndicatorRecord>): IndicatorRecord => ({
  code: 'FPG',
  name: '空腹血糖',
  unit: 'mmol/L',
  system: 'glycemia',
  decimals: 1,
  value: 6.8,
  ref: { low: 3.9, high: 6.1, source: 'LIS', version: '2026-01', polarity: 'lower_better' },
  status: 'abnormal',
  direction: 'high',
  history: [{ date: '2026-10-01', value: 6.8 }],
  method: '己糖激酶法',
  examDate: '2026-10-01',
  interpretation: '高于参考范围',
  advice: ['复查空腹血糖'],
  followUpDept: '内分泌科',
  followUpWhen: '1个月',
  modifiable: true,
  ...overrides,
});

test('validateMeasurement blocks hard limits and flags soft limits like TG 0.17', () => {
  const hard = validateMeasurement({
    code: 'SBP',
    name: '收缩压',
    value: 350,
    unit: 'mmHg',
    date: '2026-11-26',
  });
  assert.equal(hard.blocked, true);
  assert.equal(hard.flag?.code, 'HARD_LIMIT');

  const soft = validateMeasurement({
    code: 'TG',
    name: '甘油三酯',
    value: 0.17,
    unit: 'mmol/L',
    date: '2026-11-26',
  });
  assert.equal(soft.blocked, false);
  assert.equal(soft.valid, true);
  assert.equal(soft.flag?.code, 'SOFT_LIMIT');

  const consistency = validateMeasurement({
    code: 'SBP',
    name: '收缩压',
    value: 85,
    unit: 'mmHg',
    date: '2026-11-26',
    pairedDbp: 90,
  });
  assert.equal(consistency.blocked, true);
  assert.equal(consistency.flag?.code, 'CONSISTENCY');
});

test('evaluateIndicatorStatus assigns critical, abnormal, review, and normal correctly', () => {
  const fpgRef = makeIndicator({}).ref;
  assert.equal(evaluateIndicatorStatus('FPG', 15.6, fpgRef).status, 'critical');
  assert.equal(evaluateIndicatorStatus('FPG', 6.8, fpgRef).status, 'abnormal');
  assert.equal(evaluateIndicatorStatus('FPG', 5.2, fpgRef).status, 'normal');
  assert.equal(evaluateIndicatorStatus('TG', 0.17, fpgRef, true).status, 'review');
  assert.equal(evaluateIndicatorStatus('FPG', null, fpgRef).status, 'missing');
});

test('evaluateDeltaToward distinguishes higher-is-better HDL-C from lower-is-better FPG', () => {
  const hdlDelta = evaluateDeltaToward(1.45, 0.98, {
    low: 1.04,
    high: null,
    source: 'LIS',
    version: '2026',
    polarity: 'higher_better',
  });
  assert.equal(hdlDelta.toward, 'toward_target');

  const fpgDelta = evaluateDeltaToward(6.8, 6.3, {
    low: 3.9,
    high: 6.1,
    source: 'LIS',
    version: '2026',
    polarity: 'lower_better',
  });
  assert.equal(fpgDelta.toward, 'away_from_target');

  const bmiDelta = evaluateDeltaToward(27.4, 29.4, {
    low: 18.5,
    high: 23.9,
    source: '指南',
    version: '2026',
    polarity: 'range',
  });
  assert.equal(bmiDelta.toward, 'toward_target');
});

test('computePriorities clusters SBP and DBP together and pins T0 critical items first', () => {
  const member = {
    indicators: [
      makeIndicator({
        code: 'SBP',
        name: '收缩压',
        system: 'blood_pressure',
        value: 186,
        status: 'critical',
        ref: { low: 90, high: 139, source: '指南', version: '2026', polarity: 'lower_better' },
      }),
      makeIndicator({
        code: 'DBP',
        name: '舒张压',
        system: 'blood_pressure',
        value: 112,
        status: 'critical',
        ref: { low: 60, high: 89, source: '指南', version: '2026', polarity: 'lower_better' },
      }),
      makeIndicator({ code: 'FPG', name: '空腹血糖', system: 'glycemia', value: 6.8, status: 'abnormal' }),
      makeIndicator({
        code: 'TG',
        name: '甘油三酯',
        system: 'lipids',
        value: 0.17,
        status: 'review',
        needsReview: true,
      }),
    ],
    risks: [],
  } as unknown as HealthMember;

  const priorities = computePriorities(member);
  assert.equal(priorities.length, 2);
  assert.equal(priorities[0].tier, 'T0');
  assert.equal(priorities[0].clusterId, 'blood_pressure');
  assert.equal(priorities[0].evidence.length, 2); // SBP & DBP clustered into 1 priority
  assert.equal(priorities[1].clusterId, 'glycemia');
});

test('evaluateExerciseSafety blocks prescription when SBP >= 160', () => {
  const base = {
    eligible: true,
    currentWeek: 2,
    weeklyMinutesTarget: 150,
    phases: [],
    details: [],
    stopSignals: [],
  };
  const unsafe = evaluateExerciseSafety(
    [makeIndicator({ code: 'SBP', value: 168, status: 'abnormal' })],
    base
  );
  assert.equal(unsafe.eligible, false);
  assert.ok(unsafe.blockReason?.includes('160'));

  const safe = evaluateExerciseSafety(
    [makeIndicator({ code: 'SBP', value: 132, status: 'normal' })],
    base
  );
  assert.equal(safe.eligible, true);
});

test('computeRangeBarGeometry matches Doc 2 §7.1 formula for FPG 6.8 (ref 3.9-6.1, prev 6.3)', () => {
  const geom = computeRangeBarGeometry({ refLow: 3.9, refHigh: 6.1, value: 6.8, prev: 6.3 });
  // span = 2.2, 0.35*span = 0.77 => min = 3.13, max = 7.57
  assert.equal(geom.domainMin, 3.13);
  assert.equal(geom.domainMax, 7.57);
  assert.ok(geom.currentPct !== null && geom.prevPct !== null && geom.currentPct > geom.prevPct);
});

test('generateCoverPetals is byte-deterministic for identical archive numbers', () => {
  const a = generateCoverPetals('100012');
  const b = generateCoverPetals('100012');
  const c = generateCoverPetals('100088');
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, c);
});

test('matchAlertRules triggers matching enabled thresholds', () => {
  const rules: AlertRule[] = [
    {
      id: 'r1',
      name: '血压危急值',
      indicatorCode: 'SBP',
      indicatorName: '收缩压',
      unit: 'mmHg',
      operator: '>=',
      threshold: 180,
      severity: 'critical',
      targetGroup: '高血压危急组',
      followUpPlan: '立即电话通知',
      dept: '心血管内科',
      notifyChannels: ['电话', '紧急亲友'],
      enabled: true,
    },
    {
      id: 'r2',
      name: '已停用规则',
      indicatorCode: 'SBP',
      indicatorName: '收缩压',
      unit: 'mmHg',
      operator: '>=',
      threshold: 140,
      severity: 'abnormal',
      targetGroup: '高血压组',
      followUpPlan: '复查',
      dept: '心血管内科',
      notifyChannels: ['短信'],
      enabled: false,
    },
  ];
  const matched = matchAlertRules('SBP', 184, rules);
  assert.equal(matched.length, 1);
  assert.equal(matched[0].id, 'r1');
});
