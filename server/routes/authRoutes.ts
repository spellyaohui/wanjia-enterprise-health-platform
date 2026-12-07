import { Router } from 'express';
import type { DemoAccountOption } from '../../src/types/enterprise';
import { getRoleLabel } from '../../src/core/enterpriseEngine';
import { extractBearerToken, stripSensitiveAccountFields, verifyPassword } from '../auth';
import { getClientIp } from '../security';
import { nowTimestamp, sanitizeText, type AuthedRequest, type RouteContext } from './context';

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
  admin_mingyuan: {
    scopeSummary: '仅限明远生物医药：默认脱敏合规模式（零个体明细、无导出权限）',
    demoPasswordHint: 'mingyuan123',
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

export function createAuthRouter(ctx: RouteContext): Router {
  const router = Router();
  const { repo, sessions, audit, loginLimiter, requireAuth } = ctx;

  // Public list of demo accounts (non-secret metadata for quick role switching on demo portal)
  router.get('/demo-accounts', (_req, res) => {
    const options: DemoAccountOption[] = repo.platformStore.accounts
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

  // POST login with sliding-window rate limit, account lockout, paused-enterprise check & audit logging
  router.post('/login', (req, res) => {
    const ip = getClientIp(req);
    const username = sanitizeText(req.body?.username, 40).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const isDemoQuickSwitch = Boolean(req.body?.demoQuickSwitch);

    if (!username) {
      res.status(400).json({ error: '请输入登录账号。' });
      return;
    }

    const limitCheck = loginLimiter.check(ip, username);
    if (!limitCheck.allowed) {
      if (limitCheck.retryAfterSec) {
        res.setHeader('Retry-After', String(limitCheck.retryAfterSec));
      }
      audit.record({
        actorId: 'anonymous',
        actorUsername: username,
        actorRole: 'anonymous',
        action: 'LOGIN_RATE_LIMITED',
        targetType: 'account',
        targetId: username,
        outcome: 'deny',
        ip,
        detail: limitCheck.reason,
      });
      res.status(429).json({ error: limitCheck.reason || '登录尝试过于频繁，请稍后再试。' });
      return;
    }

    loginLimiter.recordAttempt(ip);

    const account = repo.platformStore.accounts.find((a) => a.username.toLowerCase() === username);
    if (!account) {
      loginLimiter.recordFailure(ip, username);
      audit.record({
        actorId: 'anonymous',
        actorUsername: username,
        actorRole: 'anonymous',
        action: 'LOGIN_FAILED',
        targetType: 'account',
        targetId: username,
        outcome: 'deny',
        ip,
        detail: 'Account not found',
      });
      res.status(401).json({ error: '账号或密码错误，请核对后重试。' });
      return;
    }

    if (account.status !== 'active') {
      audit.record({
        actorId: account.id,
        actorUsername: account.username,
        actorRole: account.role,
        action: 'LOGIN_DISABLED_ACCOUNT',
        targetType: 'account',
        targetId: account.id,
        outcome: 'deny',
        ip,
      });
      res.status(403).json({ error: '该账号已被体检机构管理员停用，请联系万佳健康管理中心。' });
      return;
    }

    if (account.role === 'enterprise_admin') {
      const ent = repo.platformStore.enterprises.find((e) => e.id === account.enterpriseId);
      if (!ent || ent.status !== 'active') {
        audit.record({
          actorId: account.id,
          actorUsername: account.username,
          actorRole: account.role,
          action: 'LOGIN_PAUSED_ENTERPRISE',
          targetType: 'enterprise',
          targetId: account.enterpriseId || 'unknown',
          outcome: 'deny',
          ip,
        });
        res.status(403).json({
          error: '该企业健康管理服务当前已暂停，请联系万佳健康管理中心恢复服务。',
        });
        return;
      }
    }

    const allowDemoSwitch =
      isDemoQuickSwitch &&
      process.env.DISABLE_DEMO_QUICK_SWITCH !== 'true' &&
      Boolean(DEMO_HINTS[account.username]);

    if (!allowDemoSwitch) {
      if (!password || !verifyPassword(password, account.passwordSalt, account.passwordHash)) {
        loginLimiter.recordFailure(ip, username);
        audit.record({
          actorId: account.id,
          actorUsername: account.username,
          actorRole: account.role,
          action: 'LOGIN_FAILED',
          targetType: 'account',
          targetId: account.id,
          outcome: 'deny',
          ip,
          detail: 'Invalid password',
        });
        res.status(401).json({ error: '账号或密码错误，请核对后重试。' });
        return;
      }
    }

    loginLimiter.recordSuccess(ip, username);
    account.lastLoginAt = nowTimestamp();
    repo.savePlatformStore();

    const session = sessions.create(account.id);
    audit.record({
      actorId: account.id,
      actorUsername: account.username,
      actorRole: account.role,
      action: 'LOGIN_SUCCESS',
      targetType: 'account',
      targetId: account.id,
      outcome: 'allow',
      ip,
    });

    res.json({
      token: session.token,
      account: stripSensitiveAccountFields(account),
    });
  });

  router.get('/me', requireAuth, (req: AuthedRequest, res) => {
    res.json({ account: req.currentAccount });
  });

  router.post('/logout', (req, res) => {
    const token = extractBearerToken(req.headers.authorization);
    sessions.revoke(token);
    res.json({ ok: true });
  });

  return router;
}
