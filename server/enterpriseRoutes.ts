import type { Express, Request, Response, NextFunction } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  AccountRole,
  DemoAccountOption,
  Enterprise,
  EnterpriseAnalyticsFilters,
  EnterpriseCampaign,
  EnterpriseEmployee,
  FindingSeverity,
  PositiveFindingRecord,
  UserAccountPublic,
} from '../src/types/enterprise';
import type { HealthDatabase } from '../src/types/health';
import {
  computeEnterpriseAnalytics,
  computeInstitutionOverview,
  getRoleLabel,
  POSITIVE_FINDING_CATALOG,
} from '../src/core/enterpriseEngine';
import {
  createSessionToken,
  extractBearerToken,
  hashPassword,
  revokeSessionToken,
  stripSensitiveAccountFields,
  verifyPassword,
  verifySessionToken,
  type StoredUserAccount,
} from './auth';
import { createInitialPlatformStore, type PlatformStore } from './enterpriseSeedData';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const PLATFORM_FILE = path.resolve(DATA_DIR, 'platform-db.json');

if (!PLATFORM_FILE.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid platform database path');
}

export interface AuthedRequest extends Request {
  currentAccount?: UserAccountPublic;
}

function sanitizeText(input: unknown, maxLen = 120): string {
  if (typeof input !== 'string') return '';
  return input.trim().slice(0, maxLen);
}

function nowTimestamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function todayDate(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function loadPlatformStore(): PlatformStore {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(PLATFORM_FILE)) {
      const seed = createInitialPlatformStore();
      fs.writeFileSync(PLATFORM_FILE, JSON.stringify(seed, null, 2), 'utf-8');
      return seed;
    }
    const raw = fs.readFileSync(PLATFORM_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as PlatformStore;
    if (!Array.isArray(parsed.enterprises) || !Array.isArray(parsed.accounts)) {
      const seed = createInitialPlatformStore();
      fs.writeFileSync(PLATFORM_FILE, JSON.stringify(seed, null, 2), 'utf-8');
      return seed;
    }
    return parsed;
  } catch {
    const seed = createInitialPlatformStore();
    fs.writeFileSync(PLATFORM_FILE, JSON.stringify(seed, null, 2), 'utf-8');
    return seed;
  }
}

export function savePlatformStore(store: PlatformStore): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = path.resolve(
    DATA_DIR,
    `platform-db.${crypto.randomBytes(4).toString('hex')}.tmp`
  );
  if (!tmpFile.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid temp file path');
  }
  fs.writeFileSync(tmpFile, JSON.stringify(store, null, 2), 'utf-8');
  fs.renameSync(tmpFile, PLATFORM_FILE);
}

const DEMO_HINTS: Record<string, { scopeSummary: string; demoPasswordHint: string }> = {
  org_admin: {
    scopeSummary: '全局最高权限：管理合作企业、分配企业健康负责人、跨企业对比及全部个人/家庭档案',
    demoPasswordHint: 'wanjia123',
  },
  hr_huazhi: {
    scopeSummary: '仅限华智科技集团：查看本企业多维阳性统计、穿透阳性员工名单、部门阳性率与随访催办',
    demoPasswordHint: 'huazhi123',
  },
  ehs_shenjiang: {
    scopeSummary: '仅限申江智能制造：查看本企业职业健康与心血管阳性统计、部门分析与一线员工随访',
    demoPasswordHint: 'shenjiang123',
  },
  emp_chen: {
    scopeSummary: '仅限本人及家庭：陈惠尔（华智科技研发中心）及父亲陈建国、配偶林婉清、母亲周秀兰档案',
    demoPasswordHint: 'emp123',
  },
  emp_wang: {
    scopeSummary: '仅限本人及家庭：王海涛（申江智造精密制造部）及母亲李桂芬健康档案',
    demoPasswordHint: 'emp123',
  },
};

function recomputeEmployeeRiskLevel(findings: PositiveFindingRecord[]): EnterpriseEmployee['riskLevel'] {
  if (findings.some((f) => f.severity === 'critical')) return 'critical';
  if (findings.some((f) => f.severity === 'high')) return 'high';
  if (findings.length > 0) return 'moderate';
  return 'low';
}

export function registerEnterpriseAndAuthRoutes(
  app: Express,
  store: PlatformStore,
  getHealthDb: () => HealthDatabase,
  saveHealthDb: (db: HealthDatabase) => void
) {
  function findActiveAccountByToken(req: Request): UserAccountPublic | null {
    const token = extractBearerToken(req.headers.authorization);
    const session = verifySessionToken(token);
    if (!session) return null;
    const acc = store.accounts.find((a) => a.id === session.accountId && a.status === 'active');
    return acc ? stripSensitiveAccountFields(acc) : null;
  }

  function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
    const account = findActiveAccountByToken(req);
    if (!account) {
      res.status(401).json({ error: '登录会话已失效或未登录，请先登录统一健康管理账号。' });
      return;
    }
    req.currentAccount = account;
    next();
  }

  function requireRoles(roles: AccountRole[]) {
    return (req: AuthedRequest, res: Response, next: NextFunction): void => {
      const account = req.currentAccount || findActiveAccountByToken(req);
      if (!account) {
        res.status(401).json({ error: '请先登录。' });
        return;
      }
      if (!roles.includes(account.role)) {
        res.status(403).json({ error: '当前账号无权访问该管理模块，请切换具备对应权限的账号。' });
        return;
      }
      req.currentAccount = account;
      next();
    };
  }

  // ==================== AUTH ROUTES ====================

  // Public list of demo accounts (non-secret metadata for quick role switching on demo portal)
  app.get('/api/auth/demo-accounts', (_req, res) => {
    const options: DemoAccountOption[] = store.accounts
      .filter((a) => a.status === 'active' && Boolean(DEMO_HINTS[a.username]))
      .map((a) => ({
        username: a.username,
        displayName: a.displayName,
        role: a.role,
        roleLabel: getRoleLabel(a.role),
        orgLabel: a.enterpriseName || '万佳健康管理中心',
        scopeSummary: DEMO_HINTS[a.username].scopeSummary,
        demoPasswordHint: DEMO_HINTS[a.username].demoPasswordHint,
      }));
    res.json({ accounts: options });
  });

  // POST login (supports real username/password verification via scrypt OR demo quick-switch for seeded demo accounts)
  app.post('/api/auth/login', (req, res) => {
    const username = sanitizeText(req.body?.username, 40).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const isDemoQuickSwitch = Boolean(req.body?.demoQuickSwitch);

    if (!username) {
      res.status(400).json({ error: '请输入登录账号。' });
      return;
    }

    const account = store.accounts.find((a) => a.username.toLowerCase() === username);
    if (!account) {
      res.status(401).json({ error: '账号或密码错误，请核对后重试。' });
      return;
    }
    if (account.status !== 'active') {
      res.status(403).json({ error: '该账号已被体检机构管理员停用，请联系万佳健康管理中心。' });
      return;
    }

    if (isDemoQuickSwitch && DEMO_HINTS[account.username]) {
      // Allowed only for built-in demo personas on the login demo selector
    } else {
      if (!password || !verifyPassword(password, account.passwordSalt, account.passwordHash)) {
        res.status(401).json({ error: '账号或密码错误，请核对后重试。' });
        return;
      }
    }

    account.lastLoginAt = nowTimestamp();
    savePlatformStore(store);

    const session = createSessionToken(account.id);
    res.json({
      token: session.token,
      account: stripSensitiveAccountFields(account),
    });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    res.json({ account: req.currentAccount });
  });

  app.post('/api/auth/logout', (req, res) => {
    const token = extractBearerToken(req.headers.authorization);
    revokeSessionToken(token);
    res.json({ ok: true });
  });

  // ==================== ENTERPRISE ADMIN ROUTES ====================
  // Accessible by enterprise_admin (strictly forced to own enterpriseId) and institution_admin (any enterpriseId)

  app.get(
    '/api/enterprise/portal',
    requireAuth,
    requireRoles(['enterprise_admin', 'institution_admin']),
    (req: AuthedRequest, res) => {
      const account = req.currentAccount!;
      const requestedEnterpriseId = sanitizeText(req.query?.enterpriseId, 40);

      // Strict tenant isolation: enterprise_admin is ALWAYS locked to their assigned enterpriseId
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
      const analytics = computeEnterpriseAnalytics(enterprise, enterpriseEmployees, filters);
      const campaigns = store.campaigns
        .filter((c) => c.enterpriseId === enterprise.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      res.json({
        enterprise,
        analytics,
        employees: enterpriseEmployees,
        campaigns,
        catalog: POSITIVE_FINDING_CATALOG,
      });
    }
  );

  // Update follow-up status for a single employee's positive finding
  app.post(
    '/api/enterprise/findings/:employeeId/:findingId/followup',
    requireAuth,
    requireRoles(['enterprise_admin', 'institution_admin']),
    (req: AuthedRequest, res) => {
      const account = req.currentAccount!;
      const employee = store.employees.find((e) => e.id === req.params.employeeId);
      if (!employee) {
        res.status(404).json({ error: '未找到对应员工档案。' });
        return;
      }
      if (account.role === 'enterprise_admin' && employee.enterpriseId !== account.enterpriseId) {
        res.status(403).json({ error: '无权操作其他企业的员工随访记录。' });
        return;
      }
      if (account.role === 'enterprise_admin' && account.permissions && !account.permissions.dispatchFollowUp) {
        res.status(403).json({ error: '当前企业负责人账号未开启“发起随访催办”权限。' });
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
      savePlatformStore(store);

      res.json({ finding, employee });
    }
  );

  // Dispatch batch follow-up campaign for a positive finding or department
  app.post(
    '/api/enterprise/campaigns',
    requireAuth,
    requireRoles(['enterprise_admin', 'institution_admin']),
    (req: AuthedRequest, res) => {
      const account = req.currentAccount!;
      const enterpriseId =
        account.role === 'enterprise_admin'
          ? account.enterpriseId || ''
          : sanitizeText(req.body?.enterpriseId, 40);

      if (account.role === 'enterprise_admin' && account.permissions && !account.permissions.dispatchFollowUp) {
        res.status(403).json({ error: '当前企业负责人账号未开启“发起随访催办”权限。' });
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

      // Strictly filter target employees to belong to this enterprise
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

      // Update pending findings for targeted employees to 'reminded'
      for (const emp of validEmployees) {
        for (const f of emp.findings) {
          if ((!targetFindingCode || f.code === targetFindingCode) && f.followUpStatus === 'pending') {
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
      savePlatformStore(store);

      res.status(201).json({ campaign });
    }
  );

  // ==================== MEDICAL CHECKUP INSTITUTION ADMIN ROUTES ====================
  // Strictly accessible ONLY by institution_admin

  app.get(
    '/api/institution/portal',
    requireAuth,
    requireRoles(['institution_admin']),
    (_req, res) => {
      const publicAccounts = store.accounts.map(stripSensitiveAccountFields);
      const overview = computeInstitutionOverview(
        store.enterprises,
        store.employees,
        publicAccounts
      );
      res.json({
        overview,
        enterprises: store.enterprises,
        accounts: publicAccounts,
        employees: store.employees,
        campaigns: store.campaigns,
        catalog: POSITIVE_FINDING_CATALOG,
      });
    }
  );

  // Create a new partner enterprise
  app.post(
    '/api/institution/enterprises',
    requireAuth,
    requireRoles(['institution_admin']),
    (req, res) => {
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
        createdAt: todayDate(),
        departments: (deptNamesRaw.length > 0 ? deptNamesRaw : ['综合管理部']).map((dName, idx) => ({
          id: `${id}-d${idx + 1}`,
          name: dName,
          headName: '待指定',
          targetCount: Math.max(5, Math.round(examQuota / Math.max(1, deptNamesRaw.length))),
        })),
      };

      store.enterprises.push(newEnterprise);
      savePlatformStore(store);

      res.status(201).json({ enterprise: newEnterprise });
    }
  );

  // Update enterprise status / package / add department
  app.patch(
    '/api/institution/enterprises/:id',
    requireAuth,
    requireRoles(['institution_admin']),
    (req, res) => {
      const ent = store.enterprises.find((e) => e.id === req.params.id);
      if (!ent) {
        res.status(404).json({ error: '未找到对应企业。' });
        return;
      }
      if (req.body?.status === 'active' || req.body?.status === 'paused') {
        ent.status = req.body.status;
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
      savePlatformStore(store);
      res.json({ enterprise: ent });
    }
  );

  // Assign / Create an Enterprise Health Manager account for a partner enterprise
  app.post(
    '/api/institution/enterprise-admins',
    requireAuth,
    requireRoles(['institution_admin']),
    (req: AuthedRequest, res) => {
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
        res.status(400).json({ error: '请填写负责人姓名和规范的登录账号（3–32位字母/数字/下划线）。' });
        return;
      }
      if (password.length < 6 || password.length > 64) {
        res.status(400).json({ error: '请设置 6–64 位初始登录密码。' });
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
            req.body?.permissions?.viewEmployeeFindingDetails ?? true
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
      savePlatformStore(store);

      res.status(201).json({ account: stripSensitiveAccountFields(newAdmin) });
    }
  );

  // Update enterprise admin account (enable/disable, reassign enterprise, edit permissions, reset password)
  app.patch(
    '/api/institution/enterprise-admins/:id',
    requireAuth,
    requireRoles(['institution_admin']),
    (req, res) => {
      const target = store.accounts.find(
        (a) => a.id === req.params.id && a.role === 'enterprise_admin'
      );
      if (!target) {
        res.status(404).json({ error: '未找到对应的企业健康负责人账号。' });
        return;
      }

      if (req.body?.status === 'active' || req.body?.status === 'disabled') {
        target.status = req.body.status;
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
              true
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

      if (typeof req.body?.newPassword === 'string' && req.body.newPassword.trim().length >= 6) {
        const { salt, hash } = hashPassword(req.body.newPassword.trim());
        target.passwordSalt = salt;
        target.passwordHash = hash;
      }

      savePlatformStore(store);
      res.json({ account: stripSensitiveAccountFields(target) });
    }
  );

  // Add a new employee under an enterprise
  app.post(
    '/api/institution/employees',
    requireAuth,
    requireRoles(['institution_admin']),
    (req, res) => {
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
      savePlatformStore(store);

      res.status(201).json({ employee: newEmp });
    }
  );

  // Push / record a new positive finding from the medical checkup center onto an employee
  app.post(
    '/api/institution/employees/:id/findings',
    requireAuth,
    requireRoles(['institution_admin']),
    (req, res) => {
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
      const severity: FindingSeverity = ['critical', 'high', 'moderate', 'mild'].includes(
        severityRaw
      )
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
      savePlatformStore(store);

      // Sync to personal HealthDatabase rechecks if employee has a linked HealthMember
      if (emp.linkedMemberId) {
        const healthDb = getHealthDb();
        const linked = healthDb.members.find((m) => m.id === emp.linkedMemberId);
        if (linked) {
          healthDb.rechecks.unshift({
            id: `rc-${crypto.randomBytes(4).toString('hex')}`,
            memberId: linked.id,
            timeframe: (catalogItem.defaultTimeframe as '1周' | '1月' | '3月' | '6月' | '12月') || '3月',
            dueDate: dateStr,
            item: `${catalogItem.name}专科复查（${detail}）`,
            dept: catalogItem.defaultDept,
            reason: `体检机构新回传阳性发现：${detail}`,
            status: 'pending',
          });
          saveHealthDb(healthDb);
        }
      }

      res.status(201).json({ finding: newFinding, employee: emp });
    }
  );

  return {
    requireAuth,
    requireRoles,
    findActiveAccountByToken,
  };
}
