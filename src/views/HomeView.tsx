import React, { useState } from 'react';
import { ArrowRight, Languages, PlayCircle, RotateCcw, ShieldAlert, ShieldCheck } from 'lucide-react';
import { BRAND_CONFIG } from '../config/brand';
import { evaluateAttempt } from '../engine/awards';
import { SCENARIO_LIST, SCENARIOS } from '../engine/scenarios';
import type { AttemptRecord, PackManifest, ProfileRecord, ScenarioId } from '../engine/types';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { formatBytes } from '../offline/packManager';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { BrandMark } from '../components/BrandMark';

interface HomeViewProps {
  activeProfile: ProfileRecord;
  attempts: AttemptRecord[];
  packStatus: PackManifest;
  onStartWithOptionalName: (studentName?: string) => Promise<void>;
  onStartScenario: (scenarioId: ScenarioId, forceNew?: boolean) => void;
  onResumeAttempt: (attempt: AttemptRecord) => void;
  onOpenResults: (attemptId: string) => void;
  onNavigate: (path: string) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  activeProfile,
  attempts,
  packStatus,
  onStartWithOptionalName,
  onStartScenario,
  onResumeAttempt,
  onOpenResults,
  onNavigate,
}) => {
  const isOnline = useOnlineStatus();
  const [studentName, setStudentName] = useState('');
  const [starting, setStarting] = useState(false);
  const [familyFilter, setFamilyFilter] = useState<'all' | 'internship' | 'assignment' | 'payment'>('all');

  const activeAttempt = attempts.find(
    (a) => a.status === 'in_progress' || a.status === 'paused' || a.status === 'wrong_choice'
  );

  const familyLabel: Record<string, string> = {
    internship: 'Internship',
    assignment: 'Class Portal',
    payment: 'Mobile Money',
  };

  const visibleScenarios =
    familyFilter === 'all'
      ? SCENARIO_LIST
      : SCENARIO_LIST.filter((s) => s.family === familyFilter);

  const handleOnboardingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (starting) return;
    setStarting(true);
    try {
      await onStartWithOptionalName(studentName);
    } finally {
      setStarting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-8 pt-6 lg:pt-10 space-y-8">
      {/* Welcome Onboarding + Hero Section */}
      <section className="bg-white rounded-3xl border border-[#DCE4F2] p-6 lg:p-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-4">
            <p className="text-xs font-semibold text-[#00687C]">
              {BRAND_CONFIG.endorsement} · Kampala Digital Confidence Lab
            </p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-extrabold tracking-tight text-[#0D1B3E] leading-[1.12] [text-wrap:balance]">
              {BRAND_CONFIG.promise}
            </h1>
            <p className="text-base text-[#42527A] max-w-2xl leading-relaxed">
              {activeProfile.isGuest
                ? 'Welcome to TryFirst.'
                : `Welcome back, ${activeProfile.nickname}.`}{' '}
              Practise high-stakes Ugandan student digital decisions—forwarded internships, class portal uploads, and mobile money checks—in a safe 3-minute simulator.
            </p>

            {/* Quick Learner Onboarding Form: 1-tap guest entry OR personalized local nickname */}
            <form
              onSubmit={handleOnboardingSubmit}
              className="pt-2 rounded-2xl bg-[#F6F8FC] border border-[#DCE4F2] p-4 space-y-3"
            >
              <div>
                <label
                  htmlFor="onboarding-student-name"
                  className="block text-xs font-bold text-[#0D1B3E]"
                >
                  Your first name or nickname (optional — leave blank to enter as Guest)
                </label>
                <div className="mt-2 flex flex-col sm:flex-row gap-2.5">
                  <input
                    id="onboarding-student-name"
                    type="text"
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    maxLength={32}
                    placeholder={
                      activeProfile.isGuest
                        ? 'e.g. Amina (optional)'
                        : `Active: ${activeProfile.nickname} (or enter new)`
                    }
                    className="flex-1 min-h-[48px] px-4 py-2 rounded-xl border border-[#DCE4F2] bg-white text-sm text-[#0D1B3E]"
                  />
                  <button
                    type="submit"
                    disabled={starting}
                    className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-xl bg-[#1652F0] hover:bg-[#0F3EC2] text-white text-sm font-bold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
                  >
                    {studentName.trim() ? 'Save Name & Start Practice' : 'Start Internship Practice'}
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </form>

            <div className="pt-1 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('/demo')}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-[#DCE4F2] bg-white hover:border-[#1652F0] text-[#0D1B3E] text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                <PlayCircle className="w-4 h-4 text-[#E61E78]" aria-hidden="true" />
                Open 90s Demo
              </button>

              <button
                type="button"
                onClick={() => onNavigate('/translate')}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-[#DCE4F2] bg-white hover:border-[#1652F0] text-[#0D1B3E] text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                <Languages className="w-4 h-4 text-[#00A8C6]" aria-hidden="true" />
                Live Voice Translator
              </button>

              <button
                type="button"
                onClick={() => onNavigate('/extension')}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-[#DCE4F2] bg-white hover:border-[#1652F0] text-[#0D1B3E] text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                <ShieldAlert className="w-4 h-4 text-[#1652F0]" aria-hidden="true" />
                Browser Plug-in
              </button>

              <PWAInstallButton />
            </div>
          </div>

          <div className="lg:col-span-5 bg-[#F6F8FC] rounded-2xl border border-[#DCE4F2] p-5 space-y-4">
            <div className="flex items-start gap-3">
              <BrandMark iconOnly sizePx={32} />
              <div>
                <h2 className="font-display text-sm font-bold text-[#0D1B3E] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#1652F0] shrink-0" aria-hidden="true" />
                  Safe Practice Promise
                </h2>
                <p className="text-xs text-[#42527A] mt-1 leading-relaxed">
                  All people, employers, files, and UGX balances are fictional. No real passwords, sign-in, or mobile money PINs are ever requested.
                </p>
              </div>
            </div>

            <div className="border-t border-[#DCE4F2] pt-3 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#42527A]">Active learner</span>
                <button
                  type="button"
                  onClick={() => onNavigate('/packs')}
                  className="font-semibold text-[#1652F0] hover:underline cursor-pointer"
                >
                  {activeProfile.nickname} · Switch
                </button>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#42527A]">Offline pack</span>
                <button
                  type="button"
                  onClick={() => onNavigate('/packs')}
                  className="font-semibold text-[#0D1B3E] hover:text-[#1652F0] hover:underline cursor-pointer"
                >
                  {packStatus.status === 'verified'
                    ? `Verified v${packStatus.version} (${formatBytes(packStatus.totalBytes)})`
                    : 'Not downloaded · Download'}
                </button>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#42527A]">Browser plug-in</span>
                <button
                  type="button"
                  onClick={() => onNavigate('/extension')}
                  className="font-semibold text-[#00687C] hover:underline cursor-pointer"
                >
                  Link Guard · Test &amp; Install
                </button>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#42527A]">Connection</span>
                <span className="font-semibold text-[#00687C]">
                  {isOnline ? 'Online' : 'Offline ready'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#42527A]">Tutor tools</span>
                <button
                  type="button"
                  onClick={() => onNavigate('/facilitator')}
                  className="font-semibold text-[#1652F0] hover:underline cursor-pointer"
                >
                  Facilitator Console
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Active Attempt Resume Strip */}
      {activeAttempt && (
        <section
          aria-label="Resume active practice"
          className="bg-white rounded-2xl border border-[#1652F0]/40 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div>
            <p className="text-xs font-semibold text-[#1652F0]">
              Active practice · {activeProfile.nickname}
            </p>
            <h2 className="font-display text-lg font-bold text-[#0D1B3E] mt-0.5">
              {SCENARIOS[activeAttempt.scenarioId].title}
            </h2>
            <p className="text-xs text-[#42527A] mt-0.5">
              Status: {activeAttempt.status.replace('_', ' ')} · Branch {activeAttempt.branchOrder.length}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onResumeAttempt(activeAttempt)}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-[#1652F0] hover:bg-[#0F3EC2] text-white text-sm font-semibold cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              Resume Mission
            </button>
            <button
              type="button"
              onClick={() => onOpenResults(activeAttempt.id)}
              className="inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-xl border border-[#DCE4F2] text-sm font-semibold text-[#0D1B3E] hover:border-[#1652F0] cursor-pointer whitespace-nowrap"
            >
              View Replay
            </button>
          </div>
        </section>
      )}

      {/* Six Playable Missions */}
      <section aria-labelledby="missions-heading" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h2 id="missions-heading" className="font-display text-2xl font-bold text-[#0D1B3E]">
              Six Practice Missions
            </h2>
            <p className="text-sm text-[#42527A] mt-0.5">
              Start with a guided case, then test your decision independently on a fresh scenario.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ['all', 'All (6)'],
                ['internship', 'Internship'],
                ['assignment', 'Class Portal'],
                ['payment', 'Mobile Money'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFamilyFilter(key)}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
                  familyFilter === key
                    ? 'bg-[#1652F0] text-white border-[#1652F0]'
                    : 'bg-white text-[#42527A] border-[#DCE4F2] hover:border-[#1652F0]'
                }`}
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => onNavigate('/passport')}
              className="ml-1 text-sm font-semibold text-[#1652F0] hover:underline cursor-pointer"
            >
              Open Practice Passport
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {visibleScenarios.map((scenario) => {
            const scenarioAttempts = attempts.filter((a) => a.scenarioId === scenario.id);
            const latest = scenarioAttempts[0];
            const completed = scenarioAttempts.find((a) => a.status === 'completed');
            const active = scenarioAttempts.find(
              (a) => a.status === 'in_progress' || a.status === 'paused' || a.status === 'wrong_choice'
            );

            let statusText =
              scenario.variant === 'independent' ? 'Fresh unseen challenge' : 'Ready to practise';
            if (active) {
              statusText =
                active.status === 'wrong_choice'
                  ? 'Consequence reached · Replay ready'
                  : 'In progress · Resumable';
            } else if (completed) {
              const ev = evaluateAttempt(completed, scenario);
              statusText = ev.earnedIndependentMastery
                ? 'Independent mastery earned'
                : 'Completed · Open for continued practice';
            } else if (scenarioAttempts.length > 0 && scenario.variant === 'independent') {
              statusText = 'Previously opened · Continued practice';
            }

            return (
              <article
                key={scenario.id}
                className="bg-white rounded-2xl border border-[#DCE4F2] p-5 flex flex-col justify-between gap-5"
              >
                <div className="space-y-2.5">
                  <div className="text-xs font-semibold text-[#42527A] flex flex-wrap items-center gap-1.5">
                    <span className="text-[#1652F0]">{familyLabel[scenario.family]}</span>
                    <span aria-hidden="true">·</span>
                    <span>{scenario.variant === 'guided' ? 'Guided' : 'Independent'}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{scenario.estimatedMinutes} min</span>
                  </div>

                  <h3 className="font-display text-lg font-bold text-[#0D1B3E] leading-snug">
                    {scenario.title}
                  </h3>

                  <p className="text-sm text-[#42527A] leading-relaxed">{scenario.subtitle}</p>
                </div>

                <div className="space-y-3 pt-2 border-t border-[#DCE4F2]/70">
                  <p className="text-xs font-medium text-[#00687C]">{statusText}</p>

                  <div className="flex items-center gap-2">
                    {active ? (
                      <button
                        type="button"
                        onClick={() => onResumeAttempt(active)}
                        className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-[#1652F0] hover:bg-[#0F3EC2] text-white text-sm font-semibold cursor-pointer"
                      >
                        Resume
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onStartScenario(scenario.id, !!completed)}
                        className={`flex-1 min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer transition-colors ${
                          scenario.id === 'internship-a'
                            ? 'bg-[#1652F0] hover:bg-[#0F3EC2] text-white'
                            : 'bg-[#F6F8FC] hover:bg-[#E9EFFB] text-[#0D1B3E] border border-[#DCE4F2]'
                        }`}
                      >
                        {completed ? 'Practise Again' : 'Start Mission'}
                      </button>
                    )}

                    {latest && (
                      <button
                        type="button"
                        onClick={() => onOpenResults(latest.id)}
                        className="min-h-[44px] px-3 py-2 rounded-xl border border-[#DCE4F2] text-xs font-semibold text-[#42527A] hover:text-[#0D1B3E] hover:border-[#1652F0] cursor-pointer"
                      >
                        History
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
};
