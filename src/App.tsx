import { useCallback, useEffect, useState } from 'react';
import { AppShell, type AppRoute } from './components/AppShell';
import type { FacilitatorTotals } from './engine/awards';
import { SCENARIOS } from './engine/scenarios';
import type {
  ActionType,
  AttemptAction,
  AttemptRecord,
  ConfidenceLevel,
  PackManifest,
  ProfileRecord,
  ReceiptRecord,
  ScenarioId,
} from './engine/types';
import {
  CURRENT_PACK_VERSION,
  downloadAndVerifyPack,
  getInitialPackStatus,
  PACK_ASSET_URLS,
} from './offline/packManager';
import { IndexedDBStorageAdapter } from './storage/adapter';
import {
  DEMO_NAMESPACE,
  GUEST_PROFILE_ID,
  TryFirstRepository,
} from './storage/repository';
import { DemoView } from './views/DemoView';
import { ExtensionView } from './views/ExtensionView';
import { FacilitatorView } from './views/FacilitatorView';
import { HomeView } from './views/HomeView';
import { LiveTranslatorView } from './views/LiveTranslatorView';
import { MissionWorkspaceView } from './views/MissionWorkspaceView';
import { MobileVerifyView } from './views/MobileVerifyView';
import { PacksProfilesView } from './views/PacksProfilesView';
import { PassportView } from './views/PassportView';
import { ProtectedLinkView } from './views/ProtectedLinkView';
import { PublicCheckView } from './views/PublicCheckView';
import { ResultsReplayView } from './views/ResultsReplayView';
import { SchoolAdminView } from './views/SchoolAdminView';

function parseLocation(): AppRoute {
  const pathname = window.location.pathname || '/';
  const params = new URLSearchParams(window.location.search);

  if (pathname === '/' && params.get('autostart') === '1') {
    return { name: 'mission', caseId: 'internship-a', mode: 'learner' };
  }
  if (pathname.startsWith('/mission/')) {
    const caseId = decodeURIComponent(pathname.replace('/mission/', '').split('/')[0] ?? '');
    const modeParam = params.get('mode');
    const mode =
      modeParam === 'demo' || modeParam === 'facilitator' ? modeParam : 'learner';
    if (caseId in SCENARIOS) {
      return { name: 'mission', caseId, mode };
    }
  }
  if (pathname.startsWith('/results/')) {
    const attemptId = decodeURIComponent(pathname.replace('/results/', '').split('/')[0] ?? '');
    if (attemptId) return { name: 'results', attemptId };
  }
  if (pathname === '/passport') return { name: 'passport' };
  if (pathname === '/packs') return { name: 'packs' };
  if (pathname === '/facilitator') return { name: 'facilitator' };
  if (pathname === '/demo') return { name: 'demo' };
  if (pathname === '/translate') return { name: 'translate' };
  if (pathname === '/extension') return { name: 'extension' };
  if (pathname === '/check') {
    return { name: 'check', notice: params.get('notice') ?? undefined };
  }
  if (pathname === '/admin') return { name: 'admin' };
  if (pathname.startsWith('/v/')) {
    let linkId = '';
    try {
      linkId = decodeURIComponent(pathname.replace('/v/', '').split('/')[0] ?? '');
    } catch {
      linkId = '';
    }
    if (linkId) {
      return {
        name: 'protected-link',
        linkId,
        notice: params.get('notice') ?? undefined,
      };
    }
  }
  if (pathname === '/verify') {
    return {
      name: 'verify',
      url: params.get('url') ?? undefined,
      text: params.get('text') ?? undefined,
      title: params.get('title') ?? undefined,
      company: params.get('company') ?? undefined,
    };
  }
  return { name: 'home' };
}

export default function App() {
  const [repo, setRepo] = useState<TryFirstRepository | null>(null);
  const [route, setRoute] = useState<AppRoute>(() => parseLocation());
  const [profiles, setProfiles] = useState<ProfileRecord[]>([]);
  const [activeProfile, setActiveProfile] = useState<ProfileRecord>({
    id: GUEST_PROFILE_ID,
    nickname: 'Guest learner',
    isGuest: true,
    createdAt: 0,
  });
  const [learnerAttempts, setLearnerAttempts] = useState<AttemptRecord[]>([]);
  const [demoAttempts, setDemoAttempts] = useState<AttemptRecord[]>([]);
  const [facilitatorTotals, setFacilitatorTotals] = useState<FacilitatorTotals>({
    totalStarted: 0,
    totalCompleted: 0,
    assistedStarted: 0,
    freshIndependentStarted: 0,
    freshIndependentUnaidedCompleted: 0,
    pairedConfidenceCount: 0,
    missedStepCounts: [],
  });

  const [packStatus, setPackStatus] = useState<PackManifest>({
    version: CURRENT_PACK_VERSION,
    assetUrls: PACK_ASSET_URLS,
    totalBytes: 0,
    cacheName: '',
    status: 'not_downloaded',
    progressPct: 0,
  });
  const [downloadingPack, setDownloadingPack] = useState(false);
  const [downloadProgressPct, setDownloadProgressPct] = useState(0);
  const [downloadCurrentAsset, setDownloadCurrentAsset] = useState('');
  const [packNotice, setPackNotice] = useState<{
    tone: 'success' | 'info';
    title: string;
    detail: string;
  } | null>(null);

  // Active mission / results state
  const [focusedAttempt, setFocusedAttempt] = useState<AttemptRecord | null>(null);
  const [focusedActions, setFocusedActions] = useState<AttemptAction[]>([]);
  const [focusedReceipts, setFocusedReceipts] = useState<ReceiptRecord[]>([]);
  const [versionMismatch, setVersionMismatch] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const navigate = useCallback((to: string) => {
    if (window.location.pathname + window.location.search !== to) {
      window.history.pushState({}, '', to);
    }
    setActionError(null);
    setRoute(parseLocation());
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const refreshGlobalData = useCallback(async (repository: TryFirstRepository) => {
    const [profs, active, demoAtts, totals, pack] = await Promise.all([
      repository.listProfiles(),
      repository.getActiveProfile(),
      repository.listAttemptsForNamespace(DEMO_NAMESPACE),
      repository.getFacilitatorTotals(),
      getInitialPackStatus(repository),
    ]);
    const learnerAtts = await repository.listAttemptsForNamespace(active.id);
    setProfiles(profs);
    setActiveProfile(active);
    setLearnerAttempts(learnerAtts);
    setDemoAttempts(demoAtts);
    setFacilitatorTotals(totals);
    setPackStatus(pack);
  }, []);

  const loadFocusedAttempt = useCallback(
    async (repository: TryFirstRepository, attemptId: string) => {
      const details = await repository.getAttemptWithDetails(attemptId);
      setFocusedAttempt(details.attempt);
      setFocusedActions(details.actions);
      setFocusedReceipts(details.receipts);
    },
    []
  );

  // Initialize storage
  useEffect(() => {
    let cleanupRemote = () => {};
    let mounted = true;
    (async () => {
      const backend = await IndexedDBStorageAdapter.create();
      const repository = new TryFirstRepository(backend);
      await repository.ensureGuestProfile();
      if (!mounted) return;
      setRepo(repository);
      await refreshGlobalData(repository);

      if (backend instanceof IndexedDBStorageAdapter) {
        cleanupRemote = backend.onRemoteChange(() => {
          void refreshGlobalData(repository);
        });
      }
    })();

    const onPopState = () => {
      setActionError(null);
      setRoute(parseLocation());
    };
    window.addEventListener('popstate', onPopState);
    return () => {
      mounted = false;
      cleanupRemote();
      window.removeEventListener('popstate', onPopState);
    };
  }, [refreshGlobalData]);

  // Resolve mission or results route whenever route or repo changes
  useEffect(() => {
    if (!repo) return;
    let cancelled = false;
    (async () => {
      if (route.name === 'mission') {
        const scenarioId = route.caseId as ScenarioId;
        const mode = route.mode ?? 'learner';
        const ns = mode === 'demo' ? DEMO_NAMESPACE : activeProfile.id;
        const params = new URLSearchParams(window.location.search);
        const requestedAttemptId = params.get('attempt');

        if (requestedAttemptId) {
          const existing = await repo.getAttemptWithDetails(requestedAttemptId);
          if (existing.attempt && !cancelled) {
            setFocusedAttempt(existing.attempt);
            setFocusedActions(existing.actions);
            setFocusedReceipts(existing.receipts);
            setVersionMismatch(
              existing.attempt.scenarioVersion !== SCENARIOS[scenarioId].version
            );
            return;
          }
        }

        const { attempt, versionMismatch: mismatch } = await repo.startOrResumeAttempt({
          namespace: ns,
          scenarioId,
          mode,
        });
        if (cancelled) return;
        setVersionMismatch(mismatch);
        await loadFocusedAttempt(repo, attempt.id);
        await refreshGlobalData(repo);
      } else if (route.name === 'results') {
        await loadFocusedAttempt(repo, route.attemptId);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [repo, route, activeProfile.id, loadFocusedAttempt, refreshGlobalData]);

  const handleStartScenario = async (
    scenarioId: ScenarioId,
    forceNew = false,
    mode: 'learner' | 'facilitator' | 'demo' = 'learner'
  ) => {
    if (!repo) return;
    const ns = mode === 'demo' ? DEMO_NAMESPACE : activeProfile.id;
    const { attempt } = await repo.startOrResumeAttempt({
      namespace: ns,
      scenarioId,
      mode,
      forceNew,
    });
    await loadFocusedAttempt(repo, attempt.id);
    await refreshGlobalData(repo);
    const suffix = mode === 'learner' ? `?attempt=${attempt.id}` : `?mode=${mode}&attempt=${attempt.id}`;
    navigate(`/mission/${scenarioId}${suffix}`);
  };

  const handleStartWithOptionalName = async (studentName?: string) => {
    if (!repo) return;
    let targetNamespace = activeProfile.id;
    const trimmed = studentName?.trim();
    if (trimmed) {
      const existing = profiles.find(
        (p) => p.nickname.toLowerCase() === trimmed.toLowerCase()
      );
      if (existing) {
        await repo.switchProfile(existing.id);
        targetNamespace = existing.id;
      } else {
        const created = await repo.createProfile(trimmed);
        targetNamespace = created.id;
      }
    }
    const { attempt } = await repo.startOrResumeAttempt({
      namespace: targetNamespace,
      scenarioId: 'internship-a',
      mode: 'learner',
    });
    await loadFocusedAttempt(repo, attempt.id);
    await refreshGlobalData(repo);
    navigate(`/mission/internship-a?attempt=${attempt.id}`);
  };

  const handleResumeAttempt = async (attempt: AttemptRecord) => {
    if (!repo) return;
    await loadFocusedAttempt(repo, attempt.id);
    const modeQuery = attempt.mode !== 'learner' ? `mode=${attempt.mode}&` : '';
    navigate(`/mission/${attempt.scenarioId}?${modeQuery}attempt=${attempt.id}`);
  };

  const handleDispatchAction = async (
    actionType: ActionType,
    objectRef?: string,
    operationKey?: string,
    payload?: Record<string, string | number | boolean>
  ) => {
    if (!repo || !focusedAttempt) return;
    setActionError(null);
    const res = await repo.dispatchAction({
      attemptId: focusedAttempt.id,
      actionType,
      objectRef,
      operationKey,
      payload,
    });
    if (!res.ok) {
      setActionError(res.error ?? 'Could not complete that action.');
      return;
    }
    await loadFocusedAttempt(repo, focusedAttempt.id);
    await refreshGlobalData(repo);
  };

  const handleRewind = async (targetActionId: string) => {
    if (!repo || !focusedAttempt) return;
    setActionError(null);
    const rewound = await repo.rewindAttempt(focusedAttempt.id, targetActionId);
    await loadFocusedAttempt(repo, rewound.id);
    await refreshGlobalData(repo);
    const modeQuery = rewound.mode !== 'learner' ? `mode=${rewound.mode}&` : '';
    navigate(`/mission/${rewound.scenarioId}?${modeQuery}attempt=${rewound.id}`);
  };

  const handleSetConfidence = async (timing: 'pre' | 'post', level: ConfidenceLevel) => {
    if (!repo || !focusedAttempt) return;
    await repo.setConfidence(focusedAttempt.id, timing, level);
    await loadFocusedAttempt(repo, focusedAttempt.id);
    await refreshGlobalData(repo);
  };

  const handleHintRevealed = async () => {
    if (!repo || !focusedAttempt) return;
    await repo.markHintUsed(focusedAttempt.id);
    await loadFocusedAttempt(repo, focusedAttempt.id);
    await refreshGlobalData(repo);
  };

  const handleDownloadPack = async (simulateFailure = false) => {
    if (!repo) return;
    setDownloadingPack(true);
    setPackNotice(null);
    setDownloadProgressPct(0);
    setDownloadCurrentAsset('Preparing staging cache...');
    try {
      const updated = await downloadAndVerifyPack(repo, {
        simulateFailure,
        onProgress: (pct, asset) => {
          setDownloadProgressPct(pct);
          setDownloadCurrentAsset(asset);
        },
      });
      setPackStatus(updated);
      if (simulateFailure && updated.status === 'verified') {
        setPackNotice({
          tone: 'info',
          title: 'Safe rollback check passed',
          detail: `Simulated an interrupted update and discarded the incomplete staging cache. Your verified offline pack v${updated.version} stayed intact and ready to use.`,
        });
      } else if (!simulateFailure && updated.status === 'verified' && !updated.errorMessage) {
        setPackNotice({
          tone: 'success',
          title: `Offline pack v${updated.version} verified`,
          detail: `All ${updated.assetUrls.length} files are saved and ready for offline use.`,
        });
      }
    } finally {
      setDownloadingPack(false);
    }
  };

  // V2 mobile screens are standalone so the first safety check is never mixed
  // with learner navigation, and they do not wait for learner storage.
  if (route.name === 'protected-link') {
    return <ProtectedLinkView linkId={route.linkId} notice={route.notice} />;
  }
  if (route.name === 'check') {
    return <PublicCheckView onNavigate={navigate} initialNotice={route.notice} />;
  }
  if (route.name === 'admin') {
    return <SchoolAdminView onNavigate={navigate} />;
  }

  if (!repo) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F8FC] text-[#0D1B3E] p-6">
        <p className="font-display text-base font-semibold">Loading TryFirst practice environment...</p>
      </div>
    );
  }

  return (
    <AppShell
      route={route}
      navigate={navigate}
      activeProfile={activeProfile}
      isMemoryFallback={repo.backend.isMemoryFallback}
      onQuickStartFlagship={() => handleStartScenario('internship-a', false, 'learner')}
    >
      {route.name === 'home' && (
        <HomeView
          activeProfile={activeProfile}
          attempts={learnerAttempts}
          packStatus={packStatus}
          onStartWithOptionalName={handleStartWithOptionalName}
          onStartScenario={(id, forceNew) => handleStartScenario(id, forceNew, 'learner')}
          onResumeAttempt={handleResumeAttempt}
          onOpenResults={(attemptId) => navigate(`/results/${attemptId}`)}
          onNavigate={navigate}
        />
      )}

      {route.name === 'mission' && focusedAttempt && (
        <MissionWorkspaceView
          attempt={focusedAttempt}
          actions={focusedActions}
          receipts={focusedReceipts}
          versionMismatch={versionMismatch}
          onAction={handleDispatchAction}
          onRewind={handleRewind}
          onSetConfidence={handleSetConfidence}
          onHintRevealed={handleHintRevealed}
          onRestartClean={() =>
            handleStartScenario(
              focusedAttempt.scenarioId,
              true,
              focusedAttempt.mode
            )
          }
          onExit={() => navigate(focusedAttempt.mode === 'demo' ? '/demo' : '/')}
          onOpenResults={() => navigate(`/results/${focusedAttempt.id}`)}
          actionError={actionError}
        />
      )}

      {route.name === 'results' && focusedAttempt && (
        <ResultsReplayView
          attempt={focusedAttempt}
          actions={focusedActions}
          receipts={focusedReceipts}
          onRewind={handleRewind}
          onSetConfidence={handleSetConfidence}
          onStartScenario={(id, forceNew) =>
            handleStartScenario(id, forceNew, focusedAttempt.mode)
          }
          onNavigate={navigate}
        />
      )}

      {route.name === 'passport' && (
        <PassportView
          activeProfile={activeProfile}
          attempts={learnerAttempts}
          onStartScenario={(id, forceNew) => handleStartScenario(id, forceNew, 'learner')}
          onOpenResults={(attemptId) => navigate(`/results/${attemptId}`)}
        />
      )}

      {route.name === 'packs' && (
        <PacksProfilesView
          packStatus={packStatus}
          downloadingPack={downloadingPack}
          downloadProgressPct={downloadProgressPct}
          downloadCurrentAsset={downloadCurrentAsset}
          packNotice={packNotice}
          onDismissPackNotice={() => {
            setPackNotice(null);
            setPackStatus((prev) => ({ ...prev, errorMessage: undefined }));
          }}
          onDownloadPack={handleDownloadPack}
          profiles={profiles}
          activeProfile={activeProfile}
          onCreateProfile={async (nickname) => {
            await repo.createProfile(nickname);
            await refreshGlobalData(repo);
          }}
          onSwitchProfile={async (profileId) => {
            await repo.switchProfile(profileId);
            await refreshGlobalData(repo);
          }}
          onDeleteProfile={async (profileId) => {
            await repo.deleteProfile(profileId);
            await refreshGlobalData(repo);
          }}
        />
      )}

      {route.name === 'facilitator' && (
        <FacilitatorView
          activeProfile={activeProfile}
          totals={facilitatorTotals}
          onLaunchAssisted={(id) => handleStartScenario(id, true, 'facilitator')}
        />
      )}

      {route.name === 'demo' && (
        <DemoView
          demoAttempts={demoAttempts}
          onStartDemoScenario={(id) => handleStartScenario(id, true, 'demo')}
          onResetDemo={async () => {
            await repo.resetDemoNamespace();
            await refreshGlobalData(repo);
          }}
          onOpenResults={(attemptId) => navigate(`/results/${attemptId}`)}
        />
      )}

      {route.name === 'translate' && <LiveTranslatorView />}

      {route.name === 'extension' && <ExtensionView onNavigate={navigate} />}

      {route.name === 'verify' && (
        <MobileVerifyView
          sharedUrl={route.url}
          sharedText={route.text}
          sharedTitle={route.title}
          sharedCompany={route.company}
          onNavigate={navigate}
        />
      )}
    </AppShell>
  );
}
