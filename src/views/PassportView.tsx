import React from 'react';
import { Award, Download, Printer } from 'lucide-react';
import { BRAND_CONFIG } from '../config/brand';
import { buildPassportSummary } from '../engine/awards';
import type { AttemptRecord, ProfileRecord, ScenarioId } from '../engine/types';
import { BrandMark } from '../components/BrandMark';

interface PassportViewProps {
  activeProfile: ProfileRecord;
  attempts: AttemptRecord[];
  onStartScenario: (scenarioId: ScenarioId, forceNew?: boolean) => void;
  onOpenResults: (attemptId: string) => void;
}

export const PassportView: React.FC<PassportViewProps> = ({
  activeProfile,
  attempts,
  onStartScenario,
  onOpenResults,
}) => {
  const passport = buildPassportSummary(attempts);
  const independentCount = passport.earnedSkills.filter(
    (s) => s.masteryType === 'Independent Mastery'
  ).length;
  const pct = Math.round((passport.earnedSkills.length / 6) * 100);

  const handleExportJson = () => {
    const payload = {
      product: BRAND_CONFIG.productName,
      endorsement: BRAND_CONFIG.endorsement,
      profileNickname: activeProfile.nickname,
      exportedAt: new Date().toISOString(),
      completedCount: passport.earnedSkills.length,
      independentMasteryCount: independentCount,
      skills: passport.earnedSkills,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tryfirst-passport-${activeProfile.nickname.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 lg:px-8 pt-6 lg:pt-10 space-y-6">
      <div className="bg-white rounded-3xl border border-[#DCE4F2] p-6 lg:p-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <BrandMark iconOnly sizePx={40} />
            <div>
              <p className="text-xs font-semibold text-[#00687C]">
                {BRAND_CONFIG.productName} {BRAND_CONFIG.endorsement}
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0D1B3E] mt-1">
                Practice Passport · {activeProfile.nickname}
              </h1>
              <p className="text-sm text-[#42527A] mt-1">
                Records verified practice skills from this device only. Independent mastery requires an unseen case completed without hints, replay, or tutor assistance.
              </p>
            </div>
          </div>

          <div className="no-print flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-[#DCE4F2] bg-[#F6F8FC] hover:border-[#1652F0] text-xs font-semibold text-[#0D1B3E] cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#00687C]" aria-hidden="true" />
              Export JSON
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-[#DCE4F2] bg-white hover:border-[#1652F0] text-sm font-semibold text-[#0D1B3E] cursor-pointer"
            >
              <Printer className="w-4 h-4 text-[#1652F0]" aria-hidden="true" />
              Print Passport
            </button>
          </div>
        </div>

        {/* Readiness Progress Strip */}
        <div className="rounded-2xl bg-[#F6F8FC] border border-[#DCE4F2] p-4 space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-[#0D1B3E]">
              Six-Case Progress: {passport.earnedSkills.length} of 6 completed ({pct}%)
            </span>
            <span className="font-semibold text-[#1652F0]">
              {independentCount} Independent Mastery earned
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-[#DCE4F2] overflow-hidden">
            <div
              className="h-full bg-[#1652F0] transition-all"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Earned Skills */}
      <section aria-labelledby="passport-skills-title" className="space-y-4">
        <h2 id="passport-skills-title" className="font-display text-xl font-bold text-[#0D1B3E]">
          Verified Skills ({passport.earnedSkills.length})
        </h2>

        {passport.earnedSkills.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#DCE4F2] p-6 space-y-3">
            <p className="text-sm text-[#42527A]">
              No completed missions recorded for {activeProfile.nickname} yet. Complete a practice mission and inspect its receipt to add evidence here.
            </p>
            <button
              type="button"
              onClick={() => onStartScenario('internship-a', false)}
              className="no-print min-h-[44px] px-4 py-2 rounded-xl bg-[#1652F0] text-white text-sm font-semibold cursor-pointer"
            >
              Start Flagship Internship
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {passport.earnedSkills.map((item) => (
              <article
                key={item.scenarioId}
                className="print-break-avoid bg-white rounded-2xl border border-[#DCE4F2] p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-[#1652F0]">{item.masteryType}</p>
                    <h3 className="font-display text-lg font-bold text-[#0D1B3E] mt-0.5">
                      {item.skillLabel}
                    </h3>
                    <p className="text-xs text-[#42527A]">{item.title}</p>
                  </div>
                  <Award className="w-5 h-5 text-[#00A8C6] shrink-0" aria-hidden="true" />
                </div>

                <div className="text-xs space-y-1 pt-2 border-t border-[#DCE4F2]">
                  <p className="font-semibold text-[#0D1B3E]">Observed evidence:</p>
                  <ul className="list-disc list-inside text-[#42527A] space-y-0.5">
                    {item.evidenceObserved.map((ev) => (
                      <li key={ev}>{ev}</li>
                    ))}
                  </ul>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#DCE4F2] text-xs">
                  <span className="text-[#42527A]">
                    Support used: <strong className="text-[#0D1B3E]">{item.supportUsed}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenResults(item.attemptId)}
                    className="no-print font-semibold text-[#1652F0] hover:underline cursor-pointer"
                  >
                    Inspect Replay
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* One Next Action */}
      <section className="no-print bg-white rounded-2xl border border-[#DCE4F2] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#00687C]">Recommended Next Step</p>
          <p className="text-sm font-semibold text-[#0D1B3E] mt-0.5">
            {passport.nextRecommendedReason}
          </p>
        </div>
        {passport.nextRecommendedScenarioId && (
          <button
            type="button"
            onClick={() =>
              onStartScenario(passport.nextRecommendedScenarioId as ScenarioId, false)
            }
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1652F0] hover:bg-[#0F3EC2] text-white text-sm font-bold shrink-0 cursor-pointer"
          >
            Start Next Mission
          </button>
        )}
      </section>
    </div>
  );
};
