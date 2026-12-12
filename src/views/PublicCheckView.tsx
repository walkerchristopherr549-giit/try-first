import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  ChevronDown,
  ClipboardPaste,
  Copy,
  ExternalLink,
  Flag,
  ImageUp,
  RefreshCw,
  ScanLine,
  ShieldAlert,
  ShieldCheck,
  ShieldQuestion,
  StopCircle,
} from 'lucide-react';
import { BrandMark } from '../components/BrandMark';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import {
  checkPublicLink,
  protectedLinkPathFromUrl,
  type LinkReasonCode,
  type ProtectedVerdict,
  type PublicCheckResult,
} from '../engine/protectedLinks';
import { extractLinkFromSharedInput } from '../engine/linkGuard';

interface PublicCheckViewProps {
  onNavigate: (to: string) => void;
  initialNotice?: string;
}

interface BarcodeDetectorLike {
  detect(source: HTMLVideoElement | ImageBitmap): Promise<{ rawValue: string }[]>;
}

type BarcodeDetectorCtor = new (options?: { formats?: string[] }) => BarcodeDetectorLike;

const QR_IMAGE_MAX_EDGE = 1280;

/**
 * Decode a QR screenshot entirely on-device. Browsers with the native
 * BarcodeDetector API are used first; Safari and desktop Chromium fall back to
 * a bundled pure-JavaScript scanner. The image is never uploaded anywhere.
 */
async function decodeQrFromImage(file: File): Promise<string | null> {
  const bitmap = await createImageBitmap(file);
  try {
    const Detector = (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor })
      .BarcodeDetector;
    if (Detector) {
      try {
        const detector = new Detector({ formats: ['qr_code'] });
        const nativeCodes = await detector.detect(bitmap);
        if (nativeCodes[0]?.rawValue) return nativeCodes[0].rawValue;
      } catch {
        // Some browsers expose BarcodeDetector but cannot decode every image.
        // Fall through to the bundled scanner rather than failing the upload.
      }
    }

    const scale = Math.min(1, QR_IMAGE_MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return null;
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    const { default: jsQR } = await import('jsqr');
    const code = jsQR(pixels.data, pixels.width, pixels.height, {
      inversionAttempts: 'attemptBoth',
    });
    return code?.data ?? null;
  } finally {
    bitmap.close();
  }
}

const CHECK_EXAMPLES = [
  {
    label: 'Official MTN careers',
    input: 'https://www.mtn.co.ug/careers/',
    expected: 'green' as const,
  },
  {
    label: 'Unknown scholarship',
    input: 'https://scholars.example/apply',
    expected: 'uncertain' as const,
  },
  {
    label: 'GiiT look-alike',
    input: 'https://portal.giit-kampala.example.attacker.test/submit',
    expected: 'blocked' as const,
  },
];

const TONE = {
  green: {
    panel: 'bg-[#ECFDF5] border-[#065F46]/35',
    kicker: 'text-[#065F46]',
    icon: 'bg-[#065F46] text-white',
    button: 'bg-[#065F46] hover:bg-[#054E3A] text-white',
  },
  pink: {
    panel: 'bg-[#FDECF4] border-[#E61E78]/40',
    kicker: 'text-[#9E0B4E]',
    icon: 'bg-[#E61E78] text-white',
    button: 'bg-[#1652F0] hover:bg-[#0F3EC2] text-white',
  },
  amber: {
    panel: 'bg-[#FFFBEB] border-amber-500/40',
    kicker: 'text-amber-800',
    icon: 'bg-amber-500 text-white',
    button: 'bg-[#1652F0] hover:bg-[#0F3EC2] text-white',
  },
  slate: {
    panel: 'bg-slate-50 border-slate-300',
    kicker: 'text-slate-600',
    icon: 'bg-slate-500 text-white',
    button: 'bg-[#1652F0] hover:bg-[#0F3EC2] text-white',
  },
} as const;

const REASON_LABELS: Partial<Record<LinkReasonCode, string>> = {
  official_registry_match: 'Exact host match in the reviewed TryFirst directory.',
  unrecognized_domain: 'This domain is not in the reviewed directory.',
  destination_invalid: 'Enter a complete web address, such as https://example.com.',
  scam_signal: 'The address shows a phishing, lookalike or fee-trap signal.',
  https_required: 'The address does not use HTTPS.',
  credentials_in_url: 'The address hides a username or password before the host.',
  ip_address_host: 'The address uses a raw IP number instead of a domain name.',
  punycode_host: 'The address uses an internationalized lookalike host.',
  private_host: 'The address points at a private or local host.',
  port_not_allowed: 'The address uses a non-standard network port.',
  private_data_in_url: 'The address appears to contain private information.',
  offline: 'The device could not check the directory while offline.',
};

function resultCopy(
  result: PublicCheckResult | null,
  offline: boolean,
  institutionName: string | null
) {
  if (offline) {
    return {
      verdict: 'unavailable' as ProtectedVerdict,
      kicker: 'Offline',
      heading: 'We couldn’t confirm this link',
      message: 'Reconnect to the internet, then check the link again. TryFirst never reuses an old success screen.',
      tone: 'slate' as const,
      Icon: AlertTriangle,
    };
  }
  if (!result) return null;
  if (result.verdict === 'green') {
    return {
      verdict: 'green' as ProtectedVerdict,
      kicker: 'Official domain match',
      heading: 'Safe to proceed',
      message: `This link matches the official ${institutionName ?? 'organisation'} domain in the reviewed directory.`,
      tone: 'green' as const,
      Icon: ShieldCheck,
    };
  }
  if (result.verdict === 'blocked') {
    return {
      verdict: 'blocked' as ProtectedVerdict,
      kicker: 'Blocked by TryFirst',
      heading: 'Not safe to proceed',
      message: 'This link goes somewhere else. Do not pay or enter your password.',
      tone: 'pink' as const,
      Icon: ShieldAlert,
    };
  }
  return {
    verdict: 'uncertain' as ProtectedVerdict,
    kicker: 'Insufficient evidence',
    heading: 'We couldn’t confirm this link',
    message: 'Ask your teacher for a new link before sharing any details.',
    tone: 'amber' as const,
    Icon: ShieldQuestion,
  };
}

export const PublicCheckView: React.FC<PublicCheckViewProps> = ({ onNavigate, initialNotice }) => {
  const isOnline = useOnlineStatus();
  const [input, setInput] = useState('');
  const [result, setResult] = useState<PublicCheckResult | null>(null);
  const [checkedInput, setCheckedInput] = useState('');
  const [offlineResult, setOfflineResult] = useState(false);
  const [inputError, setInputError] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [qrMessage, setQrMessage] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<number | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const stopCamera = useCallback(() => {
    if (scanTimerRef.current !== null) {
      window.clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCameraActive(false);
  }, []);

  useEffect(() => stopCamera, [stopCamera]);

  const runCheck = useCallback(
    (rawValue: string) => {
      setInputError(null);
      setReportOpen(false);
      const extracted = extractLinkFromSharedInput({ text: rawValue });
      if (!extracted.hasUrl) {
        setInputError('No web link was found. Paste a full address such as https://example.com or scan a QR code.');
        setResult(null);
        return;
      }
      setInput(rawValue);
      setCheckedInput(extracted.url);
      if (!navigator.onLine) {
        setOfflineResult(true);
        setResult(null);
        return;
      }
      const protectedPath = protectedLinkPathFromUrl(extracted.url, window.location.origin);
      if (protectedPath) {
        stopCamera();
        onNavigate(protectedPath);
        return;
      }
      setOfflineResult(false);
      setResult(checkPublicLink(extracted.url));
    },
    [onNavigate, stopCamera]
  );

  useEffect(() => {
    if ((result || offlineResult) && headingRef.current) {
      headingRef.current.focus();
    }
  }, [result, offlineResult]);

  const handleQrValue = useCallback(
    (value: string) => {
      stopCamera();
      setQrMessage('QR code found. The address was placed in the box — it has not been opened.');
      setInput(value);
      runCheck(value);
    },
    [runCheck, stopCamera]
  );

  const startCamera = async () => {
    setCameraError(null);
    setQrMessage(null);
    const Detector = (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector;
    if (!Detector) {
      setQrMessage(
        'QR camera scanning is not available in this browser. Upload a screenshot of the QR code, or paste the link.'
      );
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setQrMessage('This browser cannot open the camera here. Upload a screenshot of the QR code, or paste the link.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
      const detector = new Detector({ formats: ['qr_code'] });
      scanTimerRef.current = window.setInterval(async () => {
        const video = videoRef.current;
        if (!video || video.readyState < 2) return;
        try {
          const codes = await detector.detect(video);
          if (codes.length > 0 && codes[0].rawValue) {
            handleQrValue(codes[0].rawValue);
          }
        } catch {
          // Camera frame not ready yet; the next tick retries.
        }
      }, 500);
    } catch {
      stopCamera();
      setCameraError('Camera access was not allowed. You can upload a QR image or paste the link instead.');
    }
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setCameraError(null);
    setQrMessage(null);
    try {
      const value = await decodeQrFromImage(file);
      if (!value) {
        setQrMessage('No QR code was found in that image. Try a clearer screenshot or paste the link.');
        return;
      }
      handleQrValue(value);
    } catch {
      setQrMessage('That image could not be read. Try another screenshot or paste the link.');
    }
  };

  const handlePaste = async () => {
    setInputError(null);
    if (!navigator.clipboard?.readText) {
      setInputError('Tap and hold the box below, then choose Paste.');
      return;
    }
    try {
      const clip = await navigator.clipboard.readText();
      if (!clip.trim()) {
        setInputError('Your clipboard is empty. Copy a WhatsApp or SMS link first.');
        return;
      }
      setInput(clip);
      runCheck(clip);
    } catch {
      setInputError('The browser blocked clipboard access. Tap inside the box and paste manually.');
    }
  };

  const copy = resultCopy(result, offlineResult, result?.institution?.organization ?? null);
  const tone = copy ? TONE[copy.tone] : TONE.slate;
  const inspection = result?.inspection ?? null;
  const isGreen = result?.verdict === 'green' && inspection?.valid;

  const reportText = result
    ? [
        'TryFirst link check report',
        `Result: ${result.verdict}`,
        `Reason codes: ${result.reasonCodes.join(', ')}`,
        `Checked: ${result.checkedAt}`,
        `Policy: ${result.policyVersion}`,
        'This report does not include my name, phone number or the website address.',
      ].join('\n')
    : '';

  const handleReportCopy = async () => {
    if (!reportText) return;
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
        <div className="max-w-md mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-2 -ml-2 rounded-xl text-xs font-bold text-[#0D1B3E] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            TryFirst
          </button>
          <div className="flex items-center gap-2 min-w-0">
            <BrandMark iconOnly sizePx={30} />
            <span className="font-display font-extrabold text-sm whitespace-nowrap">Link checker</span>
          </div>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 py-5 pb-12 space-y-4">
        {initialNotice === 'invalid_link' && (
          <p className="text-xs font-semibold text-[#9E0B4E] bg-[#FDECF4] border border-[#E61E78]/30 rounded-xl p-3">
            That protected link was not valid. Paste the original message again.
          </p>
        )}

        <section className="bg-white border border-[#DCE4F2] rounded-3xl p-5 space-y-4">
          <div className="space-y-1">
            <h1 className="font-display text-2xl font-extrabold leading-tight">
              Check a link before you open it
            </h1>
            <p className="text-sm text-[#42527A] leading-relaxed">
              Paste an ordinary link or scan a QR code. The address is checked on this device against the reviewed
              directory. A page with a padlock is not automatically safe.
            </p>
          </div>

          <form
            onSubmit={(event) => {
              event.preventDefault();
              runCheck(input);
            }}
            className="space-y-3"
          >
            <div>
              <label htmlFor="public-check-input" className="block text-xs font-bold mb-1.5">
                Link or forwarded message
              </label>
              <textarea
                id="public-check-input"
                rows={4}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder="https://example.com or paste a WhatsApp/SMS message"
                className="w-full rounded-2xl border border-[#DCE4F2] bg-[#F6F8FC] px-3.5 py-3 text-base text-[#0D1B3E] leading-relaxed resize-y"
              />
            </div>

            <div className="grid grid-cols-1 gap-2">
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 min-h-[50px] px-4 rounded-xl bg-[#1652F0] hover:bg-[#0F3EC2] text-white text-sm font-extrabold cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                Check link
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => void handlePaste()}
                  className="inline-flex items-center justify-center gap-2 min-h-[46px] px-3 rounded-xl border border-[#DCE4F2] bg-[#F6F8FC] text-xs font-bold cursor-pointer"
                >
                  <ClipboardPaste className="w-4 h-4 text-[#1652F0]" aria-hidden="true" />
                  Paste
                </button>
                <button
                  type="button"
                  onClick={() => void startCamera()}
                  className="inline-flex items-center justify-center gap-2 min-h-[46px] px-3 rounded-xl border border-[#DCE4F2] bg-[#F6F8FC] text-xs font-bold cursor-pointer"
                >
                  <Camera className="w-4 h-4 text-[#1652F0]" aria-hidden="true" />
                  Scan QR
                </button>
              </div>
            </div>

            {inputError && (
              <p role="status" className="text-xs font-medium text-[#9E0B4E]">
                {inputError}
              </p>
            )}
            {qrMessage && (
              <p role="status" className="text-xs font-medium text-[#00687C]">
                {qrMessage}
              </p>
            )}
            {cameraError && (
              <p role="status" className="text-xs font-medium text-[#9E0B4E]">
                {cameraError}
              </p>
            )}
          </form>

          {!result && !offlineResult && (
            <div className="pt-3 border-t border-[#DCE4F2] space-y-2">
              <p className="text-xs font-semibold text-[#42527A]">Try a sample link:</p>
              <div className="flex flex-wrap gap-2">
                {CHECK_EXAMPLES.map((example) => (
                  <button
                    key={example.label}
                    type="button"
                    onClick={() => {
                      setInput(example.input);
                      runCheck(example.input);
                    }}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#DCE4F2] bg-[#F6F8FC] hover:border-[#1652F0] text-xs font-semibold cursor-pointer"
                  >
                    {example.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-xl bg-[#E6F9FC] border border-[#00A8C6]/25 p-3 text-[11px] leading-relaxed text-[#00687C]">
            This checker only covers links you paste or scan here. It is not phone-wide monitoring, and it does not
            open the page for you.
          </div>
        </section>

        {cameraActive && (
          <section className="bg-white border border-[#DCE4F2] rounded-3xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-bold inline-flex items-center gap-2">
                <ScanLine className="w-4 h-4 text-[#1652F0]" aria-hidden="true" />
                Point at a QR code
              </p>
              <button
                type="button"
                onClick={stopCamera}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl border border-[#DCE4F2] text-xs font-bold cursor-pointer"
              >
                <StopCircle className="w-4 h-4" aria-hidden="true" />
                Stop
              </button>
            </div>
            <video
              ref={videoRef}
              muted
              playsInline
              aria-label="Camera preview for QR scanning"
              className="w-full aspect-square object-cover rounded-2xl bg-black"
            />
            <p className="text-[11px] text-[#42527A]">
              Camera frames stay on this device. TryFirst never opens QR contents automatically.
            </p>
          </section>
        )}

        <div className="flex items-center justify-between gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(event) => void handleFile(event.target.files?.[0])}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-2 text-xs font-semibold text-[#42527A] hover:text-[#0D1B3E] cursor-pointer"
          >
            <ImageUp className="w-4 h-4" aria-hidden="true" />
            Upload a QR screenshot
          </button>
          <span className="text-[10px] font-semibold text-[#42527A]">Local check only</span>
        </div>

        {copy && (
          <section aria-live="polite" className="bg-white border border-[#DCE4F2] rounded-3xl p-5 space-y-4">
            <div className={`rounded-2xl border p-4 space-y-2 ${tone.panel}`}>
              <div className="flex items-start gap-3">
                <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${tone.icon}`}>
                  <copy.Icon className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0 space-y-1">
                  <p className={`text-[10px] font-extrabold uppercase tracking-wide ${tone.kicker}`}>
                    {copy.kicker}
                  </p>
                  <h2
                    ref={headingRef}
                    tabIndex={-1}
                    className="font-display text-xl font-extrabold leading-tight"
                  >
                    {copy.heading}
                  </h2>
                </div>
              </div>
              <p className="text-sm leading-relaxed text-[#42527A]">{copy.message}</p>
              {result?.institution && (
                <p className="text-xs text-[#42527A]">
                  <span className="font-bold text-[#0D1B3E]">{result.institution.organization}</span> ·{' '}
                  {result.institution.officialHost}
                </p>
              )}
            </div>

            {isGreen && inspection && (
              <div className="space-y-2.5">
                <a
                  href={inspection.normalizedUrl}
                  rel="noopener noreferrer"
                  className={`inline-flex items-center justify-center gap-2 min-h-[50px] w-full px-4 rounded-xl text-sm font-extrabold ${tone.button}`}
                >
                  Continue to official site
                  <ExternalLink className="w-4 h-4" aria-hidden="true" />
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setResult(null);
                    setOfflineResult(false);
                    setInput('');
                  }}
                  className="inline-flex items-center justify-center gap-2 min-h-[46px] w-full px-4 rounded-xl border border-[#DCE4F2] bg-white text-xs font-bold cursor-pointer"
                >
                  Check another link
                </button>
              </div>
            )}

            {result?.verdict === 'uncertain' && (
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => runCheck(checkedInput)}
                  className={`inline-flex items-center justify-center gap-2 min-h-[50px] w-full px-4 rounded-xl text-sm font-extrabold ${tone.button}`}
                >
                  <RefreshCw className="w-4 h-4" aria-hidden="true" />
                  Try again
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setResult(null);
                    setOfflineResult(false);
                  }}
                  className="inline-flex items-center justify-center gap-2 min-h-[46px] w-full px-4 rounded-xl border border-[#DCE4F2] bg-white text-xs font-bold cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  Go back
                </button>
              </div>
            )}

            {(result?.verdict === 'blocked' || offlineResult) && (
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setResult(null);
                    setOfflineResult(false);
                  }}
                  className={`inline-flex items-center justify-center gap-2 min-h-[50px] w-full px-4 rounded-xl text-sm font-extrabold ${tone.button}`}
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  Go back safely
                </button>
                {result?.verdict === 'blocked' && (
                  <button
                    type="button"
                    onClick={() => setReportOpen((open) => !open)}
                    aria-expanded={reportOpen}
                    className="inline-flex items-center justify-center gap-2 min-h-[46px] w-full px-4 rounded-xl border border-[#DCE4F2] bg-white text-xs font-bold cursor-pointer"
                  >
                    <Flag className="w-4 h-4 text-[#9E0B4E]" aria-hidden="true" />
                    Report link
                  </button>
                )}
                {offlineResult && (
                  <button
                    type="button"
                    onClick={() => runCheck(checkedInput)}
                    className="inline-flex items-center justify-center gap-2 min-h-[46px] w-full px-4 rounded-xl border border-[#DCE4F2] bg-white text-xs font-bold cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" aria-hidden="true" />
                    Try again
                  </button>
                )}
              </div>
            )}

            {reportOpen && result && (
              <div className="rounded-2xl border border-[#DCE4F2] bg-[#F6F8FC] p-3 space-y-2 text-xs">
                <p className="font-bold">A report will contain only:</p>
                <pre className="whitespace-pre-wrap font-mono-tabular text-[11px] leading-relaxed text-[#42527A]">
                  {reportText}
                </pre>
                <p className="text-[#42527A]">
                  It is not sent automatically. Copy it and give it to your teacher or the G2T team.
                </p>
                <button
                  type="button"
                  onClick={() => void handleReportCopy()}
                  className="inline-flex items-center gap-2 min-h-[42px] px-3 rounded-xl border border-[#DCE4F2] bg-white text-xs font-bold cursor-pointer"
                >
                  <Copy className="w-4 h-4" aria-hidden="true" />
                  {copied ? 'Copied report' : 'Copy report'}
                </button>
              </div>
            )}

            {result && (
              <details className="rounded-2xl border border-[#DCE4F2] px-4 py-3 text-xs text-[#42527A]">
                <summary className="flex items-center gap-2 font-bold text-[#0D1B3E] cursor-pointer min-h-[32px]">
                  <ChevronDown className="w-4 h-4" aria-hidden="true" />
                  See details
                </summary>
                <div className="pt-3 space-y-3">
                  <p className="flex items-start gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[#00687C]" aria-hidden="true" />
                    Checked the address only at {new Date(result.checkedAt).toLocaleString()}. The page was not
                    opened or fetched. Policy {result.policyVersion}.
                  </p>
                  <ul className="space-y-1.5">
                    {result.reasonCodes.map((reason) => (
                      <li key={reason} className="flex items-start gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#00687C] mt-1.5 shrink-0" aria-hidden="true" />
                        <span>{REASON_LABELS[reason] ?? reason}</span>
                      </li>
                    ))}
                  </ul>
                  {inspection && inspection.flags.length > 0 && (
                    <div>
                      <p className="font-bold text-[#0D1B3E] mb-1">Signals in the address</p>
                      <ul className="space-y-1">
                        {inspection.flags.map((flag) => (
                          <li key={flag.id} className="flex items-start gap-1.5">
                            <ShieldAlert className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[#9E0B4E]" aria-hidden="true" />
                            <span>
                              <strong className="text-[#0D1B3E]">{flag.title}.</strong> {flag.detail}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <p className="text-[11px]">
                    A green result means the stated checks passed. It is not a promise that a website is completely
                    safe, and it cannot control pages you visit after leaving TryFirst.
                  </p>
                </div>
              </details>
            )}
          </section>
        )}
      </main>
    </div>
  );
};
