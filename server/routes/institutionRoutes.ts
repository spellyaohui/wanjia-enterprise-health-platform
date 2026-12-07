import { Router } from 'express';
import crypto from 'node:crypto';
import type {
  Enterprise,
  EnterpriseEmployee,
  FindingSeverity,
  PositiveFindingRecord,
} from '../../src/types/enterprise';
import {
  computeInstitutionOverview,
  deriveDefaultEmployeeSlaTrack,
  POSITIVE_FINDING_CATALOG,
} from '../../src/core/enterpriseEngine';
import { hashPassword, stripSensitiveAccountFields, type StoredUserAccount } from '../auth';
import { getClientIp, validateStrongPassword } from '../security';
import { nowTimestamp, sanitizeText, todayDate, type AuthedRequest, type RouteContext } from './context';

function recomputeEmployeeRiskLevel(
  findings: PositiveFindingRecord[]
): EnterpriseEmployee['riskLevel'] {
  if (findings.some((f) => f.severity === 'critical')) return 'critical';
  if (findings.some((f) => f.severity === 'high')) return 'high';
  if (findings.length > 0) return 'moderate';
  return 'low';
}

export function createInstitutionRouter(ctx: RouteContext): Router {
  const router = Router();
  const { repo, sessions, audit, requireAuth, requireRoles } = ctx;

  // All institution routes strictly require institution_admin
  router.use(requireAuth, requireRoles(['institution_admin']));

  router.get('/portal', (req: AuthedRequest, res) => {
    const store = repo.platformStore;
    const publicAccounts = store.accounts.map(stripSensitiveAccountFields);
    const overview = computeInstitutionOverview(store.enterprises, store.employees, publicAccounts);

    audit.record({
      actorId: req.currentAccount!.id,
      actorUsername: req.currentAccount!.username,
      actorRole: req.currentAccount!.role,
      action: 'READ_INSTITUTION_PORTAL',
      targetType: 'institution',
      targetId: 'global',
      outcome: 'allow',
      ip: getClientIp(req),
    });

    res.json({
      overview,
      enterprises: store.enterprises,
      accounts: publicAccounts,
      employees: store.employees,
      campaigns: store.campaigns,
      catalog: POSITIVE_FINDING_CATALOG,
    });
  });

  // GET medical data access & security audit logs (institution_admin only)
  router.get('/audit-logs', (req: AuthedRequest, res) => {
    const limit = Number(req.query?.limit) || 100;
    const actorRole = sanitizeText(req.query?.actorRole, 24) || undefined;
    const action = sanitizeText(req.query?.action, 40) || undefined;
    const outcomeRaw = sanitizeText(req.query?.outcome, 10);
    const outcome = outcomeRaw === 'allow' || outcomeRaw === 'deny' ? outcomeRaw : undefined;

    res.json({
      logs: audit.list({ limit, actorRole, action, outcome }),
    });
  });

  // Create a new partner enterprise
  router.post('/enterprises', (req: AuthedRequest, res) => {
    const store = repo.platformStore;
    const name = sanitizeText(req.body?.name, 60);
    const shortName = sanitizeText(req.body?.shortName, 20) || name.slice(0, 6);
    const industry = sanitizeText(req.body?.industry, 40) || '综合企业';
    const city = sanitizeText(req.body?.city, 30) || '上海';
    const checkupPackage =
      sanitizeText(req.body?.checkupPackage, 60) || '2026 企业员工标准慢病+早筛套餐';
    const examQuota = Math.max(10, Math.min(50000, Number(req.body?.examQuota) || 100));
    const deptNamesRaw: string[] = Array.isArray(req.body?.departmentNames)
      ? req.body.departmentNames.map((d: unknown) => sanitizeText(d, 24)).filter(Boolean)
      : ['研发技术部', '市场运营部', '职能管理部'];

    if (!name) {
      res.status(400).json({ error: '请填写合作企业全称。' });
      return;
    }

    const id = `ent-${crypto.randomBytes(4).toString('hex')}`;
    const code = `WJ-ENT-${202600 + store.enterprises.length + 1}`;
    const newEnterprise: Enterprise = {
      id,
      code,
      name,
      shortName,
      industry,
      city,
      contractYear: 2026,
      checkupPackage,
      examQuota,
      status: 'active',
      desensitizedMode: Boolean(req.body?.desensitizedMode ?? true),
      createdAt: todayDate(),
      departments: (deptNamesRaw.length > 0 ? deptNamesRaw : ['综合管理部']).map((dName, idx) => ({
        id: `${id}-d${idx + 1}`,
        name: dName,
        headName: '待指定',
        targetCount: Math.max(5, Math.round(examQuota / Math.max(1, deptNamesRaw.length))),
      })),
    };

    store.enterprises.push(newEnterprise);
    repo.savePlatformStore();

    audit.record({
      actorId: req.currentAccount!.id,
      actorUsername: req.currentAccount!.username,
      actorRole: req.currentAccount!.role,
      action: 'CREATE_ENTERPRISE',
      targetType: 'enterprise',
      targetId: newEnterprise.id,
      outcome: 'allow',
      ip: getClientIp(req),
    });

    res.status(201).json({ enterprise: newEnterprise });
  });

  // Update enterprise status / desensitizedMode / package / add department
  router.patch('/enterprises/:id', (req: AuthedRequest, res) => {
    const store = repo.platformStore;
    const ent = store.enterprises.find((e) => e.id === req.params.id);
    if (!ent) {
      res.status(404).json({ error: '未找到对应企业。' });
      return;
    }
    if (req.body?.status === 'active' || req.body?.status === 'paused') {
      ent.status = req.body.status;
      if (ent.status === 'paused') {
        // Immediately revoke active sessions of enterprise_admin accounts for this paused enterprise
        for (const acc of store.accounts) {
          if (acc.role === 'enterprise_admin' && acc.enterpriseId === ent.id) {
            sessions.revokeAllForAccount(acc.id);
          }
        }
      }
    }
    if (typeof req.body?.desensitizedMode === 'boolean') {
      ent.desensitizedMode = req.body.desensitizedMode;
    }
    if (typeof req.body?.groupReportIssuedAt === 'string' && req.body.groupReportIssuedAt.trim()) {
      ent.groupReportIssuedAt = sanitizeText(req.body.groupReportIssuedAt, 24);
    }
    if (typeof req.body?.checkupPackage === 'string' && req.body.checkupPackage.trim()) {
      ent.checkupPackage = sanitizeText(req.body.checkupPackage, 60);
    }
    if (typeof req.body?.examQuota === 'number' && Number.isFinite(req.body.examQuota)) {
      ent.examQuota = Math.max(10, Math.min(50000, Math.round(req.body.examQuota)));
    }
    const newDeptName = sanitizeText(req.body?.addDepartmentName, 24);
    if (newDeptName && !ent.departments.some((d) => d.name === newDeptName)) {
      ent.departments.push({
        id: `${ent.id}-d${ent.departments.length + 1}`,
        name: newDeptName,
        headName: '待指定',
        targetCount: 10,
      });
    }
    repo.savePlatformStore();

    audit.record({
      actorId: req.currentAccount!.id,
      actorUsername: req.currentAccount!.username,
      actorRole: req.currentAccount!.role,
      action: 'UPDATE_ENTERPRISE',
      targetType: 'enterprise',
      targetId: ent.id,
      outcome: 'allow',
      ip: getClientIp(req),
      detail: `status=${ent.status}, desensitized=${Boolean(ent.desensitizedMode)}`,
    });

    res.json({ enterprise: ent });
  });

  // Assign / Create an Enterprise Health Manager account (enforces strong 8+ alphanumeric password)
  router.post('/enterprise-admins', (req: AuthedRequest, res) => {
    const store = repo.platformStore;
    const enterpriseId = sanitizeText(req.body?.enterpriseId, 40);
    const displayName = sanitizeText(req.body?.displayName, 30);
    const username = sanitizeText(req.body?.username, 32).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    const roleTitle = sanitizeText(req.body?.roleTitle, 40) || '企业健康管理负责人';
    const phone = sanitizeText(req.body?.phone, 24);

    const enterprise = store.enterprises.find((e) => e.id === enterpriseId);
    if (!enterprise) {
      res.status(404).json({ error: '请选择有效的合作企业。' });
      return;
    }
    if (!displayName || !username || !/^[a-z0-9_.-]{3,32}$/.test(username)) {
      res
        .status(400)
        .json({ error: '请填写负责人姓名和规范的登录账号（3–32位字母/数字/下划线）。' });
      return;
    }

    const pwCheck = validateStrongPassword(password);
    if (!pwCheck.ok) {
      res.status(400).json({ error: pwCheck.error });
      return;
    }

    if (store.accounts.some((a) => a.username.toLowerCase() === username)) {
      res.status(409).json({ error: `账号「${username}」已存在，请更换登录名。` });
      return;
    }

    const { salt, hash } = hashPassword(password);
    const newAdmin: StoredUserAccount = {
      id: `acc-${crypto.randomBytes(4).toString('hex')}`,
      username,
      displayName,
      role: 'enterprise_admin',
      roleTitle,
      phone: phone || '未登记',
      status: 'active',
      enterpriseId: enterprise.id,
      enterpriseName: enterprise.name,
      permissions: {
        viewPositiveStats: Boolean(req.body?.permissions?.viewPositiveStats ?? true),
        viewEmployeeFindingDetails: Boolean(
          req.body?.permissions?.viewEmployeeFindingDetails ?? false
        ),
        dispatchFollowUp: Boolean(req.body?.permissions?.dispatchFollowUp ?? true),
        exportSummaryReport: Boolean(req.body?.permissions?.exportSummaryReport ?? true),
      },
      assignedBy: `${req.currentAccount!.displayName}（万佳体检机构）`,
      createdAt: todayDate(),
      passwordSalt: salt,
      passwordHash: hash,
    };

    store.accounts.push(newAdmin);
    repo.savePlatformStore();

    audit.record({
      actorId: req.currentAccount!.id,
      actorUsername: req.currentAccount!.username,
      actorRole: req.currentAccount!.role,
      action: 'CREATE_ENTERPRISE_ADMIN',
      targetType: 'account',
      targetId: newAdmin.id,
      outcome: 'allow',
      ip: getClientIp(req),
      detail: `username=${newAdmin.username}, enterprise=${enterprise.id}`,
    });

    res.status(201).json({ account: stripSensitiveAccountFields(newAdmin) });
  });

  // Update enterprise admin account (enable/disable + revoke sessions, reassign enterprise, edit permissions, reset password)
  router.patch('/enterprise-admins/:id', (req: AuthedRequest, res) => {
    const store = repo.platformStore;
    const target = store.accounts.find(
      (a) => a.id === req.params.id && a.role === 'enterprise_admin'
    );
    if (!target) {
      res.status(404).json({ error: '未找到对应的企业健康负责人账号。' });
      return;
    }

    if (req.body?.status === 'active' || req.body?.status === 'disabled') {
      target.status = req.body.status;
      if (target.status === 'disabled') {
        sessions.revokeAllForAccount(target.id);
      }
    }

    if (typeof req.body?.enterpriseId === 'string' && req.body.enterpriseId.trim()) {
      const nextEnt = store.enterprises.find((e) => e.id === req.body.enterpriseId.trim());
      if (!nextEnt) {
        res.status(404).json({ error: '目标企业不存在。' });
        return;
      }
      target.enterpriseId = nextEnt.id;
      target.enterpriseName = nextEnt.name;
    }

    if (req.body?.permissions && typeof req.body.permissions === 'object') {
      target.permissions = {
        viewPositiveStats: Boolean(
          req.body.permissions.viewPositiveStats ?? target.permissions?.viewPositiveStats ?? true
        ),
        viewEmployeeFindingDetails: Boolean(
          req.body.permissions.viewEmployeeFindingDetails ??
            target.permissions?.viewEmployeeFindingDetails ??
            false
        ),
        dispatchFollowUp: Boolean(
          req.body.permissions.dispatchFollowUp ?? target.permissions?.dispatchFollowUp ?? true
        ),
        exportSummaryReport: Boolean(
          req.body.permissions.exportSummaryReport ??
            target.permissions?.exportSummaryReport ??
            true
        ),
      };
    }

    if (typeof req.body?.newPassword === 'string' && req.body.newPassword.trim().length > 0) {
      const pwCheck = validateStrongPassword(req.body.newPassword);
      if (!pwCheck.ok) {
        res.status(400).json({ error: pwCheck.error });
        return;
      }
      const { salt, hash } = hashPassword(req.body.newPassword.trim());
      target.passwordSalt = salt;
      target.passwordHash = hash;
      sessions.revokeAllForAccount(target.id);
    }

    repo.savePlatformStore();

    audit.record({
      actorId: req.currentAccount!.id,
      actorUsername: req.currentAccount!.username,
      actorRole: req.currentAccount!.role,
      action: 'UPDATE_ENTERPRISE_ADMIN',
      targetType: 'account',
      targetId: target.id,
      outcome: 'allow',
      ip: getClientIp(req),
      detail: `status=${target.status}`,
    });

    res.json({ account: stripSensitiveAccountFields(target) });
  });

  // Add a new employee under an enterprise
  router.post('/employees', (req: AuthedRequest, res) => {
    const store = repo.platformStore;
    const enterpriseId = sanitizeText(req.body?.enterpriseId, 40);
    const departmentId = sanitizeText(req.body?.departmentId, 40);
    const name = sanitizeText(req.body?.name, 30);
    const sex = req.body?.sex === 'F' ? 'F' : 'M';
    const age = Number(req.body?.age);
    const jobTitle = sanitizeText(req.body?.jobTitle, 30) || '员工';
    const phone = sanitizeText(req.body?.phone, 24) || '未登记';

    const enterprise = store.enterprises.find((e) => e.id === enterpriseId);
    if (!enterprise) {
      res.status(404).json({ error: '未找到目标企业。' });
      return;
    }
    const dept =
      enterprise.departments.find((d) => d.id === departmentId) || enterprise.departments[0];
    if (!name || !Number.isFinite(age) || age < 18 || age > 75) {
      res.status(400).json({ error: '请填写员工姓名和合理年龄（18–75岁）。' });
      return;
    }

    const id = `emp-${crypto.randomBytes(4).toString('hex')}`;
    const newEmp: EnterpriseEmployee = {
      id,
      employeeNo: `${enterprise.shortName.slice(0, 2).toUpperCase()}-${1000 + store.employees.length + 1}`,
      enterpriseId: enterprise.id,
      departmentId: dept.id,
      departmentName: dept.name,
      name,
      sex,
      age: Math.round(age),
      jobTitle,
      workType: '研发技术',
      phone,
      examStatus: 'scheduled',
      examYear: 2026,
      riskLevel: 'low',
      householdId: `hh-${id}`,
      familyMemberCount: 0,
      findings: [],
      yearlyHistory: [
        { year: 2024, examined: false, positiveCount: 0, hadPositive: false },
        { year: 2025, examined: false, positiveCount: 0, hadPositive: false },
      ],
    };

    store.employees.push(newEmp);
    repo.savePlatformStore();

    audit.record({
      actorId: req.currentAccount!.id,
      actorUsername: req.currentAccount!.username,
      actorRole: req.currentAccount!.role,
      action: 'CREATE_EMPLOYEE',
      targetType: 'employee',
      targetId: newEmp.id,
      outcome: 'allow',
      ip: getClientIp(req),
    });

    res.status(201).json({ employee: newEmp });
  });

  // Push / record a new positive finding from the medical checkup center onto an employee
  router.post('/employees/:id/findings', (req: AuthedRequest, res) => {
    const store = repo.platformStore;
    const emp = store.employees.find((e) => e.id === req.params.id);
    if (!emp) {
      res.status(404).json({ error: '未找到对应员工。' });
      return;
    }

    const code = sanitizeText(req.body?.code, 30);
    const catalogItem = POSITIVE_FINDING_CATALOG.find((c) => c.code === code);
    if (!catalogItem) {
      res.status(400).json({ error: '请选择标准的阳性发现项目编码。' });
      return;
    }

    const severityRaw = sanitizeText(req.body?.severity, 16) as FindingSeverity;
    const severity: FindingSeverity = ['critical', 'high', 'moderate', 'mild'].includes(severityRaw)
      ? severityRaw
      : catalogItem.defaultSeverity;
    const detail = sanitizeText(req.body?.detail, 140);
    const metricText = sanitizeText(req.body?.metricText, 40);
    if (!detail) {
      res.status(400).json({ error: '请填写具体的体检阳性所见描述。' });
      return;
    }

    const dateStr = todayDate();
    const newFinding: PositiveFindingRecord = {
      id: `f-${crypto.randomBytes(4).toString('hex')}`,
      code: catalogItem.code,
      name: catalogItem.name,
      category: catalogItem.category,
      severity,
      detail,
      metricText: metricText || undefined,
      examYear: 2026,
      examDate: dateStr,
      recheckDept: catalogItem.defaultDept,
      recheckTimeframe: catalogItem.defaultTimeframe,
      followUpStatus: 'pending',
      updatedAt: nowTimestamp(),
    };

    emp.examStatus = 'completed';
    emp.examDate = dateStr;
    emp.findings.unshift(newFinding);
    emp.riskLevel = recomputeEmployeeRiskLevel(emp.findings);

    let syncedHealthDb = false;
    if (emp.linkedMemberId) {
      const linked = repo.healthDb.members.find((m) => m.id === emp.linkedMemberId);
      if (linked) {
        repo.healthDb.rechecks.unshift({
          id: `rc-${crypto.randomBytes(4).toString('hex')}`,
          memberId: linked.id,
          timeframe:
            (catalogItem.defaultTimeframe as '1周' | '1月' | '3月' | '6月' | '12月') || '3月',
          dueDate: dateStr,
          item: `${catalogItem.name}专科复查（${detail}）`,
          dept: catalogItem.defaultDept,
          reason: `体检机构新回传阳性发现：${detail}`,
          status: 'pending',
        });
        syncedHealthDb = true;
      }
    }

    if (syncedHealthDb) {
      repo.saveBoth();
    } else {
      repo.savePlatformStore();
    }

    audit.record({
      actorId: req.currentAccount!.id,
      actorUsername: req.currentAccount!.username,
      actorRole: req.currentAccount!.role,
      action: 'PUSH_POSITIVE_FINDING',
      targetType: 'employee',
      targetId: emp.id,
      outcome: 'allow',
      ip: getClientIp(req),
      detail: `code=${catalogItem.code}, severity=${severity}`,
    });

    res.status(201).json({ finding: newFinding, employee: emp });
  });

  // SLA stratified follow-up (+1)
  router.post('/employees/:id/sla-followup', (req: AuthedRequest, res) => {
    const store = repo.platformStore;
    const idx = store.employees.findIndex((e) => e.id === req.params.id);
    if (idx < 0) {
      res.status(404).json({ error: '未找到对应员工档案。' });
      return;
    }
    const emp = store.employees[idx];
    const sla = deriveDefaultEmployeeSlaTrack(emp, idx);
    const note =
      sanitizeText(req.body?.note, 180) ||
      `${req.currentAccount!.displayName} 完成慢病分级随访（${nowTimestamp()}）`;

    sla.chronicFollowUpDone = Math.min(sla.chronicFollowUpTarget, sla.chronicFollowUpDone + 1);
    sla.archiveUpdatesCount += 1;
    sla.lastFollowUpAt = todayDate();
    sla.lastFollowUpNote = note;
    emp.slaTrack = sla;
    repo.savePlatformStore();

    audit.record({
      actorId: req.currentAccount!.id,
      actorUsername: req.currentAccount!.username,
      actorRole: req.currentAccount!.role,
      action: 'SLA_FOLLOWUP_INCREMENT',
      targetType: 'employee',
      targetId: emp.id,
      outcome: 'allow',
      ip: getClientIp(req),
    });

    res.json({ employee: emp, slaTrack: sla });
  });

  // SLA annual re-evaluation
  router.post('/employees/:id/sla-reeval', (req: AuthedRequest, res) => {
    const store = repo.platformStore;
    const idx = store.employees.findIndex((e) => e.id === req.params.id);
    if (idx < 0) {
      res.status(404).json({ error: '未找到对应员工档案。' });
      return;
    }
    const emp = store.employees[idx];
    const sla = deriveDefaultEmployeeSlaTrack(emp, idx);
    const nextRiskRaw = sanitizeText(
      req.body?.reevalRiskLevel,
      16
    ) as EnterpriseEmployee['riskLevel'];
    const nextRisk: EnterpriseEmployee['riskLevel'] = [
      'critical',
      'high',
      'moderate',
      'low',
    ].includes(nextRiskRaw)
      ? nextRiskRaw
      : emp.riskLevel === 'critical'
        ? 'high'
        : emp.riskLevel === 'high'
          ? 'moderate'
          : 'low';

    sla.annualReevalDone = true;
    sla.reevalRiskLevel = nextRisk;
    sla.archiveUpdatesCount += 1;
    sla.lastFollowUpAt = todayDate();
    sla.lastFollowUpNote = `年度复评已完成：风险分级更新为「${nextRisk}」（${req.currentAccount!.displayName}）`;
    emp.riskLevel = nextRisk;
    emp.slaTrack = sla;
    repo.savePlatformStore();

    audit.record({
      actorId: req.currentAccount!.id,
      actorUsername: req.currentAccount!.username,
      actorRole: req.currentAccount!.role,
      action: 'SLA_ANNUAL_REEVAL',
      targetType: 'employee',
      targetId: emp.id,
      outcome: 'allow',
      ip: getClientIp(req),
      detail: `nextRisk=${nextRisk}`,
    });

    res.json({ employee: emp, slaTrack: sla });
  });

  return router;
}
