import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { createApiApp } from '../server';
import { SessionStore } from './auth';

let server: Server;
let baseUrl = '';
let tempDataDir = '';

async function apiFetch(
  pathname: string,
  options: {
    method?: string;
    token?: string;
    body?: unknown;
    headers?: Record<string, string>;
  } = {}
): Promise<{ status: number; headers: Headers; json: any; text: string }> {
  const headers: Record<string, string> = {
    ...(options.headers || {}),
  };
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(`${baseUrl}${pathname}`, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const text = await res.text();
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: res.status, headers: res.headers, json, text };
}

async function loginAs(username: string, password: string): Promise<{ token: string; account: any }> {
  const res = await apiFetch('/api/auth/login', {
    method: 'POST',
    body: { username, password },
  });
  assert.equal(res.status, 200, `Expected login 200 for ${username}, got ${res.status}: ${res.text}`);
  return res.json;
}

before(async () => {
  tempDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wanjia-security-test-'));
  const { app } = createApiApp({
    dataDir: tempDataDir,
    loginRateLimit: { maxAccountFailures: 5, maxIpAttempts: 100, windowMs: 60_000, lockoutMs: 60_000 },
  });
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address() as AddressInfo;
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

after(async () => {
  if (server) {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
  if (tempDataDir && fs.existsSync(tempDataDir)) {
    fs.rmSync(tempDataDir, { recursive: true, force: true });
  }
});

test('1. Unauthenticated requests are blocked (401) and security headers are set', async () => {
  const endpoints = [
    '/api/health-state',
    '/api/enterprise/portal',
    '/api/enterprise/export',
    '/api/institution/portal',
    '/api/institution/audit-logs',
    '/api/interpretations',
  ];
  for (const ep of endpoints) {
    const res = await apiFetch(ep);
    assert.equal(res.status, 401, `Expected 401 on ${ep}, got ${res.status}`);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('x-powered-by'), null);
  }
});

test('2. enterprise_admin (hr_huazhi) cannot read or mutate employees clinical records (Issue #2)', async () => {
  const { token } = await loginAs('hr_huazhi', 'huazhi123');

  // /api/health-state must return 0 members (no employee indicators, no PHQ-9)
  const hs = await apiFetch('/api/health-state', { token });
  assert.equal(hs.status, 200);
  assert.equal(hs.json.members.length, 0);
  assert.equal(hs.json.alerts.length, 0);

  // Mutations on employee clinical data must return 403
  const mRes = await apiFetch('/api/members/mem-chen-huier/measurements', {
    method: 'POST',
    token,
    body: { code: 'SBP', value: 130, date: '2026-12-06', source: 'home', method: '电子血压计' },
  });
  assert.equal(mRes.status, 403);

  const aRes = await apiFetch('/api/alerts/alert-001/action', {
    method: 'POST',
    token,
    body: { action: 'resolve' },
  });
  assert.equal(aRes.status, 403);

  const signRes = await apiFetch('/api/reports/mem-chen-huier/sign', {
    method: 'POST',
    token,
    body: { mode: 'sign' },
  });
  assert.equal(signRes.status, 403);

  const interpRes = await apiFetch('/api/interpretations?memberId=mem-chen-huier', { token });
  assert.equal(interpRes.status, 403);

  const createMemRes = await apiFetch('/api/members', {
    method: 'POST',
    token,
    body: { name: '非法注入', sex: 'M', age: 30, phone: '13800000000', relationLabel: '本人' },
  });
  assert.equal(createMemRes.status, 403);
});

test('3. Cross-enterprise tenant isolation and k-anonymity (<5 examined) suppression', async () => {
  const { token: hrToken } = await loginAs('hr_huazhi', 'huazhi123');

  // Attempting to pass ?enterpriseId=ent-shenjiang must stay locked to ent-huazhi
  const portal = await apiFetch('/api/enterprise/portal?enterpriseId=ent-shenjiang', {
    token: hrToken,
  });
  assert.equal(portal.status, 200);
  assert.equal(portal.json.enterprise.id, 'ent-huazhi');

  // Check k-anonymity suppression for departments with < 5 examined employees
  const smallDepts = portal.json.analytics.departmentStats.filter(
    (d: any) => d.examinedCount > 0 && d.examinedCount < 5
  );
  assert.ok(smallDepts.length > 0, 'Expected at least one small department (<5 examined) in Huazhi');
  for (const dept of smallDepts) {
    assert.equal(dept.smallSampleSuppressed, true);
    assert.deepEqual(dept.findingRates, {});
    assert.ok(String(dept.topFindingName).includes('样本<5人'));
  }

  // Attempting to update follow-up on Shenjiang employee must return 403
  const crossFollowUp = await apiFetch(
    '/api/enterprise/findings/emp-wang-haitao/f-sj-01/followup',
    {
      method: 'POST',
      token: hrToken,
      body: { status: 'reminded' },
    }
  );
  assert.equal(crossFollowUp.status, 403);
});

test('4. Fine-grained enterprise permissions (exportSummaryReport, viewEmployeeFindingDetails, viewPositiveStats) & paused enterprise block (Issue #3)', async () => {
  const { token: instToken } = await loginAs('org_admin', 'wanjia123');
  const { token: mingyuanToken, account: mingyuanAcc } = await loginAs('admin_mingyuan', 'mingyuan123');

  // admin_mingyuan has exportSummaryReport: false -> 403 on /api/enterprise/export
  const exportDenied = await apiFetch('/api/enterprise/export', { token: mingyuanToken });
  assert.equal(exportDenied.status, 403);

  // hr_huazhi has exportSummaryReport: true -> 200 CSV on /api/enterprise/export
  const { token: hrToken } = await loginAs('hr_huazhi', 'huazhi123');
  const exportOk = await apiFetch('/api/enterprise/export', { token: hrToken });
  assert.equal(exportOk.status, 200);
  assert.ok((exportOk.headers.get('content-type') || '').includes('text/csv'));

  // Revoke viewEmployeeFindingDetails on admin_mingyuan -> portal returns employees: [] & empty employeeIds
  const patch1 = await apiFetch(`/api/institution/enterprise-admins/${mingyuanAcc.id}`, {
    method: 'PATCH',
    token: instToken,
    body: { permissions: { viewEmployeeFindingDetails: false } },
  });
  assert.equal(patch1.status, 200);

  const portalNoDetail = await apiFetch('/api/enterprise/portal', { token: mingyuanToken });
  assert.equal(portalNoDetail.status, 200);
  assert.deepEqual(portalNoDetail.json.employees, []);
  for (const f of portalNoDetail.json.analytics.findingStats) {
    assert.deepEqual(f.employeeIds, []);
  }

  // Revoke viewPositiveStats on admin_mingyuan -> portal returns 403
  await apiFetch(`/api/institution/enterprise-admins/${mingyuanAcc.id}`, {
    method: 'PATCH',
    token: instToken,
    body: { permissions: { viewPositiveStats: false } },
  });
  const portalBlocked = await apiFetch('/api/enterprise/portal', { token: mingyuanToken });
  assert.equal(portalBlocked.status, 403);

  // Restore permissions then pause enterprise ent-mingyuan -> existing token invalidated & login rejected (403)
  await apiFetch(`/api/institution/enterprise-admins/${mingyuanAcc.id}`, {
    method: 'PATCH',
    token: instToken,
    body: { permissions: { viewPositiveStats: true, viewEmployeeFindingDetails: true } },
  });
  const pauseRes = await apiFetch('/api/institution/enterprises/ent-mingyuan', {
    method: 'PATCH',
    token: instToken,
    body: { status: 'paused' },
  });
  assert.equal(pauseRes.status, 200);

  const afterPausePortal = await apiFetch('/api/enterprise/portal', { token: mingyuanToken });
  assert.ok(
    afterPausePortal.status === 401 || afterPausePortal.status === 403,
    `Expected 401/403 after enterprise pause, got ${afterPausePortal.status}`
  );

  const pausedLogin = await apiFetch('/api/auth/login', {
    method: 'POST',
    body: { username: 'admin_mingyuan', password: 'mingyuan123' },
  });
  assert.equal(pausedLogin.status, 403);

  // Re-activate enterprise for cleanliness
  await apiFetch('/api/institution/enterprises/ent-mingyuan', {
    method: 'PATCH',
    token: instToken,
    body: { status: 'active' },
  });
});

test('5. Employee household isolation, FamilyLink server-side enforcement, anti-self-escalation, and clinical action role guards (Issue #4)', async () => {
  const { token: empToken } = await loginAs('emp_chen', 'emp123');
  const { token: instToken } = await loginAs('org_admin', 'wanjia123');

  // emp_chen sees only hh-chen-huier members, never mem-wang-haitao
  const hs = await apiFetch('/api/health-state', { token: empToken });
  assert.equal(hs.status, 200);
  const ids = hs.json.members.map((m: any) => m.id);
  assert.ok(ids.includes('mem-chen-huier'));
  assert.ok(ids.includes('mem-chen-jianguo'));
  assert.ok(!ids.includes('mem-wang-haitao'));

  // Cross-household member access denied (403)
  const crossMember = await apiFetch('/api/members/mem-wang-haitao/measurements', {
    method: 'POST',
    token: empToken,
    body: { code: 'SBP', value: 120, date: '2026-12-06', source: 'home', method: '电子血压计' },
  });
  assert.equal(crossMember.status, 403);

  // Self-escalation via PATCH /api/family-links/link-1 (trying to enable viewPsychSensitive on father) -> 403
  const escalate = await apiFetch('/api/family-links/link-1', {
    method: 'PATCH',
    token: empToken,
    body: { permissions: { viewPsychSensitive: true } },
  });
  assert.equal(escalate.status, 403);

  // Employee cannot mark own/family alert as doctor_followup or resolve (403), but CAN notify_family (200)
  const docFollowupDenied = await apiFetch('/api/alerts/alert-001/action', {
    method: 'POST',
    token: empToken,
    body: { action: 'doctor_followup' },
  });
  assert.equal(docFollowupDenied.status, 403);

  const resolveDenied = await apiFetch('/api/alerts/alert-001/action', {
    method: 'POST',
    token: empToken,
    body: { action: 'resolve' },
  });
  assert.equal(resolveDenied.status, 403);

  const notifyOk = await apiFetch('/api/alerts/alert-001/action', {
    method: 'POST',
    token: empToken,
    body: { action: 'notify_family' },
  });
  assert.equal(notifyOk.status, 200);

  // Employee cannot sign clinical reports (403); institution_admin CAN (200)
  const signDenied = await apiFetch('/api/reports/mem-chen-huier/sign', {
    method: 'POST',
    token: empToken,
    body: { mode: 'sign' },
  });
  assert.equal(signDenied.status, 403);

  const signOk = await apiFetch('/api/reports/mem-chen-huier/sign', {
    method: 'POST',
    token: instToken,
    body: { mode: 'sign' },
  });
  assert.equal(signOk.status, 200);

  // institution_admin CAN perform doctor_followup on alerts
  const docFollowupOk = await apiFetch('/api/alerts/alert-001/action', {
    method: 'POST',
    token: instToken,
    body: { action: 'doctor_followup' },
  });
  assert.equal(docFollowupOk.status, 200);
});

test('6. POST /api/members removes hardcoded hh-chen-huier fallback (Issue #5)', async () => {
  const { token: instToken } = await loginAs('org_admin', 'wanjia123');
  const { token: empToken } = await loginAs('emp_chen', 'emp123');

  // Missing targetHouseholdId / createNewHousehold -> 400 (never silently leaks into Chen Huier's household)
  const missingTarget = await apiFetch('/api/members', {
    method: 'POST',
    token: instToken,
    body: {
      name: '孤立测试成员',
      sex: 'F',
      age: 35,
      phone: '13811112222',
      relationLabel: '本人',
    },
  });
  assert.equal(missingTarget.status, 400);

  // Explicit createNewHousehold: true -> 201 in new isolated household invisible to emp_chen
  const created = await apiFetch('/api/members', {
    method: 'POST',
    token: instToken,
    body: {
      name: '独立建档客户',
      sex: 'F',
      age: 35,
      phone: '13811112222',
      relationLabel: '本人',
      createNewHousehold: true,
    },
  });
  assert.equal(created.status, 201);
  assert.notEqual(created.json.member.householdId, 'hh-chen-huier');

  const empState = await apiFetch('/api/health-state', { token: empToken });
  assert.ok(
    !empState.json.members.some((m: any) => m.name === '独立建档客户'),
    'Standalone member created by institution_admin must never leak into emp_chen household'
  );
});

test('7. Strong password policy, login rate limiting/lockout, persistent sessions, and audit logs (Issue #6 & Audit)', async () => {
  const { token: instToken } = await loginAs('org_admin', 'wanjia123');
  const { token: hrToken } = await loginAs('hr_huazhi', 'huazhi123');

  // Weak 6-char password rejected with 400
  const weakPwd = await apiFetch('/api/institution/enterprise-admins', {
    method: 'POST',
    token: instToken,
    body: {
      enterpriseId: 'ent-huazhi',
      displayName: '弱密码测试',
      username: 'weak_hr_test',
      password: '123456',
      roleTitle: 'HR',
      phone: '13800009999',
    },
  });
  assert.equal(weakPwd.status, 400);

  // Strong 8+ alphanumeric password accepted (201)
  const strongPwd = await apiFetch('/api/institution/enterprise-admins', {
    method: 'POST',
    token: instToken,
    body: {
      enterpriseId: 'ent-huazhi',
      displayName: '强密码测试',
      username: 'strong_hr_test',
      password: 'Wanjia2026',
      roleTitle: 'HR',
      phone: '13800009999',
    },
  });
  assert.equal(strongPwd.status, 201);

  // Login rate-limiting & lockout: 5 bad passwords -> 6th returns 429 with Retry-After
  for (let i = 0; i < 5; i++) {
    const fail = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: { username: 'strong_hr_test', password: 'WrongPassword99' },
    });
    assert.equal(fail.status, 401);
  }
  const locked = await apiFetch('/api/auth/login', {
    method: 'POST',
    body: { username: 'strong_hr_test', password: 'Wanjia2026' },
  });
  assert.equal(locked.status, 429);
  assert.ok(Number(locked.headers.get('retry-after')) > 0);

  // Audit logs endpoint strictly institution_admin only, and captures allow + deny entries
  const auditDenied = await apiFetch('/api/institution/audit-logs', { token: hrToken });
  assert.equal(auditDenied.status, 403);

  const auditOk = await apiFetch('/api/institution/audit-logs?limit=50', { token: instToken });
  assert.equal(auditOk.status, 200);
  assert.ok(Array.isArray(auditOk.json.logs));
  assert.ok(auditOk.json.logs.some((l: any) => l.outcome === 'deny'));
  assert.ok(auditOk.json.logs.some((l: any) => l.outcome === 'allow'));
  assert.ok(fs.existsSync(path.join(tempDataDir, 'audit-log.jsonl')));

  // Persistent sessions survive process restart (new SessionStore reading same dataDir)
  const storeA = new SessionStore(tempDataDir);
  const issued = storeA.create('acc-org-admin');
  const storeB = new SessionStore(tempDataDir);
  assert.equal(storeB.verify(issued.token)?.accountId, 'acc-org-admin');
  storeB.revokeAllForAccount('acc-org-admin');
  const storeC = new SessionStore(tempDataDir);
  assert.equal(storeC.verify(issued.token), null);
});
