import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  Building2,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Globe,
  Laptop,
  Lock,
  Mail,
  Phone,
  Share2,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  Smartphone,
  Unlock,
} from 'lucide-react';
import {
  extractLinkFromSharedInput,
  inspectUrl,
  OFFICIAL_SITE_REGISTRY,
  type LinkInspectionResult,
} from '../engine/linkGuard';
import { BrandMark } from '../components/BrandMark';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface ExtensionViewProps {
  onNavigate?: (to: string) => void;
}

interface FeedLinkSample {
  id: string;
  channel: string;
  sender: string;
  companyClaimed?: string;
  message: string;
  url: string;
}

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
  liveStatus: 'checking' | 'registry' | 'verified' | 'unavailable' | 'error';
  liveMessage: string;
  sources: { title: string; uri: string }[];
}

const FEED_LINK_SAMPLES: FeedLinkSample[] = [
  {
    id: 'feed_lakeside_scam',
    channel: 'Campus Group Forward',
    sender: 'Unknown Agent Forward',
    companyClaimed: 'Lakeside Design Studio',
    message: 'Lakeside Design Studio interns needed urgently — pay UGX 10,000 registration here:',
    url: 'http://lakeside-intern-ug.freehost.example/pay-reg',
  },
  {
    id: 'feed_stanbic_hosted_job',
    channel: 'WhatsApp Job Broadcast',
    sender: 'Recruitment Desk UG',
    companyClaimed: 'Stanbic Bank Uganda',
    message: 'Stanbic Bank Uganda graduate shortlist open! Submit National ID & onboarding form on this site:',
    url: 'https://stanbic-recruitment-ug.vercel.app/shortlist',
  },
  {
    id: 'feed_mtn_hosted_job',
    channel: 'LinkedIn DM Forward',
    sender: 'Talent Partner',
    companyClaimed: 'MTN Uganda',
    message: 'MTN Uganda field internship slots available — apply fast via this web app link:',
    url: 'https://mtn-uganda-careers.netlify.app/apply-now',
  },
  {
    id: 'feed_total_blogspot_job',
    channel: 'Telegram Job Board',
    sender: 'Energy Careers UG',
    companyClaimed: 'TotalEnergies',
    message: 'TotalEnergies Uganda Graduate & Technician Vacancies 2026 — fill application form:',
    url: 'https://totalenergies-ug-jobs.blogspot.com/vacancy',
  },
  {
    id: 'feed_momo_scam',
    channel: 'SMS Alert',
    sender: '+256 700 000 509',
    companyClaimed: 'MTN Uganda & MoMo',
    message: 'Congratulations! Claim your MTN MoMo UGX 150,000 student bonus by verifying PIN:',
    url: 'http://mtn-momo-promo.claim-ug.xyz/verify-pin',
  },
  {
    id: 'feed_lakeside_real',
    channel: 'Official Careers Index',
    sender: 'Lakeside Design Studio',
    companyClaimed: 'Lakeside Design Studio',
    message: 'Direct student application portal (UGX 0 fee):',
    url: 'https://careers.lakesidedesign.example/apply',
  },
];

const EXTRA_TEST_PRESETS = [
  {
    label: 'Hosted Fake Job: Stanbic',
    url: 'https://stanbic-recruitment-ug.vercel.app/shortlist',
    company: 'Stanbic Bank Uganda',
  },
  {
    label: 'Hosted Blog Job: TotalEnergies',
    url: 'https://totalenergies-ug-jobs.blogspot.com/vacancy',
    company: 'TotalEnergies Uganda',
  },
  {
    label: 'Typosquat: g00gle',
    url: 'https://g00gle-verify.click/login',
    company: 'Google',
  },
  {
    label: 'Official MTN UG',
    url: 'https://www.mtn.co.ug',
    company: 'MTN Uganda',
  },
];

function buildRegistryLookup(local: LinkInspectionResult): CompanyLookupResult {
  const phones = local.matchedOfficial?.contacts.phones ?? [];
  const emails = local.matchedOfficial?.contacts.emails ?? [];
  return {
    url: local.normalizedUrl,
    companyName: local.matchedOfficial?.organization ?? local.detectedCompanyHint ?? null,
    localVerdict: local.verdict,
    proceedDecision: local.proceedDecision,
    isHostedJobScamSignal: local.isHostedJobScamSignal,
    officialWebsite: local.matchedOfficial?.officialUrl ?? null,
    careersUrl: local.matchedOfficial?.careersUrl ?? null,
    phones,
    emails,
    domainMatchesCompany: local.matchedOfficial && local.verdict === 'safe' ? true : null,
    liveStatus: local.matchedOfficial ? 'registry' : 'checking',
    liveMessage: local.matchedOfficial
      ? local.matchedOfficial.notes
      : 'Checking official company website and contact details...',
    sources: [],
  };
}

export const ExtensionView: React.FC<ExtensionViewProps> = ({ onNavigate }) => {
  const { isIOS, isAndroid } = usePWAInstall();
  const isPhone = isIOS || isAndroid;
  const [setupPlatform, setSetupPlatform] = useState<'android' | 'ios' | 'desktop'>('android');
  const [copiedShortcutUrl, setCopiedShortcutUrl] = useState(false);
  const [copiedBookmarklet, setCopiedBookmarklet] = useState(false);
  const [pasteNotice, setPasteNotice] = useState<string | null>(null);

  const [guardActive, setGuardActive] = useState(true);
  const [customUrl, setCustomUrl] = useState('https://stanbic-recruitment-ug.vercel.app/shortlist');
  const [companyHint, setCompanyHint] = useState('Stanbic Bank Uganda');
  const [inspected, setInspected] = useState<LinkInspectionResult>(() =>
    inspectUrl('https://stanbic-recruitment-ug.vercel.app/shortlist', 'Stanbic Bank Uganda')
  );
  const [companyLookup, setCompanyLookup] = useState<CompanyLookupResult>(() =>
    buildRegistryLookup(
      inspectUrl('https://stanbic-recruitment-ug.vercel.app/shortlist', 'Stanbic Bank Uganda')
    )
  );
  const [interceptedModal, setInterceptedModal] = useState<{
    url: string;
    result: LinkInspectionResult;
    verifying: boolean;
  } | null>(null);
  const [blockedCount, setBlockedCount] = useState(0);
  const [safeCount, setSafeCount] = useState(0);
  const [copiedReal, setCopiedReal] = useState(false);

  const [sourceOpen, setSourceOpen] = useState(false);
  const [sourceFiles, setSourceFiles] = useState<{ name: string; content: string }[]>([]);
  const [loadingSource, setLoadingSource] = useState(false);
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [downloadStatus, setDownloadStatus] = useState<{
    type: 'ok' | 'err';
    message: string;
  } | null>(null);

  const lookupSeqRef = useRef(0);

  useEffect(() => {
    if (isIOS) {
      setSetupPlatform('ios');
    } else if (isAndroid) {
      setSetupPlatform('android');
    }
  }, [isIOS, isAndroid]);

  const appOrigin =
    typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : 'https://tryfirst.app';
  const verifyTemplateUrl = `${appOrigin}/verify?text=`;
  const bookmarkletCode = `javascript:(()=>{location.href='${appOrigin}/verify?url='+encodeURIComponent(location.href)+'&title='+encodeURIComponent(document.title)})();`;

  const runLiveCompanyVerification = async (
    urlToCheck: string,
    hint: string | undefined,
    localRes: LinkInspectionResult
  ) => {
    const seq = ++lookupSeqRef.current;
    const base = buildRegistryLookup(localRes);
    setCompanyLookup({
      ...base,
      liveStatus: 'checking',
      liveMessage: 'Verifying real company website, phone numbers, and email contacts...',
    });

    try {
      const resp = await fetch('/api/extension/verify-company', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: urlToCheck,
          companyHint: hint ?? localRes.detectedCompanyHint ?? '',
        }),
      });
      if (!resp.ok) {
        const errBody = (await resp.json().catch(() => ({}))) as Partial<CompanyLookupResult>;
        if (lookupSeqRef.current !== seq) return;
        setCompanyLookup({
          ...base,
          ...errBody,
          liveStatus: errBody.liveStatus ?? 'error',
          liveMessage:
            errBody.liveMessage || 'Unable to verify external company records right now.',
        });
        return;
      }
      const data = (await resp.json()) as CompanyLookupResult;
      if (lookupSeqRef.current !== seq) return;
      setCompanyLookup(data);
    } catch {
      if (lookupSeqRef.current !== seq) return;
      setCompanyLookup({
        ...base,
        liveStatus: localRes.matchedOfficial ? 'registry' : 'unavailable',
        liveMessage: localRes.matchedOfficial
          ? localRes.matchedOfficial.notes
          : 'Offline mode: could not reach live company website verification.',
      });
    }
  };

  const openPreSiteGate = (url: string, res: LinkInspectionResult, hint?: string) => {
    setInterceptedModal({ url, result: res, verifying: true });
    void runLiveCompanyVerification(url, hint, res);
    setTimeout(() => {
      setInterceptedModal((prev) =>
        prev && prev.url === url ? { ...prev, verifying: false } : prev
      );
      if (res.verdict === 'danger' || res.verdict === 'caution') {
        setBlockedCount((c) => c + 1);
      } else {
        setSafeCount((c) => c + 1);
      }
    }, 260);
  };

  const handleLinkTap = (e: React.MouseEvent, item: FeedLinkSample) => {
    e.preventDefault();
    const res = inspectUrl(item.url, item.companyClaimed);
    setCustomUrl(item.url);
    setCompanyHint(item.companyClaimed ?? res.detectedCompanyHint ?? '');
    setInspected(res);

    if (guardActive) {
      openPreSiteGate(item.url, res, item.companyClaimed);
    } else {
      setSafeCount((c) => c + 1);
      setInterceptedModal(null);
      void runLiveCompanyVerification(item.url, item.companyClaimed, res);
    }
  };

  const handleManualInspect = (e: React.FormEvent) => {
    e.preventDefault();
    setPasteNotice(null);
    const extracted = extractLinkFromSharedInput({
      text: customUrl,
      company: companyHint.trim() || undefined,
    });
    const targetUrl = extracted.hasUrl ? extracted.url : customUrl;
    const targetCompany = companyHint.trim() || extracted.companyHint;
    if (extracted.hasUrl && extracted.url !== customUrl) {
      setCustomUrl(extracted.url);
    }
    if (!companyHint.trim() && extracted.companyHint) {
      setCompanyHint(extracted.companyHint);
    }
    const res = inspectUrl(targetUrl, targetCompany);
    setInspected(res);
    void runLiveCompanyVerification(targetUrl, targetCompany, res);
  };

  const handlePasteAndCheck = async () => {
    setPasteNotice(null);
    if (!navigator.clipboard?.readText) {
      setPasteNotice('Tap and hold the link box to paste a WhatsApp or SMS message.');
      return;
    }
    try {
      const clip = (await navigator.clipboard.readText()).trim();
      if (!clip) {
        setPasteNotice('Clipboard is empty. Copy a link or job message first.');
        return;
      }
      const extracted = extractLinkFromSharedInput({ text: clip });
      if (!extracted.hasUrl) {
        setPasteNotice('No web link found in your copied text.');
        return;
      }
      setCustomUrl(extracted.url);
      setCompanyHint(extracted.companyHint);
      const res = inspectUrl(extracted.url, extracted.companyHint);
      setInspected(res);
      openPreSiteGate(extracted.url, res, extracted.companyHint);
    } catch {
      setPasteNotice('Tap inside the link box and paste manually.');
    }
  };

  const handleCopyText = async (value: string, which: 'shortcut' | 'bookmarklet') => {
    try {
      await navigator.clipboard.writeText(value);
      if (which === 'shortcut') {
        setCopiedShortcutUrl(true);
        setTimeout(() => setCopiedShortcutUrl(false), 1800);
      } else {
        setCopiedBookmarklet(true);
        setTimeout(() => setCopiedBookmarklet(false), 1800);
      }
    } catch {
      // Clipboard API restricted
    }
  };

  const handleCopyOfficial = async (urlToCopy: string) => {
    try {
      await navigator.clipboard.writeText(urlToCopy);
      setCopiedReal(true);
      setTimeout(() => setCopiedReal(false), 1800);
    } catch {
      // Clipboard API unavailable in restricted iframe
    }
  };

  const handleToggleSource = async () => {
    const next = !sourceOpen;
    setSourceOpen(next);
    if (next && sourceFiles.length === 0) {
      setLoadingSource(true);
      try {
        const res = await fetch('/api/extension/source');
        if (res.ok) {
          const data = (await res.json()) as { files?: { name: string; content: string }[] };
          setSourceFiles(data.files ?? []);
        }
      } catch {
        // ignore offline
      } finally {
        setLoadingSource(false);
      }
    }
  };

  const handleDownloadExtension = async () => {
    if (downloadingZip) return;
    setDownloadingZip(true);
    setDownloadStatus(null);
    const sources = [
      '/api/extension/download',
      '/tryfirst-link-guard-extension.zip',
    ];
    let verifiedBuffer: ArrayBuffer | null = null;

    for (const endpoint of sources) {
      try {
        const res = await fetch(endpoint, { cache: 'no-store' });
        if (!res.ok) continue;
        const buf = await res.arrayBuffer();
        const view = new Uint8Array(buf);
        if (
          view.byteLength > 1000 &&
          view[0] === 0x50 &&
          view[1] === 0x4b &&
          view[2] === 0x03 &&
          view[3] === 0x04
        ) {
          verifiedBuffer = buf;
          break;
        }
      } catch {
        // Try next source
      }
    }

    if (!verifiedBuffer) {
      setDownloadStatus({
        type: 'err',
        message: 'Could not verify the ZIP package right now. Check connection and try again.',
      });
      setDownloadingZip(false);
      return;
    }

    const blob = new Blob([verifiedBuffer], { type: 'application/zip' });
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = 'tryfirst-link-guard-extension.zip';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);

    const kb = Math.max(1, Math.round(verifiedBuffer.byteLength / 1024));
    setDownloadStatus({
      type: 'ok',
      message: `Saved tryfirst-link-guard-extension.zip (${kb} KB). Right-click and choose Extract All.`,
    });
    setDownloadingZip(false);
  };

  const effectiveRealUrl =
    companyLookup.careersUrl || companyLookup.officialWebsite || inspected.suggestedRealLink;

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-8 pt-6 lg:pt-10 space-y-6">
      {/* Header & Installable Plug-in Banner */}
      <section className="bg-white rounded-3xl border border-[#DCE4F2] p-6 lg:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="flex items-center gap-2.5">
            <BrandMark iconOnly sizePx={32} />
            <p className="text-xs font-semibold text-[#00687C]">
              TryFirst Link Guard · Android, iPhone (iOS) &amp; Browser Plug-in
            </p>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0D1B3E] [text-wrap:balance]">
            Verify links &amp; fake job sites before 3rd parties load—on phone or desktop
          </h1>
          <p className="text-sm text-[#42527A] leading-relaxed">
            TryFirst Link Guard inspects links before 3rd-party websites run, works on Android and iPhone via Share Sheet &amp; Paste Check as well as desktop browsers, and surfaces verified employer websites, phone numbers, and emails.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-2.5 shrink-0">
          <div className="flex flex-col sm:flex-row gap-2">
            {isPhone ? (
              <>
                <PWAInstallButton
                  variant="primary"
                  showFallback
                  label={isIOS ? 'Install on iPhone' : 'Install on Android'}
                />
                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate('/verify')}
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-[#DCE4F2] bg-white hover:border-[#1652F0] text-[#0D1B3E] text-sm font-semibold whitespace-nowrap cursor-pointer"
                  >
                    <Smartphone className="w-4 h-4 text-[#1652F0]" aria-hidden="true" />
                    Open Phone Checker
                  </button>
                )}
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleDownloadExtension}
                  disabled={downloadingZip}
                  className="inline-flex items-center justify-center gap-2 min-h-[46px] px-5 py-2.5 rounded-xl bg-[#1652F0] hover:bg-[#0F3EC2] disabled:opacity-60 text-white text-sm font-bold whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  {downloadingZip ? 'Preparing ZIP...' : 'Download Plug-in (.zip)'}
                </button>
                <PWAInstallButton variant="secondary" showFallback label="Get on Phone" />
              </>
            )}
          </div>
          {downloadStatus && (
            <p
              role="status"
              className={`text-xs font-medium text-right ${
                downloadStatus.type === 'ok' ? 'text-[#065F46]' : 'text-[#9E0B4E]'
              }`}
            >
              {downloadStatus.message}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <button
              type="button"
              onClick={() => setGuardActive((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-1.5 rounded-xl border font-bold cursor-pointer ${
                guardActive
                  ? 'border-[#065F46]/40 bg-[#ECFDF5] text-[#065F46]'
                  : 'border-[#E61E78]/40 bg-[#FDECF4] text-[#9E0B4E]'
              }`}
            >
              {guardActive ? (
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              ) : (
                <ShieldOff className="w-4 h-4" aria-hidden="true" />
              )}
              {guardActive ? 'Link Guard: On' : 'Link Guard: Paused'}
            </button>

            <span className="font-mono-tabular text-[#42527A]">
              Blocked: <strong className="text-[#9E0B4E]">{blockedCount}</strong> · Verified:{' '}
              <strong className="text-[#065F46]">{safeCount}</strong>
            </span>
          </div>
        </div>
      </section>

      {/* Main 2-Zone Interactive Plug-in Sandbox */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Realistic Clickable Web, Job & Chat Feed */}
        <section
          aria-label="Live link tap sandbox"
          className="lg:col-span-6 bg-white rounded-3xl border border-[#DCE4F2] p-5 sm:p-6 space-y-4"
        >
          <div>
            <p className="text-xs font-semibold text-[#00687C]">Interactive Test Feed</p>
            <h2 className="font-display text-lg font-bold text-[#0D1B3E] mt-0.5">
              Tap Any Job, SMS, or Portal Link to Test Pre-Site Verification
            </h2>
            <p className="text-xs text-[#42527A] mt-1">
              Includes real hosted recruitment traps (Vercel, Netlify, Blogspot) checked against official company websites and verified phone/email contacts.
            </p>
          </div>

          <div className="space-y-3">
            {FEED_LINK_SAMPLES.map((item) => {
              const previewCheck = inspectUrl(item.url, item.companyClaimed);
              const isDanger = previewCheck.verdict !== 'safe';
              return (
                <div
                  key={item.id}
                  className="rounded-2xl border border-[#DCE4F2] bg-[#F6F8FC] p-4 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#42527A]">
                    <span className="font-semibold text-[#0D1B3E]">
                      {item.channel} · {item.sender}
                    </span>
                    <span
                      className={`font-semibold ${
                        isDanger ? 'text-[#9E0B4E]' : 'text-[#065F46]'
                      }`}
                    >
                      {previewCheck.isHostedJobScamSignal
                        ? 'Hosted Job Scam Signal'
                        : isDanger
                          ? 'Contains trap signals'
                          : 'Official HTTPS'}
                    </span>
                  </div>
                  <p className="text-xs text-[#42527A] leading-relaxed">{item.message}</p>
                  <a
                    href={item.url}
                    onClick={(e) => handleLinkTap(e, item)}
                    className="inline-flex items-center gap-1.5 font-mono-tabular text-xs font-bold text-[#1652F0] hover:underline break-all"
                  >
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    {item.url}
                  </a>
                </div>
              );
            })}
          </div>
        </section>

        {/* Right: Paste & Inspect Any URL + Verified Company Contacts */}
        <section
          aria-label="URL inspector and real link comparison"
          className="lg:col-span-6 space-y-4"
        >
          <div className="bg-white rounded-3xl border border-[#DCE4F2] p-5 sm:p-6 space-y-4">
            <div>
              <p className="text-xs font-semibold text-[#00687C]">Instant URL &amp; Employer Verifier</p>
              <h2 className="font-display text-lg font-bold text-[#0D1B3E] mt-0.5">
                Check Any Link Against the Real Company Site &amp; Contacts
              </h2>
            </div>

            <form onSubmit={handleManualInspect} className="space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <div className="sm:col-span-5">
                  <label htmlFor="company-hint-input" className="sr-only">
                    Company or person claimed
                  </label>
                  <input
                    id="company-hint-input"
                    type="text"
                    value={companyHint}
                    onChange={(e) => setCompanyHint(e.target.value)}
                    placeholder="Company / person (e.g. Stanbic Bank)"
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DCE4F2] bg-[#F6F8FC] text-base sm:text-xs text-[#0D1B3E]"
                  />
                </div>
                <div className="sm:col-span-7">
                  <label htmlFor="custom-link-input" className="sr-only">
                    Link URL or message to inspect
                  </label>
                  <input
                    id="custom-link-input"
                    type="text"
                    value={customUrl}
                    onChange={(e) => setCustomUrl(e.target.value)}
                    placeholder="Paste URL or full WhatsApp / SMS message..."
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DCE4F2] bg-[#F6F8FC] font-mono-tabular text-base sm:text-xs text-[#0D1B3E]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1652F0] hover:bg-[#0F3EC2] text-white text-xs font-bold whitespace-nowrap cursor-pointer"
                >
                  Inspect Link &amp; Company
                </button>
                <button
                  type="button"
                  onClick={handlePasteAndCheck}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DCE4F2] bg-[#F6F8FC] hover:border-[#1652F0] text-[#0D1B3E] text-xs font-bold whitespace-nowrap cursor-pointer"
                >
                  <ClipboardPaste className="w-3.5 h-3.5 text-[#1652F0]" aria-hidden="true" />
                  Paste &amp; Check
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const extracted = extractLinkFromSharedInput({
                      text: customUrl,
                      company: companyHint.trim() || undefined,
                    });
                    const targetUrl = extracted.hasUrl ? extracted.url : customUrl;
                    const targetCompany = companyHint.trim() || extracted.companyHint;
                    const res = inspectUrl(targetUrl, targetCompany);
                    setInspected(res);
                    openPreSiteGate(targetUrl, res, targetCompany);
                  }}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DCE4F2] bg-[#F6F8FC] hover:border-[#1652F0] text-[#0D1B3E] text-xs font-bold whitespace-nowrap cursor-pointer"
                >
                  Run Pre-Site Gate
                </button>
              </div>
              {pasteNotice && (
                <p role="status" className="text-xs font-medium text-[#9E0B4E]">
                  {pasteNotice}
                </p>
              )}
            </form>

            <div className="flex flex-wrap gap-2">
              {EXTRA_TEST_PRESETS.map((preset) => (
                <button
                  key={preset.url}
                  type="button"
                  onClick={() => {
                    const res = inspectUrl(preset.url, preset.company);
                    setCustomUrl(preset.url);
                    setCompanyHint(preset.company);
                    setInspected(res);
                    void runLiveCompanyVerification(preset.url, preset.company, res);
                  }}
                  className="min-h-[36px] px-3 py-1 rounded-lg border border-[#DCE4F2] bg-[#F6F8FC] hover:border-[#1652F0] text-xs font-semibold text-[#0D1B3E] cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            {/* Inspection Verdict Banner */}
            <div
              className={`rounded-2xl border p-4 space-y-1.5 ${
                inspected.verdict === 'safe'
                  ? 'bg-[#ECFDF5] border-[#065F46]/35'
                  : 'bg-[#FDECF4] border-[#E61E78]/40'
              }`}
            >
              <div
                className={`flex items-center gap-2 text-xs font-bold ${
                  inspected.verdict === 'safe' ? 'text-[#065F46]' : 'text-[#9E0B4E]'
                }`}
              >
                {inspected.verdict === 'safe' ? (
                  <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                ) : (
                  <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
                <span>{inspected.verdictLabel}</span>
              </div>
              <h3 className="font-display text-base font-bold text-[#0D1B3E]">
                {inspected.headline}
              </h3>
              <p className="text-xs text-[#42527A] leading-relaxed">{inspected.proceedMessage}</p>
            </div>

            {/* Official Company Website & Verified Contacts Card */}
            <div className="rounded-2xl border border-[#DCE4F2] bg-[#F6F8FC] p-4 space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-bold text-[#0D1B3E]">
                  <Building2 className="w-4 h-4 text-[#1652F0] shrink-0" aria-hidden="true" />
                  <span>
                    {companyLookup.companyName || inspected.detectedCompanyHint || 'Company'}{' '}
                    · Official Website &amp; Contacts
                  </span>
                </div>
                <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md bg-[#E6F9FC] text-[#00687C]">
                  {companyLookup.liveStatus === 'verified'
                    ? 'Live Site Checked'
                    : companyLookup.liveStatus === 'checking'
                      ? 'Checking Live Site...'
                      : 'Registry Verified'}
                </span>
              </div>

              <p className="text-[#42527A] leading-relaxed">{companyLookup.liveMessage}</p>

              <div className="space-y-1.5 pt-1">
                {effectiveRealUrl && (
                  <div className="flex flex-wrap items-center gap-2">
                    <Globe className="w-3.5 h-3.5 text-[#065F46] shrink-0" aria-hidden="true" />
                    <span className="font-semibold text-[#0D1B3E]">Official Site:</span>
                    <a
                      href={effectiveRealUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-mono-tabular font-bold text-[#065F46] hover:underline break-all"
                    >
                      {effectiveRealUrl}
                    </a>
                  </div>
                )}

                {companyLookup.phones.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <Phone className="w-3.5 h-3.5 text-[#065F46] shrink-0" aria-hidden="true" />
                    <span className="font-semibold text-[#0D1B3E]">Official Phone:</span>
                    <div className="flex flex-wrap gap-2">
                      {companyLookup.phones.map((phone) => (
                        <a
                          key={phone}
                          href={`tel:${phone.replace(/\s+/g, '')}`}
                          className="font-mono-tabular font-bold text-[#065F46] hover:underline"
                        >
                          {phone}
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                {companyLookup.emails.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <Mail className="w-3.5 h-3.5 text-[#065F46] shrink-0" aria-hidden="true" />
                    <span className="font-semibold text-[#0D1B3E]">Official Email:</span>
                    <div className="flex flex-wrap gap-2">
                      {companyLookup.emails.map((email) => (
                        <a
                          key={email}
                          href={`mailto:${email}`}
                          className="font-mono-tabular font-bold text-[#065F46] hover:underline break-all"
                        >
                          {email}
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                {companyLookup.liveStatus !== 'checking' &&
                  companyLookup.phones.length === 0 &&
                  companyLookup.emails.length === 0 && (
                    <p className="text-[#42527A]">
                      No direct phone or email found yet—open the official website above to locate the verified Contact or Careers page.
                    </p>
                  )}
              </div>

              {companyLookup.sources.length > 0 && (
                <div className="pt-2 border-t border-[#DCE4F2] flex flex-wrap gap-2">
                  {companyLookup.sources.map((src) => (
                    <a
                      key={src.uri}
                      href={src.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] font-semibold text-[#1652F0] hover:underline"
                    >
                      Source: {src.title}
                    </a>
                  ))}
                </div>
              )}
            </div>

            {/* 4 Pre-Site Security Verification Checks */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {inspected.checks.map((chk) => (
                <div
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
                </div>
              ))}
            </div>

            {/* Side-by-Side Comparison: Tapped vs How Real Link Looks */}
            <div className="space-y-3">
              {inspected.verdict !== 'safe' && (
                <div className="rounded-2xl border border-[#E61E78]/40 bg-[#FDECF4]/60 p-4 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2 font-bold text-[#9E0B4E]">
                    <span className="inline-flex items-center gap-1.5">
                      <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                      Tapped Link (Flagged)
                    </span>
                    <span>Do not trust</span>
                  </div>
                  <p className="font-mono-tabular break-all text-[#0D1B3E] leading-relaxed">
                    <span className="font-bold text-[#9E0B4E] underline">
                      {inspected.anatomy.tapped.scheme}
                    </span>
                    <span className="font-bold bg-[#E61E78]/15 text-[#9E0B4E] px-1 rounded">
                      {inspected.anatomy.tapped.host}
                    </span>
                    <span className="text-[#42527A]">{inspected.anatomy.tapped.path}</span>
                  </p>
                </div>
              )}

              <div className="rounded-2xl border border-[#065F46]/35 bg-[#ECFDF5]/70 p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2 font-bold text-[#065F46]">
                  <span className="inline-flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                    How the Real Official Link Should Look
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
                    {copiedReal ? 'Copied' : 'Copy Real URL'}
                  </button>
                </div>
                <p className="font-mono-tabular break-all text-[#0D1B3E] leading-relaxed">
                  <span className="font-bold text-[#065F46]">{inspected.anatomy.real.scheme}</span>
                  <span className="font-bold bg-[#065F46]/15 text-[#065F46] px-1 rounded">
                    {inspected.anatomy.real.host}
                  </span>
                  <span className="text-[#0D1B3E]">{inspected.anatomy.real.path}</span>
                </p>
              </div>
            </div>

            {/* Detected Flags Breakdown */}
            {inspected.flags.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-bold text-[#0D1B3E]">
                  Why this link was flagged ({inspected.flags.length}):
                </p>
                <ul className="space-y-2">
                  {inspected.flags.map((flag) => (
                    <li
                      key={flag.id}
                      className="rounded-xl border border-[#DCE4F2] bg-[#F6F8FC] p-3 text-xs space-y-0.5"
                    >
                      <p className="font-bold text-[#9E0B4E]">{flag.title}</p>
                      <p className="text-[#42527A] leading-relaxed">{flag.detail}</p>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Cross-Platform Setup Hub: Android, iPhone (iOS), and Desktop */}
      <section
        id="mobile-setup"
        className="scroll-mt-20 bg-white rounded-3xl border border-[#DCE4F2] p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-[#00687C]">Works Across Every Device</p>
            <h2 className="font-display text-xl font-bold text-[#0D1B3E] mt-0.5">
              Set up TryFirst Link Guard on Android, iPhone (iOS), or Desktop
            </h2>
            <p className="text-xs text-[#42527A] mt-1">
              Standard mobile Chrome and Safari block unpacked desktop ZIP plug-ins, so TryFirst supports native phone Share Sheet checks, offline Home Screen install, and mobile extension browsers.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onNavigate && (
              <button
                type="button"
                onClick={() =>
                  onNavigate(
                    '/verify?text=' +
                      encodeURIComponent(
                        'Urgent! Stanbic Bank Uganda graduate shortlist open! Apply at https://stanbic-recruitment-ug.vercel.app/shortlist'
                      )
                  )
                }
                className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-xl border border-[#00A8C6]/45 bg-[#E6F9FC] text-xs font-bold text-[#00687C] whitespace-nowrap cursor-pointer"
              >
                <Share2 className="w-4 h-4" aria-hidden="true" />
                Test Phone Share Gate
              </button>
            )}
            <button
              type="button"
              onClick={handleToggleSource}
              className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-xl border border-[#DCE4F2] bg-[#F6F8FC] hover:border-[#1652F0] text-xs font-bold text-[#0D1B3E] whitespace-nowrap cursor-pointer"
            >
              <Code2 className="w-4 h-4 text-[#1652F0]" aria-hidden="true" />
              {sourceOpen ? 'Hide Plug-in Code' : 'Inspect Plug-in Code'}
            </button>
          </div>
        </div>

        {/* Platform Switcher Tabs */}
        <div
          role="tablist"
          aria-label="Choose your device platform"
          className="inline-flex flex-wrap gap-1.5 rounded-2xl border border-[#DCE4F2] bg-[#F6F8FC] p-1.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={setupPlatform === 'android'}
            onClick={() => setSetupPlatform('android')}
            className={`inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              setupPlatform === 'android'
                ? 'bg-[#1652F0] text-white'
                : 'text-[#42527A] hover:text-[#0D1B3E]'
            }`}
          >
            <Smartphone className="w-4 h-4" aria-hidden="true" />
            Android Phone
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={setupPlatform === 'ios'}
            onClick={() => setSetupPlatform('ios')}
            className={`inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              setupPlatform === 'ios'
                ? 'bg-[#1652F0] text-white'
                : 'text-[#42527A] hover:text-[#0D1B3E]'
            }`}
          >
            <Smartphone className="w-4 h-4" aria-hidden="true" />
            iPhone / iPad (iOS)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={setupPlatform === 'desktop'}
            onClick={() => setSetupPlatform('desktop')}
            className={`inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              setupPlatform === 'desktop'
                ? 'bg-[#1652F0] text-white'
                : 'text-[#42527A] hover:text-[#0D1B3E]'
            }`}
          >
            <Laptop className="w-4 h-4" aria-hidden="true" />
            Desktop Browser
          </button>
        </div>

        {setupPlatform === 'android' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="rounded-2xl bg-[#F6F8FC] border border-[#DCE4F2] p-4 space-y-2.5 flex flex-col justify-between">
              <div className="space-y-1.5">
                <p className="font-mono-tabular font-bold text-[#1652F0]">Step 1 · Install App</p>
                <p className="font-bold text-[#0D1B3E]">Add TryFirst to your Android phone</p>
                <p className="text-[#42527A] leading-relaxed">
                  Open TryFirst in <strong>Chrome</strong>, <strong>Edge</strong>, or <strong>Samsung Internet</strong> and tap <strong>Install on Android</strong> (or browser menu <strong>⋮ → Install app</strong>). Works offline.
                </p>
              </div>
              <div className="pt-1">
                <PWAInstallButton variant="primary" showFallback label="Install on Android" />
              </div>
            </div>
            <div className="rounded-2xl bg-[#F6F8FC] border border-[#DCE4F2] p-4 space-y-1.5">
              <p className="font-mono-tabular font-bold text-[#1652F0]">Step 2 · Android Share Sheet</p>
              <p className="font-bold text-[#0D1B3E]">Verify WhatsApp &amp; SMS links before tapping</p>
              <p className="text-[#42527A] leading-relaxed">
                Installing registers TryFirst automatically inside Android&apos;s native <strong>Share</strong> menu. Long-press any suspicious message in WhatsApp, Telegram, or SMS → tap <strong>Share → TryFirst</strong> to extract the URL and check official employer contacts before Chrome loads it.
              </p>
            </div>
            <div className="rounded-2xl bg-[#F6F8FC] border border-[#DCE4F2] p-4 space-y-2.5 flex flex-col justify-between">
              <div className="space-y-1.5">
                <p className="font-mono-tabular font-bold text-[#1652F0]">Step 3 · Optional Auto-Block</p>
                <p className="font-bold text-[#0D1B3E]">Full plug-in on Kiwi, Mises, or Firefox Android</p>
                <p className="text-[#42527A] leading-relaxed">
                  Want automatic tap blocking right inside your mobile browser? Download the same Manifest V3 package and load it in <strong>Kiwi Browser</strong> or <strong>Mises Browser</strong> (Extensions → + from .zip).
                </p>
              </div>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={handleDownloadExtension}
                  disabled={downloadingZip}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-1.5 rounded-xl border border-[#DCE4F2] bg-white hover:border-[#1652F0] text-xs font-bold text-[#0D1B3E] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[#1652F0]" aria-hidden="true" />
                  {downloadingZip ? 'Preparing ZIP...' : 'Download Android Plug-in (.zip)'}
                </button>
              </div>
            </div>
          </div>
        )}

        {setupPlatform === 'ios' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="rounded-2xl bg-[#F6F8FC] border border-[#DCE4F2] p-4 space-y-2.5 flex flex-col justify-between">
              <div className="space-y-1.5">
                <p className="font-mono-tabular font-bold text-[#1652F0]">Step 1 · Safari Home Screen</p>
                <p className="font-bold text-[#0D1B3E]">Install TryFirst on iPhone or iPad</p>
                <p className="text-[#42527A] leading-relaxed">
                  Open this site in <strong>Safari</strong>, tap the <strong>Share</strong> icon, and choose <strong>Add to Home Screen</strong>. Launch TryFirst anytime to paste-check job links even offline.
                </p>
              </div>
              <div className="pt-1">
                <PWAInstallButton variant="primary" showFallback label="iPhone Install Steps" />
              </div>
            </div>
            <div className="rounded-2xl bg-[#F6F8FC] border border-[#DCE4F2] p-4 space-y-2.5 flex flex-col justify-between">
              <div className="space-y-1.5">
                <p className="font-mono-tabular font-bold text-[#1652F0]">Step 2 · iOS Share Sheet Shortcut</p>
                <p className="font-bold text-[#0D1B3E]">Check links from WhatsApp, Mail &amp; Safari</p>
                <ol className="text-[#42527A] leading-relaxed list-decimal list-inside space-y-1">
                  <li>Open Apple&apos;s built-in <strong>Shortcuts</strong> app → tap <strong>+</strong>.</li>
                  <li>Turn on <strong>Show in Share Sheet</strong> (URLs &amp; Text).</li>
                  <li>Add <strong>URL Encode</strong> (Shortcut Input), then <strong>Open URLs</strong> using the copied prefix below + <em>URL Encoded Text</em>.</li>
                </ol>
              </div>
              <div className="pt-1 space-y-1.5">
                <p className="font-mono-tabular text-[11px] text-[#00687C] bg-white border border-[#DCE4F2] rounded-lg px-2.5 py-1.5 break-all">
                  {verifyTemplateUrl}
                </p>
                <button
                  type="button"
                  onClick={() => handleCopyText(verifyTemplateUrl, 'shortcut')}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-1.5 rounded-xl border border-[#DCE4F2] bg-white hover:border-[#1652F0] text-xs font-bold text-[#0D1B3E] cursor-pointer"
                >
                  {copiedShortcutUrl ? (
                    <Check className="w-3.5 h-3.5 text-[#065F46]" aria-hidden="true" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-[#1652F0]" aria-hidden="true" />
                  )}
                  {copiedShortcutUrl ? 'Copied Verify URL Prefix' : 'Copy Verify URL Prefix'}
                </button>
              </div>
            </div>
            <div className="rounded-2xl bg-[#F6F8FC] border border-[#DCE4F2] p-4 space-y-2.5 flex flex-col justify-between">
              <div className="space-y-1.5">
                <p className="font-mono-tabular font-bold text-[#1652F0]">Step 3 · Safari Quick Check</p>
                <p className="font-bold text-[#0D1B3E]">Bookmarklet or 1-tap clipboard check</p>
                <p className="text-[#42527A] leading-relaxed">
                  Copy any message on iPhone and tap <strong>Paste &amp; Check</strong> above—or save this bookmark in Safari to inspect the active page against official company websites and contacts.
                </p>
              </div>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => handleCopyText(bookmarkletCode, 'bookmarklet')}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-1.5 rounded-xl border border-[#DCE4F2] bg-white hover:border-[#1652F0] text-xs font-bold text-[#0D1B3E] cursor-pointer"
                >
                  {copiedBookmarklet ? (
                    <Check className="w-3.5 h-3.5 text-[#065F46]" aria-hidden="true" />
                  ) : (
                    <Bookmark className="w-3.5 h-3.5 text-[#1652F0]" aria-hidden="true" />
                  )}
                  {copiedBookmarklet ? 'Copied Safari Bookmarklet' : 'Copy Safari Bookmarklet'}
                </button>
              </div>
            </div>
          </div>
        )}

        {setupPlatform === 'desktop' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="rounded-2xl bg-[#F6F8FC] border border-[#DCE4F2] p-4 space-y-2.5 flex flex-col justify-between">
              <div className="space-y-1.5">
                <p className="font-mono-tabular font-bold text-[#1652F0]">Step 1 · Download &amp; Unzip</p>
                <p className="font-bold text-[#0D1B3E]">Extract the plug-in folder</p>
                <p className="text-[#42527A] leading-relaxed">
                  Download and extract <code>tryfirst-link-guard-extension.zip</code> to any folder on your laptop.
                </p>
              </div>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={handleDownloadExtension}
                  disabled={downloadingZip}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#1652F0] hover:bg-[#0F3EC2] text-white text-xs font-bold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  {downloadingZip ? 'Preparing ZIP...' : 'Download Plug-in (.zip)'}
                </button>
              </div>
            </div>
            <div className="rounded-2xl bg-[#F6F8FC] border border-[#DCE4F2] p-4 space-y-1.5">
              <p className="font-mono-tabular font-bold text-[#1652F0]">Step 2 · Load Unpacked</p>
              <p className="font-bold text-[#0D1B3E]">Enable Developer Mode</p>
              <p className="text-[#42527A] leading-relaxed">
                Open <code>chrome://extensions</code> (or <code>edge://extensions</code>), switch on{' '}
                <strong>Developer mode</strong>, click <strong>Load unpacked</strong>, and select the extracted folder.
              </p>
            </div>
            <div className="rounded-2xl bg-[#F6F8FC] border border-[#DCE4F2] p-4 space-y-1.5">
              <p className="font-mono-tabular font-bold text-[#1652F0]">Step 3 · Auto Pre-Site Block</p>
              <p className="font-bold text-[#0D1B3E]">Block before 3rd parties load</p>
              <p className="text-[#42527A] leading-relaxed">
                Every job offer, recruitment portal, or suspicious link pauses before loading 3rd parties and shows the real employer domain, phone numbers, and emails.
              </p>
            </div>
          </div>
        )}

        {/* Official Reference Directory inside Extension */}
        <div className="rounded-2xl border border-[#DCE4F2] bg-[#F6F8FC] p-4 space-y-2.5 text-xs">
          <p className="font-bold text-[#0D1B3E]">
            Bundled Official Ugandan &amp; Employer Registry ({OFFICIAL_SITE_REGISTRY.length} verified entries with contacts)
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {OFFICIAL_SITE_REGISTRY.map((site) => (
              <div
                key={site.id}
                className="rounded-xl bg-white border border-[#DCE4F2] p-2.5 space-y-0.5"
              >
                <p className="font-bold text-[#0D1B3E]">{site.organization}</p>
                <p className="font-mono-tabular text-[#065F46] break-all">{site.officialUrl}</p>
                {(site.phones[0] || site.emails[0]) && (
                  <p className="text-[11px] text-[#42527A] break-all">
                    {[site.phones[0], site.emails[0]].filter(Boolean).join(' · ')}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>

        {sourceOpen && (
          <div className="space-y-3 pt-2 border-t border-[#DCE4F2]">
            {loadingSource ? (
              <p className="text-xs text-[#42527A]">Loading extension files...</p>
            ) : (
              sourceFiles.map((file) => (
                <div
                  key={file.name}
                  className="rounded-2xl border border-[#DCE4F2] overflow-hidden text-xs"
                >
                  <div className="bg-[#0D1B3E] text-white px-4 py-2 font-mono-tabular font-bold">
                    extension/{file.name}
                  </div>
                  <pre className="p-4 bg-[#F6F8FC] text-[#0D1B3E] font-mono-tabular overflow-x-auto max-h-56 leading-relaxed">
                    {file.content}
                  </pre>
                </div>
              ))
            )}
          </div>
        )}
      </section>

      {/* Pre-Site Security Verification Gate Modal (runs BEFORE any 3rd party loads) */}
      {interceptedModal && (
        <div
          className="fixed inset-0 z-50 bg-[#081126]/80 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="extension-intercept-title"
        >
          <div className="bg-white rounded-3xl border border-[#DCE4F2] max-w-xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="p-5 sm:p-6 overflow-y-auto space-y-3.5">
              <div className="flex items-start gap-3">
                <BrandMark iconOnly sizePx={36} />
                <div>
                  <p
                    className={`text-xs font-bold inline-flex items-center gap-1.5 ${
                      interceptedModal.verifying
                        ? 'text-[#00687C]'
                        : interceptedModal.result.verdict === 'safe'
                          ? 'text-[#065F46]'
                          : 'text-[#9E0B4E]'
                    }`}
                  >
                    {interceptedModal.verifying ? (
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    ) : interceptedModal.result.verdict === 'safe' ? (
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    )}
                    {interceptedModal.verifying
                      ? 'TryFirst Link Guard · Performing pre-site security verification...'
                      : `TryFirst Link Guard · ${interceptedModal.result.verdictLabel}`}
                  </p>
                  <h2
                    id="extension-intercept-title"
                    className="font-display text-lg sm:text-xl font-extrabold text-[#0D1B3E] mt-0.5 [text-wrap:balance]"
                  >
                    {interceptedModal.verifying
                      ? 'Checking link & company website before 3rd parties load'
                      : interceptedModal.result.verdict === 'safe'
                        ? 'Safe to proceed to destination'
                        : interceptedModal.result.headline}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#42527A] mt-1 leading-relaxed">
                    {interceptedModal.verifying
                      ? 'Inspecting TLS encryption, look-alike domains, hosted job traps, and official company contacts...'
                      : interceptedModal.result.proceedMessage}
                  </p>
                </div>
              </div>

              {!interceptedModal.verifying && (
                <>
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    {interceptedModal.result.checks.map((chk) => (
                      <li
                        key={chk.id}
                        className="rounded-xl bg-[#F6F8FC] border border-[#DCE4F2] p-2.5 space-y-0.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#0D1B3E]">{chk.label}</span>
                          <span
                            className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded ${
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

                  <div className="space-y-2 text-xs">
                    {interceptedModal.result.verdict !== 'safe' && (
                      <div className="rounded-xl bg-[#FDECF4] border border-[#E61E78]/40 p-3 space-y-1">
                        <p className="font-bold text-[#9E0B4E]">
                          Tapped Link (Stopped Before 3rd Parties Load)
                        </p>
                        <p className="font-mono-tabular break-all text-[#0D1B3E]">
                          <span className="font-bold text-[#9E0B4E] underline">
                            {interceptedModal.result.anatomy.tapped.scheme}
                          </span>
                          <span className="font-bold bg-[#E61E78]/15 text-[#9E0B4E] px-1 rounded">
                            {interceptedModal.result.anatomy.tapped.host}
                          </span>
                          <span>{interceptedModal.result.anatomy.tapped.path}</span>
                        </p>
                      </div>
                    )}

                    <div className="rounded-xl bg-[#ECFDF5] border border-[#065F46]/35 p-3 space-y-1">
                      <p className="font-bold text-[#065F46]">
                        {interceptedModal.result.verdict === 'safe'
                          ? 'Verified Destination URL'
                          : 'How the Real Official Link Should Look'}
                      </p>
                      <p className="font-mono-tabular break-all text-[#0D1B3E]">
                        {companyLookup.careersUrl || companyLookup.officialWebsite ? (
                          <span className="font-bold text-[#065F46]">
                            {companyLookup.careersUrl || companyLookup.officialWebsite}
                          </span>
                        ) : (
                          <>
                            <span className="font-bold text-[#065F46]">
                              {interceptedModal.result.anatomy.real.scheme}
                            </span>
                            <span className="font-bold bg-[#065F46]/15 text-[#065F46] px-1 rounded">
                              {interceptedModal.result.anatomy.real.host}
                            </span>
                            <span>{interceptedModal.result.anatomy.real.path}</span>
                          </>
                        )}
                      </p>
                    </div>

                    <div className="rounded-xl bg-[#F6F8FC] border border-[#DCE4F2] p-3 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-[#0D1B3E]">
                          {companyLookup.companyName ||
                            interceptedModal.result.detectedCompanyHint ||
                            'Official Contacts'}
                        </span>
                        <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-[#E6F9FC] text-[#00687C]">
                          {companyLookup.liveStatus === 'verified'
                            ? 'Live Site Checked'
                            : companyLookup.liveStatus === 'checking'
                              ? 'Checking...'
                              : 'Registry Match'}
                        </span>
                      </div>
                      <p className="text-[#42527A] leading-snug">{companyLookup.liveMessage}</p>
                      {companyLookup.phones.length > 0 && (
                        <p className="text-[#0D1B3E]">
                          <strong>Official Phone:</strong>{' '}
                          {companyLookup.phones.map((phone, idx) => (
                            <React.Fragment key={phone}>
                              {idx > 0 && ' · '}
                              <a
                                href={`tel:${phone.replace(/\s+/g, '')}`}
                                className="font-mono-tabular font-bold text-[#065F46] hover:underline"
                              >
                                {phone}
                              </a>
                            </React.Fragment>
                          ))}
                        </p>
                      )}
                      {companyLookup.emails.length > 0 && (
                        <p className="text-[#0D1B3E] break-all">
                          <strong>Official Email:</strong>{' '}
                          {companyLookup.emails.map((email, idx) => (
                            <React.Fragment key={email}>
                              {idx > 0 && ' · '}
                              <a
                                href={`mailto:${email}`}
                                className="font-mono-tabular font-bold text-[#065F46] hover:underline"
                              >
                                {email}
                              </a>
                            </React.Fragment>
                          ))}
                        </p>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="px-5 sm:px-6 py-4 border-t border-[#DCE4F2] bg-[#F6F8FC] flex flex-wrap items-center gap-3 shrink-0">
              {interceptedModal.result.verdict === 'safe' && !interceptedModal.verifying ? (
                <>
                  <button
                    type="button"
                    onClick={() => setInterceptedModal(null)}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-5 py-2 rounded-xl bg-[#065F46] hover:bg-[#054E3A] text-white text-sm font-bold cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    Safe — Proceed to Verified Site
                  </button>
                  <button
                    type="button"
                    onClick={() => setInterceptedModal(null)}
                    className="min-h-[44px] px-4 py-2 rounded-xl border border-[#DCE4F2] bg-white text-xs font-bold text-[#42527A] cursor-pointer"
                  >
                    Close
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setInterceptedModal(null)}
                    className="min-h-[44px] px-5 py-2 rounded-xl bg-[#1652F0] hover:bg-[#0F3EC2] text-white text-sm font-bold cursor-pointer"
                  >
                    Go Back Safely
                  </button>
                  {!interceptedModal.verifying && (effectiveRealUrl || interceptedModal.result.matchedOfficial) && (
                    <button
                      type="button"
                      onClick={() => {
                        const real =
                          interceptedModal.result.matchedOfficial?.officialUrl || effectiveRealUrl;
                        const nextRes = inspectUrl(real, companyLookup.companyName ?? undefined);
                        setCustomUrl(real);
                        setInspected(nextRes);
                        setSafeCount((c) => c + 1);
                        setInterceptedModal(null);
                      }}
                      className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl border border-[#065F46]/35 bg-[#ECFDF5] text-[#065F46] text-xs font-bold cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      Inspect Real Official Site
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
