import test from 'node:test';
import assert from 'node:assert/strict';
import { InMemoryStorageAdapter } from './adapter';
import { DEMO_NAMESPACE, TryFirstRepository } from './repository';

test('demo preview does not consume learner fresh eligibility', async () => {
  const repo = new TryFirstRepository(new InMemoryStorageAdapter());
  const amina = await repo.createProfile('Amina');

  // Preview internship-b in demo mode
  const demoRun = await repo.startOrResumeAttempt({
    namespace: DEMO_NAMESPACE,
    scenarioId: 'internship-b',
    mode: 'demo',
  });
  assert.equal(demoRun.attempt.isFreshEligible, false);

  // Amina's first encounter with internship-b must still be fresh eligible!
  const learnerRun = await repo.startOrResumeAttempt({
    namespace: amina.id,
    scenarioId: 'internship-b',
    mode: 'learner',
  });
  assert.equal(learnerRun.attempt.isFreshEligible, true);

  // Opening a second fresh attempt for Amina on internship-b is practice (not fresh)
  const secondRun = await repo.startOrResumeAttempt({
    namespace: amina.id,
    scenarioId: 'internship-b',
    mode: 'learner',
    forceNew: true,
  });
  assert.equal(secondRun.attempt.isFreshEligible, false);
});

test('profile isolation and demo reset preserve other learners and totals', async () => {
  const repo = new TryFirstRepository(new InMemoryStorageAdapter());
  const amina = await repo.createProfile('Amina');
  const grace = await repo.createProfile('Grace');

  // Both start an attempt
  const a1 = await repo.startOrResumeAttempt({
    namespace: amina.id,
    scenarioId: 'payment-b',
    mode: 'learner',
  });
  await repo.dispatchAction({
    attemptId: a1.attempt.id,
    actionType: 'COMPARE_DETAILS',
  });
  await repo.dispatchAction({
    attemptId: a1.attempt.id,
    actionType: 'CONFIRM_PAYMENT',
    operationKey: 'op_amina_pb',
  });
  await repo.dispatchAction({
    attemptId: a1.attempt.id,
    actionType: 'VIEW_RECEIPT',
  });

  await repo.startOrResumeAttempt({
    namespace: grace.id,
    scenarioId: 'internship-a',
    mode: 'learner',
  });

  await repo.startOrResumeAttempt({
    namespace: DEMO_NAMESPACE,
    scenarioId: 'internship-a',
    mode: 'demo',
  });

  let totals = await repo.getFacilitatorTotals();
  assert.equal(totals.totalStarted, 2);
  assert.equal(totals.totalCompleted, 1);

  // Reset demo -> learner totals remain unchanged
  await repo.resetDemoNamespace();
  totals = await repo.getFacilitatorTotals();
  assert.equal(totals.totalStarted, 2);
  assert.equal(totals.totalCompleted, 1);

  // Erase Grace -> Amina's completed run remains intact
  await repo.deleteProfile(grace.id);
  const aminaAttempts = await repo.listAttemptsForNamespace(amina.id);
  assert.equal(aminaAttempts.length, 1);
  assert.equal(aminaAttempts[0].status, 'completed');

  totals = await repo.getFacilitatorTotals();
  assert.equal(totals.totalStarted, 1);
  assert.equal(totals.totalCompleted, 1);
});

test('concurrent duplicate payment confirmation produces exactly one debit and one receipt', async () => {
  const repo = new TryFirstRepository(new InMemoryStorageAdapter());
  const learner = await repo.createProfile('Concurrent Tester');
  const { attempt } = await repo.startOrResumeAttempt({
    namespace: learner.id,
    scenarioId: 'payment-b',
    mode: 'learner',
  });

  const [r1, r2] = await Promise.all([
    repo.dispatchAction({
      attemptId: attempt.id,
      actionType: 'CONFIRM_PAYMENT',
      operationKey: 'op_same_branch',
    }),
    repo.dispatchAction({
      attemptId: attempt.id,
      actionType: 'CONFIRM_PAYMENT',
      operationKey: 'op_same_branch',
    }),
  ]);

  assert.equal(r1.ok, true);
  assert.equal(r2.ok, true);

  const details = await repo.getAttemptWithDetails(attempt.id);
  assert.equal(details.receipts.length, 1);
  assert.equal(details.attempt?.branches['branch-1'].balanceUgx, 11700);
});
