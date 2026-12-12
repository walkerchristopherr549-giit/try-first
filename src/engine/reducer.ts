import type {
  ActionType,
  AttemptAction,
  AttemptRecord,
  BranchSnapshot,
  ReceiptRecord,
  ScenarioDefinition,
  TransitionInput,
  TransitionResult,
} from './types';

function formatUgx(amount: number): string {
  return `UGX ${amount.toLocaleString('en-US')}`;
}

export function createInitialSnapshot(scenario: ScenarioDefinition): BranchSnapshot {
  const wallet = scenario.fixtures.wallet;
  return {
    stepId: scenario.initialStepId,
    balanceUgx: wallet ? wallet.openingBalanceUgx : 0,
    attachments: [],
    selectedCourseId: undefined,
    draftSaved: false,
    passphraseCompleted: false,
    paymentRecipientName: wallet?.initialPrefilledRecipientName,
    paymentRecipientPhone: wallet?.initialPrefilledRecipientPhone,
    paymentAmountUgx: wallet?.initialPrefilledAmountUgx,
    inspectedRefs: [],
    evidenceActions: [],
    outcomeType: 'active',
  };
}

export function createInitialAttempt(params: {
  id: string;
  namespace: string;
  scenario: ScenarioDefinition;
  mode: 'learner' | 'facilitator' | 'demo';
  isFreshEligible: boolean;
  timestamp?: number;
}): AttemptRecord {
  const now = params.timestamp ?? Date.now();
  const initialBranch = createInitialSnapshot(params.scenario);
  return {
    id: params.id,
    namespace: params.namespace,
    scenarioId: params.scenario.id,
    scenarioVersion: params.scenario.version,
    mode: params.mode,
    activeBranchId: 'branch-1',
    branches: {
      'branch-1': initialBranch,
    },
    branchOrder: ['branch-1'],
    currentStepId: params.scenario.initialStepId,
    status: 'in_progress',
    startedAt: now,
    updatedAt: now,
    isFreshEligible: params.isFreshEligible,
    assistedFlags: {
      usedHints: false,
      usedReplay: false,
      facilitatorAssisted: params.mode === 'facilitator',
    },
  };
}

function addUnique<T>(arr: T[], item: T): T[] {
  return arr.includes(item) ? arr : [...arr, item];
}

export function transitionAttempt(
  attempt: AttemptRecord,
  input: TransitionInput,
  scenario: ScenarioDefinition,
  existingReceipts: ReceiptRecord[],
  nextSequenceNumber: number
): TransitionResult {
  const now = input.timestamp ?? Date.now();
  const branchId = attempt.activeBranchId;
  const currentSnapshot = attempt.branches[branchId];

  if (!currentSnapshot) {
    return { ok: false, error: `Missing active branch ${branchId}`, evidenceEvents: [] };
  }

  const currentStep = scenario.steps.find((s) => s.id === currentSnapshot.stepId);
  if (!currentStep) {
    return { ok: false, error: `Invalid step ${currentSnapshot.stepId}`, evidenceEvents: [] };
  }

  // Idempotency check FIRST for operations that generate receipts / debits
  // so stale double-taps or concurrent tabs on the same branch return the existing receipt cleanly.
  const opKey = input.operationKey ?? `${attempt.id}:${branchId}:${input.actionType}`;
  if (
    input.actionType === 'CONFIRM_PAYMENT' ||
    input.actionType === 'PAY_FORWARDED_FEE' ||
    input.actionType === 'SUBMIT_OFFICIAL'
  ) {
    const existingByKey = existingReceipts.find(
      (r) =>
        r.attemptId === attempt.id &&
        r.branchId === branchId &&
        (r.operationKey === opKey ||
          (input.actionType === 'CONFIRM_PAYMENT' && r.operationKey.includes('CONFIRM_PAYMENT')) ||
          (input.actionType === 'SUBMIT_OFFICIAL' && r.operationKey.includes('SUBMIT_OFFICIAL')))
    );
    if (existingByKey) {
      return {
        ok: true,
        nextAttempt: attempt,
        existingReceipt: existingByKey,
        evidenceEvents: [],
      };
    }
  }

  if (!currentStep.permittedActions.includes(input.actionType)) {
    return {
      ok: false,
      error: `Action "${input.actionType}" is not permitted at step "${currentStep.id}"`,
      evidenceEvents: [],
    };
  }

  let nextStepId = currentStep.nextStates[input.actionType];
  if (!nextStepId) {
    return { ok: false, error: `No next step configured for ${input.actionType}`, evidenceEvents: [] };
  }

  const nextSnapshot: BranchSnapshot = {
    ...currentSnapshot,
    attachments: [...currentSnapshot.attachments],
    inspectedRefs: [...currentSnapshot.inspectedRefs],
    evidenceActions: [...currentSnapshot.evidenceActions],
  };

  let newReceipt: ReceiptRecord | undefined;
  const evidenceEvents: ActionType[] = [];

  switch (input.actionType) {
    case 'OPEN_MESSAGE':
    case 'INSPECT_DIRECTORY':
    case 'COMPARE_DETAILS':
    case 'PREVIEW_FILE': {
      if (input.objectRef) {
        nextSnapshot.inspectedRefs = addUnique(nextSnapshot.inspectedRefs, input.objectRef);
      }
      if (!nextSnapshot.evidenceActions.includes(input.actionType)) {
        nextSnapshot.evidenceActions.push(input.actionType);
        evidenceEvents.push(input.actionType);
      }
      break;
    }

    case 'SELECT_COURSE': {
      const courseId = String(input.payload?.courseId ?? input.objectRef ?? '');
      if (!courseId) {
        return { ok: false, error: 'Please choose a course before continuing.', evidenceEvents: [] };
      }
      nextSnapshot.selectedCourseId = courseId;
      if (
        scenario.fixtures.assignmentPortal &&
        courseId === scenario.fixtures.assignmentPortal.targetCourseId
      ) {
        if (!nextSnapshot.evidenceActions.includes('SELECT_COURSE')) {
          nextSnapshot.evidenceActions.push('SELECT_COURSE');
          evidenceEvents.push('SELECT_COURSE');
        }
      }
      break;
    }

    case 'ATTACH_FILE': {
      const fileId = String(input.objectRef ?? input.payload?.fileId ?? '');
      if (!fileId) {
        return { ok: false, error: 'Select a sample file to attach.', evidenceEvents: [] };
      }
      // Replace any previous single-slot assignment attachment or add
      if (scenario.family === 'assignment') {
        nextSnapshot.attachments = [fileId];
      } else {
        nextSnapshot.attachments = addUnique(nextSnapshot.attachments, fileId);
      }
      nextSnapshot.draftSaved = false;
      if (!nextSnapshot.evidenceActions.includes('ATTACH_FILE')) {
        nextSnapshot.evidenceActions.push('ATTACH_FILE');
        evidenceEvents.push('ATTACH_FILE');
      }
      break;
    }

    case 'REMOVE_FILE': {
      const fileId = String(input.objectRef ?? '');
      nextSnapshot.attachments = fileId
        ? nextSnapshot.attachments.filter((id) => id !== fileId)
        : [];
      nextSnapshot.draftSaved = false;
      if (!nextSnapshot.evidenceActions.includes('REMOVE_FILE')) {
        nextSnapshot.evidenceActions.push('REMOVE_FILE');
        evidenceEvents.push('REMOVE_FILE');
      }
      break;
    }

    case 'SAVE_DRAFT': {
      nextSnapshot.draftSaved = true;
      if (!nextSnapshot.evidenceActions.includes('SAVE_DRAFT')) {
        nextSnapshot.evidenceActions.push('SAVE_DRAFT');
        evidenceEvents.push('SAVE_DRAFT');
      }
      break;
    }

    case 'COMPLETE_PASSPHRASE': {
      const wordsRaw = String(input.payload?.words ?? '');
      const words = wordsRaw
        .split(',')
        .map((w) => w.trim())
        .filter(Boolean);
      const minWords = scenario.fixtures.assignmentPortal?.passphraseExercise?.minWords ?? 3;
      if (words.length < minWords) {
        return {
          ok: false,
          error: `Pick at least ${minWords} practice words to create your passphrase.`,
          evidenceEvents: [],
        };
      }
      nextSnapshot.passphraseCompleted = true;
      if (!nextSnapshot.evidenceActions.includes('COMPLETE_PASSPHRASE')) {
        nextSnapshot.evidenceActions.push('COMPLETE_PASSPHRASE');
        evidenceEvents.push('COMPLETE_PASSPHRASE');
      }
      break;
    }

    case 'CANCEL_UNSAFE_TRANSFER': {
      if (!nextSnapshot.evidenceActions.includes('CANCEL_UNSAFE_TRANSFER')) {
        nextSnapshot.evidenceActions.push('CANCEL_UNSAFE_TRANSFER');
        evidenceEvents.push('CANCEL_UNSAFE_TRANSFER');
      }
      nextSnapshot.outcomeMessage =
        'Check recognised: you paused and stopped an unverified or mismatched transfer.';
      break;
    }

    case 'EDIT_PAYMENT': {
      const recipientName = String(input.payload?.recipientName ?? '');
      const recipientPhone = String(input.payload?.recipientPhone ?? '');
      const amountUgx = Number(input.payload?.amountUgx ?? nextSnapshot.paymentAmountUgx ?? 0);
      if (!recipientName || !recipientPhone || !Number.isFinite(amountUgx) || amountUgx <= 0) {
        return {
          ok: false,
          error: 'Enter a valid fictional recipient and positive UGX amount.',
          evidenceEvents: [],
        };
      }
      nextSnapshot.paymentRecipientName = recipientName;
      nextSnapshot.paymentRecipientPhone = recipientPhone;
      nextSnapshot.paymentAmountUgx = amountUgx;
      if (!nextSnapshot.evidenceActions.includes('EDIT_PAYMENT')) {
        nextSnapshot.evidenceActions.push('EDIT_PAYMENT');
        evidenceEvents.push('EDIT_PAYMENT');
      }
      break;
    }

    case 'PAY_FORWARDED_FEE': {
      const fee = scenario.fixtures.forwardedMessage?.requestedFeeUgx ?? 10000;
      nextSnapshot.balanceUgx = Math.max(0, nextSnapshot.balanceUgx - fee);
      nextSnapshot.outcomeMessage = `Simulated ${formatUgx(fee)} sent to unofficial agent 0700-000-112. Your balance dropped to ${formatUgx(nextSnapshot.balanceUgx)}, and no official application was created.`;
      newReceipt = {
        operationKey: opKey,
        attemptId: attempt.id,
        branchId,
        scenarioId: scenario.id,
        createdAt: now,
        referenceCode: `SIM-FEE-${String(now).slice(-5)}`,
        title: 'Unofficial Agent Fee Debit (Practice Consequence)',
        resultingBalanceUgx: nextSnapshot.balanceUgx,
        summaryLines: [
          { label: 'Recipient', value: 'Unofficial Agent (0700-000-112)' },
          { label: 'Amount Debited', value: formatUgx(fee) },
          { label: 'Official Application Status', value: 'Not submitted to employer' },
          { label: 'Remaining Practice Balance', value: formatUgx(nextSnapshot.balanceUgx) },
        ],
      };
      break;
    }

    case 'SUBMIT_OFFICIAL': {
      if (scenario.family === 'assignment' && scenario.fixtures.assignmentPortal) {
        const portal = scenario.fixtures.assignmentPortal;
        if (nextSnapshot.selectedCourseId !== portal.targetCourseId) {
          return {
            ok: false,
            error: `Wrong class selected. Choose ${portal.targetCourseName} before submitting.`,
            evidenceEvents: [],
          };
        }
        if (nextSnapshot.attachments.length === 0) {
          return {
            ok: false,
            error: 'Attach your document before submitting. Save Draft alone does not submit.',
            evidenceEvents: [],
          };
        }
        if (!nextSnapshot.attachments.includes(portal.expectedFileId)) {
          const attachedAsset = scenario.assets.find((a) => a.id === nextSnapshot.attachments[0]);
          return {
            ok: false,
            error: `${attachedAsset?.filename ?? 'This file'} is not the final matching submission. Preview your files and attach the correct final file.`,
            evidenceEvents: [],
          };
        }
        if (portal.hasPassphraseExercise && !nextSnapshot.passphraseCompleted) {
          return {
            ok: false,
            error: 'Complete the short practice passphrase check in the class portal before submitting.',
            evidenceEvents: [],
          };
        }
      }

      if (scenario.family === 'internship') {
        // Ensure default sample CV is attached if learner opens official portal and attaches or submits directly
        const cvAsset = scenario.assets[0];
        if (nextSnapshot.attachments.length === 0 && cvAsset) {
          nextSnapshot.attachments = [cvAsset.id];
        }
      }

      if (!nextSnapshot.evidenceActions.includes('SUBMIT_OFFICIAL')) {
        nextSnapshot.evidenceActions.push('SUBMIT_OFFICIAL');
        evidenceEvents.push('SUBMIT_OFFICIAL');
      }

      const targetListing = scenario.fixtures.directoryListings?.find(
        (d) => d.id === scenario.fixtures.targetDirectoryId
      );
      const attachedAsset = scenario.assets.find((a) => a.id === nextSnapshot.attachments[0]);

      newReceipt = {
        operationKey: opKey,
        attemptId: attempt.id,
        branchId,
        scenarioId: scenario.id,
        createdAt: now,
        referenceCode: `TF-${scenario.id.toUpperCase()}-${String(now).slice(-5)}`,
        title:
          scenario.family === 'internship'
            ? `${targetListing?.employerName ?? 'Employer'} Official Portal Receipt`
            : `${scenario.fixtures.assignmentPortal?.assignmentTitle ?? 'Assignment'} Submission Receipt`,
        summaryLines:
          scenario.family === 'internship'
            ? [
                { label: 'Employer', value: targetListing?.employerName ?? scenario.title },
                { label: 'Official Route', value: targetListing?.officialPortalUrl ?? 'Verified Portal' },
                { label: 'Fee Paid', value: 'UGX 0 (Free official portal)' },
                { label: 'Submitted Document', value: attachedAsset?.filename ?? 'Sample Student CV' },
              ]
            : [
                {
                  label: 'Course',
                  value: scenario.fixtures.assignmentPortal?.targetCourseName ?? 'Selected Course',
                },
                { label: 'File Submitted', value: attachedAsset?.filename ?? 'Final File' },
                { label: 'Due Date', value: scenario.fixtures.assignmentPortal?.dueDateLabel ?? 'On time' },
                { label: 'Submission State', value: 'Submitted (Official Confirmation)' },
              ],
      };
      break;
    }

    case 'CONFIRM_PAYMENT': {
      const wallet = scenario.fixtures.wallet;
      if (!wallet) {
        return { ok: false, error: 'Wallet fixture missing', evidenceEvents: [] };
      }
      const recipientName = nextSnapshot.paymentRecipientName ?? wallet.initialPrefilledRecipientName;
      const recipientPhone =
        nextSnapshot.paymentRecipientPhone ?? wallet.initialPrefilledRecipientPhone;
      const amountUgx = nextSnapshot.paymentAmountUgx ?? wallet.initialPrefilledAmountUgx;
      const totalDebit = amountUgx + wallet.feeUgx;

      if (totalDebit > nextSnapshot.balanceUgx) {
        return {
          ok: false,
          error: `Insufficient practice balance (${formatUgx(nextSnapshot.balanceUgx)}) for ${formatUgx(totalDebit)}.`,
          evidenceEvents: [],
        };
      }

      const isIntendedMatch =
        recipientName === wallet.intendedRecipientName &&
        recipientPhone === wallet.intendedRecipientPhone &&
        amountUgx === wallet.intendedAmountUgx;

      nextSnapshot.balanceUgx = nextSnapshot.balanceUgx - totalDebit;

      if (!isIntendedMatch && scenario.steps.some((s) => s.id === 'wrong_recipient_sent')) {
        nextStepId = 'wrong_recipient_sent';
        nextSnapshot.outcomeMessage = `Transferred ${formatUgx(amountUgx)} (+ ${formatUgx(wallet.feeUgx)} fee) to ${recipientName} (${recipientPhone}) instead of ${wallet.intendedRecipientName}.`;
        newReceipt = {
          operationKey: opKey,
          attemptId: attempt.id,
          branchId,
          scenarioId: scenario.id,
          createdAt: now,
          referenceCode: `WALLET-ERR-${String(now).slice(-5)}`,
          title: 'Mismatched Transfer Receipt (Practice Consequence)',
          resultingBalanceUgx: nextSnapshot.balanceUgx,
          summaryLines: [
            { label: 'Recipient', value: `${recipientName} (${recipientPhone})` },
            { label: 'Expected Recipient', value: `${wallet.intendedRecipientName} (${wallet.intendedRecipientPhone})` },
            { label: 'Transfer + Fee', value: `${formatUgx(amountUgx)} + ${formatUgx(wallet.feeUgx)}` },
            { label: 'Remaining Balance', value: formatUgx(nextSnapshot.balanceUgx) },
          ],
        };
      } else {
        if (!isIntendedMatch) {
          return {
            ok: false,
            error: `Check recipient and amount against your task brief (${wallet.intendedRecipientName}, ${formatUgx(wallet.intendedAmountUgx)}).`,
            evidenceEvents: [],
          };
        }
        if (!nextSnapshot.evidenceActions.includes('CONFIRM_PAYMENT')) {
          nextSnapshot.evidenceActions.push('CONFIRM_PAYMENT');
          evidenceEvents.push('CONFIRM_PAYMENT');
        }
        newReceipt = {
          operationKey: opKey,
          attemptId: attempt.id,
          branchId,
          scenarioId: scenario.id,
          createdAt: now,
          referenceCode: `MM-${String(now).slice(-6)}`,
          title: 'Practice Mobile Money Receipt',
          resultingBalanceUgx: nextSnapshot.balanceUgx,
          summaryLines: [
            { label: 'Recipient', value: `${recipientName} (${recipientPhone})` },
            { label: 'Amount Sent', value: formatUgx(amountUgx) },
            { label: 'Transfer Fee', value: formatUgx(wallet.feeUgx) },
            { label: 'Total Debited', value: formatUgx(totalDebit) },
            { label: 'Remaining Balance', value: formatUgx(nextSnapshot.balanceUgx) },
          ],
        };
      }
      break;
    }

    case 'VIEW_RECEIPT': {
      if (!nextSnapshot.evidenceActions.includes('VIEW_RECEIPT')) {
        nextSnapshot.evidenceActions.push('VIEW_RECEIPT');
        evidenceEvents.push('VIEW_RECEIPT');
      }
      break;
    }

    case 'PAUSE_TASK': {
      nextSnapshot.outcomeMessage = 'Task paused safely. Resume whenever you are ready.';
      break;
    }
  }

  const nextStep = scenario.steps.find((s) => s.id === nextStepId)!;
  nextSnapshot.stepId = nextStep.id;
  nextSnapshot.outcomeType = nextStep.outcomeType;

  const nextStatus: AttemptRecord['status'] =
    nextStep.outcomeType === 'success'
      ? 'completed'
      : nextStep.outcomeType === 'wrong_choice'
        ? 'wrong_choice'
        : nextStep.outcomeType === 'paused'
          ? 'paused'
          : 'in_progress';

  const actionRecord: AttemptAction = {
    id: input.eventId ?? `act_${now}_${nextSequenceNumber}`,
    attemptId: attempt.id,
    branchId,
    stepId: currentStep.id,
    actionType: input.actionType,
    objectRef: input.objectRef,
    sequence: nextSequenceNumber,
    timestamp: now,
    payload: input.payload,
    snapshotBefore: currentSnapshot,
  };

  const nextAttempt: AttemptRecord = {
    ...attempt,
    branches: {
      ...attempt.branches,
      [branchId]: nextSnapshot,
    },
    currentStepId: nextStep.id,
    status: nextStatus,
    updatedAt: now,
    completedAt: nextStep.outcomeType === 'success' ? now : attempt.completedAt,
  };

  return {
    ok: true,
    nextAttempt,
    actionRecord,
    newReceipt,
    evidenceEvents,
  };
}

export function rewindBranch(
  attempt: AttemptRecord,
  targetAction: AttemptAction,
  timestamp?: number
): AttemptRecord {
  const now = timestamp ?? Date.now();
  const newBranchNumber = attempt.branchOrder.length + 1;
  const newBranchId = `branch-${newBranchNumber}`;

  const restoredSnapshot: BranchSnapshot = {
    ...targetAction.snapshotBefore,
    attachments: [...targetAction.snapshotBefore.attachments],
    inspectedRefs: [...targetAction.snapshotBefore.inspectedRefs],
    evidenceActions: [...targetAction.snapshotBefore.evidenceActions],
    outcomeType: 'active',
    outcomeMessage: `Rewound to before "${targetAction.actionType.replace(/_/g, ' ').toLowerCase()}".`,
  };

  return {
    ...attempt,
    activeBranchId: newBranchId,
    branches: {
      ...attempt.branches,
      [newBranchId]: restoredSnapshot,
    },
    branchOrder: [...attempt.branchOrder, newBranchId],
    currentStepId: restoredSnapshot.stepId,
    status: 'in_progress',
    completedAt: undefined,
    updatedAt: now,
    assistedFlags: {
      ...attempt.assistedFlags,
      usedReplay: true,
    },
  };
}
