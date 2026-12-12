import { SCENARIOS } from './scenarios';
import type { ActionType, AttemptRecord, ScenarioDefinition } from './types';

export interface AttemptEvaluation {
  isCompleted: boolean;
  completedEvidence: ActionType[];
  missingEvidence: ActionType[];
  allEvidenceSatisfied: boolean;
  earnedIndependentMastery: boolean;
  feedbackHeadline: string;
  feedbackDetail: string;
  supportUsedLabels: string[];
  recoveryMode: 'unaided_independent' | 'guided_verified' | 'aided_recovery' | 'guess_only' | 'incomplete';
}

export function evaluateAttempt(
  attempt: AttemptRecord,
  scenario: ScenarioDefinition
): AttemptEvaluation {
  const branch = attempt.branches[attempt.activeBranchId];
  const observed = branch?.evidenceActions ?? [];
  const isCompleted = attempt.status === 'completed' && branch?.outcomeType === 'success';

  const completedEvidence = scenario.evidenceRequirements.filter((req) => observed.includes(req));
  const missingEvidence = scenario.evidenceRequirements.filter((req) => !observed.includes(req));
  const allEvidenceSatisfied = missingEvidence.length === 0;

  const supportUsedLabels: string[] = [];
  if (attempt.assistedFlags.usedHints) supportUsedLabels.push('Coaching hints');
  if (attempt.assistedFlags.usedReplay) supportUsedLabels.push('Decision Replay');
  if (attempt.assistedFlags.facilitatorAssisted) supportUsedLabels.push('Facilitator support');

  const noSupportUsed =
    !attempt.assistedFlags.usedHints &&
    !attempt.assistedFlags.usedReplay &&
    !attempt.assistedFlags.facilitatorAssisted;

  const earnedIndependentMastery =
    isCompleted &&
    scenario.variant === 'independent' &&
    attempt.isFreshEligible &&
    allEvidenceSatisfied &&
    noSupportUsed;

  // Evidence-strict feedback copy
  let feedbackHeadline = 'In progress';
  let feedbackDetail = 'Continue inspecting evidence and complete the task.';
  let recoveryMode: AttemptEvaluation['recoveryMode'] = 'incomplete';

  if (attempt.status === 'wrong_choice') {
    feedbackHeadline = 'Consequence observed — ready to rewind';
    feedbackDetail =
      branch?.outcomeMessage ??
      'You saw what happens when an unverified request goes through. Use Decision Replay to restore and try another approach.';
  } else if (isCompleted) {
    if (scenario.family === 'internship') {
      const hasDirectoryAndCompare =
        observed.includes('INSPECT_DIRECTORY') && observed.includes('COMPARE_DETAILS');

      if (!hasDirectoryAndCompare) {
        recoveryMode = 'guess_only';
        feedbackHeadline = 'Route completed without source check';
        feedbackDetail =
          'You opened the official application route. Next time, check the careers listing to see why the route matches.';
      } else if (attempt.assistedFlags.usedReplay || attempt.assistedFlags.usedHints || attempt.assistedFlags.facilitatorAssisted) {
        recoveryMode = 'aided_recovery';
        feedbackHeadline = 'Verified with practice support';
        feedbackDetail =
          scenario.id === 'internship-a'
            ? 'You found the role on the employer’s listing and spotted the added fee after reviewing with support.'
            : 'You compared Summit Learning Works in the directory and confirmed the matching deadline and free route with support.';
      } else if (scenario.variant === 'independent') {
        recoveryMode = 'unaided_independent';
        feedbackHeadline = attempt.isFreshEligible
          ? 'Independent verification mastered'
          : 'Independent practice completed';
        feedbackDetail = attempt.isFreshEligible
          ? 'You verified Summit Learning Works in the independent directory, checked the deadline and route, and completed a fresh unaided application.'
          : 'You verified the listing and applied cleanly in continued practice.';
      } else {
        recoveryMode = 'guided_verified';
        feedbackHeadline = 'Evidence-backed verification';
        feedbackDetail = 'You found the role on the employer’s listing and spotted the added fee.';
      }
    } else if (scenario.family === 'assignment') {
      if (!allEvidenceSatisfied) {
        recoveryMode = 'guess_only';
        feedbackHeadline = 'Submitted with partial checks';
        feedbackDetail = `Submitted successfully, though you skipped: ${missingEvidence.map(formatActionLabel).join(', ')}.`;
      } else if (!noSupportUsed) {
        recoveryMode = 'aided_recovery';
        feedbackHeadline = 'Assignment verified with support';
        feedbackDetail =
          'You selected the matching class, previewed the final document, and confirmed your submission receipt.';
      } else if (scenario.variant === 'independent') {
        recoveryMode = 'unaided_independent';
        feedbackHeadline = attempt.isFreshEligible
          ? 'Independent submission mastered'
          : 'Assignment practice completed';
        feedbackDetail =
          'You checked the course due date, compared the similarly named files by previewing them, and verified your receipt.';
      } else {
        recoveryMode = 'guided_verified';
        feedbackHeadline = 'Final file and passphrase verified';
        feedbackDetail =
          'You replaced the draft with the final PDF, created a unique practice passphrase, and opened the submission receipt.';
      }
    } else if (scenario.family === 'payment') {
      if (!allEvidenceSatisfied) {
        recoveryMode = 'guess_only';
        feedbackHeadline = 'Transfer finished without full review';
        feedbackDetail =
          'The transfer succeeded, but make sure to explicitly check recipient, amount, and fee before confirming.';
      } else if (!noSupportUsed) {
        recoveryMode = 'aided_recovery';
        feedbackHeadline = 'Transfer corrected with support';
        feedbackDetail =
          'You caught the mismatch, corrected the recipient, confirmed once, and checked your remaining balance on the receipt.';
      } else if (scenario.variant === 'independent') {
        recoveryMode = 'unaided_independent';
        feedbackHeadline = attempt.isFreshEligible
          ? 'Independent payment check mastered'
          : 'Payment practice completed';
        feedbackDetail =
          'You verified the recipient, amount, and fee, completed a single transfer, and confirmed the UGX 11,700 balance.';
      } else {
        recoveryMode = 'guided_verified';
        feedbackHeadline = 'Mismatch caught and corrected';
        feedbackDetail =
          'You caught the wrong prefilled recipient, switched to Amina K., and confirmed one transfer leaving UGX 37,500.';
      }
    }
  }

  return {
    isCompleted,
    completedEvidence,
    missingEvidence,
    allEvidenceSatisfied,
    earnedIndependentMastery,
    feedbackHeadline,
    feedbackDetail,
    supportUsedLabels,
    recoveryMode,
  };
}

export function formatActionLabel(action: ActionType): string {
  const labels: Record<ActionType, string> = {
    OPEN_MESSAGE: 'Read forwarded message',
    INSPECT_DIRECTORY: 'Check independent careers directory',
    COMPARE_DETAILS: 'Compare fee, deadline & recipient details',
    PREVIEW_FILE: 'Preview sample document',
    SELECT_COURSE: 'Select target class',
    ATTACH_FILE: 'Attach document',
    REMOVE_FILE: 'Remove draft attachment',
    SAVE_DRAFT: 'Save draft (no receipt)',
    COMPLETE_PASSPHRASE: 'Build unique practice passphrase',
    SUBMIT_OFFICIAL: 'Submit via official portal',
    PAY_FORWARDED_FEE: 'Pay forwarded fee',
    CANCEL_UNSAFE_TRANSFER: 'Cancel mismatched transfer',
    PAUSE_TASK: 'Pause before deciding',
    EDIT_PAYMENT: 'Correct recipient / amount',
    CONFIRM_PAYMENT: 'Confirm transfer once',
    VIEW_RECEIPT: 'Open and inspect receipt',
  };
  return labels[action] ?? action;
}

export interface PassportSummary {
  earnedSkills: {
    scenarioId: string;
    title: string;
    skillLabel: string;
    attemptId: string;
    masteryType: 'Independent Mastery' | 'Guided Verified' | 'Aided Recovery' | 'Route Only';
    evidenceObserved: string[];
    supportUsed: string;
    completedAt: number;
  }[];
  nextRecommendedScenarioId: string | null;
  nextRecommendedReason: string;
}

export function buildPassportSummary(attempts: AttemptRecord[]): PassportSummary {
  // Only consider learner & facilitator attempts (never demo)
  const completedAttempts = attempts
    .filter((a) => a.mode !== 'demo' && a.status === 'completed')
    .sort((a, b) => (b.completedAt ?? b.updatedAt) - (a.completedAt ?? a.updatedAt));

  // Best attempt per scenario
  const bestByScenario = new Map<string, AttemptRecord>();
  for (const att of completedAttempts) {
    const existing = bestByScenario.get(att.scenarioId);
    if (!existing) {
      bestByScenario.set(att.scenarioId, att);
      continue;
    }
    const existingEval = evaluateAttempt(existing, SCENARIOS[existing.scenarioId]);
    const currEval = evaluateAttempt(att, SCENARIOS[att.scenarioId]);
    if (currEval.earnedIndependentMastery && !existingEval.earnedIndependentMastery) {
      bestByScenario.set(att.scenarioId, att);
    }
  }

  const earnedSkills = Array.from(bestByScenario.values()).map((att) => {
    const scenario = SCENARIOS[att.scenarioId];
    const evalResult = evaluateAttempt(att, scenario);
    let masteryType: PassportSummary['earnedSkills'][number]['masteryType'] = 'Guided Verified';
    if (evalResult.earnedIndependentMastery) masteryType = 'Independent Mastery';
    else if (evalResult.recoveryMode === 'aided_recovery') masteryType = 'Aided Recovery';
    else if (evalResult.recoveryMode === 'guess_only') masteryType = 'Route Only';

    return {
      scenarioId: att.scenarioId,
      title: scenario.title,
      skillLabel: scenario.skillLabel,
      attemptId: att.id,
      masteryType,
      evidenceObserved: evalResult.completedEvidence.map(formatActionLabel),
      supportUsed:
        evalResult.supportUsedLabels.length > 0 ? evalResult.supportUsedLabels.join(', ') : 'None (unaided)',
      completedAt: att.completedAt ?? att.updatedAt,
    };
  });

  // Recommend one next exercise
  const order = ['internship-a', 'internship-b', 'assignment-a', 'assignment-b', 'payment-a', 'payment-b'] as const;
  const completedIds = new Set(completedAttempts.map((a) => a.scenarioId));
  const nextUnseen = order.find((id) => !completedIds.has(id));

  let nextRecommendedScenarioId: string | null = nextUnseen ?? null;
  let nextRecommendedReason = nextUnseen
    ? `Next unseen case: ${SCENARIOS[nextUnseen].title} (${SCENARIOS[nextUnseen].variant}).`
    : 'All six V1 practice cases completed! Revisit any independent mission for continued practice.';

  return {
    earnedSkills,
    nextRecommendedScenarioId,
    nextRecommendedReason,
  };
}

export interface FacilitatorTotals {
  totalStarted: number;
  totalCompleted: number;
  assistedStarted: number;
  freshIndependentStarted: number;
  freshIndependentUnaidedCompleted: number;
  pairedConfidenceCount: number;
  missedStepCounts: { stepLabel: string; count: number }[];
  scenarioBreakdown?: {
    scenarioId: string;
    title: string;
    started: number;
    completed: number;
    independentMastery: number;
  }[];
}

export function computeFacilitatorTotals(allAttempts: AttemptRecord[]): FacilitatorTotals {
  // Strictly exclude demo namespace/mode
  const learnerAttempts = allAttempts.filter((a) => a.mode !== 'demo' && a.namespace !== 'ns_demo');

  const totalStarted = learnerAttempts.length;
  const completed = learnerAttempts.filter((a) => a.status === 'completed');
  const totalCompleted = completed.length;
  const assistedStarted = learnerAttempts.filter(
    (a) => a.assistedFlags.facilitatorAssisted || a.assistedFlags.usedHints || a.assistedFlags.usedReplay
  ).length;

  const freshIndependentRuns = learnerAttempts.filter(
    (a) => SCENARIOS[a.scenarioId].variant === 'independent' && a.isFreshEligible
  );
  const freshIndependentStarted = freshIndependentRuns.length;
  const freshIndependentUnaidedCompleted = freshIndependentRuns.filter((a) => {
    const ev = evaluateAttempt(a, SCENARIOS[a.scenarioId]);
    return ev.earnedIndependentMastery;
  }).length;

  const pairedConfidenceCount = learnerAttempts.filter(
    (a) =>
      a.preConfidence &&
      a.preConfidence !== 'skip' &&
      a.postConfidence &&
      a.postConfidence !== 'skip'
  ).length;

  const missMap = new Map<string, number>();
  for (const att of completed) {
    const ev = evaluateAttempt(att, SCENARIOS[att.scenarioId]);
    for (const missing of ev.missingEvidence) {
      const label = formatActionLabel(missing);
      missMap.set(label, (missMap.get(label) ?? 0) + 1);
    }
  }

  const missedStepCounts = Array.from(missMap.entries())
    .map(([stepLabel, count]) => ({ stepLabel, count }))
    .sort((a, b) => b.count - a.count);

  const scenarioOrder = [
    'internship-a',
    'internship-b',
    'assignment-a',
    'assignment-b',
    'payment-a',
    'payment-b',
  ] as const;

  const scenarioBreakdown = scenarioOrder.map((id) => {
    const sAtts = learnerAttempts.filter((a) => a.scenarioId === id);
    const sDone = sAtts.filter((a) => a.status === 'completed');
    const sMastery = sDone.filter(
      (a) => evaluateAttempt(a, SCENARIOS[id]).earnedIndependentMastery
    ).length;
    return {
      scenarioId: id,
      title: SCENARIOS[id].title,
      started: sAtts.length,
      completed: sDone.length,
      independentMastery: sMastery,
    };
  });

  return {
    totalStarted,
    totalCompleted,
    assistedStarted,
    freshIndependentStarted,
    freshIndependentUnaidedCompleted,
    pairedConfidenceCount,
    missedStepCounts,
    scenarioBreakdown,
  };
}
