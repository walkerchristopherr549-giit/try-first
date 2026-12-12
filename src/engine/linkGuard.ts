export type LinkVerdict = 'safe' | 'caution' | 'danger';

export interface LinkFlag {
  id: string;
  title: string;
  detail: string;
  severity: 'high' | 'medium';
}

export interface OfficialContacts {
  phones: string[];
  emails: string[];
  careersUrl?: string;
}

export interface OfficialSiteEntry {
  id: string;
  organization: string;
  category:
    | 'Internship'
    | 'University'
    | 'Mobile Money'
    | 'Banking'
    | 'E-Commerce'
    | 'Government'
    | 'Developer & Email';
  officialHost: string;
  officialUrl: string;
  careersUrl?: string;
  phones: string[];
  emails: string[];
  keywords: string[];
  notes: string;
}

export interface VerificationCheck {
  id: 'tls' | 'redirect' | 'domain' | 'scam_signals';
  label: string;
  status: 'pass' | 'warn' | 'fail';
  detail: string;
}

export type ProceedDecision = 'safe_to_proceed' | 'caution_verify' | 'do_not_proceed';

export interface LinkInspectionResult {
  inputUrl: string;
  normalizedUrl: string;
  valid: boolean;
  verdict: LinkVerdict;
  verdictLabel: string;
  proceedDecision: ProceedDecision;
  proceedMessage: string;
  headline: string;
  summary: string;
  detectedCompanyHint: string | null;
  isHostedJobScamSignal: boolean;
  parsed: {
    protocol: string;
    username: string;
    hostname: string;
    registeredDomain: string;
    pathname: string;
    hasAtSignTrick: boolean;
    hasPunycode: boolean;
    isIpAddress: boolean;
    isHttpOnly: boolean;
  };
  checks: VerificationCheck[];
  flags: LinkFlag[];
  matchedOfficial: {
    organization: string;
    category: string;
    officialHost: string;
    officialUrl: string;
    careersUrl?: string;
    notes: string;
    contacts: OfficialContacts;
    differences: string[];
  } | null;
  suggestedRealLink: string;
  anatomy: {
    tapped: { scheme: string; host: string; path: string };
    real: { scheme: string; host: string; path: string };
  };
}

export const OFFICIAL_SITE_REGISTRY: OfficialSiteEntry[] = [
  {
    id: 'lakeside',
    organization: 'Lakeside Design Studio',
    category: 'Internship',
    officialHost: 'careers.lakesidedesign.example',
    officialUrl: 'https://careers.lakesidedesign.example/apply',
    careersUrl: 'https://careers.lakesidedesign.example/apply',
    phones: ['+256 39 200 1104'],
    emails: ['careers@lakesidedesign.example'],
    keywords: ['lakeside', 'lakesidedesign'],
    notes: 'Official student internship portal. Applications are free (UGX 0); no agent fee.',
  },
  {
    id: 'summit',
    organization: 'Summit Learning Works',
    category: 'Internship',
    officialHost: 'careers.summitlearning.example',
    officialUrl: 'https://careers.summitlearning.example/apply',
    careersUrl: 'https://careers.summitlearning.example/apply',
    phones: ['+256 39 200 1208'],
    emails: ['talent@summitlearning.example'],
    keywords: ['summit', 'summitlearning'],
    notes: 'Verified Kampala employer portal. Always requires HTTPS on summitlearning.example.',
  },
  {
    id: 'nilecloud',
    organization: 'Nile Cloud Systems',
    category: 'Internship',
    officialHost: 'jobs.nilecloud.example',
    officialUrl: 'https://jobs.nilecloud.example/interns',
    careersUrl: 'https://jobs.nilecloud.example/interns',
    phones: ['+256 39 200 1312'],
    emails: ['interns@nilecloud.example'],
    keywords: ['nilecloud', 'nile-cloud'],
    notes: 'Official IT support trainee application page.',
  },
  {
    id: 'giit',
    organization: 'GiiT Student Class Portal',
    category: 'University',
    officialHost: 'portal.giit-kampala.example',
    officialUrl: 'https://portal.giit-kampala.example/submit',
    phones: ['+256 39 200 1400'],
    emails: ['helpdesk@giit-kampala.example'],
    keywords: ['giit', 'giit-kampala', 'giit-portal'],
    notes: 'Official GiiT coursework upload portal. Never asks for Mobile Money PINs.',
  },
  {
    id: 'makerere',
    organization: 'Makerere University',
    category: 'University',
    officialHost: 'myportal.mak.ac.ug',
    officialUrl: 'https://myportal.mak.ac.ug',
    careersUrl: 'https://www.mak.ac.ug',
    phones: ['+256 414 532 479', '+256 414 542 803'],
    emails: ['info@mak.ac.ug', 'ar@mak.ac.ug'],
    keywords: ['makerere', 'mak-ac-ug', 'mak.ac', 'myportal-mak'],
    notes: 'Official Ugandan university domains end in .ac.ug (not .top, .xyz, or free site builders).',
  },
  {
    id: 'kyambogo',
    organization: 'Kyambogo University',
    category: 'University',
    officialHost: 'myportal.kyu.ac.ug',
    officialUrl: 'https://myportal.kyu.ac.ug',
    careersUrl: 'https://kyu.ac.ug',
    phones: ['+256 414 286 237', '+256 414 285 037'],
    emails: ['pro@kyu.ac.ug', 'ar@kyu.ac.ug'],
    keywords: ['kyambogo', 'kyu-ac-ug', 'kyu.ac'],
    notes: 'Official Kyambogo academic portal ends in kyu.ac.ug.',
  },
  {
    id: 'mtn',
    organization: 'MTN Uganda & MoMo',
    category: 'Mobile Money',
    officialHost: 'www.mtn.co.ug',
    officialUrl: 'https://www.mtn.co.ug',
    careersUrl: 'https://www.mtn.co.ug/careers/',
    phones: ['100', '+256 312 212 333'],
    emails: ['customercare.ug@mtn.com'],
    keywords: ['mtn', 'momo', 'mtn-momo', 'mtnug'],
    notes: 'MTN Uganda uses mtn.co.ug for official announcements and careers, and never asks for your PIN via third-party links.',
  },
  {
    id: 'airtel',
    organization: 'Airtel Uganda & Airtel Money',
    category: 'Mobile Money',
    officialHost: 'www.airtel.co.ug',
    officialUrl: 'https://www.airtel.co.ug',
    careersUrl: 'https://www.airtel.co.ug/careers',
    phones: ['100', '+256 752 600 222'],
    emails: ['customerservice@ug.airtel.com'],
    keywords: ['airtel', 'airtelmoney', 'airtel-ug'],
    notes: 'Official Airtel Uganda domain is airtel.co.ug. Vacancies and promos never require agent fees or PIN entry.',
  },
  {
    id: 'stanbic',
    organization: 'Stanbic Bank Uganda',
    category: 'Banking',
    officialHost: 'www.stanbicbank.co.ug',
    officialUrl: 'https://www.stanbicbank.co.ug',
    careersUrl: 'https://www.stanbicbank.co.ug/uganda/personal/about-us/careers',
    phones: ['0800 250 250', '+256 312 224 111'],
    emails: ['cccuganda@stanbic.com'],
    keywords: ['stanbic', 'stanbicbank', 'stanbic-ug'],
    notes: 'Official Stanbic Bank Uganda website is stanbicbank.co.ug. Recruitment never charges processing or shortlist fees.',
  },
  {
    id: 'centenary',
    organization: 'Centenary Bank Uganda',
    category: 'Banking',
    officialHost: 'www.centenarybank.co.ug',
    officialUrl: 'https://www.centenarybank.co.ug',
    careersUrl: 'https://www.centenarybank.co.ug/careers',
    phones: ['0800 200 555', '+256 417 202 000'],
    emails: ['info@centenarybank.co.ug'],
    keywords: ['centenary', 'centenarybank', 'cente'],
    notes: 'Official Centenary Bank Uganda domain is centenarybank.co.ug.',
  },
  {
    id: 'jumia',
    organization: 'Jumia Uganda',
    category: 'E-Commerce',
    officialHost: 'www.jumia.ug',
    officialUrl: 'https://www.jumia.ug',
    careersUrl: 'https://group.jumia.com/careers',
    phones: ['+256 313 300 500'],
    emails: ['service@jumia.ug'],
    keywords: ['jumia', 'jumiaug'],
    notes: 'Official Jumia Uganda marketplace uses jumia.ug.',
  },
  {
    id: 'safeboda',
    organization: 'SafeBoda',
    category: 'E-Commerce',
    officialHost: 'www.safeboda.com',
    officialUrl: 'https://www.safeboda.com',
    careersUrl: 'https://www.safeboda.com/careers',
    phones: ['0800 300 123'],
    emails: ['support@safeboda.com'],
    keywords: ['safeboda', 'safe-boda'],
    notes: 'Official SafeBoda website uses safeboda.com.',
  },
  {
    id: 'ura',
    organization: 'Uganda Revenue Authority (URA)',
    category: 'Government',
    officialHost: 'ura.go.ug',
    officialUrl: 'https://ura.go.ug',
    careersUrl: 'https://ura.go.ug/en/about-us/careers',
    phones: ['0800 117 000', '+256 417 444 602'],
    emails: ['services@ura.go.ug'],
    keywords: ['ura-go', 'ura-ug', 'ura-tax', 'ura-refund', 'ura-job', 'ura-recruit'],
    notes: 'Official government tax and job services always end strictly in .go.ug.',
  },
  {
    id: 'nira',
    organization: 'NIRA Uganda National ID',
    category: 'Government',
    officialHost: 'www.nira.go.ug',
    officialUrl: 'https://www.nira.go.ug',
    careersUrl: 'https://www.nira.go.ug',
    phones: ['0800 211 700', '+256 312 119 600'],
    emails: ['info@nira.go.ug'],
    keywords: ['nira', 'national-id-ug'],
    notes: 'Official NIRA portal ends strictly in .go.ug.',
  },
  {
    id: 'google',
    organization: 'Google Accounts',
    category: 'Developer & Email',
    officialHost: 'accounts.google.com',
    officialUrl: 'https://accounts.google.com',
    careersUrl: 'https://www.google.com/about/careers/applications/',
    phones: [],
    emails: ['press@google.com'],
    keywords: ['google', 'g00gle', 'goog1e', 'gmail'],
    notes: 'Official Google sign-in always ends in google.com with zero substituted zeros or hyphens.',
  },
  {
    id: 'github',
    organization: 'GitHub',
    category: 'Developer & Email',
    officialHost: 'github.com',
    officialUrl: 'https://github.com',
    careersUrl: 'https://github.com/about/careers',
    phones: [],
    emails: ['support@github.com'],
    keywords: ['github', 'g1thub', 'git-hub'],
    notes: 'Official GitHub links point directly to github.com.',
  },
];

const SUSPICIOUS_TLDS = new Set([
  'tk',
  'ml',
  'ga',
  'cf',
  'gq',
  'xyz',
  'top',
  'click',
  'buzz',
  'icu',
  'work',
  'rest',
]);

const FREE_HOSTING_MARKERS = [
  'freehost.example',
  '000webhost',
  'weebly.com',
  'blogspot.com',
  'wixsite.com',
  'wordpress.com',
  'netlify.app',
  'vercel.app',
  'pages.dev',
  'onrender.com',
  'github.io',
  'sites.google.com',
  'docs.google.com/forms',
  'forms.gle',
  'typeform.com',
  'jotform.com',
  'carrd.co',
  'firebaseapp.com',
  'web.app',
  'glitch.me',
  'bit.ly',
  'tinyurl.com',
  'ngrok-free',
  'trycloudflare',
  'pages-verify.example',
];

const JOB_RECRUITMENT_REGEX =
  /(apply-now|job-offer|jobs|recruitment|recruit|vacancy|vacancies|hiring|shortlist|interview-pass|onboarding-fee|application-form|intern-slot|ngo-jobs|career|careers|work-abroad)/i;

const SCAM_PATH_PATTERNS: { pattern: RegExp; title: string; detail: string }[] = [
  {
    pattern: /(pay-reg|agent-fee|processing-fee|reg-fee|clearance-fee|tuition-agent|onboarding-fee)/i,
    title: 'Upfront fee path detected',
    detail:
      'The link path references a registration, agent, or clearance fee—a classic advance-fee internship or job scam.',
  },
  {
    pattern: /(verify-pin|enter-pin|momo-pin|pin-reset|otp-claim|unlock-wallet|kyc-urgent)/i,
    title: 'PIN / OTP credential harvesting lure',
    detail:
      'Legitimate mobile money or student portals never ask you to type your Mobile Money PIN or SMS OTP into a web page.',
  },
  {
    pattern: /(claim-prize|claim-bonus|free-data|urgent-slot|winner-ug|cash-reward)/i,
    title: 'Fake prize or urgency trap',
    detail:
      'Links promising instant cash, free data, or urgent bonus claims redirect students to credential stealers or fee traps.',
  },
];

const TYPOSQUAT_PATTERNS: { pattern: RegExp; title: string; detail: string }[] = [
  {
    pattern: /(g00gle|goog1e|paypa1|g1thub|m1crosoft|arnazon)/i,
    title: 'Character-substitution look-alike domain',
    detail:
      'Replaces letters with numbers (like "0" for "o" or "1" for "l") to trick eyes scanning quickly on mobile.',
  },
];

const COMPANY_STOPWORDS = new Set([
  'www',
  'http',
  'https',
  'com',
  'org',
  'net',
  'co',
  'ug',
  'uganda',
  'ac',
  'go',
  'careers',
  'career',
  'jobs',
  'job',
  'recruitment',
  'recruit',
  'hiring',
  'apply',
  'now',
  'portal',
  'intern',
  'interns',
  'internship',
  'hr',
  'offer',
  'shortlist',
  'vacancy',
  'vacancies',
  'official',
  'verify',
  'login',
  'promo',
  'bonus',
  'momo',
  'app',
  'sites',
  'docs',
  'forms',
  'form',
  'blogspot',
  'wixsite',
  'netlify',
  'vercel',
  'pages',
  'dev',
  'web',
  'firebaseapp',
  'onrender',
  'github',
  'io',
  'freehost',
  'example',
  'top',
  'xyz',
  'click',
  'check',
  'claim',
  '2025',
  '2026',
  '2027',
]);

function extractRegisteredDomain(hostname: string): string {
  const parts = hostname.toLowerCase().split('.').filter(Boolean);
  if (parts.length <= 2) return parts.join('.');
  const lastTwo = parts.slice(-2).join('.');
  if (/^(ac|co|go|or|ne|sc)\.ug$/i.test(lastTwo) || /^(co|ac|org|gov)\.uk$/i.test(lastTwo)) {
    return parts.slice(-3).join('.');
  }
  return lastTwo;
}

function isIpLiteral(hostname: string): boolean {
  return /^(\d{1,3}\.){3}\d{1,3}$/.test(hostname) || /^\[[0-9a-f:]+\]$/i.test(hostname);
}

function isOfficialMatch(hostname: string, officialHost: string): boolean {
  const h = hostname.toLowerCase();
  const target = officialHost.toLowerCase();
  if (h === target) return true;
  const strippedOfficial = target.replace(/^www\./, '');
  return h === strippedOfficial || h.endsWith(`.${strippedOfficial}`);
}

export function extractCompanyHint(rawInput: string, explicitHint?: string): string | null {
  const cleanExplicit = (explicitHint ?? '').trim();
  if (cleanExplicit) {
    return cleanExplicit;
  }

  let urlObj: URL | null = null;
  try {
    const trimmed = rawInput.trim();
    if (!trimmed) return null;
    urlObj = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
  } catch {
    return null;
  }

  const searchable = `${urlObj.username} ${urlObj.hostname} ${urlObj.pathname}`.toLowerCase();
  const registryMatch = OFFICIAL_SITE_REGISTRY.find(
    (entry) =>
      isOfficialMatch(urlObj.hostname.toLowerCase(), entry.officialHost) ||
      entry.keywords.some((kw) => searchable.includes(kw))
  );
  if (registryMatch) {
    return registryMatch.organization;
  }

  const hostParts = urlObj.hostname
    .toLowerCase()
    .split(/[.-]/)
    .filter((token) => token.length >= 3 && !COMPANY_STOPWORDS.has(token) && !/^\d+$/.test(token));

  const pathParts = urlObj.pathname
    .toLowerCase()
    .split(/[/_.-]/)
    .filter((token) => token.length >= 3 && !COMPANY_STOPWORDS.has(token) && !/^\d+$/.test(token));

  const candidateTokens = (hostParts.length > 0 ? hostParts : pathParts).slice(0, 3);
  if (candidateTokens.length === 0) return null;

  return candidateTokens
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export interface SharedInputExtraction {
  url: string;
  companyHint: string;
  sharedText: string;
  hasUrl: boolean;
}

const URL_IN_TEXT_REGEX = /https?:\/\/[^\s<>"'`]+/i;
const BARE_DOMAIN_IN_TEXT_REGEX =
  /\b(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:com|org|net|edu|gov|io|co|app|dev|xyz|top|click|site|online|info|biz|me|ly|gle|ug|ke|tz|uk|za|example)(?:\/[^\s<>"'`]*)?/i;

function stripTrailingPunctuation(raw: string): string {
  return raw.replace(/[.,;:!?)\]}'"]+$/g, '').trim();
}

export function extractLinkFromSharedInput(params: {
  url?: string | null;
  text?: string | null;
  title?: string | null;
  company?: string | null;
}): SharedInputExtraction {
  const rawUrl = (params.url ?? '').trim();
  const rawText = (params.text ?? '').trim();
  const rawTitle = (params.title ?? '').trim();
  const explicitCompany = (params.company ?? '').trim();
  const combinedText = [rawTitle, rawText, rawUrl].filter(Boolean).join(' ').trim();

  let extractedUrl = '';
  const urlMatchDirect = rawUrl.match(URL_IN_TEXT_REGEX) ?? rawText.match(URL_IN_TEXT_REGEX) ?? rawTitle.match(URL_IN_TEXT_REGEX);
  if (urlMatchDirect) {
    extractedUrl = stripTrailingPunctuation(urlMatchDirect[0]);
  } else {
    const bareMatch =
      rawUrl.match(BARE_DOMAIN_IN_TEXT_REGEX) ??
      rawText.match(BARE_DOMAIN_IN_TEXT_REGEX) ??
      rawTitle.match(BARE_DOMAIN_IN_TEXT_REGEX);
    if (bareMatch) {
      extractedUrl = stripTrailingPunctuation(bareMatch[0]);
    }
  }

  let companyHint = explicitCompany;
  if (!companyHint && combinedText) {
    const lowerCombined = combinedText.toLowerCase();
    const matchedEntry = OFFICIAL_SITE_REGISTRY.find((entry) =>
      entry.keywords.some((kw) => lowerCombined.includes(kw))
    );
    if (matchedEntry) {
      companyHint = matchedEntry.organization;
    }
  }

  if (!companyHint) {
    const textWithoutUrl = [rawTitle, rawText]
      .filter(Boolean)
      .join(' ')
      .replace(URL_IN_TEXT_REGEX, ' ')
      .replace(BARE_DOMAIN_IN_TEXT_REGEX, ' ');

    const genericLeadWords = new Set([
      'Urgent',
      'Apply',
      'Notice',
      'Alert',
      'Congratulations',
      'Hello',
      'Dear',
      'Breaking',
      'Update',
      'Attention',
      'Graduate',
      'Technician',
      'Internship',
      'Vacancies',
      'Vacancy',
      'Careers',
      'Career',
      'Jobs',
      'Job',
      'Shortlist',
      'Open',
      'Click',
      'Tap',
      'Check',
      'Official',
      'Forwarded',
      'Free',
      'New',
    ]);

    const capitalizedRuns = textWithoutUrl.match(/\b[A-Z][A-Za-z0-9&]+(?:\s+[A-Z][A-Za-z0-9&]+){0,3}\b/g) ?? [];
    for (const run of capitalizedRuns) {
      const cleanedWords = run
        .split(/\s+/)
        .filter((w) => !genericLeadWords.has(w) && w.length >= 2);
      if (cleanedWords.length > 0) {
        companyHint = cleanedWords.slice(0, 3).join(' ');
        break;
      }
    }
  }

  if (!companyHint && extractedUrl) {
    companyHint = extractCompanyHint(extractedUrl) ?? '';
  }

  return {
    url: extractedUrl,
    companyHint,
    sharedText: [rawTitle, rawText].filter(Boolean).join(' — ').trim(),
    hasUrl: Boolean(extractedUrl),
  };
}

export function inspectUrl(rawInput: string, companyHint?: string): LinkInspectionResult {
  const inputUrl = rawInput.trim();
  const hasExplicitScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(inputUrl);
  const candidate = hasExplicitScheme ? inputUrl : `https://${inputUrl}`;

  let urlObj: URL | null = null;
  try {
    urlObj = new URL(candidate);
  } catch {
    urlObj = null;
  }

  if (!inputUrl || !urlObj || !urlObj.hostname || !urlObj.hostname.includes('.')) {
    return {
      inputUrl,
      normalizedUrl: inputUrl,
      valid: false,
      verdict: 'caution',
      verdictLabel: 'Invalid or incomplete link',
      proceedDecision: 'caution_verify',
      proceedMessage: 'Do not proceed until a complete valid http:// or https:// web address is entered.',
      headline: 'Enter a full web link to inspect',
      summary:
        'Paste a link starting with http:// or https:// (for example http://lakeside-intern-ug.freehost.example/pay-reg).',
      detectedCompanyHint: companyHint?.trim() || null,
      isHostedJobScamSignal: false,
      parsed: {
        protocol: '',
        username: '',
        hostname: '',
        registeredDomain: '',
        pathname: '',
        hasAtSignTrick: false,
        hasPunycode: false,
        isIpAddress: false,
        isHttpOnly: false,
      },
      checks: [
        {
          id: 'tls',
          label: 'HTTPS Encryption Check',
          status: 'warn',
          detail: 'Complete URL required to inspect connection security.',
        },
        {
          id: 'redirect',
          label: 'Hidden @ Redirect Check',
          status: 'warn',
          detail: 'Waiting for complete URL.',
        },
        {
          id: 'domain',
          label: 'Official Domain & Look-Alike Check',
          status: 'warn',
          detail: 'Waiting for complete URL.',
        },
        {
          id: 'scam_signals',
          label: 'Fee-Trap & Hosted Job Scan',
          status: 'warn',
          detail: 'Waiting for complete URL.',
        },
      ],
      flags: [],
      matchedOfficial: null,
      suggestedRealLink: 'https://careers.lakesidedesign.example/apply',
      anatomy: {
        tapped: { scheme: 'unknown', host: inputUrl || '(empty)', path: '' },
        real: {
          scheme: 'https://',
          host: 'careers.lakesidedesign.example',
          path: '/apply',
        },
      },
    };
  }

  const protocol = `${urlObj.protocol}//`;
  const hostname = urlObj.hostname.toLowerCase();
  const registeredDomain = extractRegisteredDomain(hostname);
  const pathname = `${urlObj.pathname}${urlObj.search}` || '/';
  const username = decodeURIComponent(urlObj.username || '');
  const hasAtSignTrick = Boolean(urlObj.username || urlObj.password);
  const hasPunycode = hostname.split('.').some((label) => label.startsWith('xn--'));
  const isIpAddress = isIpLiteral(hostname);
  const isHttpOnly = urlObj.protocol === 'http:';
  const tld = hostname.split('.').pop() ?? '';
  const hostAndPath = `${hostname}${pathname}`.toLowerCase();

  const flags: LinkFlag[] = [];

  if (hasAtSignTrick) {
    flags.push({
      id: 'at_sign_trick',
      title: 'Hidden "@" redirect / masking trick',
      detail: `Everything before "@" (${username}) is ignored by browsers. Your browser actually connects to "${hostname}".`,
      severity: 'high',
    });
  }

  if (hasPunycode) {
    flags.push({
      id: 'punycode',
      title: 'Internationalized look-alike domain (xn--)',
      detail:
        'Uses Punycode characters that imitate normal letters to disguise a fake domain.',
      severity: 'high',
    });
  }

  if (isIpAddress) {
    flags.push({
      id: 'ip_host',
      title: 'Raw numeric IP address instead of domain name',
      detail:
        'Genuine universities, employers, and Mobile Money portals use named verified domains, not raw IP numbers.',
      severity: 'high',
    });
  }

  if (isHttpOnly) {
    flags.push({
      id: 'http_unencrypted',
      title: 'Unencrypted connection (http:// instead of https://)',
      detail:
        'Missing HTTPS encryption. Never submit applications, files, or passwords over plain http://.',
      severity: 'high',
    });
  }

  if (SUSPICIOUS_TLDS.has(tld)) {
    flags.push({
      id: 'suspicious_tld',
      title: `High-abuse top-level domain (.${tld})`,
      detail: `Official Ugandan institutions use .ac.ug, .go.ug, .co.ug, or verified .com domains—not disposable .${tld} domains.`,
      severity: 'high',
    });
  }

  let matchedFreeMarker: string | null = null;
  for (const marker of FREE_HOSTING_MARKERS) {
    if (hostAndPath.includes(marker)) {
      matchedFreeMarker = marker;
      flags.push({
        id: 'free_host',
        title: `Free/hosted third-party builder (${marker})`,
        detail:
          'Even over HTTPS, scammers use free app hosts, blogs, and form builders instead of an employer’s real corporate domain.',
        severity: 'high',
      });
      break;
    }
  }

  const isJobRecruitmentContext =
    JOB_RECRUITMENT_REGEX.test(hostAndPath) ||
    JOB_RECRUITMENT_REGEX.test(companyHint ?? '');
  const isHostedJobScamSignal =
    Boolean(matchedFreeMarker || SUSPICIOUS_TLDS.has(tld)) && isJobRecruitmentContext;

  if (isHostedJobScamSignal) {
    flags.push({
      id: 'hosted_job_scam',
      title: 'Hosted fake job / recruitment scam pattern',
      detail: `This job or recruitment link runs on "${matchedFreeMarker ?? `.${tld}`}" rather than the specified company's verified official website. Always check the official site and contact HR directly.`,
      severity: 'high',
    });
  }

  for (const typo of TYPOSQUAT_PATTERNS) {
    if (typo.pattern.test(hostname)) {
      flags.push({
        id: 'typosquat',
        title: typo.title,
        detail: typo.detail,
        severity: 'high',
      });
    }
  }

  const fullInspectText = `${hostname}${pathname}`;
  for (const rule of SCAM_PATH_PATTERNS) {
    if (rule.pattern.test(fullInspectText)) {
      flags.push({
        id: `path_${rule.title}`,
        title: rule.title,
        detail: rule.detail,
        severity: 'high',
      });
    }
  }

  const searchable = `${username} ${hostname} ${pathname} ${companyHint ?? ''}`.toLowerCase();
  const exactOfficial = OFFICIAL_SITE_REGISTRY.find((entry) =>
    isOfficialMatch(hostname, entry.officialHost)
  );
  const suspectedImpersonated =
    exactOfficial ??
    OFFICIAL_SITE_REGISTRY.find((entry) =>
      entry.keywords.some((kw) => searchable.includes(kw))
    ) ??
    null;

  if (suspectedImpersonated && !isOfficialMatch(hostname, suspectedImpersonated.officialHost)) {
    flags.push({
      id: 'brand_impersonation',
      title: `Impersonates ${suspectedImpersonated.organization}`,
      detail: `Mentions "${suspectedImpersonated.organization}" but points to "${hostname}" instead of the real domain "${suspectedImpersonated.officialHost}".`,
      severity: 'high',
    });
  }

  if (hostname.split('-').length >= 3 && !exactOfficial) {
    flags.push({
      id: 'hyphen_stuffing',
      title: 'Stacked brand words with hyphens',
      detail:
        'Look-alike links string real organization words together with hyphens on an unrelated root domain.',
      severity: 'medium',
    });
  }

  let verdict: LinkVerdict = 'safe';
  if (flags.some((f) => f.severity === 'high')) {
    verdict = 'danger';
  } else if (flags.length > 0) {
    verdict = 'caution';
  }

  const detectedCompanyHint = extractCompanyHint(inputUrl, companyHint);

  const realUrlString = suspectedImpersonated
    ? isJobRecruitmentContext && suspectedImpersonated.careersUrl
      ? suspectedImpersonated.careersUrl
      : suspectedImpersonated.officialUrl
    : exactOfficial
      ? exactOfficial.officialUrl
      : `https://${hostname.replace(/^www\./, '')}${pathname === '/' ? '' : pathname}`;

  let realUrlParsed: URL;
  try {
    realUrlParsed = new URL(realUrlString);
  } catch {
    realUrlParsed = new URL('https://careers.lakesidedesign.example/apply');
  }

  const matchedOfficial = suspectedImpersonated
    ? {
        organization: suspectedImpersonated.organization,
        category: suspectedImpersonated.category,
        officialHost: suspectedImpersonated.officialHost,
        officialUrl: suspectedImpersonated.officialUrl,
        careersUrl: suspectedImpersonated.careersUrl,
        notes: suspectedImpersonated.notes,
        contacts: {
          phones: suspectedImpersonated.phones,
          emails: suspectedImpersonated.emails,
          careersUrl: suspectedImpersonated.careersUrl,
        },
        differences: [
          ...(isHttpOnly ? ['Scheme: tapped http:// (unencrypted) vs real https:// (encrypted lock)'] : []),
          ...(hasAtSignTrick
            ? [`Credential mask: tapped "${username}@" hides actual host "${hostname}"`]
            : []),
          ...(!isOfficialMatch(hostname, suspectedImpersonated.officialHost)
            ? [
                `Root domain: tapped "${registeredDomain}" vs real "${extractRegisteredDomain(
                  suspectedImpersonated.officialHost
                )}"`,
              ]
            : ['Domain verified as exact match to official host']),
        ],
      }
    : null;

  let verdictLabel = 'Safe to Proceed — Verified Pattern';
  let proceedDecision: ProceedDecision = 'safe_to_proceed';
  let proceedMessage =
    'Safe to proceed — verified locally by TryFirst before any 3rd-party scripts or trackers loaded.';
  let headline = 'Safe to proceed: link matches encrypted HTTPS pattern';
  let summary = exactOfficial
    ? `Pre-site security verification passed. This link resolves directly to ${exactOfficial.organization} (${exactOfficial.officialHost}) over encrypted HTTPS.`
    : 'Pre-site security verification passed with no phishing indicators, domain spoofing, or fee traps detected.';

  if (verdict === 'danger') {
    verdictLabel = 'Not Safe — Blocked Before 3rd Parties Load';
    proceedDecision = 'do_not_proceed';
    proceedMessage =
      'Not safe to proceed — TryFirst stopped this destination before any 3rd-party page or tracker could run.';
    headline = suspectedImpersonated
      ? `Fake ${suspectedImpersonated.organization} link flagged right away`
      : isHostedJobScamSignal && detectedCompanyHint
        ? `Suspicious hosted ${detectedCompanyHint} recruitment link flagged`
        : 'Suspicious phishing or scam link flagged right away';
    summary = suspectedImpersonated
      ? `Do not proceed or apply via "${hostname}". Verify on the official ${suspectedImpersonated.organization} domain (${suspectedImpersonated.officialHost}) or contact them directly.`
      : isHostedJobScamSignal
        ? `This link uses "${matchedFreeMarker ?? hostname}" for a job/recruitment offer rather than an official company website.`
        : `Detected ${flags.length} high-risk phishing signal${flags.length === 1 ? '' : 's'} in "${hostname}". Do not proceed before verifying the official source.`;
  } else if (verdict === 'caution') {
    verdictLabel = 'Caution — Verify Domain Before Proceeding';
    proceedDecision = 'caution_verify';
    proceedMessage =
      'Verify the registered root domain and official company contact details before continuing to this external site.';
    headline = 'Unusual domain structure spotted — double-check source';
    summary =
      'Confirm who sent this link and verify the registered root domain matches the official organization before proceeding.';
  }

  const hasDomainIssue = flags.some((f) =>
    [
      'punycode',
      'ip_host',
      'suspicious_tld',
      'free_host',
      'typosquat',
      'brand_impersonation',
    ].includes(f.id)
  );
  const hasScamPathIssue = flags.some(
    (f) => f.id.startsWith('path_') || f.id === 'hyphen_stuffing' || f.id === 'hosted_job_scam'
  );

  const checks: VerificationCheck[] = [
    {
      id: 'tls',
      label: 'HTTPS Encryption Check',
      status: isHttpOnly ? 'fail' : 'pass',
      detail: isHttpOnly
        ? 'Failed — uses unencrypted http:// instead of https://.'
        : 'Passed — uses encrypted https:// connection.',
    },
    {
      id: 'redirect',
      label: 'Hidden @ Redirect Check',
      status: hasAtSignTrick ? 'fail' : 'pass',
      detail: hasAtSignTrick
        ? `Failed — "${username}@" hides the real host "${hostname}".`
        : 'Passed — no credential/host masking detected.',
    },
    {
      id: 'domain',
      label: 'Official Domain & Look-Alike Check',
      status: hasDomainIssue ? 'fail' : 'pass',
      detail: hasDomainIssue
        ? `Failed — "${hostname}" shows domain spoofing or third-party host signals.`
        : exactOfficial
          ? `Passed — matches verified ${exactOfficial.organization} domain (${exactOfficial.officialHost}).`
          : `Passed — clean domain structure on "${registeredDomain}".`,
    },
    {
      id: 'scam_signals',
      label: 'Fee-Trap & Hosted Job Scan',
      status:
        flags.some((f) => f.id.startsWith('path_') || f.id === 'hosted_job_scam')
          ? 'fail'
          : hasScamPathIssue
            ? 'warn'
            : 'pass',
      detail: isHostedJobScamSignal
        ? 'Failed — job/recruitment offer hosted on third-party builder or unverified host.'
        : flags.some((f) => f.id.startsWith('path_'))
          ? 'Failed — scam fee-trap, PIN, or urgent verification pattern detected in URL.'
          : hasScamPathIssue
            ? 'Caution — multi-hyphenated domain words spotted.'
            : 'Passed — no fee-trap, hosted job scam, or urgent scam markers found.',
    },
  ];

  return {
    inputUrl,
    normalizedUrl: urlObj.toString(),
    valid: true,
    verdict,
    verdictLabel,
    proceedDecision,
    proceedMessage,
    headline,
    summary,
    detectedCompanyHint,
    isHostedJobScamSignal,
    parsed: {
      protocol,
      username,
      hostname,
      registeredDomain,
      pathname,
      hasAtSignTrick,
      hasPunycode,
      isIpAddress,
      isHttpOnly,
    },
    checks,
    flags,
    matchedOfficial,
    suggestedRealLink: realUrlString,
    anatomy: {
      tapped: {
        scheme: protocol,
        host: hasAtSignTrick ? `${username}@${hostname}` : hostname,
        path: pathname,
      },
      real: {
        scheme: `${realUrlParsed.protocol}//`,
        host: realUrlParsed.hostname,
        path: suspectedImpersonated
          ? `${realUrlParsed.pathname}${realUrlParsed.search}` || '/'
          : '/official-portal',
      },
    },
  };
}
