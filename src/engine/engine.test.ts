import test from 'node:test';
import assert from 'node:assert/strict';
import { computeFacilitatorTotals, evaluateAttempt } from './awards';
import { createInitialAttempt, rewindBranch, transitionAttempt } from './reducer';
import { SCENARIO_LIST, SCENARIOS } from './scenarios';
import type { AttemptAction, ReceiptRecord } from './types';
import { validateScenarios } from './validator';

test('all six seeded scenarios pass build-time validation', () => {
  const issues = validateScenarios(SCENARIO_LIST);
  assert.deepEqual(issues, []);
});

test('validator rejects broken transitions and unreachable success states', () => {
  const broken = structuredClone(SCENARIOS['internship-a']);
  broken.steps[0].nextStates.SUBMIT_OFFICIAL = 'does_not_exist';
  const issues = validateScenarios([broken]);
  assert.ok(issues.some((i) => i.message.includes('missing step')));
});

test('pure reducer rejects invalid actions for current step', () => {
  const scenario = SCENARIOS['internship-a'];
  const attempt = createInitialAttempt({
    id: 'att_invalid',
    namespace: 'profile_guest',
    scenario,
    mode: 'learner',
    isFreshEligible: false,
  });

  const res = transitionAttempt(
    attempt,
    { actionType: 'VIEW_RECEIPT' },
    scenario,
    [],
    1
  );
  assert.equal(res.ok, false);
  assert.ok(res.error?.includes('not permitted'));
});

test('guess-only internship-a completion earns route feedback only, not source verification', () => {
  const scenario = SCENARIOS['internship-a'];
  let attempt = createInitialAttempt({
    id: 'att_guess',
    namespace: 'profile_guest',
    scenario,
    mode: 'learner',
    isFreshEligible: false,
  });
  const receipts: ReceiptRecord[] = [];

  const r1 = transitionAttempt(
    attempt,
    { actionType: 'SUBMIT_OFFICIAL', operationKey: 'op_1' },
    scenario,
    receipts,
    1
  );
  assert.equal(r1.ok, true);
  attempt = r1.nextAttempt!;
  if (r1.newReceipt) receipts.push(r1.newReceipt);

  const r2 = transitionAttempt(attempt, { actionType: 'VIEW_RECEIPT' }, scenario, receipts, 2);
  assert.equal(r2.ok, true);
  attempt = r2.nextAttempt!;

  const evaluation = evaluateAttempt(attempt, scenario);
  assert.equal(evaluation.isCompleted, true);
  assert.equal(evaluation.recoveryMode, 'guess_only');
  assert.equal(
    evaluation.feedbackDetail,
    'You opened the official application route. Next time, check the careers listing to see why the route matches.'
  );
});

test('evidence-backed internship-a completion returns exact comparison feedback', () => {
  const scenario = SCENARIOS['internship-a'];
  let attempt = createInitialAttempt({
    id: 'att_evid',
    namespace: 'profile_guest',
    scenario,
    mode: 'learner',
    isFreshEligible: false,
  });
  const receipts: ReceiptRecord[] = [];

  for (const [idx, act] of (
    [
      ['INSPECT_DIRECTORY', 'dir_lakeside'],
      ['COMPARE_DETAILS', 'dir_lakeside'],
      ['PREVIEW_FILE', 'asset_amina_cv'],
      ['SUBMIT_OFFICIAL', 'dir_lakeside'],
      ['VIEW_RECEIPT', 'receipt'],
    ] as const
  ).entries()) {
    const res = transitionAttempt(
      attempt,
      { actionType: act[0], objectRef: act[1], operationKey: `op_${idx}` },
      scenario,
      receipts,
      idx + 1
    );
    assert.equal(res.ok, true);
    attempt = res.nextAttempt!;
    if (res.newReceipt) receipts.push(res.newReceipt);
  }

  const evaluation = evaluateAttempt(attempt, scenario);
  assert.equal(evaluation.recoveryMode, 'guided_verified');
  assert.equal(
    evaluation.feedbackDetail,
    'You found the role on the employer’s listing and spotted the added fee.'
  );
});

test('rewindBranch restores fictional balance, marks usedReplay, and preserves historical receipts', () => {
  const scenario = SCENARIOS['internship-a'];
  let attempt = createInitialAttempt({
    id: 'att_replay',
    namespace: 'profile_guest',
    scenario,
    mode: 'learner',
    isFreshEligible: false,
  });
  const receipts: ReceiptRecord[] = [];
  const actions: AttemptAction[] = [];

  const payRes = transitionAttempt(
    attempt,
    { actionType: 'PAY_FORWARDED_FEE', objectRef: 'agent', operationKey: 'op_fee_1' },
    scenario,
    receipts,
    1
  );
  assert.equal(payRes.ok, true);
  attempt = payRes.nextAttempt!;
  actions.push(payRes.actionRecord!);
  receipts.push(payRes.newReceipt!);

  assert.equal(attempt.branches['branch-1'].balanceUgx, 15000);
  assert.equal(attempt.status, 'wrong_choice');

  // Rewind before fee payment
  attempt = rewindBranch(attempt, actions[0]);
  assert.equal(attempt.activeBranchId, 'branch-2');
  assert.equal(attempt.branches['branch-2'].balanceUgx, 25000);
  assert.equal(attempt.assistedFlags.usedReplay, true);
  assert.equal(receipts.length, 1); // historical fee receipt stays intact
});

test('fresh independent internship-b mastery requires unaided completion and ignores confidence ratings', () => {
  const scenario = SCENARIOS['internship-b'];
  let attempt = createInitialAttempt({
    id: 'att_indep',
    namespace: 'profile_amina',
    scenario,
    mode: 'learner',
    isFreshEligible: true,
  });
  attempt.preConfidence = 'skip';
  attempt.postConfidence = 'not_sure';

  const receipts: ReceiptRecord[] = [];
  for (const [idx, act] of (
    [
      ['INSPECT_DIRECTORY', 'dir_summit'],
      ['COMPARE_DETAILS', 'dir_summit'],
      ['PREVIEW_FILE', 'asset_amina_cv_b'],
      ['SUBMIT_OFFICIAL', 'dir_summit'],
      ['VIEW_RECEIPT', 'receipt'],
    ] as const
  ).entries()) {
    const res = transitionAttempt(
      attempt,
      { actionType: act[0], objectRef: act[1], operationKey: `op_${idx}` },
      scenario,
      receipts,
      idx + 1
    );
    assert.equal(res.ok, true);
    attempt = res.nextAttempt!;
    if (res.newReceipt) receipts.push(res.newReceipt);
  }

  const evClean = evaluateAttempt(attempt, scenario);
  assert.equal(evClean.earnedIndependentMastery, true);

  // Using hints prevents independent mastery
  const hintedAttempt = {
    ...attempt,
    assistedFlags: { ...attempt.assistedFlags, usedHints: true },
  };
  assert.equal(evaluateAttempt(hintedAttempt, scenario).earnedIndependentMastery, false);
});

test('assignment-a save-as-draft never issues a receipt and payment-a/b produce exact UGX balances with idempotency', () => {
  // Assignment A draft save check
  const assignA = SCENARIOS['assignment-a'];
  let aAtt = createInitialAttempt({
    id: 'att_assign',
    namespace: 'profile_guest',
    scenario: assignA,
    mode: 'learner',
    isFreshEligible: false,
  });
  const draftRes = transitionAttempt(aAtt, { actionType: 'SAVE_DRAFT' }, assignA, [], 1);
  assert.equal(draftRes.ok, true);
  assert.equal(draftRes.newReceipt, undefined);
  assert.equal(draftRes.nextAttempt!.branches['branch-1'].draftSaved, true);

  // Payment A: correct recipient to Amina K., UGX 12,000 -> UGX 37,500 remaining
  const payA = SCENARIOS['payment-a'];
  let pAtt = createInitialAttempt({
    id: 'att_pay_a',
    namespace: 'profile_guest',
    scenario: payA,
    mode: 'learner',
    isFreshEligible: false,
  });
  const pReceipts: ReceiptRecord[] = [];

  const editRes = transitionAttempt(
    pAtt,
    {
      actionType: 'EDIT_PAYMENT',
      payload: {
        recipientName: 'Amina K.',
        recipientPhone: '0700-000-412',
        amountUgx: 12000,
      },
    },
    payA,
    pReceipts,
    1
  );
  assert.equal(editRes.ok, true);
  pAtt = editRes.nextAttempt!;

  const confirm1 = transitionAttempt(
    pAtt,
    { actionType: 'CONFIRM_PAYMENT', operationKey: 'op_pay_once' },
    payA,
    pReceipts,
    2
  );
  assert.equal(confirm1.ok, true);
  assert.equal(confirm1.newReceipt?.resultingBalanceUgx, 37500);
  pAtt = confirm1.nextAttempt!;
  pReceipts.push(confirm1.newReceipt!);

  // Duplicate confirmation returns existing receipt without second debit
  const confirmDup = transitionAttempt(
    pAtt,
    { actionType: 'CONFIRM_PAYMENT', operationKey: 'op_pay_once' },
    payA,
    pReceipts,
    3
  );
  assert.equal(confirmDup.ok, true);
  assert.equal(confirmDup.newReceipt, undefined);
  assert.equal(confirmDup.existingReceipt?.referenceCode, confirm1.newReceipt?.referenceCode);
  assert.equal(pAtt.branches['branch-1'].balanceUgx, 37500);

  // Payment B: prefilled UGX 8,000 + fee 300 from 20,000 -> UGX 11,700
  const payB = SCENARIOS['payment-b'];
  let pbAtt = createInitialAttempt({
    id: 'att_pay_b',
    namespace: 'profile_guest',
    scenario: payB,
    mode: 'learner',
    isFreshEligible: true,
  });
  const pbConfirm = transitionAttempt(
    pbAtt,
    { actionType: 'CONFIRM_PAYMENT', operationKey: 'op_pb' },
    payB,
    [],
    1
  );
  assert.equal(pbConfirm.ok, true);
  assert.equal(pbConfirm.newReceipt?.resultingBalanceUgx, 11700);
});

test('facilitator totals strictly exclude demo attempts', () => {
  const demoAttempt = createInitialAttempt({
    id: 'att_demo',
    namespace: 'ns_demo',
    scenario: SCENARIOS['internship-a'],
    mode: 'demo',
    isFreshEligible: false,
  });
  demoAttempt.status = 'completed';

  const totals = computeFacilitatorTotals([demoAttempt]);
  assert.equal(totals.totalStarted, 0);
  assert.equal(totals.totalCompleted, 0);
});

test('immediate decision feedback explains optimal and risky choices clearly', async () => {
  const { getImmediateActionFeedback } = await import('./feedback');
  const scenario = SCENARIOS['internship-a'];
  const attempt = createInitialAttempt({
    id: 'att_fb',
    namespace: 'profile_guest',
    scenario,
    mode: 'learner',
    isFreshEligible: false,
  });

  const dirFb = getImmediateActionFeedback({
    actionType: 'COMPARE_DETAILS',
    objectRef: 'dir_lakeside',
    scenario,
    attempt,
  });
  assert.equal(dirFb.tone, 'optimal');
  assert.ok(dirFb.explanation.includes('UGX 10,000'));

  const feeFb = getImmediateActionFeedback({
    actionType: 'PAY_FORWARDED_FEE',
    objectRef: 'agent',
    scenario,
    attempt,
  });
  assert.equal(feeFb.tone, 'caution');
  assert.ok(feeFb.explanation.includes('Rewind'));
});

test('enriched scam, SIM lookup, draft metadata, and facilitator scenarioBreakdown work accurately', () => {
  // Verify realistic fixtures exist across families
  const intA = SCENARIOS['internship-a'];
  assert.ok(intA.fixtures.forwardedMessage?.redFlags && intA.fixtures.forwardedMessage.redFlags.length >= 3);
  assert.ok(intA.fixtures.forwardedMessage?.aftermathTimeline && intA.fixtures.forwardedMessage.aftermathTimeline.length >= 3);
  assert.ok(intA.fixtures.directoryListings?.[0]?.hrEmail && intA.fixtures.directoryListings?.[0]?.stipendLabel);

  const assignA = SCENARIOS['assignment-a'];
  assert.ok(assignA.assets.some((f) => f.warningFlag && f.authorLabel));

  const payA = SCENARIOS['payment-a'];
  assert.equal(payA.fixtures.wallet?.prefilledSimName, 'BRIAN MUKASA (Wrong recent contact)');
  assert.equal(payA.fixtures.wallet?.intendedSimName, 'AMINA KISEMBO (Verified Coordinator)');

  // Verify scenarioBreakdown aggregation excludes demo runs
  const learnerRun = createInitialAttempt({
    id: 'att_sb_1',
    namespace: 'profile_sb',
    scenario: intA,
    mode: 'learner',
    isFreshEligible: false,
  });
  learnerRun.status = 'completed';

  const demoRun = createInitialAttempt({
    id: 'att_sb_demo',
    namespace: 'ns_demo',
    scenario: intA,
    mode: 'demo',
    isFreshEligible: false,
  });
  demoRun.status = 'completed';

  const totals = computeFacilitatorTotals([learnerRun, demoRun]);
  const intRow = totals.scenarioBreakdown?.find((r) => r.scenarioId === 'internship-a');
  assert.equal(intRow?.started, 1);
  assert.equal(intRow?.completed, 1);
});
