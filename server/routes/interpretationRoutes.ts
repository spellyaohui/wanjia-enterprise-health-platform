import { Router } from 'express';
import crypto from 'node:crypto';
import type { InterpretationRecord } from '../../src/types/enterprise';
import {
  deriveDefaultEmployeeSlaTrack,
  getAccessibleMemberIds,
  getFamilyLinkPermissionsForViewer,
} from '../../src/core/enterpriseEngine';
import { generateDeepSeekInterpretation } from '../deepseekService';
import { getClientIp } from '../security';
import { nowTimestamp, sanitizeText, type AuthedRequest, type RouteContext } from './context';

export function createInterpretationRouter(ctx: RouteContext): Router {
  const router = Router();
  const { repo, audit, requireAuth, requireRoles } = ctx;

  // GET 1-on-1 interpretations (strictly forbids enterprise_admin and enforces relative viewFullReport permission)
  router.get(
    '/',
    requireAuth,
    requireRoles(['employee', 'institution_admin']),
    (req: AuthedRequest, res) => {
      const account = req.currentAccount!;
      const store = repo.platformStore;
      const healthDb = repo.healthDb;
      const allowedIds = getAccessibleMemberIds(account, healthDb.members);
      const requestedMemberId = sanitizeText(req.query?.memberId, 60);

      if (requestedMemberId && !allowedIds.has(requestedMemberId)) {
        audit.record({
          actorId: account.id,
          actorUsername: account.username,
          actorRole: account.role,
          action: 'READ_INTERPRETATIONS',
          targetType: 'member',
          targetId: requestedMemberId,
          outcome: 'deny',
          ip: getClientIp(req),
        });
        res.status(403).json({ error: '无权查阅该成员的 1 对 1 报告解读记录。' });
        return;
      }

      const targetMemberId =
        requestedMemberId && allowedIds.has(requestedMemberId)
          ? requestedMemberId
          : account.memberId && allowedIds.has(account.memberId)
            ? account.memberId
            : Array.from(allowedIds)[0] || '';

      if (targetMemberId) {
        const perms = getFamilyLinkPermissionsForViewer(healthDb, account, targetMemberId);
        if (perms && !perms.viewFullReport) {
          audit.record({
            actorId: account.id,
            actorUsername: account.username,
            actorRole: account.role,
            action: 'READ_INTERPRETATIONS',
            targetType: 'member',
            targetId: targetMemberId,
            outcome: 'deny',
            ip: getClientIp(req),
            detail: 'FamilyLink viewFullReport is false',
          });
          res.status(403).json({ error: '该亲友未开放完整报告查阅授权，无法查看其 1 对 1 解读记录。' });
          return;
        }
      }

      const records = (store.interpretations || [])
        .filter((r) => (targetMemberId ? r.memberId === targetMemberId : allowedIds.has(r.memberId)))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      const currentYear = 2026;
      const usedThisYear = records.filter((r) => r.year === currentYear).length;
      const quotaLimit = 2;
      const apiKey = (process.env.DEEPSEEK_API_KEY || '').trim();

      audit.record({
        actorId: account.id,
        actorUsername: account.username,
        actorRole: account.role,
        action: 'READ_INTERPRETATIONS',
        targetType: 'member',
        targetId: targetMemberId || 'none',
        outcome: 'allow',
        ip: getClientIp(req),
      });

      res.json({
        memberId: targetMemberId,
        records,
        quota: {
          year: currentYear,
          used: usedThisYear,
          limit: quotaLimit,
          remaining: Math.max(0, quotaLimit - usedThisYear),
        },
        deepseekLiveConfigured: Boolean(apiKey && apiKey !== 'MY_DEEPSEEK_API_KEY'),
        deepseekModel: (process.env.DEEPSEEK_MODEL || 'deepseek-chat').trim(),
      });
    }
  );

  // POST generate DeepSeek AI or doctor 1-on-1 report interpretation
  router.post(
    '/generate',
    requireAuth,
    requireRoles(['employee', 'institution_admin']),
    async (req: AuthedRequest, res) => {
      const account = req.currentAccount!;
      const store = repo.platformStore;
      const healthDb = repo.healthDb;
      const allowedIds = getAccessibleMemberIds(account, healthDb.members);
      const memberId = sanitizeText(req.body?.memberId, 60);

      if (!memberId || !allowedIds.has(memberId)) {
        audit.record({
          actorId: account.id,
          actorUsername: account.username,
          actorRole: account.role,
          action: 'GENERATE_INTERPRETATION',
          targetType: 'member',
          targetId: memberId || 'empty',
          outcome: 'deny',
          ip: getClientIp(req),
        });
        res.status(403).json({ error: '无权为该成员发起 1 对 1 报告解读。' });
        return;
      }

      const perms = getFamilyLinkPermissionsForViewer(healthDb, account, memberId);
      if (perms && !perms.viewFullReport) {
        res.status(403).json({ error: '该亲友未开放完整报告查阅授权，无法为其发起 1 对 1 报告解读。' });
        return;
      }

      const member = healthDb.members.find((m) => m.id === memberId);
      if (!member) {
        res.status(404).json({ error: '未找到对应健康档案成员。' });
        return;
      }

      const currentYear = 2026;
      const quotaLimit = 2;
      if (!Array.isArray(store.interpretations)) {
        store.interpretations = [];
      }
      const existingThisYear = store.interpretations.filter(
        (r) => r.memberId === member.id && r.year === currentYear
      );
      if (existingThisYear.length >= quotaLimit) {
        res.status(400).json({
          error: `该成员 ${currentYear} 年度免费 1 对 1 报告解读额度（${quotaLimit} 次/年）已全部用完。`,
        });
        return;
      }

      const modeRaw = sanitizeText(req.body?.mode, 24);
      const mode: InterpretationRecord['mode'] =
        account.role === 'institution_admin' && (modeRaw === 'face_to_face' || modeRaw === 'phone')
          ? modeRaw
          : 'ai_deepseek';
      const focusQuestion = sanitizeText(req.body?.focusQuestion, 300);
      const doctorNoteManual = sanitizeText(req.body?.manualSummary, 600);

      const linkedEmployee = store.employees.find(
        (e) => e.linkedMemberId === member.id || (member.employeeId && e.id === member.employeeId)
      );

      let record: InterpretationRecord;
      const quotaIndex = existingThisYear.length + 1;

      if (mode === 'ai_deepseek') {
        const aiResult = await generateDeepSeekInterpretation({
          member,
          employee: linkedEmployee,
          focusQuestion,
        });

        record = {
          id: `interp-${crypto.randomBytes(4).toString('hex')}`,
          memberId: member.id,
          memberName: member.name,
          employeeId: linkedEmployee?.id || member.employeeId,
          enterpriseId: linkedEmployee?.enterpriseId || member.enterpriseId,
          enterpriseName:
            store.enterprises.find((e) => e.id === (linkedEmployee?.enterpriseId || member.enterpriseId))
              ?.name || member.enterpriseName,
          year: currentYear,
          quotaIndex,
          quotaLimit,
          mode: 'ai_deepseek',
          engineLabel: aiResult.engineLabel,
          modelUsed: aiResult.modelUsed,
          focusQuestion: focusQuestion || undefined,
          executiveSummary: aiResult.executiveSummary,
          sections: aiResult.sections,
          followUpAdvice: aiResult.followUpAdvice,
          createdBy:
            account.role === 'institution_admin'
              ? `${account.displayName}（医师代发起 DeepSeek 解读）`
              : `${account.displayName}（员工自助发起）`,
          createdAt: nowTimestamp(),
        };
      } else {
        if (!doctorNoteManual) {
          res.status(400).json({ error: '请填写专家面对面/电话解读纪要内容。' });
          return;
        }
        record = {
          id: `interp-${crypto.randomBytes(4).toString('hex')}`,
          memberId: member.id,
          memberName: member.name,
          employeeId: linkedEmployee?.id || member.employeeId,
          enterpriseId: linkedEmployee?.enterpriseId || member.enterpriseId,
          enterpriseName:
            store.enterprises.find((e) => e.id === (linkedEmployee?.enterpriseId || member.enterpriseId))
              ?.name || member.enterpriseName,
          year: currentYear,
          quotaIndex,
          quotaLimit,
          mode,
          engineLabel:
            mode === 'face_to_face' ? '万佳专家面对面 1 对 1 解读' : '万佳专家电话 1 对 1 解读',
          focusQuestion: focusQuestion || undefined,
          executiveSummary: doctorNoteManual,
          sections: [
            {
              title: '专家人工解读纪要与医嘱留痕',
              points: [doctorNoteManual],
            },
          ],
          followUpAdvice: '已由万佳医院健康管理中心医师完成一对一沟通并回写个人电子健康档案。',
          createdBy: `${account.displayName}（主检专家）`,
          createdAt: nowTimestamp(),
          doctorReviewedBy: account.displayName,
          doctorReviewedAt: nowTimestamp(),
          doctorReviewNote: '主检医师已完成线下/电话一对一报告解读留痕。',
        };
      }

      store.interpretations.unshift(record);

      if (linkedEmployee) {
        const empIdx = store.employees.findIndex((e) => e.id === linkedEmployee.id);
        const sla = deriveDefaultEmployeeSlaTrack(linkedEmployee, Math.max(0, empIdx));
        sla.interpretationsUsed = Math.min(2, Math.max(sla.interpretationsUsed + 1, quotaIndex));
        sla.archiveUpdatesCount += 1;
        linkedEmployee.slaTrack = sla;
      }
      repo.savePlatformStore();

      audit.record({
        actorId: account.id,
        actorUsername: account.username,
        actorRole: account.role,
        action: 'GENERATE_INTERPRETATION',
        targetType: 'member',
        targetId: member.id,
        outcome: 'allow',
        ip: getClientIp(req),
        detail: `mode=${mode}, quota=${quotaIndex}/${quotaLimit}`,
      });

      res.status(201).json({
        record,
        quota: {
          year: currentYear,
          used: quotaIndex,
          limit: quotaLimit,
          remaining: Math.max(0, quotaLimit - quotaIndex),
        },
      });
    }
  );

  // POST doctor review / co-sign (institution_admin only)
  router.post(
    '/:id/doctor-review',
    requireAuth,
    requireRoles(['institution_admin']),
    (req: AuthedRequest, res) => {
      const store = repo.platformStore;
      const target = (store.interpretations || []).find((r) => r.id === req.params.id);
      if (!target) {
        res.status(404).json({ error: '未找到对应的解读记录。' });
        return;
      }
      const note =
        sanitizeText(req.body?.note, 300) || '经主检医师审核，认同 AI 报告解读建议与复查方案。';
      target.doctorReviewedBy = `${req.currentAccount!.displayName} 主任医师`;
      target.doctorReviewedAt = nowTimestamp();
      target.doctorReviewNote = note;
      repo.savePlatformStore();

      audit.record({
        actorId: req.currentAccount!.id,
        actorUsername: req.currentAccount!.username,
        actorRole: req.currentAccount!.role,
        action: 'DOCTOR_REVIEW_INTERPRETATION',
        targetType: 'interpretation',
        targetId: target.id,
        outcome: 'allow',
        ip: getClientIp(req),
      });

      res.json({ record: target });
    }
  );

  return router;
}
