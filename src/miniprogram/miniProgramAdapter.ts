import type {
  HealthDatabase,
  HealthMember,
  IndicatorRecord,
  PriorityItem,
  RecheckItem,
} from '../types/health';
import { computeMemberSummary, evaluateExerciseSafety } from '../core/healthEngine';
import { createSeedDatabase } from '../../server/seedData';

export interface MiniProgramHomeSummary {
  memberId: string;
  memberName: string;
  archiveNo: string;
  relation: string;
  sex: 'M' | 'F';
  age: number;
  examDate: string;
  preferredLargeFont: boolean;
  oneLiner: string;
  counts: ReturnType<typeof computeMemberSummary>['counts'];
  needAttentionCount: number;
  openCriticalAlertsCount: number;
  topPriorities: PriorityItem[];
  keyIndicators: IndicatorRecord[];
  exerciseGateEligible: boolean;
  exerciseGateReason?: string;
  weeklyProgress: {
    completed: number;
    total: number;
    pct: number;
  };
  pendingRechecks: RecheckItem[];
  latestCdrsScore: number | null;
  latestCardioStratum: string | null;
}

export interface MiniProgramFamilyCard {
  memberId: string;
  name: string;
  age: number;
  sex: 'M' | 'F';
  relation: string;
  examDate: string;
  needAttentionCount: number;
  criticalCount: number;
  keyMetricText: string;
  receiveCriticalAlerts: boolean;
  /** Strictly honors Doc 1 §6.7: never leak PHQ-9/psych details in family overview */
  psychIsolatedNotice: boolean;
}

/**
 * Transforms the shared backend HealthDatabase into a lightweight, privacy-safe
 * Mini Program view model for mobile rendering (both H5 preview & native WXML).
 */
export function buildMiniProgramMemberSummary(
  db: HealthDatabase,
  memberId: string
): MiniProgramHomeSummary {
  const member: HealthMember =
    db.members.find((m) => m.id === memberId) ?? db.members[0];
  const summary = computeMemberSummary(member);
  const safety = evaluateExerciseSafety(member.indicators, member.exercisePrescription);

  const openCriticalAlertsCount = db.alerts.filter(
    (a) =>
      a.memberId === member.id &&
      a.severity === 'critical' &&
      a.status !== 'resolved' &&
      a.indicatorCode !== 'PHQ9'
  ).length;

  const keyCodes = ['SBP', 'DBP', 'FPG', 'BMI', 'TG', 'LDLC'];
  const keyIndicators = keyCodes
    .map((c) => member.indicators.find((i) => i.code === c))
    .filter((i): i is IndicatorRecord => Boolean(i));

  const totalDays = member.weeklyTasks.reduce((acc, t) => acc + t.days.length, 0);
  const completedDays = member.weeklyTasks.reduce(
    (acc, t) => acc + t.days.filter(Boolean).length,
    0
  );

  const pendingRechecks = db.rechecks.filter(
    (r) => r.memberId === member.id && r.status === 'pending'
  );

  const latestQuiz = member.questionnaireHistory?.[0];

  return {
    memberId: member.id,
    memberName: member.name,
    archiveNo: member.archiveNo,
    relation: member.relationToPrimary.split('（')[0],
    sex: member.sex,
    age: member.age,
    examDate: member.examDate,
    preferredLargeFont: member.preferredLargeFont,
    oneLiner: summary.oneLiner,
    counts: summary.counts,
    needAttentionCount: summary.needAttentionCount,
    openCriticalAlertsCount,
    topPriorities: summary.priorities.slice(0, 3),
    keyIndicators: keyIndicators.length > 0 ? keyIndicators : member.indicators.slice(0, 4),
    exerciseGateEligible: safety.eligible,
    exerciseGateReason: safety.blockReason,
    weeklyProgress: {
      completed: completedDays,
      total: totalDays,
      pct: totalDays > 0 ? Math.round((completedDays / totalDays) * 100) : 0,
    },
    pendingRechecks,
    latestCdrsScore: latestQuiz ? latestQuiz.assessment.cdrs.score : null,
    latestCardioStratum: latestQuiz ? latestQuiz.assessment.cardiometabolic.stratumLabel : null,
  };
}

/**
 * Builds privacy-safe family care cards for the Mini Program Family tab.
 */
export function buildMiniProgramFamilyCards(db: HealthDatabase): MiniProgramFamilyCard[] {
  return db.members.map((m) => {
    const summary = computeMemberSummary(m);
    const sbp = m.indicators.find((i) => i.code === 'SBP' && !i.needsReview);
    const fpg = m.indicators.find((i) => i.code === 'FPG' && !i.needsReview);
    const bmd = m.indicators.find((i) => i.code === 'BMD_T' && !i.needsReview);

    const parts: string[] = [];
    if (sbp?.value != null) parts.push(`收缩压 ${sbp.value} mmHg`);
    if (fpg?.value != null) parts.push(`血糖 ${fpg.value} mmol/L`);
    if (parts.length < 2 && bmd?.value != null) parts.push(`骨密度 T值 ${bmd.value}`);

    const link = db.familyLinks.find(
      (l) => l.toMemberId === m.id || l.fromMemberId === m.id
    );

    return {
      memberId: m.id,
      name: m.name,
      age: m.age,
      sex: m.sex,
      relation: m.relationToPrimary.split('（')[0],
      examDate: m.examDate,
      needAttentionCount: summary.needAttentionCount,
      criticalCount: summary.counts.critical,
      keyMetricText: parts.join(' · ') || '基础建档已完成',
      receiveCriticalAlerts: link ? link.permissions.receiveCriticalAlerts : true,
      psychIsolatedNotice: true,
    };
  });
}

/**
 * Creates an isolated standalone Mock HealthDatabase for WeChat Mini Program
 * offline preview/testing without touching backend storage.
 */
export function createMiniProgramMockDatabase(): HealthDatabase {
  const mockDb = createSeedDatabase();
  mockDb.org.name = '万佳健康小程序（离线模拟库）';
  return mockDb;
}
