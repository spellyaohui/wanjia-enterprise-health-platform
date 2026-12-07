import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type { AccountRole } from '../src/types/enterprise';

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorId: string;
  actorUsername: string;
  actorRole: AccountRole | 'anonymous';
  action: string;
  targetType: string;
  targetId: string;
  outcome: 'allow' | 'deny';
  ip: string;
  detail?: string;
}

/**
 * Append-only medical data access and security audit logger.
 * Persists structured JSONL records to `<dataDir>/audit-log.jsonl` for PIPL & clinical traceability.
 */
export class AuditLogger {
  private readonly logFile: string;
  private readonly recent: AuditLogEntry[] = [];
  private readonly maxInMemory = 500;

  constructor(private readonly dataDir: string) {
    const resolvedDir = path.resolve(dataDir);
    const resolvedFile = path.resolve(resolvedDir, 'audit-log.jsonl');
    if (!resolvedFile.startsWith(resolvedDir + path.sep)) {
      throw new Error('Invalid audit log path');
    }
    this.logFile = resolvedFile;
    this.hydrateRecent();
  }

  private hydrateRecent(): void {
    try {
      if (!fs.existsSync(this.logFile)) return;
      const lines = fs
        .readFileSync(this.logFile, 'utf-8')
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      const tail = lines.slice(-this.maxInMemory);
      for (const line of tail) {
        try {
          this.recent.push(JSON.parse(line) as AuditLogEntry);
        } catch {
          // Skip corrupted lines
        }
      }
    } catch {
      // Non-fatal on boot
    }
  }

  record(input: Omit<AuditLogEntry, 'id' | 'timestamp'>): AuditLogEntry {
    const entry: AuditLogEntry = {
      id: `aud-${crypto.randomBytes(5).toString('hex')}`,
      timestamp: new Date().toISOString(),
      ...input,
    };

    this.recent.push(entry);
    if (this.recent.length > this.maxInMemory) {
      this.recent.shift();
    }

    try {
      if (!fs.existsSync(this.dataDir)) {
        fs.mkdirSync(this.dataDir, { recursive: true });
      }
      fs.appendFileSync(this.logFile, `${JSON.stringify(entry)}\n`, 'utf-8');
    } catch {
      // Never crash request handling if disk append fails
    }

    return entry;
  }

  list(filters?: {
    limit?: number;
    actorRole?: string;
    action?: string;
    outcome?: 'allow' | 'deny';
  }): AuditLogEntry[] {
    const limit = Math.max(1, Math.min(200, filters?.limit ?? 100));
    return this.recent
      .filter((e) => {
        if (filters?.actorRole && e.actorRole !== filters.actorRole) return false;
        if (filters?.action && e.action !== filters.action) return false;
        if (filters?.outcome && e.outcome !== filters.outcome) return false;
        return true;
      })
      .slice(-limit)
      .reverse();
  }
}
