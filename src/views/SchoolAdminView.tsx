import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  ExternalLink,
  KeyRound,
  Link2,
  LogOut,
  Plus,
  QrCode,
  RefreshCw,
  Share2,
  ShieldCheck,
  ShieldOff,
  Trash2,
  TriangleAlert,
} from 'lucide-react';
import { BrandMark } from '../components/BrandMark';
import { LINK_PURPOSES, type LinkPurpose } from '../engine/protectedLinks';

interface InstitutionOption {
  id: string;
  organization: string;
  category: string;
  officialHost: string;
  demoOnly: boolean;
}

interface AdminSessionPayload {
  authenticated: boolean;
  name?: string;
  csrfToken?: string;
  demoMode: boolean;
  publisherEnabled: boolean;
  demoPublisherKey?: string | null;
  policyVersion?: string;
  publicBaseUrl?: string;
  institutions?: InstitutionOption[];
}

interface AdminLink {
  id: string;
  destinationUrl: string;
  destinationHost: string;
  institutionId: string;
  institutionName: string;
  purpose: LinkPurpose;
  purposeLabel: string;
  createdBy: string;
  createdAt: string;
  expiresAt: string;
  revokedAt: string | null;
  revokedBy: string | null;
  demoFixture: boolean;
  status: 'active' | 'expired' | 'revoked' | 'blocked' | 'unavailable';
  verdict: string;
  reasonCodes: string[];
  linkPath: string;
}

interface LinksPayload {
  links: AdminLink[];
  publicBaseUrl: string;
  demoMode: boolean;
  policyVersion: string;
}

interface SchoolAdminViewProps {
  onNavigate: (to: string) => void;
}

const STATUS_STYLE: Record<AdminLink['status'], string> = {
  active: 'bg-[#ECFDF5] text-[#065F46] border-[#065F46]/25',
  expired: 'bg-slate-100 text-slate-600 border-slate-300',
  revoked: 'bg-[#FDECF4] text-[#9E0B4E] border-[#E61E78]/30',
  blocked: 'bg-[#FDECF4] text-[#9E0B4E] border-[#E61E78]/30',
  unavailable: 'bg-[#FFFBEB] text-amber-800 border-amber-500/30',
};

function defaultExpiryValue(): string {
  const date = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60_000).toISOString().slice(0, 16);
}

export const SchoolAdminView: React.FC<SchoolAdminViewProps> = ({ onNavigate }) => {
  const [session, setSession] = useState<AdminSessionPayload | null>(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [links, setLinks] = useState<AdminLink[]>([]);
  const [publicBaseUrl, setPublicBaseUrl] = useState('');
  const [loadingLinks, setLoadingLinks] = useState(false);
  const [linksError, setLinksError] = useState<string | null>(null);

  const [accessKey, setAccessKey] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const [institutionId, setInstitutionId] = useState('');
  const [purpose, setPurpose] = useState<LinkPurpose>('class-portal');
  const [destinationUrl, setDestinationUrl] = useState('');
  const [expiresAt, setExpiresAt] = useState(defaultExpiryValue);
  const [createError, setCreateError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState<AdminLink | null>(null);

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [qrOpenId, setQrOpenId] = useState<string | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const institutions = session?.institutions ?? [];
  const demoMode = session?.demoMode ?? false;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const response = await fetch('/api/admin/session', {
          credentials: 'same-origin',
          cache: 'no-store',
        });
        const data = (await response.json()) as AdminSessionPayload;
        if (cancelled) return;
        setSession(data);
        if (data.authenticated && data.institutions && data.institutions.length > 0) {
          setInstitutionId((current) => current || data.institutions![0].id);
        }
      } catch {
        if (!cancelled) {
          setLoginError('Could not reach the publisher service. Check that the server is running.');
        }
      } finally {
        if (!cancelled) setSessionLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const loadLinks = useCallback(async () => {
    setLoadingLinks(true);
    setLinksError(null);
    try {
      const response = await fetch('/api/links', { credentials: 'same-origin', cache: 'no-store' });
      if (response.status === 401) {
        setSession((current) => (current ? { ...current, authenticated: false } : current));
        return;
      }
      if (!response.ok) throw new Error('Could not load links.');
      const data = (await response.json()) as LinksPayload;
      setLinks(data.links);
      setPublicBaseUrl(data.publicBaseUrl);
    } catch {
      setLinksError('Could not load published links. Try again.');
    } finally {
      setLoadingLinks(false);
    }
  }, []);

  useEffect(() => {
    if (session?.authenticated) void loadLinks();
  }, [session?.authenticated, loadLinks]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const shareUrl = useCallback(
    (link: AdminLink) => `${publicBaseUrl || window.location.origin}${link.linkPath}`,
    [publicBaseUrl]
  );

  const handleLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoggingIn(true);
    setLoginError(null);
    try {
      const response = await fetch('/api/admin/login', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accessKey, name: displayName }),
      });
      const data = (await response.json().catch(() => ({}))) as AdminSessionPayload & { error?: string };
      if (!response.ok) {
        setLoginError(data.error || 'Sign-in failed.');
        return;
      }
      setSession(data);
      setAccessKey('');
      if (data.institutions && data.institutions.length > 0) {
        setInstitutionId((current) => current || data.institutions![0].id);
      }
    } catch {
      setLoginError('Could not reach the publisher service.');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/admin/logout', { method: 'POST', credentials: 'same-origin' }).catch(() => undefined);
    setSession((current) => ({
      authenticated: false,
      demoMode: current?.demoMode ?? demoMode,
      publisherEnabled: current?.publisherEnabled ?? true,
      demoPublisherKey: current?.demoPublisherKey ?? null,
      policyVersion: current?.policyVersion,
      publicBaseUrl: current?.publicBaseUrl,
    }));
    setLinks([]);
    setCreated(null);
  };

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!session?.csrfToken) return;
    setCreating(true);
    setCreateError(null);
    setCreated(null);
    try {
      const response = await fetch('/api/links', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'x-tryfirst-csrf': session.csrfToken,
        },
        body: JSON.stringify({
          institutionId,
          purpose,
          destinationUrl,
          expiresAt: new Date(expiresAt).toISOString(),
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        link?: AdminLink;
        error?: string;
        reasonCodes?: string[];
      };
      if (!response.ok || !data.link) {
        const reasons = data.reasonCodes?.length ? ` (${data.reasonCodes.join(', ')})` : '';
        setCreateError(`${data.error || 'Could not publish that link.'}${reasons}`);
        return;
      }
      setCreated(data.link);
      setDestinationUrl('');
      setExpiresAt(defaultExpiryValue());
      setToast('Protected link published.');
      void loadLinks();
    } catch {
      setCreateError('Could not reach the publisher service.');
    } finally {
      setCreating(false);
    }
  };

  const handleCopy = async (link: AdminLink) => {
    try {
      await navigator.clipboard.writeText(shareUrl(link));
      setCopiedId(link.id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      setToast('Copy failed. Select the link text instead.');
    }
  };

  const handleShare = async (link: AdminLink) => {
    const url = shareUrl(link);
    const text = `${link.institutionName} ${link.purposeLabel}: ${url}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'TryFirst protected school link', text, url });
        return;
      } catch {
        // User cancelled or sharing unavailable; fall through to copy.
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      setToast('Share text copied. Paste it into WhatsApp or SMS.');
    } catch {
      setToast('Could not copy the share text.');
    }
  };

  const handleRevoke = async (link: AdminLink) => {
    if (!session?.csrfToken) return;
    const confirmed = window.confirm(
      `Revoke this link now? Students who open it will see an unavailable screen immediately.`
    );
    if (!confirmed) return;
    setRevokingId(link.id);
    try {
      const response = await fetch(`/api/links/${encodeURIComponent(link.id)}/revoke`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'x-tryfirst-csrf': session.csrfToken },
      });
      if (!response.ok) {
        setToast('Could not revoke that link.');
        return;
      }
      setToast('Link revoked.');
      void loadLinks();
    } finally {
      setRevokingId(null);
    }
  };

  const sortedLinks = useMemo(
    () => [...links].sort((a, b) => Number(b.demoFixture) - Number(a.demoFixture) || b.createdAt.localeCompare(a.createdAt)),
    [links]
  );

  if (sessionLoading) {
    return (
      <div className="min-h-screen bg-[#F6F8FC] flex flex-col items-center justify-center gap-3 p-6">
        <BrandMark iconOnly sizePx={38} />
        <p className="font-display font-bold">Loading the school dashboard…</p>
      </div>
    );
  }

  if (!session?.authenticated) {
    return (
      <div className="min-h-screen bg-[#F6F8FC] text-[#0D1B3E]">
        <header className="border-b border-[#DCE4F2] bg-white">
          <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-2 -ml-2 rounded-xl text-xs font-bold cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              TryFirst
            </button>
            <div className="flex items-center gap-2">
              <BrandMark iconOnly sizePx={30} />
              <span className="font-display font-extrabold text-sm">School publisher</span>
            </div>
          </div>
        </header>

        <main className="max-w-md mx-auto px-4 py-8 space-y-4">
          <div className="space-y-1">
            <h1 className="font-display text-2xl font-extrabold">Publish a protected class link</h1>
            <p className="text-sm text-[#42527A] leading-relaxed">
              Sign in with the school publisher key. Students never need an account or app.
            </p>
          </div>

          {session?.publisherEnabled === false && (
            <div className="rounded-2xl border border-amber-500/40 bg-[#FFFBEB] p-4 text-sm text-amber-900">
              The publisher dashboard is disabled. Ask the deployment owner to set
              <code className="font-mono-tabular"> TRYFIRST_PUBLISHER_KEY </code>
              on the server.
            </div>
          )}

          <form onSubmit={handleLogin} className="bg-white border border-[#DCE4F2] rounded-3xl p-5 space-y-3">
            <div>
              <label htmlFor="admin-name" className="block text-xs font-bold mb-1.5">
                Your name (recorded on published links)
              </label>
              <input
                id="admin-name"
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                placeholder="e.g. Teacher Sarah"
                className="w-full min-h-[46px] rounded-xl border border-[#DCE4F2] bg-[#F6F8FC] px-3.5 text-base"
              />
            </div>
            <div>
              <label htmlFor="admin-key" className="block text-xs font-bold mb-1.5">
                School publisher key
              </label>
              <input
                id="admin-key"
                type="password"
                autoComplete="current-password"
                value={accessKey}
                onChange={(event) => setAccessKey(event.target.value)}
                placeholder="Enter key"
                className="w-full min-h-[46px] rounded-xl border border-[#DCE4F2] bg-[#F6F8FC] px-3.5 text-base"
              />
            </div>
            {session?.demoPublisherKey && (
              <p className="text-[11px] text-[#00687C] bg-[#E6F9FC] rounded-xl p-2.5">
                Development demo key: <strong className="font-mono-tabular">{session.demoPublisherKey}</strong>. This
                key is disabled in production.
              </p>
            )}
            {loginError && <p className="text-xs font-semibold text-[#9E0B4E]">{loginError}</p>}
            <button
              type="submit"
              disabled={loggingIn || session?.publisherEnabled === false}
              className="inline-flex items-center justify-center gap-2 min-h-[50px] w-full px-4 rounded-xl bg-[#1652F0] hover:bg-[#0F3EC2] disabled:opacity-60 text-white text-sm font-extrabold cursor-pointer"
            >
              <KeyRound className="w-4 h-4" aria-hidden="true" />
              {loggingIn ? 'Signing in…' : 'Open dashboard'}
            </button>
          </form>

          <div className="rounded-2xl border border-[#DCE4F2] bg-white p-4 text-xs text-[#42527A] space-y-1.5">
            <p className="font-bold text-[#0D1B3E]">What this dashboard can do</p>
            <p>Publish links only on an institution&apos;s reviewed host. Mismatched hosts are rejected.</p>
            <p>See share links, download QR codes, change expiry at publish time, and revoke immediately.</p>
            <p>Directory changes are not available here; they require code review by the G2T team.</p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('/check')}
            className="inline-flex items-center justify-center gap-2 min-h-[46px] w-full rounded-xl border border-[#DCE4F2] bg-white text-xs font-bold cursor-pointer"
          >
            <Link2 className="w-4 h-4" aria-hidden="true" />
            Open the student link checker
          </button>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F6F8FC] text-[#0D1B3E]">
      <header className="border-b border-[#DCE4F2] bg-white">
        <div className="max-w-5xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <BrandMark iconOnly sizePx={32} />
            <div className="min-w-0">
              <p className="font-display font-extrabold text-sm leading-tight truncate">School publisher</p>
              <p className="text-[11px] text-[#42527A] truncate">
                {session.name} · policy {session.policyVersion}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {demoMode && (
              <span className="text-[10px] font-extrabold uppercase px-2 py-1 rounded-md bg-[#FFFBEB] text-amber-800 border border-amber-500/30">
                Demo mode
              </span>
            )}
            <button
              type="button"
              onClick={() => onNavigate('/check')}
              className="min-h-[40px] px-3 rounded-xl border border-[#DCE4F2] text-xs font-bold cursor-pointer"
            >
              Student checker
            </button>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl border border-[#DCE4F2] text-xs font-bold cursor-pointer"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-5 pb-12 space-y-5">
        {toast && (
          <div
            role="status"
            className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 bg-[#0D1B3E] text-white text-xs font-semibold px-4 py-3 rounded-xl shadow-lg"
          >
            {toast}
          </div>
        )}

        <div className="rounded-2xl border border-[#00A8C6]/30 bg-[#E6F9FC] p-4 text-xs text-[#00687C] leading-relaxed">
          <p className="font-bold text-[#0D1B3E] mb-1">How protected links work</p>
          A student who taps a link opens the TryFirst check page first. Nobody contacts the destination until the
          student taps Continue after a green result. Revoking a link takes effect on the next open.
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] gap-5 items-start">
          <section className="bg-white border border-[#DCE4F2] rounded-3xl p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#1652F0]" aria-hidden="true" />
              <h2 className="font-display text-lg font-extrabold">Publish a link</h2>
            </div>

            <form onSubmit={handleCreate} className="space-y-3">
              <div>
                <label htmlFor="link-institution" className="block text-xs font-bold mb-1.5">
                  Reviewed institution
                </label>
                <select
                  id="link-institution"
                  value={institutionId}
                  onChange={(event) => setInstitutionId(event.target.value)}
                  className="w-full min-h-[46px] rounded-xl border border-[#DCE4F2] bg-[#F6F8FC] px-3 text-sm"
                >
                  {institutions.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.organization} · {entry.officialHost}
                      {entry.demoOnly ? ' (demo)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="link-purpose" className="block text-xs font-bold mb-1.5">
                  Purpose
                </label>
                <select
                  id="link-purpose"
                  value={purpose}
                  onChange={(event) => setPurpose(event.target.value as LinkPurpose)}
                  className="w-full min-h-[46px] rounded-xl border border-[#DCE4F2] bg-[#F6F8FC] px-3 text-sm"
                >
                  {LINK_PURPOSES.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="link-destination" className="block text-xs font-bold mb-1.5">
                  Public destination (HTTPS only)
                </label>
                <input
                  id="link-destination"
                  type="url"
                  value={destinationUrl}
                  onChange={(event) => setDestinationUrl(event.target.value)}
                  placeholder={
                    institutions.find((entry) => entry.id === institutionId)?.officialHost === 'example.com'
                      ? 'https://example.com/classroom'
                      : `https://${institutions.find((entry) => entry.id === institutionId)?.officialHost ?? 'school.ac.ug'}/`
                  }
                  className="w-full min-h-[46px] rounded-xl border border-[#DCE4F2] bg-[#F6F8FC] px-3.5 text-base"
                />
                <p className="text-[11px] text-[#42527A] mt-1">
                  Must match the selected host exactly. Do not include passwords, tokens, email addresses or phone
                  numbers.
                </p>
              </div>

              <div>
                <label htmlFor="link-expiry" className="block text-xs font-bold mb-1.5">
                  Expires
                </label>
                <input
                  id="link-expiry"
                  type="datetime-local"
                  value={expiresAt}
                  onChange={(event) => setExpiresAt(event.target.value)}
                  className="w-full min-h-[46px] rounded-xl border border-[#DCE4F2] bg-[#F6F8FC] px-3 text-sm"
                />
              </div>

              {createError && (
                <p role="alert" className="text-xs font-semibold text-[#9E0B4E] bg-[#FDECF4] rounded-xl p-3">
                  {createError}
                </p>
              )}

              <button
                type="submit"
                disabled={creating || !institutionId || !destinationUrl || !expiresAt}
                className="inline-flex items-center justify-center gap-2 min-h-[50px] w-full px-4 rounded-xl bg-[#1652F0] hover:bg-[#0F3EC2] disabled:opacity-60 text-white text-sm font-extrabold cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                {creating ? 'Publishing…' : 'Publish protected link'}
              </button>
            </form>

            {created && (
              <div className="rounded-2xl border border-[#065F46]/35 bg-[#ECFDF5] p-4 space-y-2 text-xs">
                <p className="font-extrabold text-[#065F46] uppercase tracking-wide">Link published</p>
                <p className="break-all font-mono-tabular font-bold text-[#0D1B3E]">{shareUrl(created)}</p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void handleCopy(created)}
                    className="inline-flex items-center gap-1.5 min-h-[42px] px-3 rounded-xl bg-white border border-[#DCE4F2] font-bold cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    {copiedId === created.id ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleShare(created)}
                    className="inline-flex items-center gap-1.5 min-h-[42px] px-3 rounded-xl bg-white border border-[#DCE4F2] font-bold cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Share
                  </button>
                  <a
                    href={`/api/links/${created.id}/qr.svg`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 min-h-[42px] px-3 rounded-xl bg-white border border-[#DCE4F2] font-bold"
                  >
                    <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                    QR code
                  </a>
                  <a
                    href={`/v/${created.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 min-h-[42px] px-3 rounded-xl bg-white border border-[#DCE4F2] font-bold"
                  >
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    Preview
                  </a>
                </div>
              </div>
            )}
          </section>

          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-extrabold">Published links</h2>
                <p className="text-[11px] text-[#42527A]">
                  Link ids are opaque. The destination is shown only to signed-in publishers.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadLinks()}
                disabled={loadingLinks}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl border border-[#DCE4F2] bg-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingLinks ? 'animate-spin' : ''}`} aria-hidden="true" />
                Refresh
              </button>
            </div>

            {linksError && <p className="text-xs font-semibold text-[#9E0B4E]">{linksError}</p>}

            {!loadingLinks && sortedLinks.length === 0 && (
              <div className="bg-white border border-[#DCE4F2] rounded-2xl p-5 text-sm text-[#42527A]">
                No protected links yet. Publish one on the left.
              </div>
            )}

            <div className="space-y-3">
              {sortedLinks.map((link) => {
                const url = shareUrl(link);
                return (
                  <article key={link.id} className="bg-white border border-[#DCE4F2] rounded-2xl p-4 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 space-y-0.5">
                        <p className="font-bold text-sm truncate">{link.institutionName}</p>
                        <p className="text-[11px] text-[#42527A]">
                          {link.purposeLabel} · {link.destinationHost}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {link.demoFixture && (
                          <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md bg-[#FFFBEB] text-amber-800 border border-amber-500/30">
                            Fixture
                          </span>
                        )}
                        <span
                          className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md border ${STATUS_STYLE[link.status]}`}
                        >
                          {link.status}
                        </span>
                      </div>
                    </div>

                    <div className="rounded-xl bg-[#F6F8FC] border border-[#DCE4F2] p-2.5 text-[11px] space-y-1">
                      <p className="font-mono-tabular break-all font-bold">{url}</p>
                      <p className="text-[#42527A] break-all">
                        {link.destinationUrl}
                      </p>
                      <p className="text-[#42527A]">
                        Expires {new Date(link.expiresAt).toLocaleString()} · published by {link.createdBy}
                      </p>
                      {link.revokedAt && (
                        <p className="text-[#9E0B4E] font-semibold">
                          Revoked {new Date(link.revokedAt).toLocaleString()} by {link.revokedBy}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => void handleCopy(link)}
                        className="inline-flex items-center gap-1.5 min-h-[42px] px-3 rounded-xl border border-[#DCE4F2] text-xs font-bold cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        {copiedId === link.id ? 'Copied' : 'Copy link'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleShare(link)}
                        className="inline-flex items-center gap-1.5 min-h-[42px] px-3 rounded-xl border border-[#DCE4F2] text-xs font-bold cursor-pointer"
                      >
                        <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Share
                      </button>
                      <button
                        type="button"
                        onClick={() => setQrOpenId((current) => (current === link.id ? null : link.id))}
                        aria-expanded={qrOpenId === link.id}
                        className="inline-flex items-center gap-1.5 min-h-[42px] px-3 rounded-xl border border-[#DCE4F2] text-xs font-bold cursor-pointer"
                      >
                        <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                        QR code
                      </button>
                      <a
                        href={`/v/${link.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 min-h-[42px] px-3 rounded-xl border border-[#DCE4F2] text-xs font-bold"
                      >
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        Preview
                      </a>
                      {link.status !== 'revoked' && (
                        <button
                          type="button"
                          onClick={() => void handleRevoke(link)}
                          disabled={revokingId === link.id}
                          className="inline-flex items-center gap-1.5 min-h-[42px] px-3 rounded-xl border border-[#E61E78]/35 bg-[#FDECF4] text-[#9E0B4E] text-xs font-bold cursor-pointer disabled:opacity-60"
                        >
                          {link.status === 'active' || link.status === 'blocked' ? (
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <ShieldOff className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          {revokingId === link.id ? 'Revoking…' : 'Revoke'}
                        </button>
                      )}
                    </div>

                    {qrOpenId === link.id && (
                      <div className="rounded-xl border border-[#DCE4F2] p-3 flex flex-col sm:flex-row items-center gap-3">
                        <img
                          src={`/api/links/${link.id}/qr.svg`}
                          alt={`QR code for the protected link ${link.institutionName}`}
                          className="w-40 h-40 border border-[#DCE4F2] rounded-xl bg-white"
                        />
                        <div className="space-y-2 text-xs text-[#42527A]">
                          <p className="font-bold text-[#0D1B3E]">Print or share this QR code.</p>
                          <p>It opens the TryFirst check page, not the destination directly.</p>
                          <a
                            href={`/api/links/${link.id}/qr.svg?download=1`}
                            className="inline-flex items-center gap-1.5 min-h-[42px] px-3 rounded-xl border border-[#DCE4F2] font-bold text-[#0D1B3E]"
                          >
                            <Download className="w-3.5 h-3.5" aria-hidden="true" />
                            Download QR
                          </a>
                        </div>
                      </div>
                    )}

                    {link.status === 'blocked' && (
                      <p className="text-[11px] text-[#9E0B4E] flex items-start gap-1.5">
                        <TriangleAlert className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />
                        This fixture resolves to a blocked screen. It cannot be created through the publish form.
                      </p>
                    )}
                  </article>
                );
              })}
            </div>

            {!session.publicBaseUrl && (
              <p className="text-[11px] text-[#42527A]">
                Public address falls back to the current browser origin for QR codes and share text.
              </p>
            )}
          </section>
        </div>

        {demoMode && (
          <section className="bg-white border border-[#DCE4F2] rounded-2xl p-4 text-xs text-[#42527A] space-y-2">
            <p className="font-bold text-[#0D1B3E] flex items-center gap-1.5">
              <Check className="w-4 h-4 text-[#065F46]" aria-hidden="true" />
              Demo fixtures for judges
            </p>
            <p>Green: <code className="font-mono-tabular">/v/demo-green-class-portal</code></p>
            <p>Pink: <code className="font-mono-tabular">/v/demo-blocked-lookalike</code></p>
            <p>Expired: <code className="font-mono-tabular">/v/demo-expired-class-link</code></p>
            <p>Revoked: <code className="font-mono-tabular">/v/demo-revoked-class-link</code></p>
            <p>Revoke the green fixture to show that the next open changes immediately.</p>
          </section>
        )}
      </main>
    </div>
  );
};
