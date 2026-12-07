import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { UserAccountPublic } from '../src/types/enterprise';

export interface StoredUserAccount extends UserAccountPublic {
  passwordSalt: string;
  passwordHash: string;
}

export interface SessionRecord {
  tokenHash: string;
  accountId: string;
  createdAt: number;
  expiresAt: number;
}

export interface IssuedSession {
  token: string;
  accountId: string;
  createdAt: number;
  expiresAt: number;
}

const EXPLICIT_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : null;

// Per-process signing fallback when SESSION_SECRET is not set
const SIGNING_SECRET = EXPLICIT_SECRET || crypto.randomBytes(32).toString('hex');

const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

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

export function extractBearerToken(authHeader: string | undefined): string | undefined {
  if (!authHeader) return undefined;
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : undefined;
}

/**
 * Persistent, hashed session store (`<dataDir>/sessions.json`).
 * Stores only SHA-256 hashes of bearer tokens on disk so active logins survive restarts
 * without ever persisting plaintext tokens.
 */
export class SessionStore {
  private readonly sessionFile: string;
  private readonly sessions = new Map<string, SessionRecord>();

  constructor(private readonly dataDir: string) {
    const resolvedDir = path.resolve(dataDir);
    const resolvedFile = path.resolve(resolvedDir, 'sessions.json');
    if (!resolvedFile.startsWith(resolvedDir + path.sep)) {
      throw new Error('Invalid sessions file path');
    }
    this.sessionFile = resolvedFile;
    this.loadFromDisk();
  }

  private loadFromDisk(): void {
    try {
      if (!fs.existsSync(this.sessionFile)) return;
      const raw = fs.readFileSync(this.sessionFile, 'utf-8');
      const parsed = JSON.parse(raw) as SessionRecord[];
      if (!Array.isArray(parsed)) return;
      const now = Date.now();
      for (const rec of parsed) {
        if (rec && rec.tokenHash && rec.accountId && rec.expiresAt > now) {
          this.sessions.set(rec.tokenHash, rec);
        }
      }
    } catch {
      // Start clean if file is unreadable
    }
  }

  private persistToDisk(): void {
    try {
      if (!fs.existsSync(this.dataDir)) {
        fs.mkdirSync(this.dataDir, { recursive: true });
      }
      const now = Date.now();
      const active: SessionRecord[] = [];
      for (const [hash, rec] of this.sessions.entries()) {
        if (rec.expiresAt > now) {
          active.push(rec);
        } else {
          this.sessions.delete(hash);
        }
      }
      const tmp = path.resolve(
        this.dataDir,
        `sessions.${crypto.randomBytes(4).toString('hex')}.tmp`
      );
      if (!tmp.startsWith(path.resolve(this.dataDir) + path.sep)) return;
      fs.writeFileSync(tmp, JSON.stringify(active, null, 2), 'utf-8');
      fs.renameSync(tmp, this.sessionFile);
    } catch {
      // Non-fatal
    }
  }

  create(accountId: string): IssuedSession {
    const nonce = crypto.randomBytes(32).toString('hex');
    const now = Date.now();
    const payload = `${accountId}.${nonce}.${now}`;
    const sig = crypto.createHmac('sha256', SIGNING_SECRET).update(payload).digest('hex');
    const token = `${payload}.${sig}`;
    const tokenHash = sha256Hex(token);
    const record: SessionRecord = {
      tokenHash,
      accountId,
      createdAt: now,
      expiresAt: now + SESSION_TTL_MS,
    };
    this.sessions.set(tokenHash, record);
    this.persistToDisk();
    return { token, accountId, createdAt: now, expiresAt: record.expiresAt };
  }

  verify(token: string | undefined): SessionRecord | null {
    if (!token) return null;
    const parts = token.split('.');
    if (parts.length !== 4) return null;

    const tokenHash = sha256Hex(token);
    const record = this.sessions.get(tokenHash);
    if (!record) return null;

    if (Date.now() > record.expiresAt) {
      this.sessions.delete(tokenHash);
      this.persistToDisk();
      return null;
    }

    // When SESSION_SECRET is explicitly configured, also enforce HMAC verification
    if (EXPLICIT_SECRET) {
      const [accountId, nonce, ts, sig] = parts;
      const expectedSig = crypto
        .createHmac('sha256', EXPLICIT_SECRET)
        .update(`${accountId}.${nonce}.${ts}`)
        .digest('hex');
      const sigBuf = Buffer.from(sig, 'hex');
      const expBuf = Buffer.from(expectedSig, 'hex');
      if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
        return null;
      }
    }

    return record;
  }

  revoke(token: string | undefined): void {
    if (!token) return;
    const tokenHash = sha256Hex(token);
    if (this.sessions.delete(tokenHash)) {
      this.persistToDisk();
    }
  }

  revokeAllForAccount(accountId: string): void {
    let changed = false;
    for (const [hash, rec] of this.sessions.entries()) {
      if (rec.accountId === accountId) {
        this.sessions.delete(hash);
        changed = true;
      }
    }
    if (changed) {
      this.persistToDisk();
    }
  }
}
