import { Router } from 'express';
import crypto from 'node:crypto';
import type {
  AlertRule,
  FamilyLink,
  HealthAlert,
  HealthDatabase,
  HealthMember,
  IndicatorRecord,
  QuestionnaireAnswers,
  QuestionnaireEntryChannel,
  QuestionnaireSubmission,
  RecheckItem,
} from '../../src/types/health';
import {
  evaluateDeltaToward,
  evaluateExerciseSafety,
  evaluateIndicatorStatus,
  matchAlertRules,
  validateMeasurement,
} from '../../src/core/healthEngine';
import { evaluateCombinedAssessment } from '../../src/core/questionnaireEngine';
import {
  buildMiniProgramFamilyCards,
  buildMiniProgramMemberSummary,
} from '../../src/miniprogram/miniProgramAdapter';
import {
  getAccessibleMemberIds,
  getFamilyLinkPermissionsForViewer,
  scopeHealthDatabaseForAccount,
} from '../../src/core/enterpriseEngine';
import { getClientIp } from '../security';
import { nowTimestamp, sanitizeText, todayDate, type AuthedRequest, type RouteContext } from './context';

function parseQuestionnaireAnswers(raw: unknown): QuestionnaireAnswers | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  const allowedDiseases = new Set([
    'none',
    'hypertension',
    'diabetes',
    'dyslipidemia',
    'cvd',
    'fatty_liver',
  ]);
  const chronicDiseases = Array.isArray(obj.chronicDiseases)
    ? obj.chronicDiseases.filter((d): d is string => typeof d === 'string' && allowedDiseases.has(d))
    : ['none'];

  const pick = <T extends string>(val: unknown, allowed: readonly T[], fallback: T): T =>
    typeof val === 'string' && (allowed as readonly string[]).includes(val) ? (val as T) : fallback;

  const clampInt = (val: unknown, min: number, max: number, fallback: number): number => {
    const n = Number(val);
    return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : fallback;
  };

  const parseScale = (arr: unknown, len: number): number[] =>
    Array.from({ length: len }, (_, i) => clampInt(Array.isArray(arr) ? arr[i] : 0, 0, 3, 0));

  const allowedExposures = new Set([
    'none',
    'sedentary_screen',
    'night_shift',
    'noise',
    'dust_chemical',
    'heavy_manual',
    'high_stress',
  ]);
  const rawOcc =
    obj.occupationalExposure && typeof obj.occupationalExposure === 'object'
      ? (obj.occupationalExposure as Record<string, unknown>)
      : null;

  const occupationalExposure = rawOcc
    ? {
        exposures: Array.isArray(rawOcc.exposures)
          ? rawOcc.exposures.filter(
              (e): e is string => typeof e === 'string' && allowedExposures.has(e)
            )
          : ['none'],
        workHoursPerDay: pick(
          rawOcc.workHoursPerDay,
          ['under_8', '8_to_10', 'over_10'] as const,
          'under_8'
        ),
        protectiveGearUse: pick(
          rawOcc.protectiveGearUse,
          ['not_applicable', 'always', 'sometimes', 'rarely'] as const,
          'not_applicable'
        ),
      }
    : undefined;

  return {
    chronicDiseases: chronicDiseases.length > 0 ? chronicDiseases : ['none'],
    familyHistoryDiabetes: Boolean(obj.familyHistoryDiabetes),
    familyHistoryHypertension: Boolean(obj.familyHistoryHypertension),
    familyHistoryCvd: Boolean(obj.familyHistoryCvd),
    medicationAdherence: pick(
      obj.medicationAdherence,
      ['none_needed', 'regular', 'occasional_miss', 'often_miss'] as const,
      'none_needed'
    ),
    saltOilPreference: pick(obj.saltOilPreference, ['light', 'moderate', 'heavy'] as const, 'moderate'),
    dailyVegFruit: pick(obj.dailyVegFruit, ['adequate', 'insufficient', 'rare'] as const, 'insufficient'),
    wholeGrainRatio: pick(obj.wholeGrainRatio, ['high', 'medium', 'low'] as const, 'medium'),
    sugaryFriedFreq: pick(
      obj.sugaryFriedFreq,
      ['rare', 'weekly_1_3', 'almost_daily'] as const,
      'weekly_1_3'
    ),
    smokingStatus: pick(
      obj.smokingStatus,
      ['never', 'quit', 'current_light', 'current_heavy'] as const,
      'never'
    ),
    alcoholFreq: pick(
      obj.alcoholFreq,
      ['never', 'occasional', 'weekly_excess', 'daily'] as const,
      'occasional'
    ),
    moderateExerciseDays: clampInt(obj.moderateExerciseDays, 0, 7, 2),
    exerciseMinutesPerSession: clampInt(obj.exerciseMinutesPerSession, 0, 180, 30),
    vigorousExerciseDays: clampInt(obj.vigorousExerciseDays, 0, 7, 0),
    sedentaryHoursPerDay: clampInt(obj.sedentaryHoursPerDay, 1, 18, 8),
    sleepHours: pick(obj.sleepHours, ['under_6', '6_to_7', '7_to_8', 'over_9'] as const, '6_to_7'),
    sleepLatencyOver30: clampInt(obj.sleepLatencyOver30, 0, 3, 0) as 0 | 1 | 2 | 3,
    nightWakeOrSnore: clampInt(obj.nightWakeOrSnore, 0, 3, 0) as 0 | 1 | 2 | 3,
    daytimeFatigue: clampInt(obj.daytimeFatigue, 0, 3, 0) as 0 | 1 | 2 | 3,
    phq9: parseScale(obj.phq9, 9),
    gad7: parseScale(obj.gad7, 7),
    occupationalExposure,
    remarks: sanitizeText(obj.remarks, 240),
  };
}

export function createHealthRouter(ctx: RouteContext): Router {
  const router = Router();
  const { repo, audit, requireAuth, requireRoles } = ctx;

  function scopedState(req: AuthedRequest): HealthDatabase {
    return req.currentAccount
      ? scopeHealthDatabaseForAccount(repo.healthDb, req.currentAccount)
      : repo.healthDb;
  }

  function assertCanAccessMember(
    req: AuthedRequest,
    res: import('express').Response,
    memberId: string,
    action = 'ACCESS_MEMBER'
  ): boolean {
    if (!req.currentAccount) {
      res.status(401).json({ error: '请先登录。' });
      return false;
    }
    const allowed = getAccessibleMemberIds(req.currentAccount, repo.healthDb.members);
    if (!allowed.has(memberId)) {
      audit.record({
        actorId: req.currentAccount.id,
        actorUsername: req.currentAccount.username,
        actorRole: req.currentAccount.role,
        action,
        targetType: 'member',
        targetId: memberId || 'empty',
        outcome: 'deny',
        ip: getClientIp(req),
      });
      res.status(403).json({ error: '权限受限：当前账号无权查看或操作该成员的健康档案。' });
      return false;
    }
    return true;
  }

  function applyAssessmentInterventionsToMember(
    member: HealthMember,
    submission: QuestionnaireSubmission
  ): { addedTasks: number; addedRechecks: number } {
    const db = repo.healthDb;
    let addedTasks = 0;
    let addedRechecks = 0;

    for (const item of submission.assessment.interventions) {
      if (item.weeklyTaskTemplate) {
        const exists = member.weeklyTasks.some(
          (t) => t.goalTitle === item.weeklyTaskTemplate!.goalTitle
        );
        if (!exists) {
          member.weeklyTasks.unshift({
            id: `wt-q-${crypto.randomBytes(3).toString('hex')}`,
            goalTitle: item.weeklyTaskTemplate.goalTitle,
            actionText: item.weeklyTaskTemplate.actionText,
            days: [false, false, false, false, false, false, false],
          });
          addedTasks++;
        }
      }
      if (item.targetDept && item.targetTimeframe) {
        const existsRc = db.rechecks.some(
          (r) => r.memberId === member.id && r.item === item.title && r.status === 'pending'
        );
        if (!existsRc) {
          const daysOffset =
            item.targetTimeframe === '1周'
              ? 7
              : item.targetTimeframe === '1月'
                ? 30
                : item.targetTimeframe === '3月'
                  ? 90
                  : 180;
          const due = new Date(Date.now() + daysOffset * 86400 * 1000);
          const pad = (n: number) => String(n).padStart(2, '0');
          const dueDate = `${due.getFullYear()}-${pad(due.getMonth() + 1)}-${pad(due.getDate())}`;
          db.rechecks.unshift({
            id: `rc-q-${crypto.randomBytes(3).toString('hex')}`,
            memberId: member.id,
            timeframe: item.targetTimeframe,
            dueDate,
            item: item.title,
            dept: item.targetDept,
            reason: `问卷×体检联合风险评估触发（${submission.submittedAt.slice(0, 10)}）`,
            status: 'pending',
          });
          addedRechecks++;
        }
      }
    }

    submission.appliedToPlan = true;
    return { addedTasks, addedRechecks };
  }

  // GET full workspace bootstrap state (strictly RBAC & FamilyLink-permission scoped)
  router.get('/health-state', requireAuth, (req: AuthedRequest, res) => {
    const state = scopedState(req);
    audit.record({
      actorId: req.currentAccount!.id,
      actorUsername: req.currentAccount!.username,
      actorRole: req.currentAccount!.role,
      action: 'READ_HEALTH_STATE',
      targetType: 'health_state',
      targetId: `members:${state.members.length}`,
      outcome: 'allow',
      ip: getClientIp(req),
    });
    res.json(state);
  });

  // GET compact WeChat Mini Program bootstrap payload (shared live backend data, RBAC-scoped)
  router.get('/miniprogram/bootstrap', requireAuth, (req: AuthedRequest, res) => {
    const viewDb = scopedState(req);
    const requestedMemberId = sanitizeText(req.query?.memberId, 40);
    const activeId =
      viewDb.members.find((m) => m.id === requestedMemberId)?.id ?? viewDb.members[0]?.id ?? '';
    res.json({
      org: viewDb.org,
      account: req.currentAccount,
      syncedAt: nowTimestamp(),
      activeMemberId: activeId,
      homeSummary: activeId ? buildMiniProgramMemberSummary(viewDb, activeId) : null,
      familyCards: buildMiniProgramFamilyCards(viewDb),
      sharedEndpoints: {
        login: '/api/auth/login',
        state: '/api/health-state',
        enterprisePortal: '/api/enterprise/portal',
        enterpriseExport: '/api/enterprise/export',
        institutionPortal: '/api/institution/portal',
        bootstrap: '/api/miniprogram/bootstrap',
        recordMeasurement: '/api/members/:id/measurements',
        submitQuestionnaire: '/api/members/:id/questionnaires',
        toggleWeeklyTask: '/api/members/:memberId/weekly-tasks/:taskId',
        toggleRecheck: '/api/rechecks/:id',
        alertAction: '/api/alerts/:id/action',
      },
    });
  });

  // POST add new family member & create kinship link (no hardcoded fallback household!)
  router.post(
    '/members',
    requireAuth,
    requireRoles(['employee', 'institution_admin']),
    (req: AuthedRequest, res) => {
      const db = repo.healthDb;
      const account = req.currentAccount!;
      const name = sanitizeText(req.body?.name, 30);
      const sex = req.body?.sex === 'F' ? 'F' : 'M';
      const age = Number(req.body?.age);
      const phone = sanitizeText(req.body?.phone, 24);
      const relationLabel = sanitizeText(req.body?.relationLabel, 24);
      const receiveCriticalAlerts = Boolean(req.body?.receiveCriticalAlerts ?? true);
      const viewFullReport = Boolean(req.body?.viewFullReport ?? true);
      const viewPsychSensitive =
        account.role === 'institution_admin'
          ? Boolean(req.body?.viewPsychSensitive ?? false)
          : false; // Employees cannot pre-grant themselves psychological sensitive access on new relatives
      const medicalNote = sanitizeText(req.body?.medicalNote, 80);

      if (!name || !relationLabel || !Number.isFinite(age) || age < 0 || age > 120) {
        res.status(400).json({ error: '请填写完整的姓名、亲友关系及合理年龄（0–120 岁）。' });
        return;
      }

      const id = `mem-${crypto.randomBytes(4).toString('hex')}`;
      let householdId = '';
      let primaryId = '';

      if (account.role === 'employee') {
        if (!account.householdId || !account.memberId) {
          res.status(400).json({ error: '当前员工账号尚未绑定个人家庭户籍档案，无法新增家庭成员。' });
          return;
        }
        householdId = account.householdId;
        primaryId = account.memberId;
      } else {
        // institution_admin MUST explicitly specify targetHouseholdId / primaryMemberId or createNewHousehold
        const reqHouseholdId = sanitizeText(req.body?.targetHouseholdId, 60);
        const reqPrimaryId = sanitizeText(req.body?.primaryMemberId, 60);
        const createNewHousehold = Boolean(req.body?.createNewHousehold);

        if (reqPrimaryId) {
          const primaryMember = db.members.find((m) => m.id === reqPrimaryId);
          if (!primaryMember || !primaryMember.householdId) {
            res.status(404).json({ error: '指定的主档案成员不存在或无有效家庭编号。' });
            return;
          }
          primaryId = primaryMember.id;
          householdId = primaryMember.householdId;
        } else if (reqHouseholdId) {
          const existingInHousehold = db.members.find((m) => m.householdId === reqHouseholdId);
          if (!existingInHousehold) {
            res.status(404).json({ error: '指定的家庭档案编号不存在。' });
            return;
          }
          householdId = reqHouseholdId;
          primaryId = existingInHousehold.id;
        } else if (createNewHousehold) {
          householdId = `hh-${id}`;
          primaryId = id;
        } else {
          res.status(400).json({
            error:
              '机构管理员新建成员时，必须显式指定目标家庭编号（targetHouseholdId / primaryMemberId）或传入 createNewHousehold: true。',
          });
          return;
        }
      }

      const archiveNo = String(100060 + db.members.length * 7);
      const birthYear = new Date().getFullYear() - Math.round(age);
      const dateStr = todayDate();
      const primaryRef = db.members.find((m) => m.id === primaryId);

      const newMember: HealthMember = {
        id,
        archiveNo,
        householdId,
        enterpriseId: primaryRef?.enterpriseId || account.enterpriseId,
        enterpriseName: primaryRef?.enterpriseName
          ? primaryRef.enterpriseName.includes('员工家属')
            ? primaryRef.enterpriseName
            : `${primaryRef.enterpriseName}（员工家属）`
          : account.enterpriseName
            ? `${account.enterpriseName}（员工家属）`
            : undefined,
        employeeId: primaryRef?.employeeId || account.employeeId,
        isEmployeeSelf: false,
        name,
        sex,
        age: Math.round(age),
        birthDate: `${birthYear}-06-15`,
        phone: phone || '未登记手机号',
        relationToPrimary: relationLabel,
        groupTags: age >= 60 ? ['适老化关怀', '新建亲友档案'] : ['常规健康档案'],
        examDate: dateStr,
        doctorName: '王明远 主任医师',
        orgName: db.org.name,
        preferredLargeFont: age >= 60,
        medicalHistory: medicalNote ? [medicalNote] : ['暂未记录既往史'],
        positiveHighlights: ['已完成家庭健康档案建档，支持后续多维指标监测与亲友预警联动。'],
        indicators: [
          {
            code: 'SBP',
            name: '收缩压',
            unit: 'mmHg',
            system: 'blood_pressure',
            decimals: 0,
            value: 118,
            ref: {
              low: 90,
              high: 139,
              source: '中国高血压防治指南(2024)',
              version: '2024',
              polarity: 'lower_better',
            },
            status: 'normal',
            direction: 'normal',
            history: [{ date: dateStr, value: 118, method: '建档基线录入', source: '家庭自测' }],
            method: '上臂电子示波法',
            examDate: dateStr,
            interpretation: '建档基线收缩压处于参考范围内。',
            advice: ['定期记录家庭血压变化'],
            followUpDept: '年度体检',
            followUpWhen: '12个月',
            modifiable: true,
          },
          {
            code: 'FPG',
            name: '空腹血糖',
            unit: 'mmol/L',
            system: 'glycemia',
            decimals: 1,
            value: 5.2,
            ref: {
              low: 3.9,
              high: 6.1,
              source: '院内检验科 LIS',
              version: '2026-01',
              polarity: 'lower_better',
            },
            status: 'normal',
            direction: 'normal',
            history: [{ date: dateStr, value: 5.2, method: '建档基线录入', source: '体检中心 LIS' }],
            method: '己糖激酶法',
            examDate: dateStr,
            interpretation: '建档基线空腹血糖处于参考范围内。',
            advice: ['保持均衡膳食'],
            followUpDept: '年度体检',
            followUpWhen: '12个月',
            modifiable: true,
          },
        ],
        qualityFlags: [],
        risks:
          age < 18
            ? [
                {
                  id: `risk-${id}-minor`,
                  disease: 'adult_model',
                  diseaseName: '成人慢病风险模型',
                  model: '适用性门控',
                  windowYears: 10,
                  absolute: 0,
                  peerAvg: 0,
                  ideal: 0,
                  stratum: 'low',
                  stratumBasis: '年龄门控',
                  applicable: false,
                  inapplicableReason:
                    '成人慢病风险评估模型仅适用于 18 岁及以上人群，未成年人档案重点追踪生长发育与常规体检。',
                  selfReported: [],
                  factors: [],
                },
              ]
            : [],
        modifiableFactors: [],
        lifestyle: [
          {
            key: 'diet',
            label: '膳食结构',
            level: 3,
            levelLabel: '良好',
            gapText: '待补充详细生活方式问卷以细化评估。',
            source: '建档默认',
          },
          {
            key: 'activity',
            label: '体力活动',
            level: 3,
            levelLabel: '良好',
            gapText: '建议每周保持 ≥150 分钟中等强度活动。',
            source: '建档默认',
          },
        ],
        tcmConstitution: {
          primaryType: '待问卷辨识',
          items: [{ name: '平和质', score: 65, verdict: 'yes' }],
          careTips: [{ area: '日常养生', tip: '补充中医体质问卷后可生成个性化四时调养方案。' }],
        },
        dietPrescription: {
          kcalBand: [1500, 1800],
          variant: '基础均衡膳食参考',
          plateRatios: [
            { label: '蔬菜', pct: 35, color: '#4C9F5B' },
            { label: '全谷薯类', pct: 25, color: '#D9A441' },
            { label: '鱼肉蛋', pct: 18, color: '#B96E5A' },
            { label: '水果', pct: 12, color: '#E08A6D' },
            { label: '乳豆坚果', pct: 10, color: '#7FA7C9' },
          ],
          exchanges: [
            { meal: '早餐', category: '谷薯 / 乳蛋', portions: 3, examples: '杂粮粥 + 牛奶 250mL + 鸡蛋 1 个' },
            { meal: '午餐', category: '蔬菜 / 谷薯 / 鱼肉', portions: 4, examples: '深色蔬菜 250g + 杂粮饭 + 优质蛋白 100g' },
          ],
          eatMore: ['每日足量蔬菜与优质蛋白'],
          eatLess: ['高盐高糖加工食品'],
          avoid: ['过量饮酒与熬夜进食'],
        },
        exercisePrescription: {
          eligible: true,
          currentWeek: 1,
          weeklyMinutesTarget: 150,
          phases: [
            { name: '第 1–4 周 · 适应期', weeks: 'W1–W4', targetMinutes: [90, 105, 120, 135] },
            { name: '第 5–8 周 · 提升期', weeks: 'W5–W8', targetMinutes: [150, 150, 160, 160] },
            { name: '第 9–12 周 · 巩固期', weeks: 'W9–W12', targetMinutes: [165, 170, 175, 180] },
          ],
          details: [
            { type: '有氧运动', frequency: '每周 4–5 天', duration: '30 分钟/次', intensity: '中等强度（能说话不能唱歌）' },
          ],
          stopSignals: ['运动中如有胸闷、头晕或明显不适请立即停止'],
        },
        weeklyTasks: [
          {
            id: `wt-${id}-1`,
            goalTitle: '建档健康随访',
            actionText: '完善个人生活问卷并记录一次基线血压',
            days: [false, false, false, false, false, false, false],
          },
        ],
        reportSignState: { status: 'draft', version: 1 },
        psychScreeningFlag: 'none',
      };

      let newLink: FamilyLink | null = null;
      db.members.push(newMember);
      if (primaryId !== id) {
        newLink = {
          id: `link-${crypto.randomBytes(4).toString('hex')}`,
          fromMemberId: primaryId,
          toMemberId: id,
          relationLabel,
          contactPhone: phone || '未登记',
          emergencyPriority: 2,
          permissions: {
            viewBasicMetrics: true,
            receiveCriticalAlerts,
            viewFullReport,
            viewPsychSensitive,
            bookFollowUp: true,
          },
          createdAt: dateStr,
        };
        db.familyLinks.push(newLink);
      }

      const linkedEmployeeId = primaryRef?.employeeId || account.employeeId;
      let platformUpdated = false;
      if (linkedEmployeeId && primaryId !== id) {
        const emp = repo.platformStore.employees.find((e) => e.id === linkedEmployeeId);
        if (emp) {
          emp.familyMemberCount += 1;
          platformUpdated = true;
        }
      }

      if (platformUpdated) {
        repo.saveBoth();
      } else {
        repo.saveHealthDb();
      }

      audit.record({
        actorId: account.id,
        actorUsername: account.username,
        actorRole: account.role,
        action: 'CREATE_FAMILY_MEMBER',
        targetType: 'member',
        targetId: newMember.id,
        outcome: 'allow',
        ip: getClientIp(req),
        detail: `household=${householdId}`,
      });

      res.status(201).json({ member: newMember, link: newLink, state: scopedState(req) });
    }
  );

  // PATCH family link permissions (prevents self-escalation of sensitive viewing rights!)
  router.patch(
    '/family-links/:id',
    requireAuth,
    requireRoles(['employee', 'institution_admin']),
    (req: AuthedRequest, res) => {
      const db = repo.healthDb;
      const account = req.currentAccount!;
      const link = db.familyLinks.find((l) => l.id === req.params.id);
      if (!link) {
        res.status(404).json({ error: '未找到对应的亲友关联记录。' });
        return;
      }
      if (!assertCanAccessMember(req, res, link.toMemberId, 'UPDATE_FAMILY_LINK')) return;

      const perms = req.body?.permissions;
      if (account.role === 'employee') {
        const isDataSubject = account.memberId === link.toMemberId;
        const isLinkOwner = account.memberId === link.fromMemberId;
        if (!isDataSubject && !isLinkOwner) {
          res.status(403).json({ error: '无权修改非本人的亲友授权关系。' });
          return;
        }

        // Prevent a viewer (fromMemberId) from self-granting sensitive viewing permissions onto toMemberId!
        if (!isDataSubject && perms && typeof perms === 'object') {
          const escalatingPsych =
            perms.viewPsychSensitive === true && !link.permissions.viewPsychSensitive;
          const escalatingFullReport =
            perms.viewFullReport === true && !link.permissions.viewFullReport;
          const escalatingBasicMetrics =
            perms.viewBasicMetrics === true && !link.permissions.viewBasicMetrics;

          if (escalatingPsych || escalatingFullReport || escalatingBasicMetrics) {
            audit.record({
              actorId: account.id,
              actorUsername: account.username,
              actorRole: account.role,
              action: 'FAMILY_LINK_SELF_ESCALATION',
              targetType: 'family_link',
              targetId: link.id,
              outcome: 'deny',
              ip: getClientIp(req),
              detail: 'Attempted to expand read permissions onto another family member',
            });
            res.status(403).json({
              error:
                '心理敏感数据或亲友体检查阅权限须由被监护人本人授权或经万佳医疗端核验开启，不可由查阅方自行提权开启。',
            });
            return;
          }
        }
      }

      if (perms && typeof perms === 'object') {
        if (typeof perms.viewBasicMetrics === 'boolean')
          link.permissions.viewBasicMetrics = perms.viewBasicMetrics;
        if (typeof perms.receiveCriticalAlerts === 'boolean')
          link.permissions.receiveCriticalAlerts = perms.receiveCriticalAlerts;
        if (typeof perms.viewFullReport === 'boolean')
          link.permissions.viewFullReport = perms.viewFullReport;
        if (typeof perms.viewPsychSensitive === 'boolean')
          link.permissions.viewPsychSensitive = perms.viewPsychSensitive;
        if (typeof perms.bookFollowUp === 'boolean')
          link.permissions.bookFollowUp = perms.bookFollowUp;
      }
      if (typeof req.body?.emergencyPriority === 'number') {
        link.emergencyPriority = Math.max(1, Math.min(5, Math.round(req.body.emergencyPriority)));
      }

      repo.saveHealthDb();
      audit.record({
        actorId: account.id,
        actorUsername: account.username,
        actorRole: account.role,
        action: 'UPDATE_FAMILY_LINK',
        targetType: 'family_link',
        targetId: link.id,
        outcome: 'allow',
        ip: getClientIp(req),
      });

      res.json({ link, state: scopedState(req) });
    }
  );

  // POST record a new clinical measurement with 5-layer quality check + automated alert triggering
  router.post(
    '/members/:id/measurements',
    requireAuth,
    requireRoles(['employee', 'institution_admin']),
    (req: AuthedRequest, res) => {
      if (!assertCanAccessMember(req, res, req.params.id, 'WRITE_MEASUREMENT')) return;
      const db = repo.healthDb;
      const member = db.members.find((m) => m.id === req.params.id);
      if (!member) {
        res.status(404).json({ error: '未找到该成员健康档案。' });
        return;
      }

      const code = sanitizeText(req.body?.code, 20).toUpperCase();
      const rawValue = Number(req.body?.value);
      const date = sanitizeText(req.body?.date, 20) || todayDate();
      const source = sanitizeText(req.body?.source, 40) || '家庭监测录入';
      const method = sanitizeText(req.body?.method, 40) || '标准检测法';
      const pairedDbp =
        req.body?.pairedDbp !== undefined && req.body?.pairedDbp !== ''
          ? Number(req.body.pairedDbp)
          : undefined;

      if (!code || !Number.isFinite(rawValue)) {
        res.status(400).json({ error: '请选择指标并输入有效的数值。' });
        return;
      }

      let indicator = member.indicators.find((i) => i.code === code);
      const fallbackMeta: Record<
        string,
        {
          name: string;
          unit: string;
          system: IndicatorRecord['system'];
          decimals: number;
          ref: IndicatorRecord['ref'];
          dept: string;
        }
      > = {
        SBP: {
          name: '收缩压',
          unit: 'mmHg',
          system: 'blood_pressure',
          decimals: 0,
          ref: { low: 90, high: 139, source: '中国高血压防治指南(2024)', version: '2024', polarity: 'lower_better' },
          dept: '心血管内科',
        },
        DBP: {
          name: '舒张压',
          unit: 'mmHg',
          system: 'blood_pressure',
          decimals: 0,
          ref: { low: 60, high: 89, source: '中国高血压防治指南(2024)', version: '2024', polarity: 'lower_better' },
          dept: '心血管内科',
        },
        FPG: {
          name: '空腹血糖',
          unit: 'mmol/L',
          system: 'glycemia',
          decimals: 1,
          ref: { low: 3.9, high: 6.1, source: '院内检验科 LIS', version: '2026-01', polarity: 'lower_better' },
          dept: '内分泌科',
        },
        TG: {
          name: '甘油三酯 (TG)',
          unit: 'mmol/L',
          system: 'lipids',
          decimals: 2,
          ref: { low: 0.4, high: 1.7, source: '院内检验科 LIS', version: '2026-01', polarity: 'lower_better' },
          dept: '心血管内科',
        },
        BMI: {
          name: '体重指数 (BMI)',
          unit: 'kg/m²',
          system: 'weight_metabolic',
          decimals: 1,
          ref: { low: 18.5, high: 23.9, source: '中国成人指南', version: '2024', polarity: 'range' },
          dept: '健康管理科',
        },
        UA: {
          name: '血尿酸 (UA)',
          unit: 'μmol/L',
          system: 'hepatic_renal',
          decimals: 0,
          ref: { low: 208, high: 428, source: '院内检验科 LIS', version: '2026-01', polarity: 'lower_better' },
          dept: '风湿免疫科',
        },
      };

      const meta = indicator
        ? { name: indicator.name, unit: indicator.unit, ref: indicator.ref, dept: indicator.followUpDept }
        : fallbackMeta[code];

      if (!meta) {
        res.status(400).json({ error: `暂不支持指标编码：${code}` });
        return;
      }

      const validation = validateMeasurement({
        code,
        name: meta.name,
        value: rawValue,
        unit: meta.unit,
        date,
        pairedDbp,
        previous:
          indicator && indicator.value !== null
            ? { value: indicator.value, date: indicator.examDate }
            : undefined,
      });

      if (validation.blocked) {
        res.status(422).json({
          error: validation.flag?.note ?? '数值未通过数据质控硬限校验，已拦截。',
          qualityFlag: validation.flag,
        });
        return;
      }

      const needsReview = Boolean(validation.flag);
      const { status, direction } = evaluateIndicatorStatus(code, rawValue, meta.ref, needsReview);

      if (indicator) {
        const prevValue = indicator.value;
        const prevDate = indicator.examDate;
        if (prevValue !== null) {
          indicator.prev = { value: prevValue, date: prevDate };
          indicator.delta = evaluateDeltaToward(rawValue, prevValue, indicator.ref);
        }
        indicator.value = rawValue;
        indicator.status = status;
        indicator.direction = direction;
        indicator.examDate = date;
        indicator.method = method;
        indicator.needsReview = needsReview;
        indicator.reviewNote = validation.flag?.note;
        indicator.history = [...indicator.history, { date, value: rawValue, method, source }].sort(
          (a, b) => a.date.localeCompare(b.date)
        );
        if (needsReview) {
          indicator.interpretation = `检测值 ${rawValue} ${indicator.unit} 触发质控软限（${validation.flag?.note}），不参与风险评估，请核对原始化验单。`;
        } else if (status === 'critical') {
          indicator.interpretation = `您的 ${indicator.name} 为 ${rawValue} ${indicator.unit}，已达到需要尽快处理的危急水平，请于 24 小时内联系 ${indicator.followUpDept}。`;
        } else if (status === 'abnormal' || status === 'attention') {
          indicator.interpretation = `${indicator.name} 为 ${rawValue} ${indicator.unit}，偏离参考范围，建议结合生活方式干预并按期复查。`;
        } else {
          indicator.interpretation = `${indicator.name} 为 ${rawValue} ${indicator.unit}，处于参考范围内。`;
        }
      } else {
        const fb = fallbackMeta[code];
        indicator = {
          code,
          name: fb.name,
          unit: fb.unit,
          system: fb.system,
          decimals: fb.decimals,
          value: rawValue,
          ref: fb.ref,
          status,
          direction,
          history: [{ date, value: rawValue, method, source }],
          method,
          examDate: date,
          interpretation: needsReview
            ? `触发质控复核：${validation.flag?.note}`
            : status === 'normal'
              ? `${fb.name} 处于参考范围内。`
              : `${fb.name} 为 ${rawValue} ${fb.unit}，建议关注并复查。`,
          advice: ['结合历次趋势持续监测', `必要时咨询${fb.dept}`],
          followUpDept: fb.dept,
          followUpWhen: status === 'critical' ? '24小时内' : '1个月',
          modifiable: true,
          needsReview,
          reviewNote: validation.flag?.note,
        };
        member.indicators.unshift(indicator);
      }

      member.examDate = date;
      member.exercisePrescription = evaluateExerciseSafety(
        member.indicators,
        member.exercisePrescription
      );

      const createdAlerts: HealthAlert[] = [];

      if (validation.flag) {
        const qf = { ...validation.flag, id: `qf-${crypto.randomBytes(4).toString('hex')}` };
        member.qualityFlags.unshift(qf);
        const reviewAlert: HealthAlert = {
          id: `alert-${crypto.randomBytes(4).toString('hex')}`,
          memberId: member.id,
          memberName: member.name,
          archiveNo: member.archiveNo,
          indicatorCode: code,
          indicatorName: indicator.name,
          valueText: `${rawValue} ${indicator.unit}`,
          refRangeText: `${indicator.ref.low ?? ''}–${indicator.ref.high ?? ''} ${indicator.unit}`,
          severity: 'quality_review',
          ruleName: `数据质量校验拦截 (${validation.flag.code})`,
          dept: '检验科核对',
          triggeredAt: nowTimestamp(),
          status: 'pending',
          recommendedAction: validation.flag.note,
          notifications: [],
        };
        db.alerts.unshift(reviewAlert);
        createdAlerts.push(reviewAlert);
      } else {
        const matchedRules = matchAlertRules(code, rawValue, db.alertRules);
        matchedRules.sort((a, b) =>
          a.severity === 'critical' ? -1 : b.severity === 'critical' ? 1 : 0
        );
        if (matchedRules.length > 0) {
          const rule = matchedRules[0];
          const newAlert: HealthAlert = {
            id: `alert-${crypto.randomBytes(4).toString('hex')}`,
            memberId: member.id,
            memberName: member.name,
            archiveNo: member.archiveNo,
            indicatorCode: code,
            indicatorName: indicator.name,
            valueText: `${rawValue} ${indicator.unit}`,
            refRangeText: `${indicator.ref.low ?? '—'}–${indicator.ref.high ?? '—'} ${indicator.unit}`,
            severity: rule.severity,
            ruleName: `${rule.name}（${rule.operator}${rule.threshold} ${rule.unit}）`,
            dept: rule.dept,
            triggeredAt: nowTimestamp(),
            status: 'pending',
            recommendedAction: rule.followUpPlan,
            notifications: [],
          };
          db.alerts.unshift(newAlert);
          createdAlerts.push(newAlert);
        }
      }

      repo.saveHealthDb();
      audit.record({
        actorId: req.currentAccount!.id,
        actorUsername: req.currentAccount!.username,
        actorRole: req.currentAccount!.role,
        action: 'WRITE_MEASUREMENT',
        targetType: 'member',
        targetId: member.id,
        outcome: 'allow',
        ip: getClientIp(req),
        detail: `${code}=${rawValue}`,
      });

      res.status(201).json({
        indicator,
        qualityFlag: validation.flag ?? null,
        createdAlerts,
        state: scopedState(req),
      });
    }
  );

  // POST action on alert: doctor_followup & resolve strictly require institution_admin!
  router.post(
    '/alerts/:id/action',
    requireAuth,
    requireRoles(['employee', 'institution_admin']),
    (req: AuthedRequest, res) => {
      const db = repo.healthDb;
      const account = req.currentAccount!;
      const alert = db.alerts.find((a) => a.id === req.params.id);
      if (!alert) {
        res.status(404).json({ error: '未找到该预警记录。' });
        return;
      }
      if (!assertCanAccessMember(req, res, alert.memberId, 'ALERT_ACTION')) return;

      const action = sanitizeText(req.body?.action, 32);
      const ts = nowTimestamp();

      if (action === 'doctor_followup' || action === 'resolve') {
        if (account.role !== 'institution_admin') {
          audit.record({
            actorId: account.id,
            actorUsername: account.username,
            actorRole: account.role,
            action: `ALERT_${action.toUpperCase()}`,
            targetType: 'alert',
            targetId: alert.id,
            outcome: 'deny',
            ip: getClientIp(req),
            detail: 'Only institution_admin may perform clinical doctor_followup or resolve',
          });
          res.status(403).json({
            error: '仅万佳医疗端主管医师可执行「医生接单」或「危急预警闭环归档」操作。',
          });
          return;
        }
      }

      if (action === 'notify_family') {
        const linkedContacts = db.familyLinks.filter(
          (l) =>
            (l.toMemberId === alert.memberId || l.fromMemberId === alert.memberId) &&
            l.permissions.receiveCriticalAlerts &&
            (alert.indicatorCode !== 'PHQ9' || l.permissions.viewPsychSensitive)
        );

        if (linkedContacts.length === 0) {
          alert.notifications.unshift({
            id: `ntf-${crypto.randomBytes(3).toString('hex')}`,
            recipientName: alert.memberName,
            relation: '本人',
            channel: '短信',
            sentAt: ts,
            summary: `已发送 ${alert.indicatorName}（${alert.valueText}）预警提示短信`,
          });
        } else {
          for (const link of linkedContacts) {
            const otherId = link.toMemberId === alert.memberId ? link.fromMemberId : link.toMemberId;
            const recipient = db.members.find((m) => m.id === otherId);
            alert.notifications.unshift({
              id: `ntf-${crypto.randomBytes(3).toString('hex')}`,
              recipientName: recipient?.name ?? '关联亲友',
              relation: link.toMemberId === alert.memberId ? '家庭紧急照护人' : link.relationLabel,
              channel: alert.severity === 'critical' ? '电话' : '短信',
              sentAt: ts,
              summary: `已同步 ${alert.memberName} 的 ${alert.indicatorName}（${alert.valueText}）预警并附 ${alert.dept} 就医指引`,
            });
          }
        }
        alert.status = 'notified';
      } else if (action === 'doctor_followup') {
        alert.status = 'doctor_following';
        alert.notifications.unshift({
          id: `ntf-${crypto.randomBytes(3).toString('hex')}`,
          recipientName: `${account.displayName}（值班医师）`,
          relation: '值班医生',
          channel: '医生工作站',
          sentAt: ts,
          summary: `医生已接单并启动 ${alert.dept} 专项随访`,
        });
      } else if (action === 'resolve') {
        alert.status = 'resolved';
        alert.notifications.unshift({
          id: `ntf-${crypto.randomBytes(3).toString('hex')}`,
          recipientName: `${account.displayName}（闭环归档）`,
          relation: '医疗端归档',
          channel: '医生工作站',
          sentAt: ts,
          summary: '已完成复测确认与临床干预闭环',
        });
      } else {
        res.status(400).json({ error: '无效的预警操作类型。' });
        return;
      }

      repo.saveHealthDb();
      audit.record({
        actorId: account.id,
        actorUsername: account.username,
        actorRole: account.role,
        action: `ALERT_${action.toUpperCase()}`,
        targetType: 'alert',
        targetId: alert.id,
        outcome: 'allow',
        ip: getClientIp(req),
      });

      res.json({ alert, state: scopedState(req) });
    }
  );

  // POST create custom alert rule (institution admin only)
  router.post(
    '/alert-rules',
    requireAuth,
    requireRoles(['institution_admin']),
    (req: AuthedRequest, res) => {
      const db = repo.healthDb;
      const name = sanitizeText(req.body?.name, 50);
      const indicatorCode = sanitizeText(req.body?.indicatorCode, 20).toUpperCase();
      const indicatorName = sanitizeText(req.body?.indicatorName, 30);
      const unit = sanitizeText(req.body?.unit, 16);
      const operator = ['>=', '<=', '>', '<'].includes(req.body?.operator) ? req.body.operator : '>=';
      const threshold = Number(req.body?.threshold);
      const severity = ['critical', 'abnormal', 'quality_review'].includes(req.body?.severity)
        ? req.body.severity
        : 'abnormal';
      const dept = sanitizeText(req.body?.dept, 30) || '健康管理科';
      const followUpPlan = sanitizeText(req.body?.followUpPlan, 120) || '自动纳入随访任务池并提醒复查';

      if (!name || !indicatorCode || !Number.isFinite(threshold)) {
        res.status(400).json({ error: '请填写完整的规则名称、监测指标与有效阈值。' });
        return;
      }

      const newRule: AlertRule = {
        id: `rule-${crypto.randomBytes(4).toString('hex')}`,
        name,
        indicatorCode,
        indicatorName: indicatorName || indicatorCode,
        unit: unit || '',
        operator,
        threshold,
        severity,
        targetGroup: `${indicatorName || indicatorCode}专项随访组`,
        followUpPlan,
        dept,
        notifyChannels: severity === 'critical' ? ['电话', '短信', '紧急亲友'] : ['App推送', '短信'],
        enabled: true,
      };

      db.alertRules.unshift(newRule);
      repo.saveHealthDb();
      res.status(201).json({ rule: newRule, state: scopedState(req) });
    }
  );

  // PATCH toggle/update alert rule (institution admin only)
  router.patch(
    '/alert-rules/:id',
    requireAuth,
    requireRoles(['institution_admin']),
    (req: AuthedRequest, res) => {
      const db = repo.healthDb;
      const rule = db.alertRules.find((r) => r.id === req.params.id);
      if (!rule) {
        res.status(404).json({ error: '未找到该预警规则。' });
        return;
      }
      if (typeof req.body?.enabled === 'boolean') rule.enabled = req.body.enabled;
      if (typeof req.body?.threshold === 'number' && Number.isFinite(req.body.threshold)) {
        rule.threshold = req.body.threshold;
      }
      repo.saveHealthDb();
      res.json({ rule, state: scopedState(req) });
    }
  );

  // POST add follow-up recheck item (enforces bookFollowUp for relatives)
  router.post(
    '/rechecks',
    requireAuth,
    requireRoles(['employee', 'institution_admin']),
    (req: AuthedRequest, res) => {
      const db = repo.healthDb;
      const account = req.currentAccount!;
      const memberId = sanitizeText(req.body?.memberId, 40);
      if (!assertCanAccessMember(req, res, memberId, 'CREATE_RECHECK')) return;

      const perms = getFamilyLinkPermissionsForViewer(db, account, memberId);
      if (perms && !perms.bookFollowUp) {
        res.status(403).json({ error: '该亲友未开放「代约复查与随访安排」授权。' });
        return;
      }

      const item = sanitizeText(req.body?.item, 80);
      const dept = sanitizeText(req.body?.dept, 40);
      const reason = sanitizeText(req.body?.reason, 120);
      const timeframe = ['1周', '1月', '3月', '6月', '12月'].includes(req.body?.timeframe)
        ? req.body.timeframe
        : '1月';
      const dueDate = sanitizeText(req.body?.dueDate, 20) || todayDate();

      if (!memberId || !item || !dept) {
        res.status(400).json({ error: '请填写复查项目与对应科室。' });
        return;
      }

      const recheck: RecheckItem = {
        id: `rc-${crypto.randomBytes(4).toString('hex')}`,
        memberId,
        timeframe,
        dueDate,
        item,
        dept,
        reason: reason || '健康管理随访复查',
        status: 'pending',
      };
      db.rechecks.unshift(recheck);
      repo.saveHealthDb();
      res.status(201).json({ recheck, state: scopedState(req) });
    }
  );

  // PATCH toggle recheck completion status (enforces bookFollowUp for relatives)
  router.patch(
    '/rechecks/:id',
    requireAuth,
    requireRoles(['employee', 'institution_admin']),
    (req: AuthedRequest, res) => {
      const db = repo.healthDb;
      const account = req.currentAccount!;
      const rc = db.rechecks.find((r) => r.id === req.params.id);
      if (!rc) {
        res.status(404).json({ error: '未找到该复查任务。' });
        return;
      }
      if (!assertCanAccessMember(req, res, rc.memberId, 'UPDATE_RECHECK')) return;

      const perms = getFamilyLinkPermissionsForViewer(db, account, rc.memberId);
      if (perms && !perms.bookFollowUp) {
        res.status(403).json({ error: '该亲友未开放「代约复查与随访安排」授权。' });
        return;
      }

      rc.status = rc.status === 'completed' ? 'pending' : 'completed';
      repo.saveHealthDb();
      res.json({ recheck: rc, state: scopedState(req) });
    }
  );

  // PATCH weekly check-in day toggle
  router.patch(
    '/members/:memberId/weekly-tasks/:taskId',
    requireAuth,
    requireRoles(['employee', 'institution_admin']),
    (req: AuthedRequest, res) => {
      if (!assertCanAccessMember(req, res, req.params.memberId, 'TOGGLE_WEEKLY_TASK')) return;
      const member = repo.healthDb.members.find((m) => m.id === req.params.memberId);
      const task = member?.weeklyTasks.find((t) => t.id === req.params.taskId);
      const dayIndex = Number(req.body?.dayIndex);
      if (!member || !task || !Number.isInteger(dayIndex) || dayIndex < 0 || dayIndex > 6) {
        res.status(400).json({ error: '无效的打卡参数。' });
        return;
      }
      task.days[dayIndex] = !task.days[dayIndex];
      repo.saveHealthDb();
      res.json({ task, state: scopedState(req) });
    }
  );

  // POST sign/issue immutable report version — STRICTLY institution_admin ONLY!
  router.post(
    '/reports/:memberId/sign',
    requireAuth,
    requireRoles(['institution_admin']),
    (req: AuthedRequest, res) => {
      const db = repo.healthDb;
      const member = db.members.find((m) => m.id === req.params.memberId);
      if (!member) {
        res.status(404).json({ error: '未找到该成员档案。' });
        return;
      }
      const mode = req.body?.mode === 'revise' ? 'revise' : 'sign';
      if (mode === 'revise') {
        member.reportSignState = {
          status: 'draft',
          version: member.reportSignState.version + 1,
        };
      } else {
        member.reportSignState = {
          status: 'signed',
          version: member.reportSignState.version,
          signedAt: nowTimestamp(),
          signedBy: `${req.currentAccount!.displayName}（${member.doctorName}）`,
        };
      }
      repo.saveHealthDb();
      audit.record({
        actorId: req.currentAccount!.id,
        actorUsername: req.currentAccount!.username,
        actorRole: req.currentAccount!.role,
        action: mode === 'revise' ? 'REVISE_CLINICAL_REPORT' : 'SIGN_CLINICAL_REPORT',
        targetType: 'member',
        targetId: member.id,
        outcome: 'allow',
        ip: getClientIp(req),
        detail: `version=${member.reportSignState.version}`,
      });

      res.json({ reportSignState: member.reportSignState, state: scopedState(req) });
    }
  );

  // POST submit online health questionnaire (H5 self-entry or staff backend entry)
  router.post(
    '/members/:id/questionnaires',
    requireAuth,
    requireRoles(['employee', 'institution_admin']),
    (req: AuthedRequest, res) => {
      if (!assertCanAccessMember(req, res, req.params.id, 'SUBMIT_QUESTIONNAIRE')) return;
      const db = repo.healthDb;
      const member = db.members.find((m) => m.id === req.params.id);
      if (!member) {
        res.status(404).json({ error: '未找到该成员健康档案。' });
        return;
      }

      const allowedChannels: QuestionnaireEntryChannel[] = [
        'h5_self',
        'staff_paper',
        'staff_phone',
        'staff_clinic',
      ];
      const entryChannel: QuestionnaireEntryChannel = allowedChannels.includes(req.body?.entryChannel)
        ? req.body.entryChannel
        : 'h5_self';

      const recordedBy =
        sanitizeText(req.body?.recordedBy, 40) ||
        (entryChannel === 'h5_self' ? `${member.name}（手机 H5 自填）` : '健康管理师后台录入');

      if (entryChannel !== 'h5_self' && !sanitizeText(req.body?.recordedBy, 40)) {
        res.status(400).json({ error: '后台代录请填写录入医护/健管师姓名以便医疗留痕。' });
        return;
      }

      const answers = parseQuestionnaireAnswers(req.body?.answers);
      if (!answers) {
        res.status(400).json({ error: '问卷答卷格式无效，请完整填写后提交。' });
        return;
      }

      const ts = nowTimestamp();
      const assessment = evaluateCombinedAssessment(member, answers, ts);

      const submission: QuestionnaireSubmission = {
        id: `qsub-${crypto.randomBytes(4).toString('hex')}`,
        memberId: member.id,
        submittedAt: ts,
        entryChannel,
        recordedBy,
        answers,
        assessment,
        appliedToPlan: false,
      };

      if (!Array.isArray(member.questionnaireHistory)) {
        member.questionnaireHistory = [];
      }
      member.questionnaireHistory.unshift(submission);

      member.lifestyle = assessment.updatedLifestyle;
      member.psychScreeningFlag = assessment.mentalHealth.psychFlag;

      if (req.body?.autoApplyPlan !== false) {
        applyAssessmentInterventionsToMember(member, submission);
      }

      let createdAlert: HealthAlert | null = null;
      if (assessment.mentalHealth.psychFlag === 'protected_channel') {
        createdAlert = {
          id: `alert-q-${crypto.randomBytes(3).toString('hex')}`,
          memberId: member.id,
          memberName: member.name,
          archiveNo: member.archiveNo,
          indicatorCode: 'PHQ9',
          indicatorName: '心理健康独立筛查通道',
          valueText: `PHQ-9 ${assessment.mentalHealth.phq9Score}分 / GAD-7 ${assessment.mentalHealth.gad7Score}分`,
          refRangeText: '< 10 分（独立隐私保护通道）',
          severity: 'critical',
          ruleName: assessment.mentalHealth.item9Alert
            ? '心理安全红旗独立通道（仅医师可见）'
            : '心理筛查中重度关注（仅医师可见）',
          dept: '心身医学科',
          triggeredAt: ts,
          status: 'doctor_following',
          recommendedAction:
            '该预警受临床隐私规范保护，默认不向亲友推送；请心身医学科或主管医师优先通过私密通道联系本人。',
          notifications: [
            {
              id: `ntf-${crypto.randomBytes(3).toString('hex')}`,
              recipientName: member.doctorName,
              relation: '独立隐私保护通道',
              channel: '医生工作站',
              sentAt: ts,
              summary: '心理健康筛查触发独立保护通道，已自动隔离亲友通知并推送至主管医师工作站',
            },
          ],
        };
        db.alerts.unshift(createdAlert);
      }

      repo.saveHealthDb();
      audit.record({
        actorId: req.currentAccount!.id,
        actorUsername: req.currentAccount!.username,
        actorRole: req.currentAccount!.role,
        action: 'SUBMIT_QUESTIONNAIRE',
        targetType: 'member',
        targetId: member.id,
        outcome: 'allow',
        ip: getClientIp(req),
        detail: `channel=${entryChannel}`,
      });

      res.status(201).json({ submission, createdAlert, state: scopedState(req) });
    }
  );

  // POST explicitly apply an existing questionnaire assessment's interventions
  router.post(
    '/members/:id/questionnaires/:submissionId/apply-plan',
    requireAuth,
    requireRoles(['employee', 'institution_admin']),
    (req: AuthedRequest, res) => {
      if (!assertCanAccessMember(req, res, req.params.id, 'APPLY_QUESTIONNAIRE_PLAN')) return;
      const member = repo.healthDb.members.find((m) => m.id === req.params.id);
      const submission = member?.questionnaireHistory?.find((q) => q.id === req.params.submissionId);
      if (!member || !submission) {
        res.status(404).json({ error: '未找到对应的问卷评估记录。' });
        return;
      }

      const result = applyAssessmentInterventionsToMember(member, submission);
      repo.saveHealthDb();
      res.json({ ...result, state: scopedState(req) });
    }
  );

  return router;
}
