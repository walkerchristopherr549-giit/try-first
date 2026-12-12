import React from 'react';
import { ArrowRight, CheckCircle2, RotateCcw, ShieldCheck } from 'lucide-react';
import { evaluateAttempt, formatActionLabel } from '../engine/awards';
import { SCENARIOS } from '../engine/scenarios';
import type {
  AttemptAction,
  AttemptRecord,
  ConfidenceLevel,
  ReceiptRecord,
  ScenarioId,
} from '../engine/types';

interface ResultsReplayViewProps {
  attempt: AttemptRecord;
  actions: AttemptAction[];
  receipts: ReceiptRecord[];
  onRewind: (targetActionId: string) => Promise<void>;
  onSetConfidence: (timing: 'pre' | 'post', level: ConfidenceLevel) => Promise<void>;
  onStartScenario: (scenarioId: ScenarioId, forceNew?: boolean) => void;
  onNavigate: (path: string) => void;
}

const CONFIDENCE_LABELS: Record<ConfidenceLevel, string> = {
  not_sure: 'Not sure yet',
  somewhat_sure: 'Somewhat sure',
  very_sure: 'Very sure',
  skip: 'Skipped',
};

export const ResultsReplayView: React.FC<ResultsReplayViewProps> = ({
  attempt,
  actions,
  receipts,
  onRewind,
  onSetConfidence,
  onStartScenario,
  onNavigate,
}) => {
  const scenario = SCENARIOS[attempt.scenarioId];
  const evaluation = evaluateAttempt(attempt, scenario);
  const activeBranch = attempt.branches[attempt.activeBranchId];

  const pairedIndependentMap: Partial<Record<ScenarioId, ScenarioId>> = {
    'internship-a': 'internship-b',
    'assignment-a': 'assignment-b',
    'payment-a': 'payment-b',
  };
  const nextIndependentId = pairedIndependentMap[scenario.id];

  const activeReceipts = receipts.filter((r) => r.branchId === attempt.activeBranchId);
  const historicalReceipts = receipts.filter((r) => r.branchId !== attempt.activeBranchId);

  return (
    <div className="max-w-5xl mx-auto px-4 lg:px-8 pt-6 lg:pt-10 space-y-6">
      {/* Feedback Summary Card */}
      <section className="bg-white rounded-3xl border border-[#DCE4F2] p-6 lg:p-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
          <span className="text-[#00687C]">
            {scenario.title} · {attempt.mode === 'demo' ? 'Demo run' : 'Learner record'}
          </span>
          <span className="font-mono-tabular text-[#42527A]">
            Active branch: {attempt.activeBranchId}
          </span>
        </div>

        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0D1B3E]">
          {evaluation.feedbackHeadline}
        </h1>

        <p className="text-base text-[#42527A] leading-relaxed">{evaluation.feedbackDetail}</p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs">
          <div className="rounded-xl bg-[#F6F8FC] border border-[#DCE4F2] p-3.5">
            <p className="text-[#42527A]">Outcome Category</p>
            <p className="font-bold text-[#0D1B3E] mt-1">
              {evaluation.earnedIndependentMastery
                ? 'Unaided Independent Mastery'
                : evaluation.recoveryMode === 'aided_recovery'
                  ? 'Aided Recovery'
                  : evaluation.recoveryMode === 'guided_verified'
                    ? 'Guided Verified'
                    : evaluation.recoveryMode === 'guess_only'
                      ? 'Route Completed (Unverified)'
                      : 'In Progress / Consequence'}
            </p>
          </div>
          <div className="rounded-xl bg-[#F6F8FC] border border-[#DCE4F2] p-3.5">
            <p className="text-[#42527A]">Support Used</p>
            <p className="font-bold text-[#0D1B3E] mt-1">
              {evaluation.supportUsedLabels.length > 0
                ? evaluation.supportUsedLabels.join(', ')
                : 'None (Unaided)'}
            </p>
          </div>
          <div className="rounded-xl bg-[#F6F8FC] border border-[#DCE4F2] p-3.5">
            <p className="text-[#42527A]">Practice Balance</p>
            <p className="font-mono-tabular font-bold text-[#0D1B3E] mt-1">
              UGX {activeBranch.balanceUgx.toLocaleString('en-US')}
            </p>
          </div>
        </div>

        {/* Next Action CTAs */}
        <div className="flex flex-wrap items-center gap-3 pt-2">
          {nextIndependentId && (
            <button
              type="button"
              onClick={() => onStartScenario(nextIndependentId, false)}
              className="inline-flex items-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl bg-[#1652F0] hover:bg-[#0F3EC2] text-white text-sm font-bold cursor-pointer"
            >
              Try Fresh Independent Case ({SCENARIOS[nextIndependentId].title})
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('/passport')}
            className="min-h-[48px] px-4 py-2.5 rounded-xl border border-[#DCE4F2] bg-white hover:border-[#1652F0] text-sm font-semibold text-[#0D1B3E] cursor-pointer"
          >
            View Practice Passport
          </button>
          <button
            type="button"
            onClick={() => onNavigate(attempt.mode === 'demo' ? '/demo' : '/')}
            className="min-h-[48px] px-4 py-2.5 rounded-xl text-sm font-semibold text-[#42527A] hover:text-[#0D1B3E] cursor-pointer"
          >
            {attempt.mode === 'demo' ? 'Back to Demo Controls' : 'Back Home'}
          </button>
        </div>
      </section>

      {/* Optional Post-Confidence Check */}
      <section className="bg-white rounded-2xl border border-[#DCE4F2] p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-[#00687C]">
              Confidence Reflection (Never affects awards or balance)
            </p>
            <h2 className="font-display text-base font-bold text-[#0D1B3E] mt-0.5">
              How sure do you feel about this decision now?
            </h2>
          </div>
          {attempt.preConfidence && (
            <span className="text-xs text-[#42527A]">
              Before task: {CONFIDENCE_LABELS[attempt.preConfidence]}
            </span>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              ['not_sure', 'Not sure yet'],
              ['somewhat_sure', 'Somewhat sure'],
              ['very_sure', 'Very sure'],
              ['skip', 'Skip'],
            ] as const
          ).map(([val, label]) => {
            const active = attempt.postConfidence === val;
            return (
              <button
                key={val}
                type="button"
                onClick={() => onSetConfidence('post', val)}
                className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                  active
                    ? 'border-[#1652F0] bg-[#1652F0] text-white'
                    : 'border-[#DCE4F2] bg-[#F6F8FC] text-[#0D1B3E] hover:border-[#1652F0]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Evidence Checklist + Receipts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white rounded-2xl border border-[#DCE4F2] p-5 space-y-3">
          <h2 className="font-display text-lg font-bold text-[#0D1B3E]">
            Observed Skill Evidence
          </h2>
          <ul className="space-y-2 text-sm">
            {scenario.evidenceRequirements.map((req) => {
              const met = evaluation.completedEvidence.includes(req);
              return (
                <li
                  key={req}
                  className="flex items-center justify-between gap-3 py-2 border-b border-[#DCE4F2]/60 last:border-b-0"
                >
                  <span className="text-[#0D1B3E]">{formatActionLabel(req)}</span>
                  <span
                    className={`text-xs font-semibold shrink-0 ${
                      met ? 'text-[#065F46]' : 'text-[#9E0B4E]'
                    }`}
                  >
                    {met ? 'Observed' : 'Not observed'}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="bg-white rounded-2xl border border-[#DCE4F2] p-5 space-y-4">
          <h2 className="font-display text-lg font-bold text-[#0D1B3E]">
            Active &amp; Historical Receipts
          </h2>
          {receipts.length === 0 ? (
            <p className="text-sm text-[#42527A]">
              No receipt issued yet on this attempt.
            </p>
          ) : (
            <div className="space-y-3">
              {activeReceipts.map((r) => (
                <div
                  key={r.operationKey}
                  className="rounded-xl bg-[#ECFDF5] border border-[#065F46]/30 p-4 space-y-1.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 font-bold text-[#065F46]">
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      {r.title}
                    </span>
                    <span className="font-mono-tabular whitespace-nowrap shrink-0">{r.referenceCode}</span>
                  </div>
                  {r.summaryLines.map((l) => (
                    <div key={l.label} className="flex justify-between gap-2 text-[#0D1B3E]">
                      <span>{l.label}</span>
                      <span className="font-semibold text-right">{l.value}</span>
                    </div>
                  ))}
                </div>
              ))}

              {historicalReceipts.map((r) => (
                <div
                  key={r.operationKey}
                  className="rounded-xl bg-[#F6F8FC] border border-[#DCE4F2] p-4 space-y-1.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 font-semibold text-[#42527A]">
                    <span>Historical ({r.branchId}) · {r.title}</span>
                    <span className="font-mono-tabular whitespace-nowrap shrink-0">{r.referenceCode}</span>
                  </div>
                  {r.summaryLines.map((l) => (
                    <div key={l.label} className="flex justify-between gap-2 text-[#42527A]">
                      <span>{l.label}</span>
                      <span>{l.value}</span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Decision Replay Append-Only History */}
      <section className="bg-white rounded-2xl border border-[#DCE4F2] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0D1B3E]">
              Decision Replay Timeline
            </h2>
            <p className="text-xs text-[#42527A]">
              Rewinding forks a new branch and restores your balance and files before that step while keeping history intact.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1652F0]">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            {attempt.branchOrder.length} branch{attempt.branchOrder.length === 1 ? '' : 'es'} recorded
          </span>
        </div>

        {actions.length === 0 ? (
          <p className="text-sm text-[#42527A]">No actions recorded yet.</p>
        ) : (
          <ol className="space-y-2.5">
            {actions.map((act) => {
              const isCurrentBranch = act.branchId === attempt.activeBranchId;
              return (
                <li
                  key={act.id}
                  className={`rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    isCurrentBranch
                      ? 'border-[#DCE4F2] bg-white'
                      : 'border-[#DCE4F2]/70 bg-[#F6F8FC]'
                  }`}
                >
                  <div className="space-y-0.5">
                    <div className="text-xs text-[#42527A] flex items-center gap-1.5">
                      <span className="font-mono-tabular font-semibold text-[#0D1B3E]">
                        #{act.sequence}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{act.branchId}</span>
                      {act.objectRef && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular">{act.objectRef}</span>
                        </>
                      )}
                    </div>
                    <p className="text-sm font-semibold text-[#0D1B3E]">
                      {formatActionLabel(act.actionType)}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onRewind(act.id)}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-1.5 rounded-xl border border-[#DCE4F2] bg-white hover:border-[#1652F0] text-xs font-semibold text-[#1652F0] shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    Rewind Before This
                  </button>
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </div>
  );
};
