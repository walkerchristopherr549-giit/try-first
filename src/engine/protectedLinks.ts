import {
  inspectUrl,
  OFFICIAL_SITE_REGISTRY,
  type LinkInspectionResult,
} from './linkGuard';

/**
 * TryFirst Link Guard V2 shared policy.
 *
 * This module is intentionally deterministic and dependency-free so the web
 * client, protected-link service and browser extension can make the same
 * decision from the same inputs. It never fetches a destination, never uses AI
 * and never approves a link merely because it uses HTTPS or a familiar word.
 */

export const LINK_POLICY_VERSION = '2026.12.12-v2';

export type ProtectedVerdict = 'green' | 'blocked' | 'uncertain' | 'unavailable';

export type LinkPurpose =
  | 'class-portal'
  | 'assignment'
  | 'scholarship'
  | 'fees'
  | 'careers'
  | 'other';

export const LINK_PURPOSES: { id: LinkPurpose; label: string }[] = [
  { id: 'class-portal', label: 'Class portal' },
  { id: 'assignment', label: 'Assignment submission' },
  { id: 'scholarship', label: 'Scholarship' },
  { id: 'fees', label: 'School fees' },
  { id: 'careers', label: 'Careers / internship' },
  { id: 'other', label: 'Other school activity' },
];

export type LinkReasonCode =
  | 'registered_school_link'
  | 'school_host_mismatch'
  | 'official_registry_match'
  | 'unrecognized_domain'
  | 'scam_signal'
  | 'credential_lure'
  | 'destination_invalid'
  | 'unsupported_scheme'
  | 'https_required'
  | 'credentials_in_url'
  | 'ip_address_host'
  | 'punycode_host'
  | 'private_host'
  | 'port_not_allowed'
  | 'private_data_in_url'
  | 'purpose_invalid'
  | 'expiry_invalid'
  | 'institution_unknown'
  | 'link_expired'
  | 'link_revoked'
  | 'link_missing'
  | 'directory_stale'
  | 'offline';

export interface ReviewedInstitution {
  id: string;
  organization: string;
  category: string;
  officialHost: string;
  officialUrl: string;
  /** Exact-host matching is the default. Subdomains require this explicit flag. */
  allowSubdomains: boolean;
  /** Demo-only institutions are never used by the public checker. */
  demoOnly?: boolean;
  reviewedBy: string;
  reviewedAt: string;
}

const REVIEW_META = {
  reviewedBy: 'G2T Link Guard review',
  reviewedAt: '2026-12-12',
} as const;

/**
 * Reviewed directory used by the protected-link publisher. Every entry maps an
 * institution to exactly one reviewed host (or an explicit subdomain policy).
 * Directory changes require code review; the school dashboard cannot edit it.
 */
export const PROTECTED_LINK_INSTITUTIONS: ReviewedInstitution[] = [
  ...OFFICIAL_SITE_REGISTRY.map((entry) => ({
    id: entry.id,
    organization: entry.organization,
    category: entry.category,
    officialHost: entry.officialHost.toLowerCase(),
    officialUrl: entry.officialUrl,
    allowSubdomains: false,
    ...REVIEW_META,
  })),
  {
    id: 'giit-demo',
    organization: 'GiiT Demo Classroom (test)',
    category: 'University',
    officialHost: 'example.com',
    officialUrl: 'https://example.com/',
    allowSubdomains: false,
    demoOnly: true,
    reviewedBy: 'G2T demo fixture review',
    reviewedAt: '2026-12-12',
  },
];

export function getInstitution(id: string): ReviewedInstitution | null {
  return PROTECTED_LINK_INSTITUTIONS.find((entry) => entry.id === id) ?? null;
}

export function listInstitutions(options?: { includeDemo?: boolean }): ReviewedInstitution[] {
  const includeDemo = options?.includeDemo ?? true;
  return PROTECTED_LINK_INSTITUTIONS.filter((entry) => includeDemo || !entry.demoOnly);
}

export function normalizeHostname(hostname: string): string {
  return hostname.trim().toLowerCase().replace(/\.$/, '');
}

export function hostMatchesInstitution(
  hostname: string,
  institution: Pick<ReviewedInstitution, 'officialHost' | 'allowSubdomains'>
): boolean {
  const host = normalizeHostname(hostname);
  const official = normalizeHostname(institution.officialHost);
  if (!host || !official) return false;
  if (host === official) return true;
  return institution.allowSubdomains && host.endsWith(`.${official}`);
}

const IP_LITERAL_RE =
  /^(\d{1,3}\.){3}\d{1,3}$|^\[[0-9a-f:]+\]$|^[0-9a-f]{0,4}(:[0-9a-f]{0,4}){2,}$/i;

const PRIVATE_QUERY_KEYS = new Set([
  'token',
  'access_token',
  'id_token',
  'auth',
  'code',
  'session',
  'sessionid',
  'password',
  'passwd',
  'pwd',
  'otp',
  'pin',
  'secret',
  'key',
  'invite',
  'email',
  'phone',
  'msisdn',
  'student_id',
  'studentid',
  'reg_no',
  'regno',
]);

const PRIVATE_PATH_MARKERS = ['/reset', '/password', '/invite', '/signin-token', '/otp'];
const EMAIL_RE = /\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b/i;
const LONG_DIGITS_RE = /\d{9,}/;

export interface DestinationInspection {
  ok: boolean;
  reasonCodes: LinkReasonCode[];
  normalizedUrl: string;
  hostname: string;
  registeredDomain: string;
  inspection: LinkInspectionResult | null;
}

function extractRegisteredDomain(hostname: string): string {
  const parts = hostname.split('.').filter(Boolean);
  if (parts.length <= 2) return parts.join('.');
  const lastTwo = parts.slice(-2).join('.');
  if (/^(ac|co|go|or|ne|sc)\.ug$/i.test(lastTwo)) {
    return parts.slice(-3).join('.');
  }
  return lastTwo;
}

/**
 * Structural inspection of a publisher-supplied destination. Returns every
 * applicable reason code; callers must still require an institution host match
 * before a green verdict.
 */
export function inspectDestination(rawInput: string): DestinationInspection {
  const input = rawInput.trim();
  const fail = (reasonCodes: LinkReasonCode[], hostname = ''): DestinationInspection => ({
    ok: false,
    reasonCodes,
    normalizedUrl: '',
    hostname,
    registeredDomain: hostname ? extractRegisteredDomain(hostname) : '',
    inspection: null,
  });

  if (!input || input.length > 2048) {
    return fail(['destination_invalid']);
  }

  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return fail(['destination_invalid']);
  }

  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    return fail(['unsupported_scheme']);
  }

  const hostname = normalizeHostname(url.hostname);
  const reasons: LinkReasonCode[] = [];

  if (url.protocol !== 'https:') reasons.push('https_required');
  if (url.username || url.password) reasons.push('credentials_in_url');
  if (!hostname || !hostname.includes('.')) reasons.push('destination_invalid');
  if (IP_LITERAL_RE.test(hostname)) reasons.push('ip_address_host');
  if (hostname.split('.').some((label) => label.startsWith('xn--'))) {
    reasons.push('punycode_host');
  }
  if (
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal')
  ) {
    reasons.push('private_host');
  }
  if (url.port && url.port !== '443') reasons.push('port_not_allowed');

  const pathAndQuery = `${url.pathname}${url.search}${url.hash}`.toLowerCase();
  if (PRIVATE_PATH_MARKERS.some((marker) => pathAndQuery.includes(marker))) {
    reasons.push('private_data_in_url');
  }
  for (const key of url.searchParams.keys()) {
    if (PRIVATE_QUERY_KEYS.has(key.toLowerCase())) {
      reasons.push('private_data_in_url');
      break;
    }
  }
  if (EMAIL_RE.test(pathAndQuery) || LONG_DIGITS_RE.test(pathAndQuery)) {
    reasons.push('private_data_in_url');
  }

  const inspection = inspectUrl(input);
  const lookupHost = hostname.replace(/^www\./, '');
  const exactInstitution = PROTECTED_LINK_INSTITUTIONS.find((entry) =>
    hostMatchesInstitution(lookupHost, entry)
  );

  if (!reasons.length && inspection.verdict === 'danger') {
    reasons.push('scam_signal');
  }
  if (
    !reasons.length &&
    inspection.flags.some(
      (flag) => flag.id.startsWith('path_') && /pin|otp|credential/i.test(flag.title)
    )
  ) {
    reasons.push('credential_lure');
  }
  // A school-branded host that belongs to another reviewed institution is a
  // high-confidence impersonation attempt even when the URL is syntactically
  // valid. Unknown hosts are handled by the missing host match below.
  if (
    !reasons.length &&
    exactInstitution &&
    !hostMatchesInstitution(hostname, exactInstitution)
  ) {
    reasons.push('scam_signal');
  }

  return {
    ok: reasons.length === 0,
    reasonCodes: Array.from(new Set(reasons)),
    normalizedUrl: url.toString(),
    hostname,
    registeredDomain: extractRegisteredDomain(hostname),
    inspection,
  };
}

export interface ProtectedEvaluationInput {
  destinationUrl: string;
  institutionId: string;
  expiresAt?: string | null;
  revokedAt?: string | null;
  now?: Date;
}

export interface ProtectedEvaluation {
  verdict: ProtectedVerdict;
  reasonCodes: LinkReasonCode[];
  policyVersion: string;
  checkedAt: string;
  institution: ReviewedInstitution | null;
  destinationHost: string;
  inspection: LinkInspectionResult | null;
}

/** Evaluate a stored protected link against current policy and link state. */
export function evaluateProtectedLink(input: ProtectedEvaluationInput): ProtectedEvaluation {
  const now = input.now ?? new Date();
  const checkedAt = now.toISOString();
  const institution = getInstitution(input.institutionId);
  const destination = inspectDestination(input.destinationUrl);

  const base = {
    policyVersion: LINK_POLICY_VERSION,
    checkedAt,
    institution,
    destinationHost: destination.hostname,
    inspection: destination.inspection,
  };

  if (!institution) {
    return {
      ...base,
      verdict: 'unavailable',
      reasonCodes: ['institution_unknown'],
    };
  }

  if (input.revokedAt) {
    return {
      ...base,
      verdict: 'unavailable',
      reasonCodes: ['link_revoked'],
    };
  }

  if (input.expiresAt) {
    const expiry = Date.parse(input.expiresAt);
    if (!Number.isFinite(expiry) || expiry <= now.getTime()) {
      return {
        ...base,
        verdict: 'unavailable',
        reasonCodes: ['link_expired'],
      };
    }
  }

  if (!destination.ok) {
    return {
      ...base,
      verdict: 'blocked',
      reasonCodes: destination.reasonCodes,
    };
  }

  if (!hostMatchesInstitution(destination.hostname, institution)) {
    return {
      ...base,
      verdict: 'blocked',
      reasonCodes: ['school_host_mismatch'],
    };
  }

  return {
    ...base,
    verdict: 'green',
    reasonCodes: ['registered_school_link'],
  };
}

export interface PublicCheckResult {
  verdict: ProtectedVerdict;
  reasonCodes: LinkReasonCode[];
  policyVersion: string;
  checkedAt: string;
  institution: { id: string; organization: string; officialHost: string } | null;
  hostname: string;
  inputValid: boolean;
  inspection: LinkInspectionResult | null;
}

/**
 * Fallback checker for ordinary pasted links. A clean HTTPS address from an
 * unknown domain is UNCERTAIN, never green. Only an exact reviewed institution
 * host may produce a cleared result.
 */
export function checkPublicLink(rawInput: string, options?: { now?: Date }): PublicCheckResult {
  const now = options?.now ?? new Date();
  const inspection = inspectUrl(rawInput);
  const base = {
    policyVersion: LINK_POLICY_VERSION,
    checkedAt: now.toISOString(),
    inspection,
    inputValid: inspection.valid,
  };

  if (!inspection.valid) {
    return {
      ...base,
      verdict: 'uncertain',
      reasonCodes: ['destination_invalid'],
      institution: null,
      hostname: '',
    };
  }

  const hostname = normalizeHostname(inspection.parsed.hostname);
  const matched = PROTECTED_LINK_INSTITUTIONS.find(
    (entry) => !entry.demoOnly && hostMatchesInstitution(hostname, entry)
  );

  if (inspection.verdict === 'danger') {
    return {
      ...base,
      verdict: 'blocked',
      reasonCodes: ['scam_signal'],
      institution: matched
        ? {
            id: matched.id,
            organization: matched.organization,
            officialHost: matched.officialHost,
          }
        : null,
      hostname,
    };
  }

  if (matched && inspection.verdict === 'safe') {
    return {
      ...base,
      verdict: 'green',
      reasonCodes: ['official_registry_match'],
      institution: {
        id: matched.id,
        organization: matched.organization,
        officialHost: matched.officialHost,
      },
      hostname,
    };
  }

  return {
    ...base,
    verdict: 'uncertain',
    reasonCodes: ['unrecognized_domain'],
    institution: null,
    hostname,
  };
}

const PROTECTED_LINK_PATH_RE = /^\/v\/[A-Za-z0-9_-]{16,64}$/;

/**
 * Return the internal path for a genuine protected TryFirst link so the public
 * checker can hand it to the protected-link flow instead of calling an
 * unfamiliar domain uncertain. Foreign origins and arbitrary `/v/` paths are
 * rejected; the caller must only navigate to a path returned here.
 */
export function protectedLinkPathFromUrl(rawUrl: string, origin: string): string | null {
  try {
    const base = new URL(origin);
    const url = new URL(rawUrl, base);
    if (url.origin !== base.origin) return null;
    return PROTECTED_LINK_PATH_RE.test(url.pathname) ? url.pathname : null;
  } catch {
    return null;
  }
}

/** Safe, privacy-preserving display form: host only, never credentials/tokens. */
export function displayHostFromUrl(rawUrl: string): string {
  try {
    return normalizeHostname(new URL(rawUrl).hostname);
  } catch {
    return '';
  }
}
