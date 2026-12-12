import React from 'react';
import { Download, Play, Users } from 'lucide-react';
import type { FacilitatorTotals } from '../engine/awards';
import { SCENARIO_LIST } from '../engine/scenarios';
import type { ProfileRecord, ScenarioId } from '../engine/types';

interface FacilitatorViewProps {
  activeProfile: ProfileRecord;
  totals: FacilitatorTotals;
  onLaunchAssisted: (scenarioId: ScenarioId) => void;
}

export const FacilitatorView: React.FC<FacilitatorViewProps> = ({
  activeProfile,
  totals,
  onLaunchAssisted,
}) => {
  const independentPct =
    totals.freshIndependentStarted > 0
      ? Math.round((totals.freshIndependentUnaidedCompleted / totals.freshIndependentStarted) * 100)
      : null;

  const handleExportCsv = () => {
    const rows = [
      ['Scenario ID', 'Title', 'Started', 'Completed', 'Independent Mastery'],
      ...(totals.scenarioBreakdown ?? []).map((row) => [
        row.scenarioId,
        `"${row.title.replace(/"/g, '""')}"`,
        String(row.started),
        String(row.completed),
        String(row.independentMastery),
      ]),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'tryfirst-anonymous-device-totals.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 lg:px-8 pt-6 lg:pt-10 space-y-6">
      <div className="bg-white rounded-3xl border border-[#DCE4F2] p-6 lg:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#00687C]">
            <Users className="w-4 h-4" aria-hidden="true" />
            <span>G2T Facilitator Console · Device-Only Anonymous Totals</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0D1B3E]">
            Tutor Session &amp; Aggregate Totals
          </h1>
          <p className="text-sm text-[#42527A] max-w-2xl">
            Counts learner attempts on this device only (excluding Demo mode). Replayed branches are counted inside their single parent attempt. Active profile for assisted launch:{' '}
            <strong className="text-[#0D1B3E]">{activeProfile.nickname}</strong>.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-[#DCE4F2] bg-[#F6F8FC] hover:border-[#1652F0] text-xs font-bold text-[#0D1B3E] shrink-0 cursor-pointer"
        >
          <Download className="w-4 h-4 text-[#1652F0]" aria-hidden="true" />
          Export Anonymous CSV
        </button>
      </div>

      {/* Anonymous Device Totals */}
      <section aria-labelledby="totals-heading" className="space-y-3">
        <h2 id="totals-heading" className="font-display text-lg font-bold text-[#0D1B3E]">
          Device Aggregate Summary
        </h2>

        {totals.totalStarted === 0 ? (
          <div className="bg-white rounded-2xl border border-[#DCE4F2] p-6 text-sm text-[#42527A]">
            No learner attempts recorded on this device yet (0 started · 0 completed). Demo runs are kept separate and never inflate these totals.
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-2xl border border-[#DCE4F2] p-4">
                <p className="text-xs text-[#42527A]">Started / Completed</p>
                <p className="font-mono-tabular text-2xl font-extrabold text-[#0D1B3E] mt-1">
                  {totals.totalStarted} / {totals.totalCompleted}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-[#DCE4F2] p-4">
                <p className="text-xs text-[#42527A]">Assisted or Replayed</p>
                <p className="font-mono-tabular text-2xl font-extrabold text-[#0D1B3E] mt-1">
                  {totals.assistedStarted}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-[#DCE4F2] p-4">
                <p className="text-xs text-[#42527A]">Fresh Independent Unaided</p>
                <p className="font-mono-tabular text-2xl font-extrabold text-[#1652F0] mt-1">
                  {totals.freshIndependentUnaidedCompleted} / {totals.freshIndependentStarted}
                  {independentPct !== null ? ` (${independentPct}%)` : ''}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-[#DCE4F2] p-4">
                <p className="text-xs text-[#42527A]">Paired Confidence Logs</p>
                <p className="font-mono-tabular text-2xl font-extrabold text-[#0D1B3E] mt-1">
                  {totals.pairedConfidenceCount}
                </p>
              </div>
            </div>

            {totals.scenarioBreakdown && (
              <div className="bg-white rounded-2xl border border-[#DCE4F2] p-5 space-y-3">
                <h3 className="font-display text-sm font-bold text-[#0D1B3E]">
                  Scenario Breakdown (Anonymous Device Counts)
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#DCE4F2] text-[#42527A]">
                        <th className="py-2 pr-3 font-semibold">Scenario</th>
                        <th className="py-2 px-3 font-semibold">Started</th>
                        <th className="py-2 px-3 font-semibold">Completed</th>
                        <th className="py-2 pl-3 font-semibold">Independent Mastery</th>
                      </tr>
                    </thead>
                    <tbody>
                      {totals.scenarioBreakdown.map((row) => (
                        <tr key={row.scenarioId} className="border-b border-[#DCE4F2]/60 last:border-b-0">
                          <td className="py-2 pr-3 font-semibold text-[#0D1B3E]">{row.title}</td>
                          <td className="py-2 px-3 font-mono-tabular text-[#42527A]">{row.started}</td>
                          <td className="py-2 px-3 font-mono-tabular text-[#0D1B3E]">{row.completed}</td>
                          <td className="py-2 pl-3 font-mono-tabular font-bold text-[#1652F0]">
                            {row.independentMastery}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {totals.missedStepCounts.length > 0 && (
          <div className="bg-white rounded-2xl border border-[#DCE4F2] p-5 space-y-2.5">
            <h3 className="font-display text-sm font-bold text-[#0D1B3E]">
              Steps Missed Most Often (Completed Runs)
            </h3>
            <ul className="space-y-1.5 text-sm">
              {totals.missedStepCounts.map((item) => (
                <li key={item.stepLabel} className="flex justify-between gap-4 text-[#42527A]">
                  <span>{item.stepLabel}</span>
                  <span className="font-mono-tabular font-bold text-[#9E0B4E]">
                    {item.count}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Launch Assisted Attempt */}
      <section aria-labelledby="assisted-heading" className="space-y-3">
        <h2 id="assisted-heading" className="font-display text-lg font-bold text-[#0D1B3E]">
          Launch Tutor-Assisted Attempt
        </h2>
        <p className="text-xs text-[#42527A]">
          Assisted runs are marked as tutor-supported so they teach cleanly without granting unaided independent credit.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {SCENARIO_LIST.map((s) => (
            <div
              key={s.id}
              className="bg-white rounded-2xl border border-[#DCE4F2] p-4 flex flex-col justify-between gap-3"
            >
              <div>
                <p className="text-xs font-semibold text-[#42527A]">
                  {s.family} · {s.variant}
                </p>
                <h3 className="font-display text-base font-bold text-[#0D1B3E] mt-0.5">
                  {s.title}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => onLaunchAssisted(s.id)}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-[#F6F8FC] hover:bg-[#E9EFFB] border border-[#DCE4F2] text-xs font-bold text-[#0D1B3E] cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 text-[#1652F0]" aria-hidden="true" />
                Start Assisted ({activeProfile.nickname})
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
