import type { NextFunction, Request, Response } from 'express';

export interface LoginLimitResult {
  allowed: boolean;
  retryAfterSec?: number;
  reason?: string;
}

interface FailureTracker {
  failures: number[];
  lockedUntil: number;
}

/**
 * In-memory sliding-window login rate limiter and progressive account lockout.
 * Protects `/api/auth/login` against credential stuffing and brute-force attacks.
 */
export class LoginRateLimiter {
  private readonly maxAccountFailures: number;
  private readonly windowMs: number;
  private readonly lockoutMs: number;
  private readonly maxIpAttempts: number;
  private readonly accountMap = new Map<string, FailureTracker>();
  private readonly ipAttempts = new Map<string, number[]>();

  constructor(options?: {
    maxAccountFailures?: number;
    windowMs?: number;
    lockoutMs?: number;
    maxIpAttempts?: number;
  }) {
    this.maxAccountFailures = options?.maxAccountFailures ?? 5;
    this.windowMs = options?.windowMs ?? 15 * 60 * 1000;
    this.lockoutMs = options?.lockoutMs ?? 15 * 60 * 1000;
    this.maxIpAttempts = options?.maxIpAttempts ?? 30;
  }

  check(ip: string, username: string): LoginLimitResult {
    const now = Date.now();
    const cleanIp = ip || 'unknown';
    const key = `${cleanIp}:${username.toLowerCase()}`;

    const recentIp = (this.ipAttempts.get(cleanIp) || []).filter((ts) => now - ts < this.windowMs);
    this.ipAttempts.set(cleanIp, recentIp);
    if (recentIp.length >= this.maxIpAttempts) {
      const oldest = recentIp[0] ?? now;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + this.windowMs - now) / 1000));
      return {
        allowed: false,
        retryAfterSec,
        reason: `当前来源登录尝试过于频繁，请于 ${Math.ceil(retryAfterSec / 60)} 分钟后再试。`,
      };
    }

    const tracker = this.accountMap.get(key);
    if (tracker && tracker.lockedUntil > now) {
      const retryAfterSec = Math.max(1, Math.ceil((tracker.lockedUntil - now) / 1000));
      return {
        allowed: false,
        retryAfterSec,
        reason: `连续密码错误次数过多，该账号已临时锁定，请于 ${Math.ceil(retryAfterSec / 60)} 分钟后重试。`,
      };
    }

    return { allowed: true };
  }

  recordAttempt(ip: string): void {
    const now = Date.now();
    const cleanIp = ip || 'unknown';
    const recent = (this.ipAttempts.get(cleanIp) || []).filter((ts) => now - ts < this.windowMs);
    recent.push(now);
    this.ipAttempts.set(cleanIp, recent);
  }

  recordFailure(ip: string, username: string): void {
    const now = Date.now();
    const key = `${ip || 'unknown'}:${username.toLowerCase()}`;
    const existing = this.accountMap.get(key) || { failures: [], lockedUntil: 0 };
    const recent = existing.failures.filter((ts) => now - ts < this.windowMs);
    recent.push(now);
    const lockedUntil = recent.length >= this.maxAccountFailures ? now + this.lockoutMs : 0;
    this.accountMap.set(key, { failures: recent, lockedUntil });
  }

  recordSuccess(ip: string, username: string): void {
    const key = `${ip || 'unknown'}:${username.toLowerCase()}`;
    this.accountMap.delete(key);
  }
}

/**
 * Validates password strength for newly created or reset accounts.
 * Requires 8–64 characters containing both letters and digits.
 */
export function validateStrongPassword(password: string): { ok: boolean; error?: string } {
  const trimmed = password.trim();
  if (trimmed.length < 8 || trimmed.length > 64) {
    return { ok: false, error: '密码长度须为 8–64 位，且同时包含字母与数字。' };
  }
  if (!/[a-zA-Z]/.test(trimmed) || !/[0-9]/.test(trimmed)) {
    return { ok: false, error: '密码须同时包含英文字母与数字，以提高账号安全性。' };
  }
  return { ok: true };
}

/**
 * Extracts client IP safely, honoring x-forwarded-for behind reverse proxies.
 */
export function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || req.ip || 'unknown';
}

/**
 * Baseline HTTP security headers (iframe-compatible for preview environments; never sets wildcard CORS).
 */
export function securityHeadersMiddleware(req: Request, res: Response, next: NextFunction): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');

  const isHttps =
    req.secure ||
    String(req.headers['x-forwarded-proto'] || '')
      .toLowerCase()
      .includes('https');
  if (isHttps) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
}

function buildAllowedOrigins(): Set<string> {
  const origins = new Set<string>(['http://localhost:3000', 'http://127.0.0.1:3000']);
  const appUrl = (process.env.APP_URL || '').trim();
  if (appUrl && /^https?:\/\//i.test(appUrl)) {
    try {
      origins.add(new URL(appUrl).origin);
    } catch {
      // Ignore malformed APP_URL
    }
  }
  const extra = (process.env.ALLOWED_ORIGINS || '').trim();
  if (extra) {
    for (const raw of extra.split(',')) {
      const candidate = raw.trim();
      if (!candidate) continue;
      try {
        origins.add(new URL(candidate).origin);
      } catch {
        // Ignore invalid origin entries
      }
    }
  }
  return origins;
}

/**
 * Strict allowlist CORS middleware: never emits wildcard `*` on authenticated API endpoints.
 */
export function strictCorsMiddleware(req: Request, res: Response, next: NextFunction): void {
  const origin = req.headers.origin;
  if (!origin) {
    next();
    return;
  }

  const allowed = buildAllowedOrigins();
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  let sameHostAllowed = false;
  if (typeof host === 'string' && host.trim()) {
    try {
      const parsedOrigin = new URL(origin);
      sameHostAllowed = parsedOrigin.host === host.split(',')[0].trim();
    } catch {
      sameHostAllowed = false;
    }
  }

  if (sameHostAllowed || allowed.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
    return;
  }

  if (req.method === 'OPTIONS') {
    res.status(403).json({ error: '跨域来源未获授权。' });
    return;
  }
  next();
}
