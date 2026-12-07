import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type { HealthDatabase } from '../src/types/health';
import { createSeedDatabase } from './seedData';
import {
  createInitialPlatformStore,
  createSecondEmployeeHousehold,
  type PlatformStore,
} from './enterpriseSeedData';

/**
 * Atomic file-backed repository for HealthDatabase and PlatformStore.
 * Uses strict path confinement, temp-file + atomic rename writes, and coordinated rollback
 * when saving both stores together.
 */
export class DataRepository {
  readonly dataDir: string;
  private readonly healthFile: string;
  private readonly platformFile: string;
  healthDb: HealthDatabase;
  platformStore: PlatformStore;

  constructor(dataDir?: string) {
    this.dataDir = path.resolve(dataDir || path.resolve(process.cwd(), 'data'));
    this.healthFile = path.resolve(this.dataDir, 'health-db.json');
    this.platformFile = path.resolve(this.dataDir, 'platform-db.json');

    if (
      !this.healthFile.startsWith(this.dataDir + path.sep) ||
      !this.platformFile.startsWith(this.dataDir + path.sep)
    ) {
      throw new Error('Invalid database file path');
    }

    this.healthDb = this.loadHealthDb();
    this.platformStore = this.loadPlatformStore();
    this.ensureSeedHouseholds();
  }

  private atomicWrite(targetFile: string, payload: unknown): void {
    if (!fs.existsSync(this.dataDir)) {
      fs.mkdirSync(this.dataDir, { recursive: true });
    }
    const base = path.basename(targetFile, '.json');
    const tmpFile = path.resolve(
      this.dataDir,
      `${base}.${crypto.randomBytes(4).toString('hex')}.tmp`
    );
    if (!tmpFile.startsWith(this.dataDir + path.sep)) {
      throw new Error('Invalid temp file path');
    }
    fs.writeFileSync(tmpFile, JSON.stringify(payload, null, 2), 'utf-8');
    fs.renameSync(tmpFile, targetFile);
  }

  private loadHealthDb(): HealthDatabase {
    try {
      if (!fs.existsSync(this.dataDir)) {
        fs.mkdirSync(this.dataDir, { recursive: true });
      }
      if (!fs.existsSync(this.healthFile)) {
        const seed = createSeedDatabase();
        this.atomicWrite(this.healthFile, seed);
        return seed;
      }
      const raw = fs.readFileSync(this.healthFile, 'utf-8');
      if (raw.includes('惠康') || raw.includes('0431-8562-9000')) {
        const migrated = raw
          .replaceAll('惠康', '万佳')
          .replaceAll('0431-8562-9000', '0431-8056-2700');
        const parsed = JSON.parse(migrated) as HealthDatabase;
        this.atomicWrite(this.healthFile, parsed);
        return parsed;
      }
      return JSON.parse(raw) as HealthDatabase;
    } catch {
      const seed = createSeedDatabase();
      this.atomicWrite(this.healthFile, seed);
      return seed;
    }
  }

  private loadPlatformStore(): PlatformStore {
    try {
      if (!fs.existsSync(this.dataDir)) {
        fs.mkdirSync(this.dataDir, { recursive: true });
      }
      if (!fs.existsSync(this.platformFile)) {
        const seed = createInitialPlatformStore();
        this.atomicWrite(this.platformFile, seed);
        return seed;
      }
      const raw = fs.readFileSync(this.platformFile, 'utf-8');
      const parsed = JSON.parse(raw) as PlatformStore;
      if (!Array.isArray(parsed.enterprises) || !Array.isArray(parsed.accounts)) {
        const seed = createInitialPlatformStore();
        this.atomicWrite(this.platformFile, seed);
        return seed;
      }
      if (!Array.isArray(parsed.interpretations)) {
        const seed = createInitialPlatformStore();
        parsed.interpretations = seed.interpretations;
        for (const ent of parsed.enterprises) {
          const seedEnt = seed.enterprises.find((s) => s.id === ent.id);
          if (typeof ent.desensitizedMode !== 'boolean') {
            ent.desensitizedMode = seedEnt?.desensitizedMode ?? false;
          }
          if (!ent.groupReportIssuedAt) {
            ent.groupReportIssuedAt = seedEnt?.groupReportIssuedAt || '2026-04-18';
          }
        }
        this.atomicWrite(this.platformFile, parsed);
      }
      return parsed;
    } catch {
      const seed = createInitialPlatformStore();
      this.atomicWrite(this.platformFile, seed);
      return seed;
    }
  }

  private ensureSeedHouseholds(): void {
    let dirty = false;
    for (const m of this.healthDb.members) {
      if (
        ['mem-chen-huier', 'mem-chen-jianguo', 'mem-lin-wanqing', 'mem-zhou-xiulan'].includes(
          m.id
        ) &&
        !m.householdId
      ) {
        m.householdId = 'hh-chen-huier';
        m.enterpriseId = 'ent-huazhi';
        m.enterpriseName =
          m.id === 'mem-chen-huier'
            ? '华智科技集团有限公司'
            : '华智科技集团有限公司（员工家属）';
        m.departmentName = m.id === 'mem-chen-huier' ? '研发中心' : undefined;
        m.employeeId = 'emp-chen-huier';
        m.isEmployeeSelf = m.id === 'mem-chen-huier';
        dirty = true;
      }
    }
    if (!this.healthDb.members.some((m) => m.id === 'm-wang-haitao')) {
      const second = createSecondEmployeeHousehold();
      this.healthDb.members.push(...second.members);
      this.healthDb.familyLinks.push(...second.familyLinks);
      this.healthDb.alerts.push(...second.alerts);
      this.healthDb.rechecks.push(...second.rechecks);
      dirty = true;
    }
    if (dirty) {
      this.saveHealthDb();
    }
  }

  saveHealthDb(): void {
    this.atomicWrite(this.healthFile, this.healthDb);
  }

  savePlatformStore(): void {
    this.atomicWrite(this.platformFile, this.platformStore);
  }

  /**
   * Coordinates writing both stores with rollback if the second write fails.
   */
  saveBoth(): void {
    const prevHealthRaw = fs.existsSync(this.healthFile)
      ? fs.readFileSync(this.healthFile, 'utf-8')
      : null;
    this.atomicWrite(this.healthFile, this.healthDb);
    try {
      this.atomicWrite(this.platformFile, this.platformStore);
    } catch (err) {
      if (prevHealthRaw !== null) {
        fs.writeFileSync(this.healthFile, prevHealthRaw, 'utf-8');
      }
      throw err;
    }
  }
}
