import React, { useState } from 'react';
import { CheckCircle2, HardDriveDownload, RefreshCw, Trash2, UserPlus, Users, X } from 'lucide-react';
import type { PackManifest, ProfileRecord } from '../engine/types';
import { formatBytes } from '../offline/packManager';
import { GUEST_PROFILE_ID } from '../storage/repository';
import { PWAInstallButton } from '../components/PWAInstallButton';

interface PacksProfilesViewProps {
  packStatus: PackManifest;
  downloadingPack: boolean;
  downloadProgressPct: number;
  downloadCurrentAsset: string;
  packNotice?: { tone: 'success' | 'info'; title: string; detail: string } | null;
  onDismissPackNotice?: () => void;
  onDownloadPack: (simulateFailure?: boolean) => Promise<void>;
  profiles: ProfileRecord[];
  activeProfile: ProfileRecord;
  onCreateProfile: (nickname: string) => Promise<void>;
  onSwitchProfile: (profileId: string) => Promise<void>;
  onDeleteProfile: (profileId: string) => Promise<void>;
}

export const PacksProfilesView: React.FC<PacksProfilesViewProps> = ({
  packStatus,
  downloadingPack,
  downloadProgressPct,
  downloadCurrentAsset,
  packNotice,
  onDismissPackNotice,
  onDownloadPack,
  profiles,
  activeProfile,
  onCreateProfile,
  onSwitchProfile,
  onDeleteProfile,
}) => {
  const [nickname, setNickname] = useState('');
  const [profileError, setProfileError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [inspectAssets, setInspectAssets] = useState(false);

  const handleAddProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    try {
      await onCreateProfile(nickname);
      setNickname('');
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Could not add nickname.');
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 lg:px-8 pt-6 lg:pt-10 space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0D1B3E]">
          Practice Packs &amp; Shared Device Profiles
        </h1>
        <p className="text-sm text-[#42527A] mt-1">
          Save all six missions for offline classroom use and keep learners separate on shared lab phones or laptops.
        </p>
      </div>

      {/* Offline Practice Pack Card */}
      <section
        aria-labelledby="pack-heading"
        className="bg-white rounded-3xl border border-[#DCE4F2] p-6 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#00687C]">
              Offline Practice Pack · v{packStatus.version}
            </p>
            <h2 id="pack-heading" className="font-display text-xl font-bold text-[#0D1B3E]">
              Complete Six-Case Offline Bundle
            </h2>
            <p className="text-sm text-[#42527A]">
              Includes app shell, navigation fallback, icons, all six scenarios, and bundled document previews.
            </p>
          </div>
          <PWAInstallButton />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="rounded-xl bg-[#F6F8FC] border border-[#DCE4F2] p-3.5">
            <p className="text-[#42527A]">Storage Status</p>
            <p
              className={`font-bold mt-1 ${
                packStatus.status === 'verified'
                  ? 'text-[#065F46]'
                  : packStatus.status === 'error'
                    ? 'text-[#9E0B4E]'
                    : 'text-[#0D1B3E]'
              }`}
            >
              {packStatus.status === 'verified'
                ? 'Verified offline ready'
                : packStatus.status === 'error'
                  ? 'Retry needed'
                  : 'Not downloaded yet'}
            </p>
          </div>
          <div className="rounded-xl bg-[#F6F8FC] border border-[#DCE4F2] p-3.5">
            <p className="text-[#42527A]">Verified Size</p>
            <p className="font-mono-tabular font-bold text-[#0D1B3E] mt-1">
              {packStatus.totalBytes > 0 ? formatBytes(packStatus.totalBytes) : 'Pending download'}
            </p>
          </div>
          <div className="rounded-xl bg-[#F6F8FC] border border-[#DCE4F2] p-3.5">
            <p className="text-[#42527A]">Pack Assets</p>
            <p className="font-mono-tabular font-bold text-[#0D1B3E] mt-1">
              {packStatus.assetUrls.length} files · v{packStatus.version}
            </p>
          </div>
        </div>

        {downloadingPack && (
          <div className="space-y-1.5" role="status" aria-live="polite">
            <div className="flex justify-between text-xs font-semibold text-[#1652F0]">
              <span>Staging &amp; verifying: {downloadCurrentAsset}</span>
              <span className="font-mono-tabular">{downloadProgressPct}%</span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-[#DCE4F2] overflow-hidden">
              <div
                className="h-full bg-[#1652F0] transition-all"
                style={{ width: `${downloadProgressPct}%` }}
              />
            </div>
          </div>
        )}

        {packNotice && !packStatus.errorMessage && (
          <div
            role="status"
            className={`rounded-xl border p-3.5 text-xs flex items-start justify-between gap-3 ${
              packNotice.tone === 'success'
                ? 'bg-[#ECFDF5] border-[#065F46]/35 text-[#065F46]'
                : 'bg-[#E6F9FC] border-[#00A8C6]/45 text-[#00687C]'
            }`}
          >
            <div className="flex items-start gap-2.5 space-y-0.5">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-bold">{packNotice.title}</p>
                <p className="text-[#0D1B3E]/80 mt-0.5 leading-relaxed">{packNotice.detail}</p>
              </div>
            </div>
            {onDismissPackNotice && (
              <button
                type="button"
                onClick={onDismissPackNotice}
                aria-label="Dismiss pack notice"
                className="p-1 rounded-lg hover:bg-black/5 text-current shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        {packStatus.errorMessage && (
          <div
            role="alert"
            className="rounded-xl bg-[#FDECF4] border border-[#E61E78]/40 p-3.5 text-xs text-[#9E0B4E] flex items-start justify-between gap-3"
          >
            <div className="space-y-1">
              <p className="font-bold">Download issue</p>
              <p>{packStatus.errorMessage}</p>
              <p className="text-[#42527A]">
                Check your connection or free up browser storage, then tap{' '}
                <strong>
                  {packStatus.status === 'verified' ? 'Re-verify Offline Pack' : 'Retry Download'}
                </strong>
                .
              </p>
            </div>
            {onDismissPackNotice && (
              <button
                type="button"
                onClick={onDismissPackNotice}
                aria-label="Dismiss download alert"
                className="p-1 rounded-lg hover:bg-black/5 text-[#9E0B4E] shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            disabled={downloadingPack}
            onClick={() => onDownloadPack(false)}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1652F0] hover:bg-[#0F3EC2] text-white text-sm font-bold cursor-pointer disabled:opacity-50"
          >
            {packStatus.status === 'verified' ? (
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
            ) : (
              <HardDriveDownload className="w-4 h-4" aria-hidden="true" />
            )}
            {packStatus.status === 'verified'
              ? 'Re-verify Offline Pack'
              : packStatus.status === 'error'
                ? 'Retry Download'
                : 'Download Offline Pack'}
          </button>

          {packStatus.status === 'verified' && (
            <button
              type="button"
              disabled={downloadingPack}
              onClick={() => onDownloadPack(true)}
              className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#DCE4F2] text-xs font-semibold text-[#42527A] hover:text-[#0D1B3E] hover:border-[#1652F0] cursor-pointer"
            >
              Test Failed Update (Keeps Old Pack)
            </button>
          )}

          <button
            type="button"
            onClick={() => setInspectAssets((v) => !v)}
            className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#DCE4F2] text-xs font-semibold text-[#0D1B3E] hover:border-[#1652F0] cursor-pointer"
          >
            {inspectAssets ? 'Hide Manifest Files' : `Inspect Manifest (${packStatus.assetUrls.length})`}
          </button>
        </div>

        {inspectAssets && (
          <div className="rounded-2xl bg-[#F6F8FC] border border-[#DCE4F2] p-4 space-y-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-[#0D1B3E]">
                Verified Cache Entries ({packStatus.cacheName || 'not staged yet'})
              </span>
              <span className="font-mono-tabular text-[#42527A]">v{packStatus.version}</span>
            </div>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 font-mono-tabular text-[#42527A]">
              {packStatus.assetUrls.map((url) => (
                <li key={url} className="truncate bg-white rounded-lg border border-[#DCE4F2] px-2.5 py-1.5">
                  {url}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Shared Device Local Profiles */}
      <section
        aria-labelledby="profiles-heading"
        className="bg-white rounded-3xl border border-[#DCE4F2] p-6 space-y-5"
      >
        <div className="flex items-start gap-3">
          <Users className="w-5 h-5 text-[#1652F0] shrink-0 mt-1" aria-hidden="true" />
          <div>
            <h2 id="profiles-heading" className="font-display text-xl font-bold text-[#0D1B3E]">
              Local Learner Profiles
            </h2>
            <p className="text-xs text-[#42527A] mt-0.5">
              Nicknames separate attempts on a shared device and provide no authentication or password. Erasing one profile removes only its records.
            </p>
          </div>
        </div>

        <form onSubmit={handleAddProfile} className="flex flex-col sm:flex-row gap-2.5">
          <label htmlFor="nickname-input" className="sr-only">
            New learner local nickname
          </label>
          <input
            id="nickname-input"
            type="text"
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            placeholder="Enter local nickname (e.g., Grace or Table 3)"
            maxLength={32}
            className="flex-1 min-h-[44px] px-4 py-2 rounded-xl border border-[#DCE4F2] bg-[#F6F8FC] text-base sm:text-sm text-[#0D1B3E]"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2 rounded-xl bg-[#1652F0] hover:bg-[#0F3EC2] text-white text-sm font-semibold cursor-pointer whitespace-nowrap"
          >
            <UserPlus className="w-4 h-4" aria-hidden="true" />
            Add &amp; Switch
          </button>
        </form>

        {profileError && (
          <p role="alert" className="text-xs font-semibold text-[#9E0B4E]">
            {profileError}
          </p>
        )}

        <div className="space-y-2.5">
          {profiles.map((profile) => {
            const isActive = profile.id === activeProfile.id;
            const confirmingDelete = confirmDeleteId === profile.id;
            return (
              <div
                key={profile.id}
                className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  isActive ? 'border-[#1652F0] bg-[#1652F0]/[0.03]' : 'border-[#DCE4F2]'
                }`}
              >
                <div>
                  <p className="text-sm font-bold text-[#0D1B3E]">
                    {profile.nickname}
                    {isActive && (
                      <span className="ml-2 text-xs font-semibold text-[#1652F0]">· Active</span>
                    )}
                  </p>
                  <p className="text-xs text-[#42527A] font-mono-tabular">{profile.id}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {!isActive && (
                    <button
                      type="button"
                      onClick={() => onSwitchProfile(profile.id)}
                      className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#F6F8FC] hover:bg-[#E9EFFB] border border-[#DCE4F2] text-xs font-semibold text-[#0D1B3E] cursor-pointer"
                    >
                      {profile.id === GUEST_PROFILE_ID ? 'Resume Guest' : `Switch to ${profile.nickname}`}
                    </button>
                  )}

                  {!confirmingDelete ? (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(profile.id)}
                      aria-label={`Erase ${profile.nickname}`}
                      className="inline-flex items-center gap-1 min-h-[40px] px-3 py-1.5 rounded-xl border border-[#DCE4F2] hover:border-[#E61E78] text-xs font-semibold text-[#9E0B4E] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      {profile.id === GUEST_PROFILE_ID ? 'Clear Guest History' : 'Erase'}
                    </button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await onDeleteProfile(profile.id);
                          setConfirmDeleteId(null);
                        }}
                        className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#E61E78] text-white text-xs font-bold cursor-pointer"
                      >
                        Confirm Erase
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#DCE4F2] text-xs font-semibold text-[#42527A] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
