import type { NextFunction, Request, Response } from 'express';
import type { AccountRole, UserAccountPublic } from '../../src/types/enterprise';
import { stripSensitiveAccountFields, extractBearerToken, type SessionStore } from '../auth';
import type { DataRepository } from '../storage';
import type { AuditLogger } from '../auditLog';
import { getClientIp, type LoginRateLimiter } from '../security';

export interface AuthedRequest extends Request {
  currentAccount?: UserAccountPublic;
}

export interface RouteContext {
  repo: DataRepository;
  sessions: SessionStore;
  audit: AuditLogger;
  loginLimiter: LoginRateLimiter;
  requireAuth: (req: AuthedRequest, res: Response, next: NextFunction) => void;
  requireRoles: (
    roles: AccountRole[]
  ) => (req: AuthedRequest, res: Response, next: NextFunction) => void;
  ensureEnterpriseActive: (account: UserAccountPublic, res: Response, req: Request) => boolean;
}

export function sanitizeText(input: unknown, maxLen = 120): string {
  if (typeof input !== 'string') return '';
  return input.trim().slice(0, maxLen);
}

export function nowTimestamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function todayDate(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function createRouteContext(
  repo: DataRepository,
  sessions: SessionStore,
  audit: AuditLogger,
  loginLimiter: LoginRateLimiter
): RouteContext {
  function findActiveAccountByToken(req: Request): UserAccountPublic | null {
    const token = extractBearerToken(req.headers.authorization);
    const session = sessions.verify(token);
    if (!session) return null;
    const acc = repo.platformStore.accounts.find(
      (a) => a.id === session.accountId && a.status === 'active'
    );
    return acc ? stripSensitiveAccountFields(acc) : null;
  }

  function ensureEnterpriseActive(
    account: UserAccountPublic,
    res: Response,
    req: Request
  ): boolean {
    if (account.role !== 'enterprise_admin') return true;
    const ent = repo.platformStore.enterprises.find((e) => e.id === account.enterpriseId);
    if (!ent || ent.status !== 'active') {
      audit.record({
        actorId: account.id,
        actorUsername: account.username,
        actorRole: account.role,
        action: 'ENTERPRISE_PAUSED_BLOCK',
        targetType: 'enterprise',
        targetId: account.enterpriseId || 'unknown',
        outcome: 'deny',
        ip: getClientIp(req),
        detail: 'Enterprise contract status is paused',
      });
      res.status(403).json({
        error: '该企业健康管理服务当前已暂停，请联系万佳健康管理中心恢复服务。',
      });
      return false;
    }
    return true;
  }

  function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
    const account = findActiveAccountByToken(req);
    if (!account) {
      res.status(401).json({ error: '登录会话已失效或未登录，请先登录统一健康管理账号。' });
      return;
    }
    if (account.role === 'enterprise_admin' && !ensureEnterpriseActive(account, res, req)) {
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
      if (account.role === 'enterprise_admin' && !ensureEnterpriseActive(account, res, req)) {
        return;
      }
      if (!roles.includes(account.role)) {
        audit.record({
          actorId: account.id,
          actorUsername: account.username,
          actorRole: account.role,
          action: 'ROLE_ACCESS_DENIED',
          targetType: 'route',
          targetId: `${req.method} ${req.path}`,
          outcome: 'deny',
          ip: getClientIp(req),
          detail: `Required roles: ${roles.join(',')}`,
        });
        res.status(403).json({
          error: '当前账号无权访问该管理模块，请切换具备对应权限的账号。',
        });
        return;
      }
      req.currentAccount = account;
      next();
    };
  }

  return {
    repo,
    sessions,
    audit,
    loginLimiter,
    requireAuth,
    requireRoles,
    ensureEnterpriseActive,
  };
}
