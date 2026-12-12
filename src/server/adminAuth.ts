import crypto from 'node:crypto';

export interface AdminSession {
  token: string;
  name: string;
  csrfToken: string;
  createdAtMs: number;
  expiresAtMs: number;
  /** null means every reviewed institution; otherwise an allowlist. */
  institutionIds: string[] | null;
}

interface LoginAttempt {
  count: number;
  resetAtMs: number;
}

export interface AdminAuthOptions {
  accessKey: string;
  enabled: boolean;
  /**
   * Optional institution allowlist for this publisher key. Omit or leave empty
   * to allow every reviewed institution (the local demo default). Production
   * school deployments should set a scope.
   */
  institutionIds?: readonly string[] | null;
  now?: () => Date;
  sessionTtlMs?: number;
}

const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const LOGIN_WINDOW_MS = 5 * 60 * 1000;
const MAX_LOGIN_ATTEMPTS = 8;

function safeEqual(a: string, b: string): boolean {
  const aHash = crypto.createHash('sha256').update(a).digest();
  const bHash = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(aHash, bHash);
}

/**
 * Minimal in-memory publisher session store. A restart logs publishers out,
 * which is acceptable for the single-instance hackathon build and safer than
 * persisting school access in this repo. Production should replace this with
 * reviewed school accounts and server-side session storage.
 */
export class AdminAuth {
  private readonly accessKey: string;
  private readonly enabled: boolean;
  private readonly institutionIds: string[] | null;
  private readonly now: () => Date;
  private readonly sessionTtlMs: number;
  private readonly sessions = new Map<string, AdminSession>();
  private readonly attempts = new Map<string, LoginAttempt>();

  constructor(options: AdminAuthOptions) {
    this.accessKey = options.accessKey;
    this.enabled = options.enabled;
    const scoped = (options.institutionIds ?? [])
      .map((id) => id.trim())
      .filter(Boolean);
    this.institutionIds = scoped.length ? Array.from(new Set(scoped)) : null;
    this.now = options.now ?? (() => new Date());
    this.sessionTtlMs = options.sessionTtlMs ?? SESSION_TTL_MS;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  private cleanup(): void {
    const nowMs = this.now().getTime();
    for (const [token, session] of this.sessions) {
      if (session.expiresAtMs <= nowMs) this.sessions.delete(token);
    }
    for (const [key, attempt] of this.attempts) {
      if (attempt.resetAtMs <= nowMs) this.attempts.delete(key);
    }
  }

  private recordFailure(ip: string): void {
    const nowMs = this.now().getTime();
    const current = this.attempts.get(ip);
    if (!current || current.resetAtMs <= nowMs) {
      this.attempts.set(ip, { count: 1, resetAtMs: nowMs + LOGIN_WINDOW_MS });
      return;
    }
    current.count += 1;
  }

  private isRateLimited(ip: string): boolean {
    const current = this.attempts.get(ip);
    return Boolean(current && current.resetAtMs > this.now().getTime() && current.count >= MAX_LOGIN_ATTEMPTS);
  }

  login(
    accessKey: string,
    displayName: string,
    ip: string
  ): { ok: true; session: AdminSession } | { ok: false; error: string; status: 401 | 429 | 503 } {
    this.cleanup();
    if (!this.enabled || !this.accessKey) {
      return {
        ok: false,
        status: 503,
        error: 'The school publisher dashboard is disabled. Set TRYFIRST_PUBLISHER_KEY on the server.',
      };
    }
    if (this.isRateLimited(ip)) {
      return {
        ok: false,
        status: 429,
        error: 'Too many attempts. Wait five minutes and try again.',
      };
    }
    if (!safeEqual(accessKey, this.accessKey)) {
      this.recordFailure(ip);
      return { ok: false, status: 401, error: 'That publisher key is not correct.' };
    }

    const nowMs = this.now().getTime();
    const session: AdminSession = {
      token: crypto.randomBytes(32).toString('base64url'),
      name: displayName.trim().slice(0, 80) || 'School publisher',
      csrfToken: crypto.randomBytes(24).toString('base64url'),
      createdAtMs: nowMs,
      expiresAtMs: nowMs + this.sessionTtlMs,
      institutionIds: this.institutionIds ? [...this.institutionIds] : null,
    };
    this.sessions.set(session.token, session);
    return { ok: true, session };
  }

  getSession(token: string | undefined): AdminSession | null {
    if (!token) return null;
    this.cleanup();
    const session = this.sessions.get(token);
    if (!session) return null;
    if (session.expiresAtMs <= this.now().getTime()) {
      this.sessions.delete(token);
      return null;
    }
    return session;
  }

  logout(token: string | undefined): void {
    if (token) this.sessions.delete(token);
  }

  verifyCsrf(session: AdminSession, headerValue: string | undefined): boolean {
    return Boolean(headerValue) && safeEqual(headerValue ?? '', session.csrfToken);
  }
}

export const ADMIN_COOKIE_NAME = 'tf_publisher';
