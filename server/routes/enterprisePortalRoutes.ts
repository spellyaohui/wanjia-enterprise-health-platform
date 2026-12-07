import { Router } from 'express';
import crypto from 'node:crypto';
import type {
  EnterpriseAnalyticsFilters,
  EnterpriseCampaign,
  PositiveFindingRecord,
} from '../../src/types/enterprise';
import {
  applyEnterprisePrivacyMask,
  computeEnterpriseAnalytics,
  computeEnterpriseSlaSummary,
  deriveDefaultEmployeeSlaTrack,
  desensitizeEmployeeForEnterprise,
  escapeCsvCell,
  filterEnterpriseEmployees,
  POSITIVE_FINDING_CATALOG,
} from '../../src/core/enterpriseEngine';
import { getClientIp } from '../security';
import { nowTimestamp, sanitizeText, type AuthedRequest, type RouteContext } from './context';

export function createEnterprisePortalRouter(ctx: RouteContext): Router {
  const router = Router();
  const { repo, audit, requireAuth, requireRoles } = ctx;

  // GET enterprise portal analytics (enforces tenant lock, paused check, viewPositiveStats, viewEmployeeFindingDetails, k-anonymity <5)
  router.get(
    '/portal',
    requireAuth,
    requireRoles(['enterprise_admin', 'institution_admin']),
    (req: AuthedRequest, res) => {
      const account = req.currentAccount!;
      const store = repo.platformStore;

      if (account.role === 'enterprise_admin' && account.permissions?.viewPositiveStats === false) {
        audit.record({
          actorId: account.id,
          actorUsername: account.username,
          actorRole: account.role,
          action: 'READ_ENTERPRISE_PORTAL',
          targetType: 'enterprise',
          targetId: account.enterpriseId || 'unknown',
          outcome: 'deny',
          ip: getClientIp(req),
          detail: 'Missing viewPositiveStats permission',
        });
        res.status(403).json({
          error: '当前企业负责人账号未开启「阳性多维统计」查看权限，请联系万佳医院管理员授权。',
        });
        return;
      }

      const requestedEnterpriseId = sanitizeText(req.query?.enterpriseId, 40);
      const targetEnterpriseId =
        account.role === 'enterprise_admin'
          ? account.enterpriseId || ''
          : requestedEnterpriseId || store.enterprises[0]?.id || '';

      const enterprise = store.enterprises.find((e) => e.id === targetEnterpriseId);
      if (!enterprise) {
        res.status(404).json({ error: '未找到对应的合作企业信息。' });
        return;
      }

      const filters: EnterpriseAnalyticsFilters = {
        departmentId: sanitizeText(req.query?.departmentId, 40) || 'all',
        sex: (sanitizeText(req.query?.sex, 10) as EnterpriseAnalyticsFilters['sex']) || 'all',
        ageGroup:
          (sanitizeText(req.query?.ageGroup, 10) as EnterpriseAnalyticsFilters['ageGroup']) || 'all',
        severity:
          (sanitizeText(req.query?.severity, 16) as EnterpriseAnalyticsFilters['severity']) || 'all',
        search: sanitizeText(req.query?.search, 60),
      };

      const enterpriseEmployees = store.employees
        .filter((e) => e.enterpriseId === enterprise.id)
        .map((e, idx) => ({
          ...e,
          slaTrack: deriveDefaultEmployeeSlaTrack(e, idx),
        }));

      const rawAnalytics = computeEnterpriseAnalytics(enterprise, enterpriseEmployees, filters);
      const slaSummary = computeEnterpriseSlaSummary(
        enterprise,
        enterpriseEmployees,
        store.interpretations || []
      );
      const campaigns = store.campaigns
        .filter((c) => c.enterpriseId === enterprise.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      const detailPermissionDenied =
        account.role === 'enterprise_admin' &&
        account.permissions?.viewEmployeeFindingDetails === false;
      const desensitizedActive =
        account.role === 'enterprise_admin' &&
        (Boolean(enterprise.desensitizedMode) || detailPermissionDenied);

      // Apply k-anonymity (<5 examined) suppression for enterprise_admin + strip employeeIds when desensitized
      const analytics =
        account.role === 'enterprise_admin'
          ? applyEnterprisePrivacyMask(rawAnalytics, {
              stripEmployeeIds: desensitizedActive,
              minDepartmentSampleSize: 5,
            })
          : rawAnalytics;

      // Never transmit individual employee records when viewEmployeeFindingDetails is explicitly revoked
      const safeEmployees = detailPermissionDenied
        ? []
        : desensitizedActive
          ? enterpriseEmployees.map(desensitizeEmployeeForEnterprise)
          : enterpriseEmployees;

      audit.record({
        actorId: account.id,
        actorUsername: account.username,
        actorRole: account.role,
        action: 'READ_ENTERPRISE_PORTAL',
        targetType: 'enterprise',
        targetId: enterprise.id,
        outcome: 'allow',
        ip: getClientIp(req),
        detail: `desensitized=${desensitizedActive}, detailDenied=${detailPermissionDenied}`,
      });

      res.json({
        enterprise,
        analytics,
        slaSummary,
        desensitizedActive,
        employees: safeEmployees,
        campaigns,
        catalog: POSITIVE_FINDING_CATALOG,
      });
    }
  );

  // GET server-side CSV export enforcing exportSummaryReport & desensitization rules
  router.get(
    '/export',
    requireAuth,
    requireRoles(['enterprise_admin', 'institution_admin']),
    (req: AuthedRequest, res) => {
      const account = req.currentAccount!;
      const store = repo.platformStore;

      if (account.role === 'enterprise_admin' && account.permissions?.exportSummaryReport === false) {
        audit.record({
          actorId: account.id,
          actorUsername: account.username,
          actorRole: account.role,
          action: 'EXPORT_ENTERPRISE_CSV',
          targetType: 'enterprise',
          targetId: account.enterpriseId || 'unknown',
          outcome: 'deny',
          ip: getClientIp(req),
          detail: 'Missing exportSummaryReport permission',
        });
        res.status(403).json({ error: '当前企业负责人账号未开启「导出统计报表」权限。' });
        return;
      }

      const requestedEnterpriseId = sanitizeText(req.query?.enterpriseId, 40);
      const targetEnterpriseId =
        account.role === 'enterprise_admin'
          ? account.enterpriseId || ''
          : requestedEnterpriseId || store.enterprises[0]?.id || '';

      const enterprise = store.enterprises.find((e) => e.id === targetEnterpriseId);
      if (!enterprise) {
        res.status(404).json({ error: '未找到对应的合作企业信息。' });
        return;
      }

      const filters: EnterpriseAnalyticsFilters = {
        departmentId: sanitizeText(req.query?.departmentId, 40) || 'all',
        sex: (sanitizeText(req.query?.sex, 10) as EnterpriseAnalyticsFilters['sex']) || 'all',
        ageGroup:
          (sanitizeText(req.query?.ageGroup, 10) as EnterpriseAnalyticsFilters['ageGroup']) || 'all',
        severity:
          (sanitizeText(req.query?.severity, 16) as EnterpriseAnalyticsFilters['severity']) || 'all',
        search: sanitizeText(req.query?.search, 60),
      };

      const enterpriseEmployees = store.employees.filter((e) => e.enterpriseId === enterprise.id);
      const desensitizedActive =
        account.role === 'enterprise_admin' &&
        (Boolean(enterprise.desensitizedMode) ||
          account.permissions?.viewEmployeeFindingDetails === false);

      let csvLines: (string | number | undefined)[][];
      if (desensitizedActive) {
        // Export ONLY aggregated department statistics (k-anonymity applied), zero personal details
        const rawAnalytics = computeEnterpriseAnalytics(enterprise, enterpriseEmployees, filters);
        const maskedAnalytics = applyEnterprisePrivacyMask(rawAnalytics, {
          stripEmployeeIds: true,
          minDepartmentSampleSize: 5,
        });
        csvLines = [
          ['企业名称', '部门', '部门人数', '参检人数', '参检率(%)', '阳性检出率(%)', '高危人数', '首要阳性'],
          ...maskedAnalytics.departmentStats.map((d) => [
            enterprise.name,
            d.departmentName,
            d.totalEmployees,
            d.examinedCount,
            d.participationRate,
            d.smallSampleSuppressed ? '样本<5隐私隐藏' : d.positiveRate,
            d.smallSampleSuppressed ? '样本<5隐私隐藏' : d.highRiskCount,
            d.topFindingName,
          ]),
        ];
      } else {
        const filtered = filterEnterpriseEmployees(enterpriseEmployees, filters);
        csvLines = [
          [
            '企业名称',
            '部门',
            '员工姓名',
            '工号',
            '性别',
            '年龄',
            '体检状态',
            '风险等级',
            '阳性发现数',
            '阳性项目摘要',
            '关联家属数',
          ],
          ...filtered.map((emp) => [
            enterprise.name,
            emp.departmentName,
            emp.name,
            emp.employeeNo,
            emp.sex === 'M' ? '男' : '女',
            emp.age,
            emp.examStatus === 'completed'
              ? '已完成'
              : emp.examStatus === 'scheduled'
                ? '已预约'
                : '未预约',
            emp.riskLevel,
            emp.findings.length,
            emp.findings.map((f) => `${f.name}(${f.metricText || f.detail})`).join('；') ||
              '无阳性发现',
            emp.familyMemberCount,
          ]),
        ];
      }

      const csv = '\uFEFF' + csvLines.map((row) => row.map(escapeCsvCell).join(',')).join('\n');
      audit.record({
        actorId: account.id,
        actorUsername: account.username,
        actorRole: account.role,
        action: 'EXPORT_ENTERPRISE_CSV',
        targetType: 'enterprise',
        targetId: enterprise.id,
        outcome: 'allow',
        ip: getClientIp(req),
        detail: `desensitized=${desensitizedActive}, rows=${csvLines.length - 1}`,
      });

      const fileName = encodeURIComponent(`${enterprise.shortName}_员工健康统计_2026.csv`);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="enterprise-summary-2026.csv"; filename*=UTF-8''${fileName}`
      );
      res.send(csv);
    }
  );

  // Update follow-up status for a single employee's positive finding
  router.post(
    '/findings/:employeeId/:findingId/followup',
    requireAuth,
    requireRoles(['enterprise_admin', 'institution_admin']),
    (req: AuthedRequest, res) => {
      const account = req.currentAccount!;
      const store = repo.platformStore;
      const employee = store.employees.find((e) => e.id === req.params.employeeId);
      if (!employee) {
        res.status(404).json({ error: '未找到对应员工档案。' });
        return;
      }
      if (account.role === 'enterprise_admin' && employee.enterpriseId !== account.enterpriseId) {
        audit.record({
          actorId: account.id,
          actorUsername: account.username,
          actorRole: account.role,
          action: 'CROSS_ENTERPRISE_FOLLOWUP',
          targetType: 'employee',
          targetId: employee.id,
          outcome: 'deny',
          ip: getClientIp(req),
        });
        res.status(403).json({ error: '无权操作其他企业的员工随访记录。' });
        return;
      }

      const enterprise = store.enterprises.find((e) => e.id === employee.enterpriseId);
      if (
        account.role === 'enterprise_admin' &&
        (account.permissions?.dispatchFollowUp === false ||
          account.permissions?.viewEmployeeFindingDetails === false ||
          enterprise?.desensitizedMode)
      ) {
        audit.record({
          actorId: account.id,
          actorUsername: account.username,
          actorRole: account.role,
          action: 'UPDATE_FINDING_FOLLOWUP',
          targetType: 'employee',
          targetId: employee.id,
          outcome: 'deny',
          ip: getClientIp(req),
          detail: 'Missing dispatchFollowUp/detail permission or desensitizedMode active',
        });
        res.status(403).json({
          error: '当前账号处于脱敏合规模式或未开启「发起随访催办 / 明细查阅」权限，不可操作个体随访记录。',
        });
        return;
      }

      const finding = employee.findings.find((f) => f.id === req.params.findingId);
      if (!finding) {
        res.status(404).json({ error: '未找到对应的阳性发现记录。' });
        return;
      }

      const nextStatus = sanitizeText(req.body?.status, 20) as PositiveFindingRecord['followUpStatus'];
      if (!['pending', 'reminded', 'scheduled', 'reviewed'].includes(nextStatus)) {
        res.status(400).json({ error: '无效的随访状态值。' });
        return;
      }

      finding.followUpStatus = nextStatus;
      finding.lastFollowUpNote =
        sanitizeText(req.body?.note, 160) ||
        `${account.displayName} 更新状态为 ${nextStatus}（${nowTimestamp()}）`;
      finding.updatedAt = nowTimestamp();
      repo.savePlatformStore();

      audit.record({
        actorId: account.id,
        actorUsername: account.username,
        actorRole: account.role,
        action: 'UPDATE_FINDING_FOLLOWUP',
        targetType: 'finding',
        targetId: finding.id,
        outcome: 'allow',
        ip: getClientIp(req),
        detail: `employee=${employee.id}, status=${nextStatus}`,
      });

      res.json({ finding, employee });
    }
  );

  // Dispatch batch follow-up campaign for a positive finding or department
  router.post(
    '/campaigns',
    requireAuth,
    requireRoles(['enterprise_admin', 'institution_admin']),
    (req: AuthedRequest, res) => {
      const account = req.currentAccount!;
      const store = repo.platformStore;
      const enterpriseId =
        account.role === 'enterprise_admin'
          ? account.enterpriseId || ''
          : sanitizeText(req.body?.enterpriseId, 40);

      if (account.role === 'enterprise_admin' && account.permissions?.dispatchFollowUp === false) {
        audit.record({
          actorId: account.id,
          actorUsername: account.username,
          actorRole: account.role,
          action: 'CREATE_ENTERPRISE_CAMPAIGN',
          targetType: 'enterprise',
          targetId: enterpriseId,
          outcome: 'deny',
          ip: getClientIp(req),
          detail: 'Missing dispatchFollowUp permission',
        });
        res.status(403).json({ error: '当前企业负责人账号未开启「发起随访催办」权限。' });
        return;
      }

      const enterprise = store.enterprises.find((e) => e.id === enterpriseId);
      if (!enterprise) {
        res.status(404).json({ error: '未找到对应企业。' });
        return;
      }

      const title = sanitizeText(req.body?.title, 80);
      const targetFindingCode = sanitizeText(req.body?.targetFindingCode, 30) || undefined;
      const targetDepartmentId = sanitizeText(req.body?.targetDepartmentId, 40) || undefined;
      const channelRaw = sanitizeText(req.body?.channel, 20);
      const channel: EnterpriseCampaign['channel'] =
        channelRaw === '短信通知' || channelRaw === '健管师电话' ? channelRaw : '小程序推送';
      const note = sanitizeText(req.body?.note, 200);
      const rawIds: string[] = Array.isArray(req.body?.targetEmployeeIds)
        ? req.body.targetEmployeeIds.filter((x: unknown): x is string => typeof x === 'string')
        : [];

      if (!title || rawIds.length === 0) {
        res.status(400).json({ error: '请填写随访计划名称并至少选择一名目标员工。' });
        return;
      }

      const validEmployees = store.employees.filter(
        (e) => e.enterpriseId === enterprise.id && rawIds.includes(e.id)
      );
      if (validEmployees.length === 0) {
        res.status(400).json({ error: '未匹配到本企业的有效员工。' });
        return;
      }

      const catalogItem = targetFindingCode
        ? POSITIVE_FINDING_CATALOG.find((c) => c.code === targetFindingCode)
        : undefined;
      const dept = targetDepartmentId
        ? enterprise.departments.find((d) => d.id === targetDepartmentId)
        : undefined;

      for (const emp of validEmployees) {
        for (const f of emp.findings) {
          if (
            (!targetFindingCode || f.code === targetFindingCode) &&
            f.followUpStatus === 'pending'
          ) {
            f.followUpStatus = 'reminded';
            f.lastFollowUpNote = `已纳入企业随访计划「${title}」（${channel}）`;
            f.updatedAt = nowTimestamp();
          }
        }
      }

      const campaign: EnterpriseCampaign = {
        id: `camp-${crypto.randomBytes(4).toString('hex')}`,
        enterpriseId: enterprise.id,
        title,
        targetFindingCode,
        targetFindingName: catalogItem?.name,
        targetDepartmentId,
        targetDepartmentName: dept?.name,
        targetEmployeeIds: validEmployees.map((e) => e.id),
        channel,
        note: note || `通过${channel}向 ${validEmployees.length} 位员工发送阳性复查与健康干预提醒。`,
        createdBy: account.displayName,
        createdAt: nowTimestamp(),
        completedCount: 0,
        status: 'active',
      };

      store.campaigns.unshift(campaign);
      repo.savePlatformStore();

      audit.record({
        actorId: account.id,
        actorUsername: account.username,
        actorRole: account.role,
        action: 'CREATE_ENTERPRISE_CAMPAIGN',
        targetType: 'campaign',
        targetId: campaign.id,
        outcome: 'allow',
        ip: getClientIp(req),
        detail: `enterprise=${enterprise.id}, count=${validEmployees.length}`,
      });

      res.status(201).json({ campaign });
    }
  );

  return router;
}
