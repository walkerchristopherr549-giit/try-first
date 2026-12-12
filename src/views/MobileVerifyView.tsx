import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  ExternalLink,
  Globe,
  Lock,
  Mail,
  Phone,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Unlock,
} from 'lucide-react';
import {
  extractLinkFromSharedInput,
  inspectUrl,
  type LinkInspectionResult,
} from '../engine/linkGuard';
import { BrandMark } from '../components/BrandMark';

interface CompanyLookupResult {
  url: string;
  companyName: string | null;
  localVerdict: 'safe' | 'caution' | 'danger';
  proceedDecision: 'safe_to_proceed' | 'caution_verify' | 'do_not_proceed';
  isHostedJobScamSignal: boolean;
  officialWebsite: string | null;
  careersUrl: string | null;
  phones: string[];
  emails: string[];
  domainMatchesCompany: boolean | null;
  liveStatus: 'idle' | 'checking' | 'registry' | 'verified' | 'unavailable' | 'error';
  liveMessage: string;
  sources: { title: string; uri: string }[];
}

interface MobileVerifyViewProps {
  sharedUrl?: string;
  sharedText?: string;
  sharedTitle?: string;
  sharedCompany?: string;
  onNavigate: (to: string) => void;
}

const MOBILE_QUICK_TESTS = [
  {
    label: 'WhatsApp Stanbic Job',
    message:
      'Urgent! Stanbic Bank Uganda graduate shortlist open! Submit National ID here: https://stanbic-recruitment-ug.vercel.app/shortlist',
  },
  {
    label: 'SMS MTN MoMo Bonus',
    message:
      'Claim your MTN MoMo UGX 150,000 bonus now by verifying PIN: http://mtn-momo-promo.claim-ug.xyz/verify-pin',
  },
  {
    label: 'Official MTN Careers',
    message: 'Apply directly on MTN Uganda website: https://www.mtn.co.ug/careers/',
  },
];

function buildInitialLookup(local: LinkInspectionResult | null): CompanyLookupResult {
  if (!local || !local.valid) {
    return {
      url: '',
      companyName: null,
      localVerdict: 'caution',
      proceedDecision: 'caution_verify',
      isHostedJobScamSignal: false,
      officialWebsite: null,
      careersUrl: null,
      phones: [],
      emails: [],
      domainMatchesCompany: null,
      liveStatus: 'idle',
      liveMessage: '',
      sources: [],
    };
  }
  return {
    url: local.normalizedUrl,
    companyName: local.matchedOfficial?.organization ?? local.detectedCompanyHint ?? null,
    localVerdict: local.verdict,
    proceedDecision: local.proceedDecision,
    isHostedJobScamSignal: local.isHostedJobScamSignal,
    officialWebsite: local.matchedOfficial?.officialUrl ?? null,
    careersUrl: local.matchedOfficial?.careersUrl ?? null,
    phones: local.matchedOfficial?.contacts.phones ?? [],
    emails: local.matchedOfficial?.contacts.emails ?? [],
    domainMatchesCompany: local.matchedOfficial && local.verdict === 'safe' ? true : null,
    liveStatus: local.matchedOfficial ? 'registry' : 'checking',
    liveMessage: local.matchedOfficial
      ? local.matchedOfficial.notes
      : 'Checking official company website and contact details...',
    sources: [],
  };
}

export const MobileVerifyView: React.FC<MobileVerifyViewProps> = ({
  sharedUrl,
  sharedText,
  sharedTitle,
  sharedCompany,
  onNavigate,
}) => {
  const initialExtracted = useMemo(
    () =>
      extractLinkFromSharedInput({
        url: sharedUrl,
        text: sharedText,
        title: sharedTitle,
        company: sharedCompany,
      }),
    [sharedUrl, sharedText, sharedTitle, sharedCompany]
  );

  const [rawInput, setRawInput] = useState(
    () =>
      [sharedTitle, sharedText, sharedUrl]
        .filter(Boolean)
        .join(' ')
        .trim()
  );
  const [companyInput, setCompanyInput] = useState(() => initialExtracted.companyHint);
  const [activeUrl, setActiveUrl] = useState(() => initialExtracted.url);
  const [inspected, setInspected] = useState<LinkInspectionResult | null>(() =>
    initialExtracted.hasUrl ? inspectUrl(initialExtracted.url, initialExtracted.companyHint) : null
  );
  const [companyLookup, setCompanyLookup] = useState<CompanyLookupResult>(() =>
    buildInitialLookup(
      initialExtracted.hasUrl ? inspectUrl(initialExtracted.url, initialExtracted.companyHint) : null
    )
  );
  const [verifyingStep, setVerifyingStep] = useState(false);
  const [clipboardError, setClipboardError] = useState<string | null>(null);
  const [copiedReal, setCopiedReal] = useState(false);
  const [noLinkNotice, setNoLinkNotice] = useState(
    () => Boolean((sharedText || sharedTitle || sharedUrl) && !initialExtracted.hasUrl)
  );
  const seqRef = useRef(0);

  const runLiveLookup = useCallback(
    async (urlToCheck: string, hint: string, local: LinkInspectionResult) => {
      const seq = ++seqRef.current;
      const base = buildInitialLookup(local);
      setCompanyLookup({
        ...base,
        liveStatus: 'checking',
        liveMessage: 'Checking official company website, phone numbers, and email contacts...',
      });

      try {
        const resp = await fetch('/api/extension/verify-company', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            url: urlToCheck,
            companyHint: hint || local.detectedCompanyHint || '',
          }),
        });
        if (!resp.ok) {
          const errBody = (await resp.json().catch(() => ({}))) as Partial<CompanyLookupResult>;
          if (seqRef.current !== seq) return;
          setCompanyLookup({
            ...base,
            ...errBody,
            liveStatus: errBody.liveStatus ?? 'error',
            liveMessage:
              errBody.liveMessage || 'Could not reach external company verification right now.',
          });
          return;
        }
        const data = (await resp.json()) as CompanyLookupResult;
        if (seqRef.current !== seq) return;
        setCompanyLookup(data);
      } catch {
        if (seqRef.current !== seq) return;
        setCompanyLookup({
          ...base,
          liveStatus: local.matchedOfficial ? 'registry' : 'unavailable',
          liveMessage: local.matchedOfficial
            ? local.matchedOfficial.notes
            : 'Offline mode: showing instant on-device link security checks.',
        });
      }
    },
    []
  );

  const verifyRawMessage = useCallback(
    (messageText: string, explicitCompany?: string) => {
      setClipboardError(null);
      const parsed = extractLinkFromSharedInput({
        text: messageText,
        company: explicitCompany,
      });

      if (!parsed.hasUrl) {
        setNoLinkNotice(true);
        setActiveUrl('');
        setInspected(null);
        setCompanyLookup(buildInitialLookup(null));
        return;
      }

      setNoLinkNotice(false);
      setActiveUrl(parsed.url);
      if (parsed.companyHint) {
        setCompanyInput(parsed.companyHint);
      }
      const local = inspectUrl(parsed.url, parsed.companyHint);
      setInspected(local);
      setVerifyingStep(true);
      void runLiveLookup(parsed.url, parsed.companyHint, local);
      window.setTimeout(() => {
        setVerifyingStep(false);
      }, 220);
    },
    [runLiveLookup]
  );

  useEffect(() => {
    if (!initialExtracted.hasUrl) return;
    const local = inspectUrl(initialExtracted.url, initialExtracted.companyHint);
    setRawInput([sharedTitle, sharedText, sharedUrl].filter(Boolean).join(' ').trim());
    setCompanyInput(initialExtracted.companyHint);
    setActiveUrl(initialExtracted.url);
    setInspected(local);
    setNoLinkNotice(false);
    void runLiveLookup(initialExtracted.url, initialExtracted.companyHint, local);
  }, [initialExtracted, runLiveLookup, sharedText, sharedTitle, sharedUrl]);

  const handlePasteFromClipboard = async () => {
    setClipboardError(null);
    if (!navigator.clipboard?.readText) {
      setClipboardError('Tap and hold the box below, then choose Paste.');
      return;
    }
    try {
      const clip = await navigator.clipboard.readText();
      if (!clip.trim()) {
        setClipboardError('Your clipboard is empty. Copy a WhatsApp, SMS, or job link first.');
        return;
      }
      setRawInput(clip.trim());
      verifyRawMessage(clip.trim());
    } catch {
      setClipboardError('Browser blocked clipboard access — tap inside the box below and paste manually.');
    }
  };

  const handleCopyOfficial = async (urlToCopy: string) => {
    try {
      await navigator.clipboard.writeText(urlToCopy);
      setCopiedReal(true);
      window.setTimeout(() => setCopiedReal(false), 1800);
    } catch {
      // ignore if restricted
    }
  };

  const effectiveRealUrl =
    companyLookup.careersUrl || companyLookup.officialWebsite || inspected?.suggestedRealLink || '';

  return (
    <div className="max-w-2xl mx-auto px-4 pt-5 sm:pt-8 pb-8 space-y-5">
      {/* Compact Header */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onNavigate('/extension')}
          className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl border border-[#DCE4F2] bg-white text-xs font-bold text-[#0D1B3E] hover:border-[#1652F0] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Link Guard
        </button>
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#00687C]">
          <Smartphone className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Phone Pre-Site Gate</span>
        </div>
      </div>

      <div className="flex flex-col gap-5">
      {/* Main Paste / Share Receiver Card (drops below verdict once a link is checked so phones show warning immediately) */}
      <section
        className={`bg-white rounded-3xl border border-[#DCE4F2] p-5 sm:p-6 space-y-4 shadow-2xs ${
          inspected ? 'order-2' : 'order-1'
        }`}
      >
        <div className="flex items-start gap-3">
          <BrandMark iconOnly sizePx={36} />
          <div className="space-y-1">
            {inspected ? (
              <h2 className="font-display text-lg font-extrabold text-[#0D1B3E] leading-tight">
                Check another link or edit message
              </h2>
            ) : (
              <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#0D1B3E] leading-tight">
                Check any shared link before it opens
              </h1>
            )}
            <p className="text-xs sm:text-sm text-[#42527A] leading-relaxed">
              Paste or share a full WhatsApp, SMS, Telegram, or email job message. TryFirst extracts the link and verifies it against the real company website before any page loads.
            </p>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            verifyRawMessage(rawInput, companyInput.trim() || undefined);
          }}
          className="space-y-3"
        >
          <div>
            <label htmlFor="mobile-share-input" className="block text-xs font-bold text-[#0D1B3E] mb-1.5">
              Message or link to check
            </label>
            <textarea
              id="mobile-share-input"
              rows={4}
              value={rawInput}
              onChange={(e) => setRawInput(e.target.value)}
              placeholder="Paste a forwarded job alert, SMS, or https:// link..."
              className="w-full rounded-2xl border border-[#DCE4F2] bg-[#F6F8FC] px-3.5 py-3 text-base sm:text-sm text-[#0D1B3E] leading-relaxed resize-y"
            />
          </div>

          <div>
            <label htmlFor="mobile-company-input" className="block text-xs font-bold text-[#0D1B3E] mb-1.5">
              Company or person claimed (optional)
            </label>
            <input
              id="mobile-company-input"
              type="text"
              value={companyInput}
              onChange={(e) => setCompanyInput(e.target.value)}
              placeholder="Auto-detected from message (e.g. Stanbic Bank Uganda)"
              className="w-full min-h-[44px] rounded-xl border border-[#DCE4F2] bg-[#F6F8FC] px-3.5 py-2 text-base sm:text-sm text-[#0D1B3E]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-2.5 rounded-xl bg-[#1652F0] hover:bg-[#0F3EC2] text-white text-sm font-bold cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              Verify Before Opening
            </button>
            <button
              type="button"
              onClick={handlePasteFromClipboard}
              className="inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-2.5 rounded-xl border border-[#DCE4F2] bg-[#F6F8FC] hover:border-[#1652F0] text-[#0D1B3E] text-sm font-bold cursor-pointer"
            >
              <ClipboardPaste className="w-4 h-4 text-[#1652F0] shrink-0" aria-hidden="true" />
              Paste &amp; Check Now
            </button>
          </div>

          {clipboardError && (
            <p role="status" className="text-xs font-medium text-[#9E0B4E]">
              {clipboardError}
            </p>
          )}
          {noLinkNotice && (
            <p role="status" className="text-xs font-medium text-[#9E0B4E]">
              No web link was found inside that message. Paste a full URL starting with https:// or a domain like example.com.
            </p>
          )}
        </form>

        {!inspected && (
          <div className="pt-2 border-t border-[#DCE4F2] space-y-2">
            <p className="text-xs font-semibold text-[#42527A]">Or try a sample forwarded message:</p>
            <div className="flex flex-wrap gap-2">
              {MOBILE_QUICK_TESTS.map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  onClick={() => {
                    setRawInput(sample.message);
                    verifyRawMessage(sample.message);
                  }}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#DCE4F2] bg-[#F6F8FC] hover:border-[#1652F0] text-xs font-semibold text-[#0D1B3E] cursor-pointer"
                >
                  {sample.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Pre-Site Security Verification Result */}
      {inspected && (
        <section
          aria-live="polite"
          className="order-1 bg-white rounded-3xl border border-[#DCE4F2] p-5 sm:p-6 space-y-4 shadow-2xs"
        >
          {/* Verdict Banner */}
          <div
            className={`rounded-2xl border p-4 space-y-1.5 ${
              verifyingStep
                ? 'bg-[#E6F9FC] border-[#00A8C6]/40'
                : inspected.verdict === 'safe'
                  ? 'bg-[#ECFDF5] border-[#065F46]/40'
                  : 'bg-[#FDECF4] border-[#E61E78]/40'
            }`}
          >
            <div
              className={`flex items-center gap-2 text-xs font-bold ${
                verifyingStep
                  ? 'text-[#00687C]'
                  : inspected.verdict === 'safe'
                    ? 'text-[#065F46]'
                    : 'text-[#9E0B4E]'
              }`}
            >
              {inspected.verdict === 'safe' || verifyingStep ? (
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>
                {verifyingStep ? 'Running pre-site security checks...' : inspected.verdictLabel}
              </span>
            </div>
            <h1 className="font-display text-lg sm:text-xl font-extrabold text-[#0D1B3E]">
              {inspected.headline}
            </h1>
            <p className="text-xs sm:text-sm text-[#42527A] leading-relaxed">
              {inspected.proceedMessage}
            </p>
          </div>

          {/* Tapped vs Real Official Link */}
          <div className="space-y-2.5 text-xs">
            {inspected.verdict !== 'safe' && (
              <div className="rounded-2xl border border-[#E61E78]/40 bg-[#FDECF4]/70 p-3.5 space-y-1">
                <div className="flex items-center justify-between gap-2 font-bold text-[#9E0B4E]">
                  <span className="inline-flex items-center gap-1.5">
                    <Unlock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    Shared Link (Stopped)
                  </span>
                  <span>Do not open</span>
                </div>
                <p className="font-mono-tabular break-all text-[#0D1B3E] leading-relaxed">
                  <span className="font-bold text-[#9E0B4E] underline">
                    {inspected.anatomy.tapped.scheme}
                  </span>
                  <span className="font-bold bg-[#E61E78]/15 text-[#9E0B4E] px-1 rounded">
                    {inspected.anatomy.tapped.host}
                  </span>
                  <span>{inspected.anatomy.tapped.path}</span>
                </p>
              </div>
            )}

            {effectiveRealUrl && (
              <div className="rounded-2xl border border-[#065F46]/35 bg-[#ECFDF5]/80 p-3.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2 font-bold text-[#065F46]">
                  <span className="inline-flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    {inspected.verdict === 'safe' ? 'Verified Official Link' : 'Real Official Link'}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyOfficial(effectiveRealUrl)}
                    className="inline-flex items-center gap-1 font-semibold text-[#065F46] hover:underline cursor-pointer"
                  >
                    {copiedReal ? (
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    {copiedReal ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <p className="font-mono-tabular font-bold break-all text-[#065F46] leading-relaxed">
                  {effectiveRealUrl}
                </p>
              </div>
            )}
          </div>

          {/* Verified Company Website & Official Tap-to-Call / Tap-to-Email */}
          <div className="rounded-2xl border border-[#DCE4F2] bg-[#F6F8FC] p-4 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold text-[#0D1B3E]">
                <Building2 className="w-4 h-4 text-[#1652F0] shrink-0" aria-hidden="true" />
                <span>
                  {companyLookup.companyName || inspected.detectedCompanyHint || 'Organization'} · Official Contacts
                </span>
              </div>
              <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md bg-[#E6F9FC] text-[#00687C]">
                {companyLookup.liveStatus === 'verified'
                  ? 'Live Site Checked'
                  : companyLookup.liveStatus === 'checking'
                    ? 'Checking...'
                    : companyLookup.liveStatus === 'registry'
                      ? 'Registry Verified'
                      : 'Check Website'}
              </span>
            </div>

            {companyLookup.liveMessage && (
              <p className="text-[#42527A] leading-relaxed">{companyLookup.liveMessage}</p>
            )}

            <div className="flex flex-wrap gap-2">
              {companyLookup.phones.map((phone) => (
                <a
                  key={phone}
                  href={`tel:${phone.replace(/\s+/g, '')}`}
                  className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-[#065F46]/35 font-mono-tabular font-bold text-[#065F46] hover:bg-[#ECFDF5]"
                >
                  <Phone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  Call {phone}
                </a>
              ))}
              {companyLookup.emails.map((email) => (
                <a
                  key={email}
                  href={`mailto:${email}`}
                  className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-[#065F46]/35 font-mono-tabular font-bold text-[#065F46] hover:bg-[#ECFDF5] break-all"
                >
                  <Mail className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  {email}
                </a>
              ))}
            </div>

            {companyLookup.liveStatus !== 'checking' &&
              companyLookup.phones.length === 0 &&
              companyLookup.emails.length === 0 &&
              effectiveRealUrl && (
                <div className="flex items-center gap-1.5 text-[#42527A]">
                  <Globe className="w-3.5 h-3.5 text-[#065F46] shrink-0" aria-hidden="true" />
                  <span>Open the official site above to confirm HR contact numbers or emails directly.</span>
                </div>
              )}
          </div>

          {/* 4 Pre-Site Security Checks */}
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            {inspected.checks.map((chk) => (
              <li
                key={chk.id}
                className="rounded-xl border border-[#DCE4F2] bg-[#F6F8FC] p-3 space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#0D1B3E]">{chk.label}</span>
                  <span
                    className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md ${
                      chk.status === 'pass'
                        ? 'bg-[#ECFDF5] text-[#065F46]'
                        : chk.status === 'warn'
                          ? 'bg-amber-50 text-amber-800'
                          : 'bg-[#FDECF4] text-[#9E0B4E]'
                    }`}
                  >
                    {chk.status.toUpperCase()}
                  </span>
                </div>
                <p className="text-[#42527A] leading-snug">{chk.detail}</p>
              </li>
            ))}
          </ul>

          {/* Primary Decision Actions */}
          <div className="pt-2 border-t border-[#DCE4F2] flex flex-col sm:flex-row gap-2.5">
            {inspected.verdict === 'safe' ? (
              <>
                <a
                  href={inspected.normalizedUrl}
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl bg-[#065F46] hover:bg-[#054E3A] text-white text-sm font-bold flex-1"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  Safe — Open Verified Link
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setRawInput('');
                    setCompanyInput('');
                    setActiveUrl('');
                    setInspected(null);
                  }}
                  className="min-h-[48px] px-4 py-2.5 rounded-xl border border-[#DCE4F2] bg-white text-sm font-bold text-[#0D1B3E] cursor-pointer"
                >
                  Check Another
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onNavigate('/extension')}
                  className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl bg-[#1652F0] hover:bg-[#0F3EC2] text-white text-sm font-bold flex-1 cursor-pointer"
                >
                  Go Back Safely
                </button>
                {effectiveRealUrl && (
                  <a
                    href={effectiveRealUrl}
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-2.5 rounded-xl border border-[#065F46]/40 bg-[#ECFDF5] text-[#065F46] text-sm font-bold flex-1"
                  >
                    <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
                    Open Official Site
                  </a>
                )}
              </>
            )}
          </div>

          {inspected.verdict !== 'safe' && activeUrl && (
            <div className="text-center">
              <a
                href={inspected.normalizedUrl}
                rel="noopener noreferrer"
                className="text-[11px] font-medium text-[#42527A] underline hover:text-[#9E0B4E]"
              >
                Continue to unverified link anyway (not recommended)
              </a>
            </div>
          )}
        </section>
      )}
      </div>
    </div>
  );
};
