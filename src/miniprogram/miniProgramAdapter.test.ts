import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMiniProgramFamilyCards,
  buildMiniProgramMemberSummary,
  createMiniProgramMockDatabase,
} from './miniProgramAdapter';

test('buildMiniProgramMemberSummary respects Exercise Safety Gate for high-BP senior member', () => {
  const db = createMiniProgramMockDatabase();
  const fatherSummary = buildMiniProgramMemberSummary(db, 'mem-chen-jianguo');

  assert.equal(fatherSummary.memberName, '陈建国');
  assert.equal(fatherSummary.preferredLargeFont, true);
  assert.equal(fatherSummary.exerciseGateEligible, false);
  assert.ok(fatherSummary.exerciseGateReason?.includes('184'));
  assert.ok(fatherSummary.openCriticalAlertsCount >= 1);
});

test('buildMiniProgramMemberSummary computes weekly check-in progress and CDRS score', () => {
  const db = createMiniProgramMockDatabase();
  const primarySummary = buildMiniProgramMemberSummary(db, 'mem-chen-huier');

  assert.equal(primarySummary.memberName, '陈惠尔');
  assert.equal(primarySummary.exerciseGateEligible, true);
  assert.ok(primarySummary.weeklyProgress.total > 0);
  assert.ok(primarySummary.latestCdrsScore !== null && primarySummary.latestCdrsScore >= 25);
});

test('buildMiniProgramFamilyCards returns all family members with privacy isolation intact', () => {
  const db = createMiniProgramMockDatabase();
  const cards = buildMiniProgramFamilyCards(db);

  assert.equal(cards.length, db.members.length);
  assert.ok(cards.every((c) => c.psychIsolatedNotice === true));
  const fatherCard = cards.find((c) => c.memberId === 'mem-chen-jianguo');
  assert.ok(fatherCard && fatherCard.criticalCount >= 1);
});
