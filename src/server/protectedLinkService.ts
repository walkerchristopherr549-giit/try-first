import crypto from 'node:crypto';
import {
  evaluateProtectedLink,
  getInstitution,
  hostMatchesInstitution,
  inspectDestination,
  LINK_POLICY_VERSION,
  LINK_PURPOSES,
  listInstitutions,
  type LinkPurpose,
  type LinkReasonCode,
  type ProtectedVerdict,
  type ReviewedInstitution,
} from '../engine/protectedLinks';
import {
  ProtectionLinkStore,
  type StoredProtectionLink,
} from './protectedLinkStore';

const MAX_LINK_LIFETIME_MS = 90 * 24 * 60 * 60 * 1000;
const CONTINUE_TOKEN_TTL_MS = 2 * 60 * 1000;
const LINK_ID_RE = /^[A-Za-z0-9_-]{16,64}$/;

export function isValidLinkId(id: string): boolean {
  return LINK_ID_RE.test(id);
}

export interface PublicLinkView {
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
  purpose: LinkPurpose;
  purposeLabel: string;
  createdAt: string;
  expiresAt: string;
  destinationHost: string;
  linkPath: string;
  continueToken?: string;
}

export interface AdminLinkView {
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
  verdict: ProtectedVerdict;
  reasonCodes: LinkReasonCode[];
  linkPath: string;
}

export type CreateLinkResult =
  | { ok: true; link: AdminLinkView }
  | {
      ok: false;
      status: 400 | 409 | 422;
      reasonCodes: LinkReasonCode[];
      message: string;
    };

export interface CreateLinkInput {
  destinationUrl: string;
  institutionId: string;
  purpose: string;
  expiresAt: string;
  createdBy: string;
}

export interface ProtectedLinkServiceOptions {
  store: ProtectionLinkStore;
  now?: () => Date;
  secret?: string;
  demoMode?: boolean;
}

function purposeLabel(purpose: LinkPurpose): string {
  return LINK_PURPOSES.find((entry) => entry.id === purpose)?.label ?? 'School activity';
}

function institutionSummary(institution: ReviewedInstitution) {
  return {
    id: institution.id,
    organization: institution.organization,
    category: institution.category,
    officialHost: institution.officialHost,
  };
}

/**
 * Protected-link service. Stores an immutable destination against an opaque
 * 144-bit id, rechecks policy on every read and issues single-use, two-minute
 * continuation tokens. The stored destination is never returned by a public
 * endpoint.
 */
export class ProtectedLinkService {
  private readonly store: ProtectionLinkStore;
  private readonly now: () => Date;
  private readonly secret: string;
  private readonly demoMode: boolean;
  private readonly continueTokens = new Map<string, { id: string; expiresAtMs: number }>();

  constructor(options: ProtectedLinkServiceOptions) {
    this.store = options.store;
    this.now = options.now ?? (() => new Date());
    this.secret = options.secret || crypto.randomBytes(32).toString('base64url');
    this.demoMode = options.demoMode ?? false;
  }

  private purgeTokens(): void {
    const nowMs = this.now().getTime();
    for (const [jti, entry] of this.continueTokens) {
      if (entry.expiresAtMs <= nowMs) this.continueTokens.delete(jti);
    }
  }

  private issueContinueToken(id: string): string {
    this.purgeTokens();
    const jti = crypto.randomBytes(16).toString('base64url');
    const exp = Math.floor(this.now().getTime() / 1000) + Math.floor(CONTINUE_TOKEN_TTL_MS / 1000);
    this.continueTokens.set(jti, { id, expiresAtMs: exp * 1000 });
    const payload = Buffer.from(JSON.stringify({ id, jti, exp }), 'utf8').toString('base64url');
    const signature = crypto.createHmac('sha256', this.secret).update(payload).digest('base64url');
    return `${payload}.${signature}`;
  }

  private verifyContinueToken(id: string, token: string): {
    ok: boolean;
    reason: 'invalid_token' | 'expired_token' | 'used_token';
  } {
    if (!token || token.length > 512) return { ok: false, reason: 'invalid_token' };
    const [payload, signature, extra] = token.split('.');
    if (!payload || !signature || extra) return { ok: false, reason: 'invalid_token' };

    const expected = crypto.createHmac('sha256', this.secret).update(payload).digest('base64url');
    const sigBuf = Buffer.from(signature);
    const expectedBuf = Buffer.from(expected);
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return { ok: false, reason: 'invalid_token' };
    }

    let parsed: { id?: unknown; jti?: unknown; exp?: unknown };
    try {
      parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    } catch {
      return { ok: false, reason: 'invalid_token' };
    }

    if (
      parsed.id !== id ||
      typeof parsed.jti !== 'string' ||
      typeof parsed.exp !== 'number' ||
      !Number.isFinite(parsed.exp)
    ) {
      return { ok: false, reason: 'invalid_token' };
    }

    if (parsed.exp * 1000 <= this.now().getTime()) {
      this.continueTokens.delete(parsed.jti);
      return { ok: false, reason: 'expired_token' };
    }

    const stored = this.continueTokens.get(parsed.jti);
    if (!stored || stored.id !== id) {
      return { ok: false, reason: 'used_token' };
    }

    // Single use: consume before returning any destination decision.
    this.continueTokens.delete(parsed.jti);
    return { ok: true, reason: 'invalid_token' };
  }

  private toAdminView(link: StoredProtectionLink): AdminLinkView {
    const evaluation = evaluateProtectedLink({
      destinationUrl: link.destinationUrl,
      institutionId: link.institutionId,
      expiresAt: link.expiresAt,
      revokedAt: link.revokedAt,
      now: this.now(),
    });
    const institution = getInstitution(link.institutionId);

    let status: AdminLinkView['status'] = 'active';
    if (link.revokedAt) status = 'revoked';
    else if (evaluation.reasonCodes.includes('link_expired')) status = 'expired';
    else if (evaluation.verdict === 'blocked') status = 'blocked';
    else if (evaluation.verdict !== 'green') status = 'unavailable';

    return {
      id: link.id,
      destinationUrl: link.destinationUrl,
      destinationHost: evaluation.destinationHost,
      institutionId: link.institutionId,
      institutionName: institution?.organization ?? link.institutionId,
      purpose: link.purpose,
      purposeLabel: purposeLabel(link.purpose),
      createdBy: link.createdBy,
      createdAt: link.createdAt,
      expiresAt: link.expiresAt,
      revokedAt: link.revokedAt,
      revokedBy: link.revokedBy,
      demoFixture: link.demoFixture,
      status,
      verdict: evaluation.verdict,
      reasonCodes: evaluation.reasonCodes,
      linkPath: `/v/${link.id}`,
    };
  }

  createLink(input: CreateLinkInput): CreateLinkResult {
    const institution = getInstitution(input.institutionId);
    if (!institution) {
      return { ok: false, status: 422, reasonCodes: ['institution_unknown'], message: 'Choose a reviewed institution.' };
    }
    if (institution.demoOnly && !this.demoMode) {
      return {
        ok: false,
        status: 422,
        reasonCodes: ['institution_unknown'],
        message: 'That institution is only available in the isolated demo environment.',
      };
    }

    const purpose = input.purpose as LinkPurpose;
    if (!LINK_PURPOSES.some((entry) => entry.id === purpose)) {
      return { ok: false, status: 422, reasonCodes: ['purpose_invalid'], message: 'Choose a valid purpose.' };
    }

    const now = this.now();
    const expiryMs = Date.parse(input.expiresAt);
    if (!Number.isFinite(expiryMs) || expiryMs <= now.getTime() + 60_000) {
      return {
        ok: false,
        status: 422,
        reasonCodes: ['expiry_invalid'],
        message: 'Choose an expiry time at least a minute in the future.',
      };
    }
    if (expiryMs > now.getTime() + MAX_LINK_LIFETIME_MS) {
      return {
        ok: false,
        status: 422,
        reasonCodes: ['expiry_invalid'],
        message: 'Links can be active for at most 90 days.',
      };
    }

    const destination = inspectDestination(input.destinationUrl);
    if (!destination.ok) {
      return {
        ok: false,
        status: 422,
        reasonCodes: destination.reasonCodes,
        message: 'That destination cannot be published as a protected link.',
      };
    }
    if (!hostMatchesInstitution(destination.hostname, institution)) {
      return {
        ok: false,
        status: 422,
        reasonCodes: ['school_host_mismatch'],
        message: `The destination must be on ${institution.officialHost}. A school-branded link on another host is blocked.`,
      };
    }

    const preview = evaluateProtectedLink({
      destinationUrl: input.destinationUrl,
      institutionId: input.institutionId,
      expiresAt: input.expiresAt,
      revokedAt: null,
      now,
    });
    if (preview.verdict !== 'green') {
      return {
        ok: false,
        status: 422,
        reasonCodes: preview.reasonCodes,
        message: 'The destination did not pass the current link policy.',
      };
    }

    const id = crypto.randomBytes(18).toString('base64url');
    const link: StoredProtectionLink = {
      schemaVersion: 1,
      id,
      destinationUrl: destination.normalizedUrl,
      institutionId: institution.id,
      purpose,
      createdBy: input.createdBy.trim().slice(0, 80) || 'School publisher',
      createdAt: now.toISOString(),
      expiresAt: new Date(expiryMs).toISOString(),
      revokedAt: null,
      revokedBy: null,
      demoFixture: false,
    };

    try {
      this.store.create(link);
    } catch {
      return { ok: false, status: 409, reasonCodes: ['destination_invalid'], message: 'Could not store that link. Try again.' };
    }
    return { ok: true, link: this.toAdminView(link) };
  }

  getPublicView(id: string): PublicLinkView | null {
    if (!isValidLinkId(id)) {
      return this.missingView(id);
    }
    const link = this.store.get(id);
    if (!link) return this.missingView(id);

    const evaluation = evaluateProtectedLink({
      destinationUrl: link.destinationUrl,
      institutionId: link.institutionId,
      expiresAt: link.expiresAt,
      revokedAt: link.revokedAt,
      now: this.now(),
    });

    const view: PublicLinkView = {
      id: link.id,
      verdict: evaluation.verdict,
      reasonCodes: evaluation.reasonCodes,
      policyVersion: LINK_POLICY_VERSION,
      checkedAt: evaluation.checkedAt,
      institution: evaluation.institution ? institutionSummary(evaluation.institution) : null,
      purpose: link.purpose,
      purposeLabel: purposeLabel(link.purpose),
      createdAt: link.createdAt,
      expiresAt: link.expiresAt,
      destinationHost: evaluation.destinationHost,
      linkPath: `/v/${link.id}`,
    };

    if (evaluation.verdict === 'green') {
      view.continueToken = this.issueContinueToken(link.id);
    }
    return view;
  }

  private missingView(id: string): PublicLinkView {
    return {
      id,
      verdict: 'unavailable',
      reasonCodes: ['link_missing'],
      policyVersion: LINK_POLICY_VERSION,
      checkedAt: this.now().toISOString(),
      institution: null,
      purpose: 'other',
      purposeLabel: 'School activity',
      createdAt: '',
      expiresAt: '',
      destinationHost: '',
      linkPath: `/v/${id}`,
    };
  }

  consumeContinue(
    id: string,
    token: string
  ):
    | { ok: true; destinationUrl: string }
    | { ok: false; reason: 'invalid_token' | 'expired_token' | 'used_token' | LinkReasonCode } {
    if (!isValidLinkId(id)) return { ok: false, reason: 'invalid_token' };
    const tokenCheck = this.verifyContinueToken(id, token);
    if (!tokenCheck.ok) return { ok: false, reason: tokenCheck.reason };

    const link = this.store.get(id);
    if (!link) return { ok: false, reason: 'link_missing' };

    const evaluation = evaluateProtectedLink({
      destinationUrl: link.destinationUrl,
      institutionId: link.institutionId,
      expiresAt: link.expiresAt,
      revokedAt: link.revokedAt,
      now: this.now(),
    });
    if (evaluation.verdict !== 'green') {
      return { ok: false, reason: evaluation.reasonCodes[0] ?? 'link_missing' };
    }
    return { ok: true, destinationUrl: link.destinationUrl };
  }

  listLinks(): AdminLinkView[] {
    return this.store.list().map((link) => this.toAdminView(link));
  }

  getAdminLink(id: string): AdminLinkView | null {
    if (!isValidLinkId(id)) return null;
    const link = this.store.get(id);
    return link ? this.toAdminView(link) : null;
  }

  revokeLink(id: string, revokedBy: string): AdminLinkView | null {
    if (!isValidLinkId(id)) return null;
    const updated = this.store.revoke(id, revokedBy.trim().slice(0, 80) || 'School publisher', this.now().toISOString());
    return updated ? this.toAdminView(updated) : null;
  }

  getInstitutionOptions(): ReviewedInstitution[] {
    return listInstitutions({ includeDemo: this.demoMode });
  }

  /** Isolated demo fixtures, created once in the development store. */
  seedDemoFixtures(): void {
    if (!this.demoMode) return;
    const now = this.now();
    const future = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const past = new Date(now.getTime() - 60 * 60 * 1000).toISOString();

    const fixtures: StoredProtectionLink[] = [
      {
        schemaVersion: 1,
        id: 'demo-green-class-portal',
        destinationUrl: 'https://example.com/',
        institutionId: 'giit-demo',
        purpose: 'class-portal',
        createdBy: 'Demo seed',
        createdAt: now.toISOString(),
        expiresAt: future,
        revokedAt: null,
        revokedBy: null,
        demoFixture: true,
        note: 'Reserved test domain. Used to demonstrate the green screen.',
      },
      {
        schemaVersion: 1,
        id: 'demo-blocked-lookalike',
        destinationUrl: 'https://portal.giit-kampala.example.attacker.test/submit',
        institutionId: 'giit-demo',
        purpose: 'class-portal',
        createdBy: 'Demo seed',
        createdAt: now.toISOString(),
        expiresAt: future,
        revokedAt: null,
        revokedBy: null,
        demoFixture: true,
        note: 'Reserved lookalike fixture. Publisher validation normally rejects this host.',
      },
      {
        schemaVersion: 1,
        id: 'demo-expired-class-link',
        destinationUrl: 'https://example.com/',
        institutionId: 'giit-demo',
        purpose: 'class-portal',
        createdBy: 'Demo seed',
        createdAt: now.toISOString(),
        expiresAt: past,
        revokedAt: null,
        revokedBy: null,
        demoFixture: true,
        note: 'Expired fixture for the unavailable screen.',
      },
      {
        schemaVersion: 1,
        id: 'demo-revoked-class-link',
        destinationUrl: 'https://example.com/',
        institutionId: 'giit-demo',
        purpose: 'class-portal',
        createdBy: 'Demo seed',
        createdAt: now.toISOString(),
        expiresAt: future,
        revokedAt: past,
        revokedBy: 'Demo seed',
        demoFixture: true,
        note: 'Revoked fixture for immediate-revocation testing.',
      },
    ];

    for (const fixture of fixtures) {
      if (!this.store.has(fixture.id)) this.store.create(fixture);
    }
  }
}
