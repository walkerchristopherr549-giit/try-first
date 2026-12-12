import type {
  AttemptAction,
  AttemptRecord,
  PackManifest,
  ProfileRecord,
  ReceiptRecord,
} from '../engine/types';

export interface StorageBackend {
  readonly isMemoryFallback: boolean;
  getMeta(key: string): Promise<string | null>;
  setMeta(key: string, value: string): Promise<void>;
  listProfiles(): Promise<ProfileRecord[]>;
  saveProfile(profile: ProfileRecord): Promise<void>;
  deleteProfileData(profileId: string): Promise<void>;
  listAttempts(namespace?: string): Promise<AttemptRecord[]>;
  getAttempt(attemptId: string): Promise<AttemptRecord | null>;
  listActions(attemptId: string): Promise<AttemptAction[]>;
  listReceipts(attemptId?: string): Promise<ReceiptRecord[]>;
  commitTransition(params: {
    attempt: AttemptRecord;
    action?: AttemptAction;
    receipt?: ReceiptRecord;
  }): Promise<{ committed: boolean; existingReceipt?: ReceiptRecord }>;
  saveAttemptOnly(attempt: AttemptRecord): Promise<void>;
  deleteNamespaceData(namespace: string): Promise<void>;
  getPack(version: string): Promise<PackManifest | null>;
  listPacks(): Promise<PackManifest[]>;
  savePack(pack: PackManifest): Promise<void>;
}

export class InMemoryStorageAdapter implements StorageBackend {
  public readonly isMemoryFallback: boolean;
  private meta = new Map<string, string>();
  private profiles = new Map<string, ProfileRecord>();
  private attempts = new Map<string, AttemptRecord>();
  private actions = new Map<string, AttemptAction>();
  private receipts = new Map<string, ReceiptRecord>();
  private packs = new Map<string, PackManifest>();

  constructor(isMemoryFallback = true) {
    this.isMemoryFallback = isMemoryFallback;
  }

  async getMeta(key: string): Promise<string | null> {
    return this.meta.get(key) ?? null;
  }

  async setMeta(key: string, value: string): Promise<void> {
    this.meta.set(key, value);
  }

  async listProfiles(): Promise<ProfileRecord[]> {
    return Array.from(this.profiles.values()).sort((a, b) => a.createdAt - b.createdAt);
  }

  async saveProfile(profile: ProfileRecord): Promise<void> {
    this.profiles.set(profile.id, structuredClone(profile));
  }

  async deleteProfileData(profileId: string): Promise<void> {
    this.profiles.delete(profileId);
    await this.deleteNamespaceData(profileId);
  }

  async listAttempts(namespace?: string): Promise<AttemptRecord[]> {
    const all = Array.from(this.attempts.values());
    const filtered = namespace ? all.filter((a) => a.namespace === namespace) : all;
    return filtered.map((a) => structuredClone(a)).sort((a, b) => b.updatedAt - a.updatedAt);
  }

  async getAttempt(attemptId: string): Promise<AttemptRecord | null> {
    const found = this.attempts.get(attemptId);
    return found ? structuredClone(found) : null;
  }

  async listActions(attemptId: string): Promise<AttemptAction[]> {
    return Array.from(this.actions.values())
      .filter((a) => a.attemptId === attemptId)
      .map((a) => structuredClone(a))
      .sort((a, b) => a.sequence - b.sequence);
  }

  async listReceipts(attemptId?: string): Promise<ReceiptRecord[]> {
    const all = Array.from(this.receipts.values());
    const filtered = attemptId ? all.filter((r) => r.attemptId === attemptId) : all;
    return filtered.map((r) => structuredClone(r)).sort((a, b) => a.createdAt - b.createdAt);
  }

  async commitTransition(params: {
    attempt: AttemptRecord;
    action?: AttemptAction;
    receipt?: ReceiptRecord;
  }): Promise<{ committed: boolean; existingReceipt?: ReceiptRecord }> {
    if (params.receipt) {
      const compositeKey = `${params.receipt.attemptId}::${params.receipt.branchId}::${params.receipt.operationKey}`;
      const existing = this.receipts.get(compositeKey);
      if (existing) {
        return { committed: false, existingReceipt: structuredClone(existing) };
      }
      // Also guard against duplicate payment/submission on the same branch
      const sameBranchOp = Array.from(this.receipts.values()).find(
        (r) =>
          r.attemptId === params.receipt!.attemptId &&
          r.branchId === params.receipt!.branchId &&
          r.title === params.receipt!.title
      );
      if (sameBranchOp) {
        return { committed: false, existingReceipt: structuredClone(sameBranchOp) };
      }
      this.receipts.set(compositeKey, structuredClone(params.receipt));
    }

    this.attempts.set(params.attempt.id, structuredClone(params.attempt));
    if (params.action) {
      this.actions.set(params.action.id, structuredClone(params.action));
    }
    return { committed: true };
  }

  async saveAttemptOnly(attempt: AttemptRecord): Promise<void> {
    this.attempts.set(attempt.id, structuredClone(attempt));
  }

  async deleteNamespaceData(namespace: string): Promise<void> {
    const targetAttemptIds = new Set<string>();
    for (const [id, att] of this.attempts.entries()) {
      if (att.namespace === namespace) {
        targetAttemptIds.add(id);
        this.attempts.delete(id);
      }
    }
    for (const [id, act] of this.actions.entries()) {
      if (targetAttemptIds.has(act.attemptId)) {
        this.actions.delete(id);
      }
    }
    for (const [id, rec] of this.receipts.entries()) {
      if (targetAttemptIds.has(rec.attemptId)) {
        this.receipts.delete(id);
      }
    }
  }

  async getPack(version: string): Promise<PackManifest | null> {
    const p = this.packs.get(version);
    return p ? structuredClone(p) : null;
  }

  async listPacks(): Promise<PackManifest[]> {
    return Array.from(this.packs.values()).map((p) => structuredClone(p));
  }

  async savePack(pack: PackManifest): Promise<void> {
    this.packs.set(pack.version, structuredClone(pack));
  }
}

const DB_NAME = 'tryfirst_v1_db';
const DB_VERSION = 1;

function openTryFirstDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('meta')) {
        db.createObjectStore('meta', { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains('profiles')) {
        db.createObjectStore('profiles', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('attempts')) {
        const store = db.createObjectStore('attempts', { keyPath: 'id' });
        store.createIndex('by_namespace', 'namespace', { unique: false });
      }
      if (!db.objectStoreNames.contains('actions')) {
        const store = db.createObjectStore('actions', { keyPath: 'id' });
        store.createIndex('by_attempt', 'attemptId', { unique: false });
      }
      if (!db.objectStoreNames.contains('receipts')) {
        const store = db.createObjectStore('receipts', { keyPath: 'storageKey' });
        store.createIndex('by_attempt', 'attemptId', { unique: false });
      }
      if (!db.objectStoreNames.contains('packs')) {
        db.createObjectStore('packs', { keyPath: 'version' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

function idbReq<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Transaction failed'));
    tx.onabort = () => reject(tx.error ?? new Error('Transaction aborted'));
  });
}

export class IndexedDBStorageAdapter implements StorageBackend {
  public readonly isMemoryFallback = false;
  private db: IDBDatabase;
  private channel: BroadcastChannel | null = null;

  private constructor(db: IDBDatabase) {
    this.db = db;
    if (typeof BroadcastChannel !== 'undefined') {
      this.channel = new BroadcastChannel('tryfirst_v1_sync');
    }
  }

  static async create(): Promise<StorageBackend> {
    try {
      const db = await openTryFirstDB();
      return new IndexedDBStorageAdapter(db);
    } catch {
      return new InMemoryStorageAdapter(true);
    }
  }

  onRemoteChange(cb: () => void): () => void {
    if (!this.channel) return () => {};
    const handler = () => cb();
    this.channel.addEventListener('message', handler);
    return () => this.channel?.removeEventListener('message', handler);
  }

  private notifyChange() {
    this.channel?.postMessage({ type: 'updated', at: Date.now() });
  }

  async getMeta(key: string): Promise<string | null> {
    const tx = this.db.transaction('meta', 'readonly');
    const rec = await idbReq<{ key: string; value: string } | undefined>(
      tx.objectStore('meta').get(key)
    );
    return rec?.value ?? null;
  }

  async setMeta(key: string, value: string): Promise<void> {
    const tx = this.db.transaction('meta', 'readwrite');
    tx.objectStore('meta').put({ key, value });
    await txDone(tx);
    this.notifyChange();
  }

  async listProfiles(): Promise<ProfileRecord[]> {
    const tx = this.db.transaction('profiles', 'readonly');
    const all = await idbReq<ProfileRecord[]>(tx.objectStore('profiles').getAll());
    return all.sort((a, b) => a.createdAt - b.createdAt);
  }

  async saveProfile(profile: ProfileRecord): Promise<void> {
    const tx = this.db.transaction('profiles', 'readwrite');
    tx.objectStore('profiles').put(profile);
    await txDone(tx);
    this.notifyChange();
  }

  async deleteProfileData(profileId: string): Promise<void> {
    const attempts = await this.listAttempts(profileId);
    const attemptIds = new Set(attempts.map((a) => a.id));
    const tx = this.db.transaction(['profiles', 'attempts', 'actions', 'receipts'], 'readwrite');
    tx.objectStore('profiles').delete(profileId);

    for (const id of attemptIds) {
      tx.objectStore('attempts').delete(id);
      const actKeys = await idbReq<IDBValidKey[]>(
        tx.objectStore('actions').index('by_attempt').getAllKeys(id)
      );
      for (const k of actKeys) tx.objectStore('actions').delete(k);

      const recKeys = await idbReq<IDBValidKey[]>(
        tx.objectStore('receipts').index('by_attempt').getAllKeys(id)
      );
      for (const k of recKeys) tx.objectStore('receipts').delete(k);
    }

    await txDone(tx);
    this.notifyChange();
  }

  async listAttempts(namespace?: string): Promise<AttemptRecord[]> {
    const tx = this.db.transaction('attempts', 'readonly');
    const store = tx.objectStore('attempts');
    const all = namespace
      ? await idbReq<AttemptRecord[]>(store.index('by_namespace').getAll(namespace))
      : await idbReq<AttemptRecord[]>(store.getAll());
    return all.sort((a, b) => b.updatedAt - a.updatedAt);
  }

  async getAttempt(attemptId: string): Promise<AttemptRecord | null> {
    const tx = this.db.transaction('attempts', 'readonly');
    const rec = await idbReq<AttemptRecord | undefined>(tx.objectStore('attempts').get(attemptId));
    return rec ?? null;
  }

  async listActions(attemptId: string): Promise<AttemptAction[]> {
    const tx = this.db.transaction('actions', 'readonly');
    const all = await idbReq<AttemptAction[]>(
      tx.objectStore('actions').index('by_attempt').getAll(attemptId)
    );
    return all.sort((a, b) => a.sequence - b.sequence);
  }

  async listReceipts(attemptId?: string): Promise<ReceiptRecord[]> {
    const tx = this.db.transaction('receipts', 'readonly');
    const store = tx.objectStore('receipts');
    const raw = attemptId
      ? await idbReq<(ReceiptRecord & { storageKey?: string })[]>(
          store.index('by_attempt').getAll(attemptId)
        )
      : await idbReq<(ReceiptRecord & { storageKey?: string })[]>(store.getAll());
    return raw
      .map(({ storageKey: _ignored, ...rest }) => rest)
      .sort((a, b) => a.createdAt - b.createdAt);
  }

  async commitTransition(params: {
    attempt: AttemptRecord;
    action?: AttemptAction;
    receipt?: ReceiptRecord;
  }): Promise<{ committed: boolean; existingReceipt?: ReceiptRecord }> {
    const runCommit = async (): Promise<{ committed: boolean; existingReceipt?: ReceiptRecord }> => {
      const tx = this.db.transaction(['attempts', 'actions', 'receipts'], 'readwrite');
      if (params.receipt) {
        const storageKey = `${params.receipt.attemptId}::${params.receipt.branchId}::${params.receipt.operationKey}`;
        const receiptStore = tx.objectStore('receipts');
        const existingByKey = await idbReq<(ReceiptRecord & { storageKey?: string }) | undefined>(
          receiptStore.get(storageKey)
        );
        if (existingByKey) {
          tx.abort();
          const { storageKey: _s, ...clean } = existingByKey;
          return { committed: false, existingReceipt: clean };
        }
        const branchReceipts = await idbReq<(ReceiptRecord & { storageKey?: string })[]>(
          receiptStore.index('by_attempt').getAll(params.receipt.attemptId)
        );
        const dupOnBranch = branchReceipts.find(
          (r) => r.branchId === params.receipt!.branchId && r.title === params.receipt!.title
        );
        if (dupOnBranch) {
          tx.abort();
          const { storageKey: _s, ...clean } = dupOnBranch;
          return { committed: false, existingReceipt: clean };
        }
        receiptStore.put({ ...params.receipt, storageKey });
      }

      tx.objectStore('attempts').put(params.attempt);
      if (params.action) {
        tx.objectStore('actions').put(params.action);
      }

      await txDone(tx);
      this.notifyChange();
      return { committed: true };
    };

    if (typeof navigator !== 'undefined' && navigator.locks) {
      return navigator.locks.request(`tryfirst_attempt_${params.attempt.id}`, runCommit);
    }
    return runCommit();
  }

  async saveAttemptOnly(attempt: AttemptRecord): Promise<void> {
    const tx = this.db.transaction('attempts', 'readwrite');
    tx.objectStore('attempts').put(attempt);
    await txDone(tx);
    this.notifyChange();
  }

  async deleteNamespaceData(namespace: string): Promise<void> {
    const attempts = await this.listAttempts(namespace);
    const tx = this.db.transaction(['attempts', 'actions', 'receipts'], 'readwrite');
    for (const att of attempts) {
      tx.objectStore('attempts').delete(att.id);
      const actKeys = await idbReq<IDBValidKey[]>(
        tx.objectStore('actions').index('by_attempt').getAllKeys(att.id)
      );
      for (const k of actKeys) tx.objectStore('actions').delete(k);

      const recKeys = await idbReq<IDBValidKey[]>(
        tx.objectStore('receipts').index('by_attempt').getAllKeys(att.id)
      );
      for (const k of recKeys) tx.objectStore('receipts').delete(k);
    }
    await txDone(tx);
    this.notifyChange();
  }

  async getPack(version: string): Promise<PackManifest | null> {
    const tx = this.db.transaction('packs', 'readonly');
    const found = await idbReq<PackManifest | undefined>(tx.objectStore('packs').get(version));
    return found ?? null;
  }

  async listPacks(): Promise<PackManifest[]> {
    const tx = this.db.transaction('packs', 'readonly');
    return idbReq<PackManifest[]>(tx.objectStore('packs').getAll());
  }

  async savePack(pack: PackManifest): Promise<void> {
    const tx = this.db.transaction('packs', 'readwrite');
    tx.objectStore('packs').put(pack);
    await txDone(tx);
    this.notifyChange();
  }
}
