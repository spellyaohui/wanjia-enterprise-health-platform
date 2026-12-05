import crypto from 'node:crypto';
import type { UserAccountPublic } from '../src/types/enterprise';

export interface StoredUserAccount extends UserAccountPublic {
  passwordSalt: string;
  passwordHash: string;
}

export interface SessionRecord {
  token: string;
  accountId: string;
  createdAt: number;
  expiresAt: number;
}

// Signing secret from environment with cryptographically random per-process fallback
const SIGNING_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
const sessions = new Map<string, SessionRecord>();

export function hashPassword(password: string, existingSalt?: string): {
  salt: string;
  hash: string;
} {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

export function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  if (!password || !salt || !expectedHash) return false;
  const computed = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  if (computed.length !== expected.length) return false;
  return crypto.timingSafeEqual(computed, expected);
}

export function stripSensitiveAccountFields(account: StoredUserAccount): UserAccountPublic {
  const { passwordHash: _ph, passwordSalt: _ps, ...pub } = account;
  return pub;
}

export function createSessionToken(accountId: string): SessionRecord {
  const nonce = crypto.randomBytes(24).toString('hex');
  const payload = `${accountId}.${nonce}.${Date.now()}`;
  const sig = crypto.createHmac('sha256', SIGNING_SECRET).update(payload).digest('hex');
  const token = `${payload}.${sig}`;
  const now = Date.now();
  const record: SessionRecord = {
    token,
    accountId,
    createdAt: now,
    expiresAt: now + SESSION_TTL_MS,
  };
  sessions.set(token, record);
  return record;
}

export function verifySessionToken(token: string | undefined): SessionRecord | null {
  if (!token) return null;
  const record = sessions.get(token);
  if (!record) return null;
  if (Date.now() > record.expiresAt) {
    sessions.delete(token);
    return null;
  }
  const parts = token.split('.');
  if (parts.length !== 4) return null;
  const [accountId, nonce, ts, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SIGNING_SECRET)
    .update(`${accountId}.${nonce}.${ts}`)
    .digest('hex');
  const sigBuf = Buffer.from(sig, 'hex');
  const expBuf = Buffer.from(expectedSig, 'hex');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  return record;
}

export function revokeSessionToken(token: string | undefined): void {
  if (token) {
    sessions.delete(token);
  }
}

export function extractBearerToken(authHeader: string | undefined): string | undefined {
  if (!authHeader) return undefined;
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : undefined;
}
