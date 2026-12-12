import React, { useState } from 'react';
import { HelpCircle, Sparkles, X } from 'lucide-react';
import type { HintSet, ScenarioId } from '../engine/types';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

interface CoachDrawerProps {
  scenarioId: ScenarioId;
  stepId: string;
  hints: HintSet;
  isOpen: boolean;
  onClose: () => void;
  onHintRevealed: () => void;
}

export const CoachDrawer: React.FC<CoachDrawerProps> = ({
  scenarioId,
  stepId,
  hints,
  isOpen,
  onClose,
  onHintRevealed,
}) => {
  const isOnline = useOnlineStatus();
  const [revealedLevel, setRevealedLevel] = useState<0 | 1 | 2 | 3>(0);
  const [rephrasedText, setRephrasedText] = useState<string | null>(null);
  const [rephrasing, setRephrasing] = useState(false);

  if (!isOpen) return null;

  const revealNext = () => {
    const next = Math.min(3, revealedLevel + 1) as 1 | 2 | 3;
    setRevealedLevel(next);
    setRephrasedText(null);
    onHintRevealed();
  };

  const handleRephrase = async () => {
    const activeHint =
      revealedLevel === 1
        ? hints.guidingQuestion
        : revealedLevel === 2
          ? hints.evidencePointer
          : hints.explanation;
    if (!activeHint || !isOnline) return;
    setRephrasing(true);
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2500);
      const res = await fetch('/api/coach/rephrase', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scenarioId, stepId, approvedHint: activeHint }),
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (res.ok) {
        const data = (await res.json()) as { text?: string };
        if (data.text) setRephrasedText(data.text);
      }
    } catch {
      // Fall back silently to authored copy
      setRephrasedText(activeHint);
    } finally {
      setRephrasing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0D1B3E]/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="coach-drawer-title"
    >
      <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-[#DCE4F2] p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#00687C]">Offline Practice Coach</p>
            <h2 id="coach-drawer-title" className="font-display text-lg font-bold text-[#0D1B3E] mt-0.5">
              Need a gentle nudge?
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close coach hints"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#42527A] hover:bg-[#F6F8FC] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs text-[#42527A] mt-2">
          Revealing a hint helps you learn this step and records that coaching support was used (so independent unaided credit stays accurate).
        </p>

        <div className="mt-4 space-y-3">
          {revealedLevel >= 1 && (
            <div className="p-3.5 rounded-xl bg-[#F6F8FC] border border-[#DCE4F2]">
              <p className="text-xs font-semibold text-[#1652F0]">1. Guiding question</p>
              <p className="text-sm text-[#0D1B3E] mt-1">{hints.guidingQuestion}</p>
            </div>
          )}

          {revealedLevel >= 2 && (
            <div className="p-3.5 rounded-xl bg-[#E6F9FC] border border-[#B5EEF7]">
              <p className="text-xs font-semibold text-[#00687C]">2. Where to look</p>
              <p className="text-sm text-[#0D1B3E] mt-1">{hints.evidencePointer}</p>
            </div>
          )}

          {revealedLevel >= 3 && (
            <div className="p-3.5 rounded-xl bg-[#FDECF4] border border-[#F7C6DD]">
              <p className="text-xs font-semibold text-[#9E0B4E]">3. Why this matters</p>
              <p className="text-sm text-[#0D1B3E] mt-1">{hints.explanation}</p>
            </div>
          )}

          {rephrasedText && (
            <div className="p-3.5 rounded-xl bg-white border border-[#1652F0]/40">
              <p className="text-xs font-semibold text-[#1652F0]">Simpler wording</p>
              <p className="text-sm text-[#0D1B3E] mt-1">{rephrasedText}</p>
            </div>
          )}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          {revealedLevel < 3 ? (
            <button
              type="button"
              onClick={revealNext}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-[#1652F0] hover:bg-[#0F3EC2] text-white text-sm font-semibold cursor-pointer"
            >
              <HelpCircle className="w-4 h-4" aria-hidden="true" />
              {revealedLevel === 0
                ? 'Show Hint 1 (Question)'
                : revealedLevel === 1
                  ? 'Show Hint 2 (Where to look)'
                  : 'Show Hint 3 (Explanation)'}
            </button>
          ) : (
            <span className="text-xs font-semibold text-[#42527A]">All 3 hints shown</span>
          )}

          {revealedLevel > 0 && isOnline && (
            <button
              type="button"
              onClick={handleRephrase}
              disabled={rephrasing}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl border border-[#DCE4F2] text-xs font-semibold text-[#0D1B3E] hover:border-[#1652F0] cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#1652F0]" aria-hidden="true" />
              {rephrasing ? 'Rephrasing...' : 'Rephrase hint'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
