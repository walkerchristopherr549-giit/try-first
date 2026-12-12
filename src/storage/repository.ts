import { computeFacilitatorTotals, type FacilitatorTotals } from '../engine/awards';
import { createInitialAttempt, rewindBranch, transitionAttempt } from '../engine/reducer';
import { SCENARIOS } from '../engine/scenarios';
import type {
  ActionType,
  AttemptAction,
  AttemptRecord,
  ConfidenceLevel,
  PackManifest,
  ProfileRecord,
  ReceiptRecord,
  ScenarioId,
  TransitionResult,
} from '../engine/types';
import type { StorageBackend } from './adapter';

export const GUEST_PROFILE_ID = 'profile_guest';
export const DEMO_NAMESPACE = 'ns_demo';
const ACTIVE_PROFILE_META_KEY = 'active_profile_id';

function makeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export class TryFirstRepository {
  constructor(public readonly backend: StorageBackend) {}

  async ensureGuestProfile(): Promise<ProfileRecord> {
    const profiles = await this.backend.listProfiles();
    let guest = profiles.find((p) => p.id === GUEST_PROFILE_ID);
    if (!guest) {
      guest = {
        id: GUEST_PROFILE_ID,
        nickname: 'Guest learner',
        isGuest: true,
        createdAt: Date.now(),
      };
      await this.backend.saveProfile(guest);
    }
    const activeId = await this.backend.getMeta(ACTIVE_PROFILE_META_KEY);
    if (!activeId) {
      await this.backend.setMeta(ACTIVE_PROFILE_META_KEY, GUEST_PROFILE_ID);
    }
    return guest;
  }

  async getActiveProfile(): Promise<ProfileRecord> {
    await this.ensureGuestProfile();
    const activeId = (await this.backend.getMeta(ACTIVE_PROFILE_META_KEY)) ?? GUEST_PROFILE_ID;
    const profiles = await this.backend.listProfiles();
    return profiles.find((p) => p.id === activeId) ?? profiles[0];
  }

  async listProfiles(): Promise<ProfileRecord[]> {
    await this.ensureGuestProfile();
    return this.backend.listProfiles();
  }

  async createProfile(nickname: string): Promise<ProfileRecord> {
    const clean = nickname.trim();
    if (!clean) {
      throw new Error('Enter a local nickname (for example: Amina or Group B).');
    }
    const profile: ProfileRecord = {
      id: makeId('profile'),
      nickname: clean.slice(0, 32),
      isGuest: false,
      createdAt: Date.now(),
    };
    await this.backend.saveProfile(profile);
    await this.backend.setMeta(ACTIVE_PROFILE_META_KEY, profile.id);
    return profile;
  }

  async switchProfile(profileId: string): Promise<ProfileRecord> {
    const profiles = await this.listProfiles();
    const found = profiles.find((p) => p.id === profileId);
    if (!found) {
      throw new Error('Selected learner profile not found.');
    }
    await this.backend.setMeta(ACTIVE_PROFILE_META_KEY, profileId);
    return found;
  }

  async deleteProfile(profileId: string): Promise<ProfileRecord> {
    if (profileId === GUEST_PROFILE_ID) {
      await this.backend.deleteNamespaceData(GUEST_PROFILE_ID);
      return this.getActiveProfile();
    }
    await this.backend.deleteProfileData(profileId);
    const activeId = await this.backend.getMeta(ACTIVE_PROFILE_META_KEY);
    if (activeId === profileId) {
      await this.backend.setMeta(ACTIVE_PROFILE_META_KEY, GUEST_PROFILE_ID);
    }
    return this.getActiveProfile();
  }

  async listAttemptsForNamespace(namespace: string): Promise<AttemptRecord[]> {
    return this.backend.listAttempts(namespace);
  }

  async getAttemptWithDetails(attemptId: string): Promise<{
    attempt: AttemptRecord | null;
    actions: AttemptAction[];
    receipts: ReceiptRecord[];
  }> {
    const attempt = await this.backend.getAttempt(attemptId);
    if (!attempt) return { attempt: null, actions: [], receipts: [] };
    const [actions, receipts] = await Promise.all([
      this.backend.listActions(attemptId),
      this.backend.listReceipts(attemptId),
    ]);
    return { attempt, actions, receipts };
  }

  async startOrResumeAttempt(params: {
    namespace: string;
    scenarioId: ScenarioId;
    mode: 'learner' | 'facilitator' | 'demo';
    forceNew?: boolean;
  }): Promise<{ attempt: AttemptRecord; versionMismatch: boolean }> {
    const scenario = SCENARIOS[params.scenarioId];
    const existingAll = await this.backend.listAttempts(params.namespace);
    const scenarioAttempts = existingAll.filter((a) => a.scenarioId === params.scenarioId);

    // Check active / resumable attempt
    if (!params.forceNew) {
      const resumable = scenarioAttempts.find(
        (a) => a.status === 'in_progress' || a.status === 'paused' || a.status === 'wrong_choice'
      );
      if (resumable) {
        if (resumable.scenarioVersion !== scenario.version) {
          return { attempt: resumable, versionMismatch: true };
        }
        return { attempt: resumable, versionMismatch: false };
      }
    }

    // Snapshot freshness at attempt creation:
    // Independent case is fresh ONLY if this learner namespace has never previously opened it
    // (Demo mode never marks anything opened for learner namespaces).
    const previouslyOpenedInNamespace = scenarioAttempts.length > 0;
    const isFreshEligible =
      scenario.variant === 'independent' &&
      params.mode !== 'demo' &&
      !previouslyOpenedInNamespace;

    const newAttempt = createInitialAttempt({
      id: makeId('att'),
      namespace: params.namespace,
      scenario,
      mode: params.mode,
      isFreshEligible,
    });

    await this.backend.saveAttemptOnly(newAttempt);
    return { attempt: newAttempt, versionMismatch: false };
  }

  async dispatchAction(params: {
    attemptId: string;
    actionType: ActionType;
    objectRef?: string;
    operationKey?: string;
    payload?: Record<string, string | number | boolean>;
  }): Promise<TransitionResult> {
    const attempt = await this.backend.getAttempt(params.attemptId);
    if (!attempt) {
      return { ok: false, error: 'Attempt not found.', evidenceEvents: [] };
    }
    const scenario = SCENARIOS[attempt.scenarioId];
    const [existingActions, existingReceipts] = await Promise.all([
      this.backend.listActions(attempt.id),
      this.backend.listReceipts(attempt.id),
    ]);
    const nextSeq = existingActions.length + 1;

    const result = transitionAttempt(
      attempt,
      {
        actionType: params.actionType,
        objectRef: params.objectRef,
        operationKey: params.operationKey,
        payload: params.payload,
      },
      scenario,
      existingReceipts,
      nextSeq
    );

    if (!result.ok || !result.nextAttempt) {
      return result;
    }

    // If duplicate confirmation returned an existing receipt without mutation
    if (result.existingReceipt) {
      return result;
    }

    const commitRes = await this.backend.commitTransition({
      attempt: result.nextAttempt,
      action: result.actionRecord,
      receipt: result.newReceipt,
    });

    if (!commitRes.committed && commitRes.existingReceipt) {
      // Another tab/tap already committed this exact operation! Reload latest attempt state.
      const freshAttempt = await this.backend.getAttempt(attempt.id);
      return {
        ok: true,
        nextAttempt: freshAttempt ?? attempt,
        existingReceipt: commitRes.existingReceipt,
        evidenceEvents: [],
      };
    }

    return result;
  }

  async rewindAttempt(attemptId: string, targetActionId: string): Promise<AttemptRecord> {
    const attempt = await this.backend.getAttempt(attemptId);
    if (!attempt) throw new Error('Attempt not found');
    const actions = await this.backend.listActions(attemptId);
    const target = actions.find((a) => a.id === targetActionId);
    if (!target) throw new Error('Decision point not found');

    const rewound = rewindBranch(attempt, target);
    await this.backend.saveAttemptOnly(rewound);
    return rewound;
  }

  async setConfidence(
    attemptId: string,
    timing: 'pre' | 'post',
    level: ConfidenceLevel
  ): Promise<AttemptRecord> {
    const attempt = await this.backend.getAttempt(attemptId);
    if (!attempt) throw new Error('Attempt not found');
    const updated: AttemptRecord = {
      ...attempt,
      preConfidence: timing === 'pre' ? level : attempt.preConfidence,
      postConfidence: timing === 'post' ? level : attempt.postConfidence,
      updatedAt: Date.now(),
    };
    await this.backend.saveAttemptOnly(updated);
    return updated;
  }

  async markHintUsed(attemptId: string): Promise<AttemptRecord> {
    const attempt = await this.backend.getAttempt(attemptId);
    if (!attempt) throw new Error('Attempt not found');
    if (attempt.assistedFlags.usedHints) return attempt;
    const updated: AttemptRecord = {
      ...attempt,
      assistedFlags: {
        ...attempt.assistedFlags,
        usedHints: true,
      },
      updatedAt: Date.now(),
    };
    await this.backend.saveAttemptOnly(updated);
    return updated;
  }

  async resetDemoNamespace(): Promise<void> {
    await this.backend.deleteNamespaceData(DEMO_NAMESPACE);
  }

  async getFacilitatorTotals(): Promise<FacilitatorTotals> {
    const all = await this.backend.listAttempts();
    return computeFacilitatorTotals(all);
  }

  async getPack(version: string): Promise<PackManifest | null> {
    return this.backend.getPack(version);
  }

  async savePack(pack: PackManifest): Promise<void> {
    return this.backend.savePack(pack);
  }
}
