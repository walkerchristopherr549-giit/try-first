import React, { useState } from 'react';
import { CheckSquare, PlayCircle, RotateCcw, ShieldCheck, Square } from 'lucide-react';
import { SCENARIOS } from '../engine/scenarios';
import type { AttemptRecord, ScenarioId } from '../engine/types';

interface DemoViewProps {
  demoAttempts: AttemptRecord[];
  onStartDemoScenario: (scenarioId: ScenarioId) => void;
  onResetDemo: () => Promise<void>;
  onOpenResults: (attemptId: string) => void;
}

const DEMO_CUES = [
  {
    id: 'cue_1',
    timing: '0:00 – 0:30',
    step: 'Open Lakeside Design Studio in Demo & trigger the UGX 10,000 SIM prompt consequence.',
  },
  {
    id: 'cue_2',
    timing: '0:30 – 1:10',
    step: 'Show the real-world scam aftermath timeline, then tap Rewind to restore UGX 25,000.',
  },
  {
    id: 'cue_3',
    timing: '1:10 – 1:50',
    step: 'Inspect the Careers Directory, compare URL/fee, preview Sample CV, and submit free.',
  },
  {
    id: 'cue_4',
    timing: '1:50 – 2:30',
    step: 'Show Independent Mastery in Practice Passport & Demo isolation in Facilitator Console.',
  },
  {
    id: 'cue_5',
    timing: '2:30 – 3:00',
    step: 'Highlight Offline Pack verification and 78-language Live Voice Translation.',
  },
];

export const DemoView: React.FC<DemoViewProps> = ({
  demoAttempts,
  onStartDemoScenario,
  onResetDemo,
  onOpenResults,
}) => {
  const [resetBanner, setResetBanner] = useState<string | null>(null);
  const [doneCues, setDoneCues] = useState<string[]>([]);

  const handleReset = async () => {
    await onResetDemo();
    setDoneCues([]);
    setResetBanner('Demo workspace reset to clean seed state. Learner profiles and totals were untouched.');
  };

  const toggleCue = (id: string) => {
    setDoneCues((prev) => (prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]));
  };

  const latestFlagship = demoAttempts.find((a) => a.scenarioId === 'internship-a');

  return (
    <div className="max-w-5xl mx-auto px-4 lg:px-8 pt-6 lg:pt-10 space-y-6">
      <section className="bg-white rounded-3xl border border-[#DCE4F2] p-6 lg:p-8 space-y-4">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#E61E78]">
          <ShieldCheck className="w-4 h-4" aria-hidden="true" />
          <span>Isolated Demo Namespace (ns_demo) · Never touches learner data</span>
        </div>

        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0D1B3E]">
          90-Second Pitch &amp; Live Demo Stage
        </h1>

        <p className="text-sm text-[#42527A] max-w-2xl leading-relaxed">
          Use this isolated stage for live Garage48 presentations. Previewing an independent challenge here never consumes a learner’s fresh eligibility, and Reset clears demo history only.
        </p>

        {resetBanner && (
          <div
            role="status"
            className="rounded-xl bg-[#ECFDF5] border border-[#065F46]/30 p-3.5 text-xs font-semibold text-[#065F46]"
          >
            {resetBanner}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={() => onStartDemoScenario('internship-a')}
            className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl bg-[#1652F0] hover:bg-[#0F3EC2] text-white text-sm font-bold cursor-pointer"
          >
            <PlayCircle className="w-4 h-4" aria-hidden="true" />
            Launch Guided Flagship (Demo)
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-2.5 rounded-xl border border-[#E61E78]/40 bg-[#FDECF4] hover:bg-[#FAD6E7] text-[#9E0B4E] text-sm font-bold cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            Reset Demo Seed
          </button>

          {latestFlagship && (
            <button
              type="button"
              onClick={() => onOpenResults(latestFlagship.id)}
              className="min-h-[48px] px-4 py-2.5 rounded-xl border border-[#DCE4F2] text-sm font-semibold text-[#0D1B3E] hover:border-[#1652F0] cursor-pointer"
            >
              Open Last Demo Replay
            </button>
          )}
        </div>
      </section>

      {/* Interactive 3-Minute Presenter Checklist */}
      <section className="bg-white rounded-3xl border border-[#DCE4F2] p-6 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-lg font-bold text-[#0D1B3E]">
            Three-Minute Live Demo Presenter Cues
          </h2>
          <span className="font-mono-tabular text-xs font-semibold text-[#00687C]">
            {doneCues.length} / {DEMO_CUES.length} checked
          </span>
        </div>

        <div className="space-y-2">
          {DEMO_CUES.map((cue) => {
            const checked = doneCues.includes(cue.id);
            return (
              <button
                key={cue.id}
                type="button"
                onClick={() => toggleCue(cue.id)}
                className={`w-full text-left rounded-xl border p-3.5 flex items-start gap-3 text-xs cursor-pointer transition-colors ${
                  checked
                    ? 'border-[#065F46]/40 bg-[#ECFDF5]'
                    : 'border-[#DCE4F2] bg-[#F6F8FC] hover:border-[#1652F0]'
                }`}
              >
                {checked ? (
                  <CheckSquare className="w-4 h-4 text-[#065F46] shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <Square className="w-4 h-4 text-[#42527A] shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <div>
                  <span className="font-mono-tabular font-bold text-[#1652F0] mr-2">
                    {cue.timing}
                  </span>
                  <span className="text-[#0D1B3E] font-medium">{cue.step}</span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="demo-preview-heading" className="space-y-3">
        <h2 id="demo-preview-heading" className="font-display text-lg font-bold text-[#0D1B3E]">
          Preview Fresh Independent Challenges (Safe — Does Not Consume Freshness)
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(['internship-b', 'assignment-b', 'payment-b'] as ScenarioId[]).map((id) => {
            const s = SCENARIOS[id];
            return (
              <div
                key={id}
                className="bg-white rounded-2xl border border-[#DCE4F2] p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <p className="text-xs font-semibold text-[#00687C]">Independent Preview</p>
                  <h3 className="font-display text-base font-bold text-[#0D1B3E] mt-1">
                    {s.title}
                  </h3>
                  <p className="text-xs text-[#42527A] mt-1.5 leading-relaxed">{s.subtitle}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onStartDemoScenario(id)}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-[#DCE4F2] bg-[#F6F8FC] hover:border-[#1652F0] text-xs font-bold text-[#0D1B3E] cursor-pointer"
                >
                  Preview in Demo
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
