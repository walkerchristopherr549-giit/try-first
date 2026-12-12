import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  ExternalLink,
  Flag,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  ShieldQuestion,
  TimerOff,
} from 'lucide-react';
import { BrandMark } from '../components/BrandMark';
import type { LinkReasonCode, ProtectedVerdict } from '../engine/protectedLinks';

interface PublicLinkView {
  id: string;
  verdict: ProtectedVerdict;
  reasonCodes: LinkReasonCode[];
  policyVersion: string;
  checkedAt: string;
  institution: {
    id: string;
    organization: string;
    category: string;
    officialHost: string;
  } | null;
  purpose: string;
  purposeLabel: string;
  createdAt: string;
  expiresAt: string;
  destinationHost: string;
  linkPath: string;
  continueToken?: string;
}

interface ProtectedLinkViewProps {
  linkId: string;
  notice?: string;
}

const NOTICE_COPY: Record<string, string> = {
  expired: 'This link expired before it was opened. Ask your teacher for a new link.',
  revoked: 'Your school revoked this link. Ask your teacher for a new link.',
  missing: 'This link does not exist. Check that the whole message was copied.',
  blocked: 'The destination did not pass the safety check. Do not continue.',
  invalid_token:
    'Your previous confirmation expired. The link was checked again — review the result before tapping Continue.',
  unavailable: 'This link cannot be checked right now. Try again or ask your teacher for a new link.',
  invalid_link: 'That protected link is not valid. Open the original message again.',
};

const REASON_LABELS: Partial<Record<LinkReasonCode, string>> = {
  registered_school_link: 'Destination matches the host your school registered.',
  school_host_mismatch: 'Destination is not on the host registered for this institution.',
  scam_signal: 'The address shows a phishing, lookalike or fee-trap signal.',
  credential_lure: 'The address asks for a PIN, OTP or password-style value.',
  destination_invalid: 'The saved destination is not a complete web address.',
  https_required: 'The saved destination does not use HTTPS.',
  credentials_in_url: 'The address hides a username or password before the host.',
  ip_address_host: 'The address uses a raw IP number instead of a domain.',
  punycode_host: 'The address uses an internationalized lookalike host.',
  private_host: 'The address points at a private or local host.',
  port_not_allowed: 'The address uses a non-standard network port.',
  private_data_in_url: 'The address appears to contain private information.',
  institution_unknown: 'The institution is no longer in the reviewed directory.',
  link_expired: 'The link passed its expiry time.',
  link_revoked: 'School staff revoked this link.',
  link_missing: 'No stored link matches this address.',
  directory_stale: 'The reviewed directory could not be confirmed.',
  offline: 'The check could not reach the service.',
};

function verdictCopy(verdict: ProtectedVerdict, institutionName: string | null) {
  switch (verdict) {
    case 'green':
      return {
        kicker: 'Approved school link',
        heading: 'Safe to proceed',
        message: `This link matches the ${institutionName ?? 'school'} destination your school approved.`,
        tone: 'green' as const,
        Icon: ShieldCheck,
      };
    case 'blocked':
      return {
        kicker: 'Blocked by TryFirst',
        heading: 'Not safe to proceed',
        message: 'This link goes somewhere else. Do not pay or enter your password.',
        tone: 'pink' as const,
        Icon: ShieldAlert,
      };
    case 'uncertain':
      return {
        kicker: 'Insufficient evidence',
        heading: 'We couldn’t confirm this link',
        message: 'Ask your teacher for a new link before sharing any details.',
        tone: 'amber' as const,
        Icon: ShieldQuestion,
      };
    default:
      return {
        kicker: 'Link unavailable',
        heading: 'This link has expired',
        message: 'Ask your teacher to share a new link.',
        tone: 'slate' as const,
        Icon: TimerOff,
      };
  }
}

function unavailableHeading(notice: string | undefined, reasons: LinkReasonCode[]): string {
  if (notice === 'revoked' || reasons.includes('link_revoked')) return 'This link was revoked';
  if (notice === 'missing' || reasons.includes('link_missing')) return 'This link does not exist';
  if (notice === 'expired' || reasons.includes('link_expired')) return 'This link has expired';
  if (reasons.includes('institution_unknown')) return 'This school link is unavailable';
  return 'This link has expired';
}

const TONE_CLASSES = {
  green: {
    panel: 'bg-[#ECFDF5] border-[#065F46]/35',
    kicker: 'text-[#065F46]',
    heading: 'text-[#0D1B3E]',
    button: 'bg-[#065F46] hover:bg-[#054E3A] text-white',
    iconWrap: 'bg-[#065F46] text-white',
  },
  pink: {
    panel: 'bg-[#FDECF4] border-[#E61E78]/40',
    kicker: 'text-[#9E0B4E]',
    heading: 'text-[#0D1B3E]',
    button: 'bg-[#1652F0] hover:bg-[#0F3EC2] text-white',
    iconWrap: 'bg-[#E61E78] text-white',
  },
  amber: {
    panel: 'bg-[#FFFBEB] border-amber-500/40',
    kicker: 'text-amber-800',
    heading: 'text-[#0D1B3E]',
    button: 'bg-[#1652F0] hover:bg-[#0F3EC2] text-white',
    iconWrap: 'bg-amber-500 text-white',
  },
  slate: {
    panel: 'bg-slate-50 border-slate-300',
    kicker: 'text-slate-600',
    heading: 'text-[#0D1B3E]',
    button: 'bg-[#1652F0] hover:bg-[#0F3EC2] text-white',
    iconWrap: 'bg-slate-500 text-white',
  },
};

export const ProtectedLinkView: React.FC<ProtectedLinkViewProps> = ({ linkId, notice }) => {
  const [view, setView] = useState<PublicLinkView | null>(null);
  const [loading, setLoading] = useState(true);
  const [networkError, setNetworkError] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setNetworkError(false);
    try {
      const response = await fetch(`/api/public/links/${encodeURIComponent(linkId)}`, {
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = (await response.json()) as PublicLinkView;
      setView(data);
    } catch {
      setView(null);
      setNetworkError(true);
    } finally {
      setLoading(false);
    }
  }, [linkId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!loading && (view || networkError)) {
      headingRef.current?.focus();
    }
  }, [loading, view, networkError]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F6F8FC] flex flex-col items-center justify-center gap-3 p-6">
        <BrandMark iconOnly sizePx={40} />
        <p className="font-display font-extrabold text-lg text-[#0D1B3E]">Checking this school link…</p>
        <p className="text-sm text-[#42527A] text-center max-w-xs">
          TryFirst is checking the address only. It has not opened the website.
        </p>
      </div>
    );
  }

  if (networkError) {
    return (
      <div className="min-h-screen bg-[#F6F8FC] px-4 py-8">
        <div className="max-w-md mx-auto space-y-5">
          <div className="flex items-center gap-2">
            <BrandMark iconOnly sizePx={32} />
            <span className="font-display font-extrabold text-[#0D1B3E]">TryFirst Link Guard</span>
          </div>
          <section className="bg-white border border-[#DCE4F2] rounded-3xl p-6 space-y-4" role="alert">
            <div className="w-12 h-12 rounded-2xl bg-[#E6F9FC] text-[#00687C] flex items-center justify-center">
              <AlertTriangle className="w-6 h-6" aria-hidden="true" />
            </div>
            <h1 tabIndex={-1} ref={headingRef} className="font-display text-2xl font-extrabold text-[#0D1B3E]">
              We couldn’t check this link
            </h1>
            <p className="text-sm text-[#42527A] leading-relaxed">
              You may be offline. Try again when you have a connection. An old success screen is never reused as proof.
            </p>
            <button
              type="button"
              onClick={() => void load()}
              className="inline-flex items-center justify-center gap-2 min-h-[48px] w-full px-4 rounded-xl bg-[#1652F0] hover:bg-[#0F3EC2] text-white text-sm font-bold cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              Try again
            </button>
            <a
              href="/check"
              className="inline-flex items-center justify-center gap-2 min-h-[44px] w-full px-4 rounded-xl border border-[#DCE4F2] text-[#0D1B3E] text-sm font-bold"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              Open the link checker
            </a>
          </section>
        </div>
      </div>
    );
  }

  if (!view) return null;

  const copy = verdictCopy(view.verdict, view.institution?.organization ?? null);
  const tone = TONE_CLASSES[copy.tone];
  const heading = view.verdict === 'unavailable' ? unavailableHeading(notice, view.reasonCodes) : copy.heading;
  const noticeText = notice ? NOTICE_COPY[notice] : '';
  const isGreen = view.verdict === 'green' && Boolean(view.continueToken);
  const reportText = [
    'TryFirst link report',
    `Link ID: ${view.id}`,
    `Result: ${view.verdict}`,
    `Reason codes: ${view.reasonCodes.join(', ')}`,
    `Checked: ${view.checkedAt}`,
    `Policy: ${view.policyVersion}`,
    'This report does not include my name, phone number or the website address.',
  ].join('\n');

  const handleReportCopy = async () => {
    try {
      await navigator.clipboard.writeText(reportText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F8FC] text-[#0D1B3E]">
      <header className="border-b border-[#DCE4F2] bg-white">
        <div className="max-w-md mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
          <div className="flex items-center gap-2 min-w-0">
            <BrandMark iconOnly sizePx={30} />
            <span className="font-display font-extrabold text-sm whitespace-nowrap">TryFirst Link Guard</span>
          </div>
          <span className="text-[10px] font-extrabold uppercase tracking-wide text-[#00687C] bg-[#E6F9FC] px-2 py-1 rounded-md whitespace-nowrap">
            Checked before opening
          </span>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 py-5 pb-10 space-y-4">
        <section
          aria-live="polite"
          className={`rounded-3xl border p-5 space-y-4 ${tone.panel}`}
        >
          <div className="flex items-start gap-3">
            <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${tone.iconWrap}`}>
              <copy.Icon className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="min-w-0 space-y-1">
              <p className={`text-[11px] font-extrabold uppercase tracking-wide ${tone.kicker}`}>
                {view.verdict === 'unavailable' ? 'Unavailable' : copy.kicker}
              </p>
              <h1
                ref={headingRef}
                tabIndex={-1}
                className="font-display text-2xl font-extrabold leading-tight text-[#0D1B3E]"
              >
                {heading}
              </h1>
            </div>
          </div>
          <p className="text-sm leading-relaxed text-[#42527A]">
            {view.verdict === 'unavailable'
              ? notice === 'revoked'
                ? 'Your school cancelled this link. Ask your teacher to share a new one.'
                : 'Ask your teacher to share a new link before you continue.'
              : copy.message}
          </p>

          {noticeText && (
            <p className="text-xs font-semibold text-[#0D1B3E] bg-white/70 border border-[#0D1B3E]/10 rounded-xl p-3">
              {noticeText}
            </p>
          )}

          {view.institution && (
            <div className="text-xs text-[#42527A] space-y-0.5">
              <p className="font-bold text-[#0D1B3E]">{view.institution.organization}</p>
              <p>
                {view.purposeLabel} · checked {new Date(view.checkedAt).toLocaleString()}
              </p>
            </div>
          )}
        </section>

        {isGreen ? (
          <form action={`/v/${encodeURIComponent(view.id)}/continue`} method="post" className="space-y-2.5">
            <input type="hidden" name="token" value={view.continueToken} />
            <button
              type="submit"
              className={`inline-flex items-center justify-center gap-2 min-h-[52px] w-full px-5 rounded-2xl text-sm font-extrabold cursor-pointer ${tone.button}`}
            >
              Continue to class
              <ExternalLink className="w-4 h-4" aria-hidden="true" />
            </button>
            <a
              href="/check"
              className="inline-flex items-center justify-center gap-2 min-h-[48px] w-full px-4 rounded-2xl border border-[#DCE4F2] bg-white text-sm font-bold text-[#0D1B3E]"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              Go back
            </a>
          </form>
        ) : view.verdict === 'uncertain' ? (
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => void load()}
              className={`inline-flex items-center justify-center gap-2 min-h-[52px] w-full px-5 rounded-2xl text-sm font-extrabold cursor-pointer ${tone.button}`}
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              Try again
            </button>
            <a
              href="/check"
              className="inline-flex items-center justify-center gap-2 min-h-[48px] w-full px-4 rounded-2xl border border-[#DCE4F2] bg-white text-sm font-bold text-[#0D1B3E]"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              Go back
            </a>
          </div>
        ) : (
          <div className="space-y-2.5">
            <a
              href="/check"
              className="inline-flex items-center justify-center gap-2 min-h-[52px] w-full px-5 rounded-2xl bg-[#1652F0] hover:bg-[#0F3EC2] text-white text-sm font-extrabold"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              Go back
            </a>
            {view.verdict === 'blocked' && (
              <button
                type="button"
                onClick={() => setReportOpen((open) => !open)}
                className="inline-flex items-center justify-center gap-2 min-h-[48px] w-full px-4 rounded-2xl border border-[#DCE4F2] bg-white text-sm font-bold text-[#0D1B3E] cursor-pointer"
                aria-expanded={reportOpen}
              >
                <Flag className="w-4 h-4 text-[#9E0B4E]" aria-hidden="true" />
                Report link
              </button>
            )}
          </div>
        )}

        {reportOpen && (
          <section className="bg-white border border-[#DCE4F2] rounded-2xl p-4 space-y-3 text-xs">
            <p className="font-bold text-[#0D1B3E]">A report will contain only:</p>
            <pre className="whitespace-pre-wrap font-mono-tabular text-[11px] leading-relaxed bg-[#F6F8FC] border border-[#DCE4F2] rounded-xl p-3 text-[#42527A]">
              {reportText}
            </pre>
            <p className="text-[#42527A]">
              It is not sent automatically. Copy it and give it to your teacher or the G2T team.
            </p>
            <button
              type="button"
              onClick={() => void handleReportCopy()}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl border border-[#DCE4F2] bg-[#F6F8FC] text-xs font-bold text-[#0D1B3E] cursor-pointer"
            >
              <Copy className="w-4 h-4" aria-hidden="true" />
              {copied ? 'Copied report' : 'Copy report'}
            </button>
          </section>
        )}

        <details className="bg-white border border-[#DCE4F2] rounded-2xl px-4 py-3 text-xs text-[#42527A]">
          <summary className="flex items-center gap-2 font-bold text-[#0D1B3E] cursor-pointer min-h-[32px]">
            <ChevronDown className="w-4 h-4" aria-hidden="true" />
            See details
          </summary>
          <div className="pt-3 space-y-2.5">
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5">
              <dt className="font-semibold text-[#0D1B3E]">Result</dt>
              <dd className="uppercase font-bold">{view.verdict}</dd>
              <dt className="font-semibold text-[#0D1B3E]">Destination host</dt>
              <dd className="break-all">{view.destinationHost || 'Not available'}</dd>
              {view.institution && (
                <>
                  <dt className="font-semibold text-[#0D1B3E]">Approved host</dt>
                  <dd className="break-all">{view.institution.officialHost}</dd>
                </>
              )}
              <dt className="font-semibold text-[#0D1B3E]">Purpose</dt>
              <dd>{view.purposeLabel}</dd>
              <dt className="font-semibold text-[#0D1B3E]">Expires</dt>
              <dd>{view.expiresAt ? new Date(view.expiresAt).toLocaleString() : 'Not available'}</dd>
              <dt className="font-semibold text-[#0D1B3E]">Checked</dt>
              <dd>{new Date(view.checkedAt).toLocaleString()}</dd>
              <dt className="font-semibold text-[#0D1B3E]">Policy</dt>
              <dd>{view.policyVersion}</dd>
            </dl>
            <div>
              <p className="font-semibold text-[#0D1B3E] mb-1">What the check found</p>
              <ul className="space-y-1">
                {view.reasonCodes.map((reason) => (
                  <li key={reason} className="flex items-start gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[#00687C]" aria-hidden="true" />
                    <span>{REASON_LABELS[reason] ?? reason}</span>
                  </li>
                ))}
              </ul>
            </div>
            <p className="flex items-start gap-1.5 text-[11px]">
              <Clock className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />
              TryFirst checked the saved address only. It did not open, preview or fetch the website. A green result
              means the stated checks passed, not that a website is completely safe.
            </p>
            <p className="flex items-start gap-1.5 text-[11px]">
              <ShieldAlert className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />
              After you leave TryFirst, the website can change. This page cannot control that later navigation.
            </p>
          </div>
        </details>
      </main>
    </div>
  );
};
