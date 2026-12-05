import type {
  AlertRule,
  DeltaToward,
  ExercisePrescription,
  HealthMember,
  IndicatorDirection,
  IndicatorRecord,
  IndicatorStatus,
  IndicatorSystem,
  PriorityItem,
  QualityFlag,
} from '../types/health';

export interface LimitSpec {
  hardMin: number;
  hardMax: number;
  softMin?: number;
  softMax?: number;
  criticalLow?: number;
  criticalHigh?: number;
}

/**
 * Clinical data quality bounds & institutional critical thresholds
 * Grounded in Doc 1 §6.2 & §9.1 (e.g. TG < 0.2 triggers SOFT_LIMIT as seen in P30 0.17 mmol/L).
 */
export const CLINICAL_LIMITS: Record<string, LimitSpec> = {
  SBP: { hardMin: 40, hardMax: 300, softMin: 70, softMax: 240, criticalLow: 80, criticalHigh: 180 },
  DBP: { hardMin: 20, hardMax: 200, softMin: 40, softMax: 150, criticalLow: 50, criticalHigh: 110 },
  FPG: { hardMin: 0.5, hardMax: 50, softMin: 2.0, softMax: 30, criticalLow: 2.8, criticalHigh: 15.0 },
  HBA1C: { hardMin: 2.5, hardMax: 22, softMin: 3.5, softMax: 16, criticalHigh: 11.0 },
  TG: { hardMin: 0.05, hardMax: 40, softMin: 0.2, softMax: 15, criticalHigh: 11.3 },
  TC: { hardMin: 1.0, hardMax: 20, softMin: 2.0, softMax: 12, criticalHigh: 9.0 },
  LDLC: { hardMin: 0.2, hardMax: 15, softMin: 0.5, softMax: 8.5, criticalHigh: 6.5 },
  HDLC: { hardMin: 0.1, hardMax: 6.0, softMin: 0.3, softMax: 3.5 },
  BMI: { hardMin: 8, hardMax: 100, softMin: 13, softMax: 55 },
  WAIST: { hardMin: 40, hardMax: 200, softMin: 50, softMax: 150 },
  UA: { hardMin: 50, hardMax: 1200, softMin: 100, softMax: 800, criticalHigh: 600 },
  ALT: { hardMin: 1, hardMax: 2000, softMin: 3, softMax: 500, criticalHigh: 200 },
  CREA: { hardMin: 15, hardMax: 1500, softMin: 25, softMax: 600, criticalHigh: 300 },
  BMD_T: { hardMin: -6.0, hardMax: 4.5, softMin: -4.5, softMax: 3.0 },
  HR: { hardMin: 25, hardMax: 240, softMin: 40, softMax: 180, criticalLow: 45, criticalHigh: 130 },
};

export interface ValidationResult {
  valid: boolean;
  blocked: boolean;
  flag?: Omit<QualityFlag, 'id'>;
}

/**
 * 5-Layer Clinical Data Quality Check (Doc 1 §6.2):
 * 1. Hard limit -> blocks calculation
 * 2. Soft limit -> flags as '待复核', excluded from risk scoring
 * 3. Cross-field consistency (e.g. SBP <= DBP)
 * 4. Time-series jump (>20% BMI change within 30 days)
 */
export function validateMeasurement(params: {
  code: string;
  name: string;
  value: number;
  unit: string;
  date: string;
  pairedDbp?: number;
  previous?: { value: number; date: string };
}): ValidationResult {
  const { code, name, value, unit, date, pairedDbp, previous } = params;

  if (!Number.isFinite(value)) {
    return {
      valid: false,
      blocked: true,
      flag: {
        code: 'HARD_LIMIT',
        indicatorCode: code,
        indicatorName: name,
        value: 0,
        unit,
        date,
        note: '数值无效，已拦截',
      },
    };
  }

  const limits = CLINICAL_LIMITS[code];
  if (limits) {
    if (value < limits.hardMin || value > limits.hardMax) {
      return {
        valid: false,
        blocked: true,
        flag: {
          code: 'HARD_LIMIT',
          indicatorCode: code,
          indicatorName: name,
          value,
          unit,
          date,
          note: `超出物理合理范围 (${limits.hardMin}–${limits.hardMax} ${unit})，已拦截不进入计算`,
        },
      };
    }

    if (
      (limits.softMin !== undefined && value < limits.softMin) ||
      (limits.softMax !== undefined && value > limits.softMax)
    ) {
      return {
        valid: true,
        blocked: false,
        flag: {
          code: 'SOFT_LIMIT',
          indicatorCode: code,
          indicatorName: name,
          value,
          unit,
          date,
          note: `低于或高于常规软限 (${limits.softMin ?? '—'}–${limits.softMax ?? '—'} ${unit})，已标“待复核”且不参与风险模型`,
        },
      };
    }
  }

  // Consistency check: SBP must be strictly greater than DBP
  if (code === 'SBP' && pairedDbp !== undefined && value <= pairedDbp) {
    return {
      valid: false,
      blocked: true,
      flag: {
        code: 'CONSISTENCY',
        indicatorCode: code,
        indicatorName: name,
        value,
        unit,
        date,
        note: `收缩压 (${value}) 不得小于等于舒张压 (${pairedDbp})，请核对录入`,
      },
    };
  }

  // Time-series sudden jump check for BMI/Waist within 30 days
  if ((code === 'BMI' || code === 'WAIST') && previous && previous.value > 0) {
    const dayDiff = Math.abs(
      (new Date(date).getTime() - new Date(previous.date).getTime()) / (1000 * 60 * 60 * 24)
    );
    const relChange = Math.abs(value - previous.value) / previous.value;
    if (dayDiff <= 30 && relChange > 0.2) {
      return {
        valid: true,
        blocked: false,
        flag: {
          code: 'TIME_SERIES',
          indicatorCode: code,
          indicatorName: name,
          value,
          unit,
          date,
          note: `30 天内变化幅度达 ${Math.round(relChange * 100)}%，已标“待复核”`,
        },
      };
    }
  }

  return { valid: true, blocked: false };
}

/**
 * Evaluates clinical status & direction for an indicator value.
 */
export function evaluateIndicatorStatus(
  code: string,
  value: number | null,
  ref: IndicatorRecord['ref'],
  needsReview = false
): { status: IndicatorStatus; direction: IndicatorDirection } {
  if (value === null || !Number.isFinite(value)) {
    return { status: 'missing', direction: 'normal' };
  }
  if (needsReview) {
    return { status: 'review', direction: 'normal' };
  }

  const limits = CLINICAL_LIMITS[code];
  if (limits) {
    if (limits.criticalHigh !== undefined && value >= limits.criticalHigh) {
      return { status: 'critical', direction: 'high' };
    }
    if (limits.criticalLow !== undefined && value <= limits.criticalLow) {
      return { status: 'critical', direction: 'low' };
    }
  }

  if (ref.high !== null && value > ref.high) {
    const span = ref.low !== null ? Math.max(ref.high - ref.low, 0.1) : Math.max(ref.high * 0.2, 0.1);
    const excessRatio = (value - ref.high) / span;
    // Slight border elevation -> attention; clear elevation -> abnormal
    const status: IndicatorStatus = excessRatio < 0.15 ? 'attention' : 'abnormal';
    return { status, direction: 'high' };
  }

  if (ref.low !== null && value < ref.low) {
    // Higher-is-better metrics (like HDL-C or BMD T-score) below low bound are abnormal/attention
    if (ref.polarity === 'higher_better') {
      return { status: 'abnormal', direction: 'low' };
    }
    return { status: 'low', direction: 'low' };
  }

  return { status: 'normal', direction: 'normal' };
}

/**
 * Evaluates delta direction relative to clinical target (Doc 2 §7.7):
 * Solves "up is always red" misconception (e.g. HDL-C rising is good; BMI falling from 29.4->27.4 is good).
 */
export function evaluateDeltaToward(
  current: number,
  previous: number,
  ref: IndicatorRecord['ref']
): { abs: number; toward: DeltaToward } {
  const abs = Number((current - previous).toFixed(2));
  if (Math.abs(abs) < 0.001) {
    return { abs: 0, toward: 'neutral' };
  }

  if (ref.polarity === 'lower_better') {
    const high = ref.high ?? 0;
    // If both are inside normal and low bound exists, moving mildly is neutral
    if (ref.low !== null && current >= ref.low && current <= high && previous >= ref.low && previous <= high) {
      return { abs, toward: 'neutral' };
    }
    return { abs, toward: abs < 0 ? 'toward_target' : 'away_from_target' };
  }

  if (ref.polarity === 'higher_better') {
    const low = ref.low ?? 0;
    if (current >= low && previous >= low && abs > 0) {
      return { abs, toward: 'toward_target' };
    }
    return { abs, toward: abs > 0 ? 'toward_target' : 'away_from_target' };
  }

  // Range polarity (e.g., BMI 18.5-23.9): compare distance to midpoint/bounds
  const low = ref.low ?? 0;
  const high = ref.high ?? low;
  const distToRange = (v: number) => (v < low ? low - v : v > high ? v - high : 0);
  const dCurr = distToRange(current);
  const dPrev = distToRange(previous);
  if (dCurr < dPrev) return { abs, toward: 'toward_target' };
  if (dCurr > dPrev) return { abs, toward: 'away_from_target' };
  return { abs, toward: 'neutral' };
}

const SYSTEM_META: Record<IndicatorSystem, { label: string; why: string }> = {
  blood_pressure: {
    label: '血压管理',
    why: '血压持续升高会显著增加心脑血管与肾脏负担，及早控制获益明确。',
  },
  glycemia: {
    label: '血糖调节',
    why: '空腹血糖或糖化血红蛋白高于参考范围，提示糖代谢调节异常风险升高。',
  },
  lipids: {
    label: '血脂代谢',
    why: '血脂指标偏离理想区间会加速动脉粥样硬化进程，与心脑血管风险密切相关。',
  },
  weight_metabolic: {
    label: '体重与中心性代谢',
    why: '体重指数或腰围超标与胰岛素抵抗、血压及血脂异常高度共病，适度减重可同步改善多项指标。',
  },
  hepatic_renal: {
    label: '肝肾与尿酸代谢',
    why: '尿酸或肝肾酶学指标偏高需关注代谢负荷，及时调整饮食并定期复查。',
  },
  bone_other: {
    label: '骨骼与专项筛查',
    why: '骨密度或专项筛查指标偏离参考区间，建议结合专科评估预防远期并发症。',
  },
};

/**
 * Top-3 Priority Clustering & Deterministic Ranking Algorithm (Doc 1 §9.2):
 * Step 1: Cluster by physiological system so SBP & DBP don't take 2 slots
 * Step 2: Lexicographic Tiers: T0 (critical, all shown) > T1 (abnormal) > T2 (attention)
 * Step 3: Weighted Score = 0.40*risk + 0.25*deviation + 0.20*modifiable + 0.15*worsening
 */
export function computePriorities(member: HealthMember): PriorityItem[] {
  const candidates = member.indicators.filter(
    (ind) =>
      ind.value !== null &&
      !ind.needsReview &&
      (ind.status === 'critical' || ind.status === 'abnormal' || ind.status === 'attention')
  );

  if (candidates.length === 0) return [];

  const clusters = new Map<IndicatorSystem, IndicatorRecord[]>();
  for (const ind of candidates) {
    const list = clusters.get(ind.system) ?? [];
    list.push(ind);
    clusters.set(ind.system, list);
  }

  const severityWeight = (s: IndicatorStatus) =>
    s === 'critical' ? 3 : s === 'abnormal' ? 2 : s === 'attention' ? 1 : 0;

  const built: PriorityItem[] = [];

  const clinicalLeadPriority: Record<string, number> = {
    SBP: 10,
    FPG: 10,
    BMI: 9,
    TG: 9,
    LDLC: 8,
    BMD_T: 8,
    DBP: 5,
    WAIST: 5,
  };

  for (const [clusterId, items] of clusters.entries()) {
    // Pick most severe, worsening, and clinically leading indicator in cluster as primary
    items.sort((a, b) => {
      const sevDiff = severityWeight(b.status) - severityWeight(a.status);
      if (sevDiff !== 0) return sevDiff;
      const aWorse = a.delta?.toward === 'away_from_target' ? 1 : 0;
      const bWorse = b.delta?.toward === 'away_from_target' ? 1 : 0;
      if (bWorse !== aWorse) return bWorse - aWorse;
      const leadDiff = (clinicalLeadPriority[b.code] ?? 0) - (clinicalLeadPriority[a.code] ?? 0);
      if (leadDiff !== 0) return leadDiff;
      return a.code.localeCompare(b.code);
    });
    const primary = items[0];
    const tier: 'T0' | 'T1' | 'T2' =
      primary.status === 'critical' ? 'T0' : primary.status === 'abnormal' ? 'T1' : 'T2';

    // Deviation 0..1
    let deviation = 0.4;
    if (primary.value !== null) {
      if (primary.ref.high !== null && primary.value > primary.ref.high) {
        deviation = Math.min(1, (primary.value - primary.ref.high) / Math.max(primary.ref.high * 0.3, 1));
      } else if (primary.ref.low !== null && primary.value < primary.ref.low) {
        deviation = Math.min(1, (primary.ref.low - primary.value) / Math.max(primary.ref.low * 0.3, 1));
      }
    }

    // Risk contribution 0..1 based on member's high/moderate_high risks
    const hasHighRisk = member.risks.some((r) => r.applicable && (r.stratum === 'high' || r.stratum === 'moderate_high'));
    const riskContribution =
      clusterId === 'blood_pressure' || clusterId === 'glycemia'
        ? hasHighRisk
          ? 0.92
          : 0.7
        : clusterId === 'lipids' || clusterId === 'weight_metabolic'
          ? 0.72
          : 0.55;

    const modifiability = primary.modifiable ? 0.9 : 0.3;
    const worsening = primary.delta?.toward === 'away_from_target' ? 0.95 : primary.delta?.toward === 'neutral' ? 0.4 : 0.15;

    const score = Number(
      (0.4 * riskContribution + 0.25 * deviation + 0.2 * modifiability + 0.15 * worsening).toFixed(4)
    );

    const statusLabel =
      primary.status === 'critical'
        ? '达到危急处理水平'
        : primary.direction === 'low'
          ? '低于参考范围'
          : '高于参考范围';

    const title =
      items.length > 1
        ? `${SYSTEM_META[clusterId].label}（${items.map((i) => i.name).join('、')}）${statusLabel}`
        : `${primary.name}${statusLabel}`;

    built.push({
      rank: 0,
      tier,
      clusterId,
      title,
      status: primary.status,
      why: primary.interpretation || SYSTEM_META[clusterId].why,
      actions: primary.advice.slice(0, 3),
      followUp: { when: primary.followUpWhen, dept: primary.followUpDept },
      evidence: items.map((i) => ({
        indicator: i.name,
        valueText: `${i.value?.toFixed(i.decimals)} ${i.unit}`.trim(),
        date: i.examDate,
        refSource: i.ref.source,
      })),
      score,
      primaryIndicator: primary,
    });
  }

  const tierOrder = { T0: 0, T1: 1, T2: 2 };
  built.sort(
    (a, b) =>
      tierOrder[a.tier] - tierOrder[b.tier] ||
      b.score - a.score ||
      a.clusterId.localeCompare(b.clusterId)
  );

  // T0 items are ALL pinned on top; fill remaining up to 3 from T1/T2
  const t0 = built.filter((b) => b.tier === 'T0');
  const others = built.filter((b) => b.tier !== 'T0');
  const selected = t0.length >= 3 ? t0 : [...t0, ...others.slice(0, 3 - t0.length)];

  return selected.map((item, idx) => ({ ...item, rank: idx + 1 }));
}

/**
 * Exercise Pre-Screening Safety Gate (Doc 1 §4.P15 & §6.5):
 * Blocks exercise prescription if SBP >= 160, DBP >= 100, or FPG >= 13.9.
 */
export function evaluateExerciseSafety(
  indicators: IndicatorRecord[],
  basePrescription: ExercisePrescription
): ExercisePrescription {
  const sbp = indicators.find((i) => i.code === 'SBP' && !i.needsReview)?.value ?? null;
  const dbp = indicators.find((i) => i.code === 'DBP' && !i.needsReview)?.value ?? null;
  const fpg = indicators.find((i) => i.code === 'FPG' && !i.needsReview)?.value ?? null;

  if (sbp !== null && sbp >= 160) {
    return {
      ...basePrescription,
      eligible: false,
      blockReason: `当前收缩压 ${sbp} mmHg 显著升高（≥160 mmHg），未通过运动前心血管安全筛查。`,
      alternativeAdvice: '请先前往心血管内科评估血压并遵医嘱平稳控制后，再启动进阶运动处方；目前仅建议日常轻度缓步活动。',
    };
  }
  if (dbp !== null && dbp >= 100) {
    return {
      ...basePrescription,
      eligible: false,
      blockReason: `当前舒张压 ${dbp} mmHg 显著升高（≥100 mmHg），未通过运动前安全筛查。`,
      alternativeAdvice: '请先就医评估血压控制方案，待血压稳定后再开始结构化运动训练。',
    };
  }
  if (fpg !== null && fpg >= 13.9) {
    return {
      ...basePrescription,
      eligible: false,
      blockReason: `当前空腹血糖 ${fpg} mmol/L 处于高血糖状态（≥13.9 mmol/L），运动存在酮症风险。`,
      alternativeAdvice: '请先前往内分泌科控制血糖至安全区间后再开始规律运动。',
    };
  }

  return {
    ...basePrescription,
    eligible: true,
    blockReason: undefined,
    alternativeAdvice: undefined,
  };
}

/**
 * Evaluates all enabled alert rules against a newly recorded indicator reading.
 */
export function matchAlertRules(
  code: string,
  value: number,
  rules: AlertRule[]
): AlertRule[] {
  return rules.filter((rule) => {
    if (!rule.enabled || rule.indicatorCode !== code) return false;
    switch (rule.operator) {
      case '>=':
        return value >= rule.threshold;
      case '>':
        return value > rule.threshold;
      case '<=':
        return value <= rule.threshold;
      case '<':
        return value < rule.threshold;
      default:
        return false;
    }
  });
}

export interface RangeBarGeometry {
  domainMin: number;
  domainMax: number;
  refStartPct: number;
  refEndPct: number;
  currentPct: number | null;
  prevPct: number | null;
  targetPct: number | null;
  clippedLow: boolean;
  clippedHigh: boolean;
}

/**
 * Exact RangeBar coordinate math from Doc 2 §7.1:
 * Domain = [min(refLow, v, prev) - 0.35*span, max(refHigh, v, prev) + 0.35*span]
 */
export function computeRangeBarGeometry(params: {
  refLow: number | null;
  refHigh: number | null;
  value: number | null;
  prev?: number | null;
  target?: number | null;
}): RangeBarGeometry {
  const { refLow, refHigh, value, prev = null, target = null } = params;
  const rLow = refLow ?? (refHigh !== null ? Math.max(0, refHigh * 0.4) : 0);
  const rHigh = refHigh ?? (refLow !== null ? refLow * 1.6 : 10);
  const span = Math.max(rHigh - rLow, 0.5);

  const pts = [rLow, rHigh];
  if (value !== null) pts.push(value);
  if (prev !== null) pts.push(prev);

  const rawMin = Math.min(...pts) - 0.35 * span;
  const rawMax = Math.max(...pts) + 0.35 * span;
  // Clamp physiological floor at 0 unless negative reference (like BMD T-score)
  const domainMin = rLow < 0 ? rawMin : Math.max(0, rawMin);
  const domainMax = Math.max(rawMax, domainMin + 0.5);
  const total = domainMax - domainMin;

  const toPct = (x: number) => Math.max(0, Math.min(100, ((x - domainMin) / total) * 100));

  return {
    domainMin: Number(domainMin.toFixed(2)),
    domainMax: Number(domainMax.toFixed(2)),
    refStartPct: refLow === null ? 0 : Number(toPct(rLow).toFixed(2)),
    refEndPct: refHigh === null ? 100 : Number(toPct(rHigh).toFixed(2)),
    currentPct: value !== null ? Number(toPct(value).toFixed(2)) : null,
    prevPct: prev !== null ? Number(toPct(prev).toFixed(2)) : null,
    targetPct: target !== null ? Number(toPct(target).toFixed(2)) : null,
    clippedLow: value !== null && value < domainMin,
    clippedHigh: value !== null && value > domainMax,
  };
}

/**
 * Deterministic PRNG (Mulberry32) & Cover Generative Petal Geometry (Doc 2 §10).
 * Strictly decorative, byte-deterministic per archiveNo, never encodes health data.
 */
function hashString(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function makeMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface CoverPetalLayer {
  paths: string[];
  strokeWidth: number;
  fillOpacity: number;
}

export interface CoverRays {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export function generateCoverPetals(archiveNo: string, orgSalt = 'huikang-2026'): {
  petals: number;
  layers: CoverPetalLayer[];
  rays: CoverRays[];
} {
  const rnd = makeMulberry32(hashString(`${archiveNo}:${orgSalt}`));
  const choices = [8, 10, 12];
  const petals = choices[Math.floor(rnd() * choices.length)];
  const layerCount = 5;
  const r0 = 24;
  const r1 = 82;
  const cx = 100;
  const cy = 100;

  const layers: CoverPetalLayer[] = [];

  for (let i = 0; i < layerCount; i++) {
    const t = i / (layerCount - 1);
    const ease = 1 - (1 - t) ** 2;
    const r = r0 + (r1 - r0) * ease;
    const rotDeg = rnd() * (360 / petals);
    const wob = 0.04 + 0.03 * rnd();
    const paths: string[] = [];

    for (let p = 0; p < petals; p++) {
      const angle = ((rotDeg + (p * 360) / petals) * Math.PI) / 180;
      const rMod = r * (1 + (p % 2 === 0 ? wob : -wob * 0.6));
      const tipX = cx + rMod * Math.cos(angle);
      const tipY = cy + rMod * Math.sin(angle);
      const perp = angle + Math.PI / 2;
      const halfW = rMod * 0.24;
      const midDist = rMod * 0.56;
      const c1x = cx + midDist * Math.cos(angle) + halfW * Math.cos(perp);
      const c1y = cy + midDist * Math.sin(angle) + halfW * Math.sin(perp);
      const c2x = cx + midDist * Math.cos(angle) - halfW * Math.cos(perp);
      const c2y = cy + midDist * Math.sin(angle) - halfW * Math.sin(perp);

      paths.push(
        `M ${cx.toFixed(2)} ${cy.toFixed(2)} Q ${c1x.toFixed(2)} ${c1y.toFixed(2)} ${tipX.toFixed(2)} ${tipY.toFixed(2)} Q ${c2x.toFixed(2)} ${c2y.toFixed(2)} ${cx.toFixed(2)} ${cy.toFixed(2)} Z`
      );
    }

    layers.push({
      paths,
      strokeWidth: Number((1.1 - 0.65 * t).toFixed(2)),
      fillOpacity: Number((0.1 - 0.06 * t).toFixed(2)),
    });
  }

  const rays: CoverRays[] = [];
  for (let deg = 0; deg < 360; deg += 15) {
    const rad = (deg * Math.PI) / 180;
    const len = 5 + rnd() * 7;
    const inner = r1 + 4;
    const outer = inner + len;
    rays.push({
      x1: Number((cx + inner * Math.cos(rad)).toFixed(2)),
      y1: Number((cy + inner * Math.sin(rad)).toFixed(2)),
      x2: Number((cx + outer * Math.cos(rad)).toFixed(2)),
      y2: Number((cy + outer * Math.sin(rad)).toFixed(2)),
    });
  }

  return { petals, layers, rays };
}

/**
 * Counts indicators by status and generates the clinical editorial one-liner summary.
 */
export function computeMemberSummary(member: HealthMember) {
  const counts = {
    total: member.indicators.length,
    normal: 0,
    attention: 0,
    abnormal: 0,
    critical: 0,
    low: 0,
    review: 0,
    missing: 0,
  };

  const vsLast = { improved: 0, worsened: 0, unchanged: 0 };

  for (const ind of member.indicators) {
    counts[ind.status]++;
    if (ind.delta) {
      if (ind.delta.toward === 'toward_target') vsLast.improved++;
      else if (ind.delta.toward === 'away_from_target') vsLast.worsened++;
      else vsLast.unchanged++;
    }
  }

  const needAttentionCount = counts.critical + counts.abnormal + counts.attention + counts.low;
  const priorities = computePriorities(member);

  let oneLiner = '';
  if (counts.critical > 0) {
    const critNames = member.indicators
      .filter((i) => i.status === 'critical')
      .map((i) => i.name)
      .slice(0, 2)
      .join('与');
    oneLiner = `本次共监测 ${counts.total} 项核心指标，其中 ${counts.critical} 项（${critNames}）达到危急水平，请尽快联系专科就医处理。`;
  } else if (needAttentionCount === 0) {
    oneLiner = `本次共监测 ${counts.total} 项核心指标，各项结果均处于参考范围内，请继续保持良好的生活方式并按期复查。`;
  } else {
    const focusNames = priorities
      .slice(0, 2)
      .map((p) => p.primaryIndicator.name)
      .join('与');
    oneLiner = `本次共监测 ${counts.total} 项核心指标，其中 ${needAttentionCount} 项需要关注，建议优先管理${focusNames}。`;
  }

  return { counts, needAttentionCount, vsLast, oneLiner, priorities };
}

/**
 * Builds the versioned Report ViewModel JSON Contract (Doc 1 §8).
 */
export function buildReportViewModel(
  member: HealthMember,
  options: {
    reportType: 'R1' | 'R3' | 'R5';
    typeScale: 'standard' | 'large';
    mode: 'color' | 'mono';
    orgVersions: { rules: string; content: string; template: string };
  }
) {
  const summary = computeMemberSummary(member);
  const exercise = evaluateExerciseSafety(member.indicators, member.exercisePrescription);

  return {
    meta: {
      reportId: `${options.reportType}-${member.examDate.replace(/-/g, '')}-${member.archiveNo}-v${member.reportSignState.version}`,
      type: options.reportType,
      version: member.reportSignState.version,
      generatedAt: new Date().toISOString(),
      versions: options.orgVersions,
      locale: 'zh-CN',
      typeScale: options.typeScale,
      mode: options.mode,
    },
    subject: {
      name: member.name,
      sex: member.sex,
      age: member.age,
      examDate: member.examDate,
      archiveNo: member.archiveNo,
    },
    qualityFlags: member.qualityFlags,
    summary: {
      oneLiner: summary.oneLiner,
      counts: summary.counts,
      score: null, // Per Doc 1 §1.2 & Doc 2 §0: no unvalidated composite score
      vsLast: summary.vsLast,
    },
    priorities: summary.priorities.map((p) => ({
      rank: p.rank,
      tier: p.tier,
      clusterId: p.clusterId,
      title: p.title,
      why: p.why,
      actions: p.actions,
      followUp: p.followUp,
      evidence: p.evidence,
    })),
    indicators: member.indicators.map((i) => ({
      code: i.code,
      name: i.name,
      unit: i.unit,
      value: i.value,
      ref: i.ref,
      status: i.status,
      direction: i.direction,
      prev: i.prev,
      delta: i.delta,
      method: i.method,
      needsReview: Boolean(i.needsReview),
    })),
    risks: member.risks,
    modifiableFactors: member.modifiableFactors,
    prescriptions: {
      diet: {
        eligible: true,
        kcalBand: member.dietPrescription.kcalBand,
        variant: member.dietPrescription.variant,
      },
      exercise: {
        eligible: exercise.eligible,
        reason: exercise.blockReason,
        advice: exercise.alternativeAdvice,
      },
    },
    signature: member.reportSignState,
  };
}
