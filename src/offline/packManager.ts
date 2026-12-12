import type { PackManifest } from '../engine/types';
import type { TryFirstRepository } from '../storage/repository';

export const CURRENT_PACK_VERSION = '1.0.0';
export const ACTIVE_PACK_CACHE_NAME = `tryfirst-pack-active-v${CURRENT_PACK_VERSION}`;
export const STAGING_PACK_CACHE_NAME = `tryfirst-pack-staging-v${CURRENT_PACK_VERSION}`;

export const PACK_ASSET_URLS = [
  '/',
  '/index.html',
  '/packs/v1.0.0/manifest.json',
  '/packs/v1.0.0/scenarios.json',
  '/icon.svg',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/apple-touch-icon.png',
];

export interface PackDownloadOptions {
  simulateFailure?: boolean;
  onProgress?: (pct: number, currentAsset: string) => void;
}

export async function getInitialPackStatus(repo: TryFirstRepository): Promise<PackManifest> {
  const saved = await repo.getPack(CURRENT_PACK_VERSION);
  if (saved) {
    // Verify CacheStorage actually still has the verified cache if browser supports caches
    if (saved.status === 'verified' && typeof caches !== 'undefined') {
      const hasCache = await caches.has(saved.cacheName);
      if (!hasCache) {
        const invalidated: PackManifest = {
          ...saved,
          status: 'not_downloaded',
          progressPct: 0,
        };
        await repo.savePack(invalidated);
        return invalidated;
      }
      if (saved.errorMessage) {
        const cleaned: PackManifest = {
          ...saved,
          assetUrls: PACK_ASSET_URLS,
          errorMessage: undefined,
        };
        await repo.savePack(cleaned);
        return cleaned;
      }
    }
    return { ...saved, assetUrls: PACK_ASSET_URLS };
  }

  return {
    version: CURRENT_PACK_VERSION,
    assetUrls: PACK_ASSET_URLS,
    totalBytes: 0,
    cacheName: ACTIVE_PACK_CACHE_NAME,
    status: 'not_downloaded',
    progressPct: 0,
  };
}

export async function downloadAndVerifyPack(
  repo: TryFirstRepository,
  options: PackDownloadOptions = {}
): Promise<PackManifest> {
  const priorPack = await getInitialPackStatus(repo);
  const stagingCacheName = `${STAGING_PACK_CACHE_NAME}-${Date.now()}`;

  if (typeof caches === 'undefined') {
    const errPack: PackManifest = {
      ...priorPack,
      status: priorPack.status === 'verified' ? 'verified' : 'error',
      errorMessage: 'Cache Storage is unavailable in this browser context.',
    };
    await repo.savePack(errPack);
    return errPack;
  }

  try {
    const stagingCache = await caches.open(stagingCacheName);
    let totalBytes = 0;

    for (let i = 0; i < PACK_ASSET_URLS.length; i++) {
      const url = PACK_ASSET_URLS[i];
      options.onProgress?.(Math.round(((i + 0.5) / PACK_ASSET_URLS.length) * 100), url);

      if (options.simulateFailure && i === Math.floor(PACK_ASSET_URLS.length / 2)) {
        throw new Error('Simulated connection drop mid-download. Your previous pack remains intact.');
      }

      const response = await fetch(url, { cache: 'reload' });
      if (!response.ok) {
        throw new Error(`Failed to fetch ${url} (HTTP ${response.status})`);
      }

      const cloned = response.clone();
      const buffer = await cloned.arrayBuffer();
      totalBytes += buffer.byteLength;
      await stagingCache.put(url, response);
    }

    // Verify all assets exist in staging before promoting
    for (const url of PACK_ASSET_URLS) {
      const match = await stagingCache.match(url);
      if (!match || !match.ok) {
        throw new Error(`Verification failed for ${url}`);
      }
    }

    // Promote staging -> active cache
    const activeCache = await caches.open(ACTIVE_PACK_CACHE_NAME);
    for (const url of PACK_ASSET_URLS) {
      const stagedResp = await stagingCache.match(url);
      if (stagedResp) {
        await activeCache.put(url, stagedResp.clone());
      }
    }

    // Clean up staging & older pack caches only after successful promotion
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter(
          (k) =>
            k.startsWith('tryfirst-pack-staging-') ||
            (k.startsWith('tryfirst-pack-active-') && k !== ACTIVE_PACK_CACHE_NAME)
        )
        .map((k) => caches.delete(k))
    );

    const verifiedPack: PackManifest = {
      version: CURRENT_PACK_VERSION,
      assetUrls: PACK_ASSET_URLS,
      totalBytes,
      cacheName: ACTIVE_PACK_CACHE_NAME,
      status: 'verified',
      progressPct: 100,
      lastVerifiedAt: Date.now(),
      errorMessage: undefined,
    };
    await repo.savePack(verifiedPack);
    options.onProgress?.(100, 'Verified');
    return verifiedPack;
  } catch (err) {
    await caches.delete(stagingCacheName).catch(() => {});

    // Simulated rollback check verifies incomplete staging caches are discarded safely
    // without corrupting the active pack or saving a permanent failure into storage.
    if (options.simulateFailure && priorPack.status === 'verified' && (await caches.has(priorPack.cacheName))) {
      const cleanActive: PackManifest = {
        ...priorPack,
        assetUrls: PACK_ASSET_URLS,
        errorMessage: undefined,
      };
      await repo.savePack(cleanActive);
      return cleanActive;
    }

    const rawMessage =
      err instanceof Error ? err.message : 'Download interrupted. Check connection and retry.';
    const message = rawMessage.replace(/\.+$/, '');

    // Preserve prior usable pack intact on real network/storage failures
    if (priorPack.status === 'verified' && (await caches.has(priorPack.cacheName))) {
      return {
        ...priorPack,
        assetUrls: PACK_ASSET_URLS,
        errorMessage: `Update could not finish (${message}). Your previous verified pack v${priorPack.version} is still active.`,
      };
    }

    const failedPack: PackManifest = {
      version: CURRENT_PACK_VERSION,
      assetUrls: PACK_ASSET_URLS,
      totalBytes: 0,
      cacheName: ACTIVE_PACK_CACHE_NAME,
      status: 'error',
      progressPct: 0,
      errorMessage: `${message}.`,
    };
    await repo.savePack(failedPack);
    return failedPack;
  }
}

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}
