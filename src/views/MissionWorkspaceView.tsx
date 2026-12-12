import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, CheckCircle2, HelpCircle, Info, Shield, AlertCircle } from 'lucide-react';
import { getImmediateActionFeedback, type ImmediateDecisionFeedback } from '../engine/feedback';
import { SCENARIOS } from '../engine/scenarios';
import type {
  ActionType,
  AttemptAction,
  AttemptRecord,
  ConfidenceLevel,
  ReceiptRecord,
} from '../engine/types';
import { CoachDrawer } from '../components/CoachDrawer';
import { AssignmentWorkspace } from '../components/workspace/AssignmentWorkspace';
import { InternshipWorkspace } from '../components/workspace/InternshipWorkspace';
import { PaymentWorkspace } from '../components/workspace/PaymentWorkspace';

interface MissionWorkspaceViewProps {
  attempt: AttemptRecord;
  actions: AttemptAction[];
  receipts: ReceiptRecord[];
  versionMismatch: boolean;
  onAction: (
    actionType: ActionType,
    objectRef?: string,
    operationKey?: string,
    payload?: Record<string, string | number | boolean>
  ) => Promise<void>;
  onRewind: (targetActionId: string) => Promise<void>;
  onSetConfidence: (timing: 'pre' | 'post', level: ConfidenceLevel) => Promise<void>;
  onHintRevealed: () => Promise<void>;
  onRestartClean: () => Promise<void>;
  onExit: () => void;
  onOpenResults: () => void;
  actionError: string | null;
}

export const MissionWorkspaceView: React.FC<MissionWorkspaceViewProps> = ({
  attempt,
  actions,
  receipts,
  versionMismatch,
  onAction,
  onRewind,
  onSetConfidence,
  onHintRevealed,
  onRestartClean,
  onExit,
  onOpenResults,
  actionError,
}) => {
  const scenario = SCENARIOS[attempt.scenarioId];
  const branch = attempt.branches[attempt.activeBranchId];
  const currentStep =
    scenario.steps.find((s) => s.id === branch.stepId) ?? scenario.steps[0];

  const [activeTab, setActiveTab] = useState<'source' | 'tool'>('source');
  const [coachOpen, setCoachOpen] = useState(false);
  const [immediateFeedback, setImmediateFeedback] = useState<ImmediateDecisionFeedback | null>(
    null
  );
  const tabScrollRef = useRef<{ source: number; tool: number }>({ source: 0, tool: 0 });

  const switchTab = (nextTab: 'source' | 'tool') => {
    if (nextTab === activeTab) return;
    tabScrollRef.current[activeTab] = window.scrollY;
    setActiveTab(nextTab);
    requestAnimationFrame(() => {
      window.scrollTo({ top: tabScrollRef.current[nextTab], behavior: 'auto' });
    });
  };

  // Clear stale immediate feedback when switching attempts
  useEffect(() => {
    setImmediateFeedback(null);
  }, [attempt.id, attempt.activeBranchId]);

  const handleTrackedAction = async (
    actionType: ActionType,
    objectRef?: string,
    operationKey?: string,
    payload?: Record<string, string | number | boolean>
  ) => {
    await onAction(actionType, objectRef, operationKey, payload);
    const fb = getImmediateActionFeedback({
      actionType,
      objectRef,
      scenario,
      attempt,
    });
    setImmediateFeedback(fb);
  };

  const tabLabels: Record<typeof scenario.family, { source: string; tool: string }> = {
    internship: { source: '1. Forwarded Offer', tool: '2. Directory & Portal' },
    assignment: { source: '1. Brief & Files', tool: '2. Class Portal' },
    payment: { source: '1. Task Brief', tool: '2. Practice Wallet' },
  };

  if (versionMismatch) {
    return (
      <div className="max-w-xl mx-auto px-4 pt-10">
        <div className="bg-white rounded-2xl border border-[#DCE4F2] p-6 space-y-4">
          <p className="text-xs font-semibold text-[#9E0B4E]">Scenario Version Updated</p>
          <h1 className="font-display text-xl font-bold text-[#0D1B3E]">
            Your saved attempt used an older version ({attempt.scenarioVersion})
          </h1>
          <p className="text-sm text-[#42527A]">
            Start a fresh attempt on v{scenario.version} so all checks and receipts match cleanly.
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={onRestartClean}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1652F0] text-white text-sm font-semibold cursor-pointer"
            >
              Start Fresh v{scenario.version}
            </button>
            <button
              type="button"
              onClick={onExit}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-[#DCE4F2] text-sm font-semibold text-[#0D1B3E] cursor-pointer"
            >
              Back Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-8 pt-3 lg:pt-6 space-y-4">
      {/* Compact Sticky Practice Simulation Bar */}
      <div className="sticky top-0 lg:top-16 z-20 bg-[#F6F8FC]/95 backdrop-blur-md py-2 border-b border-[#DCE4F2]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onExit}
              aria-label="Exit practice simulation"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[#DCE4F2] bg-white text-[#0D1B3E] hover:border-[#1652F0] shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#9E0B4E]">
                <Shield className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="whitespace-nowrap">Practice simulation</span>
                {attempt.mode === 'demo' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#1652F0]">Demo</span>
                  </>
                )}
                {attempt.mode === 'facilitator' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#00687C]">Tutor Assisted</span>
                  </>
                )}
              </div>
              <h1 className="font-display text-sm sm:text-base font-bold text-[#0D1B3E] truncate">
                {scenario.title}
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setCoachOpen(true)}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DCE4F2] bg-white hover:border-[#1652F0] text-xs font-semibold text-[#0D1B3E] shrink-0 cursor-pointer"
          >
            <HelpCircle className="w-4 h-4 text-[#1652F0]" aria-hidden="true" />
            <span>Hints</span>
          </button>
        </div>

        {/* Mobile source-switch tabs */}
        {attempt.status !== 'completed' &&
          attempt.status !== 'wrong_choice' &&
          branch.stepId !== 'submitted_official' &&
          branch.stepId !== 'submitted_assignment' &&
          branch.stepId !== 'payment_result' && (
            <div className="lg:hidden mt-2 grid grid-cols-2 gap-1 p-1 bg-[#E9EFFB] rounded-xl">
              <button
                type="button"
                onClick={() => switchTab('source')}
                className={`min-h-[40px] px-2 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  activeTab === 'source'
                    ? 'bg-white text-[#0D1B3E] shadow-xs'
                    : 'text-[#42527A]'
                }`}
              >
                {tabLabels[scenario.family].source}
              </button>
              <button
                type="button"
                onClick={() => switchTab('tool')}
                className={`min-h-[40px] px-2 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  activeTab === 'tool'
                    ? 'bg-white text-[#0D1B3E] shadow-xs'
                    : 'text-[#42527A]'
                }`}
              >
                {tabLabels[scenario.family].tool}
              </button>
            </div>
          )}
      </div>

      {/* Inline Optional Pre-Confidence Strip */}
      {!attempt.preConfidence && attempt.status === 'in_progress' && (
        <section
          aria-label="Optional confidence check"
          className="bg-white rounded-2xl border border-[#DCE4F2] p-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
        >
          <div>
            <p className="text-xs font-semibold text-[#00687C]">
              Optional before-task check (never affects awards)
            </p>
            <p className="text-sm font-semibold text-[#0D1B3E] mt-0.5">
              How sure do you feel about handling this task?
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['not_sure', 'Not sure yet'],
                ['somewhat_sure', 'Somewhat sure'],
                ['very_sure', 'Very sure'],
                ['skip', 'Skip'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => onSetConfidence('pre', val)}
                className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#DCE4F2] bg-[#F6F8FC] hover:border-[#1652F0] text-xs font-semibold text-[#0D1B3E] cursor-pointer"
              >
                {label}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Immediate Encouraging Decision Feedback Banner */}
      {immediateFeedback && !actionError && (
        <section
          role="status"
          aria-live="polite"
          className={`rounded-2xl border p-4 flex items-start gap-3 ${
            immediateFeedback.tone === 'optimal'
              ? 'bg-[#ECFDF5] border-[#065F46]/30 text-[#065F46]'
              : immediateFeedback.tone === 'caution'
                ? 'bg-[#FDECF4] border-[#E61E78]/35 text-[#9E0B4E]'
                : 'bg-[#E6F9FC] border-[#B5EEF7] text-[#00687C]'
          }`}
        >
          {immediateFeedback.tone === 'optimal' ? (
            <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          ) : immediateFeedback.tone === 'caution' ? (
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <Info className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <div className="text-sm">
            <p className="font-bold">{immediateFeedback.title}</p>
            <p className="text-[#0D1B3E] mt-0.5 leading-relaxed">{immediateFeedback.explanation}</p>
          </div>
        </section>
      )}

      {/* Active Family Simulator */}
      {scenario.family === 'internship' && (
        <InternshipWorkspace
          scenario={scenario}
          attempt={attempt}
          actions={actions}
          receipts={receipts}
          activeTab={activeTab}
          onAction={handleTrackedAction}
          onRewind={onRewind}
          onOpenResults={onOpenResults}
          actionError={actionError}
        />
      )}

      {scenario.family === 'assignment' && (
        <AssignmentWorkspace
          scenario={scenario}
          attempt={attempt}
          receipts={receipts}
          activeTab={activeTab}
          onAction={handleTrackedAction}
          onOpenResults={onOpenResults}
          actionError={actionError}
        />
      )}

      {scenario.family === 'payment' && (
        <PaymentWorkspace
          scenario={scenario}
          attempt={attempt}
          actions={actions}
          receipts={receipts}
          activeTab={activeTab}
          onAction={handleTrackedAction}
          onRewind={onRewind}
          onOpenResults={onOpenResults}
          actionError={actionError}
        />
      )}

      <CoachDrawer
        scenarioId={scenario.id}
        stepId={currentStep.id}
        hints={currentStep.hints}
        isOpen={coachOpen}
        onClose={() => setCoachOpen(false)}
        onHintRevealed={onHintRevealed}
      />
    </div>
  );
};
