import React from 'react';
import type { ConfidenceLevel } from '../engine/types';

interface ConfidencePromptModalProps {
  timing: 'pre' | 'post';
  scenarioTitle: string;
  currentValue?: ConfidenceLevel;
  onSelect: (level: ConfidenceLevel) => void;
}

const OPTIONS: { value: ConfidenceLevel; label: string; hint: string }[] = [
  { value: 'not_sure', label: 'Not sure yet', hint: 'I want to see how this works first' },
  { value: 'somewhat_sure', label: 'Somewhat sure', hint: 'I have an idea, let me check carefully' },
  { value: 'very_sure', label: 'Very sure', hint: 'I feel ready to verify this myself' },
  { value: 'skip', label: 'Skip', hint: 'Go straight ahead without rating' },
];

export const ConfidencePromptModal: React.FC<ConfidencePromptModalProps> = ({
  timing,
  scenarioTitle,
  currentValue,
  onSelect,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 bg-[#0D1B3E]/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confidence-dialog-title"
    >
      <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-[#DCE4F2] p-6 shadow-xl">
        <p className="text-xs font-semibold text-[#00687C]">
          Optional Confidence Check · {timing === 'pre' ? 'Before starting' : 'After completing'}
        </p>
        <h2
          id="confidence-dialog-title"
          className="font-display text-xl font-bold text-[#0D1B3E] mt-1"
        >
          {timing === 'pre'
            ? `How sure do you feel about "${scenarioTitle}"?`
            : 'How sure do you feel about spotting this online now?'}
        </h2>
        <p className="text-sm text-[#42527A] mt-2">
          Your answer helps tailor reflection feedback only. You can skip or change it anytime — it never changes your skills or balance.
        </p>

        <div className="mt-4 space-y-2.5">
          {OPTIONS.map((opt) => {
            const active = currentValue === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onSelect(opt.value)}
                className={`w-full min-h-[48px] text-left px-4 py-3 rounded-xl border transition-colors cursor-pointer ${
                  active
                    ? 'border-[#1652F0] bg-[#1652F0]/5 text-[#0D1B3E]'
                    : 'border-[#DCE4F2] bg-white hover:border-[#1652F0]/60 text-[#0D1B3E]'
                }`}
              >
                <div className="font-semibold text-sm">{opt.label}</div>
                <div className="text-xs text-[#42527A] mt-0.5">{opt.hint}</div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
