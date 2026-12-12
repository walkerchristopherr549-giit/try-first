import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { WebSocketServer } from 'ws';
import QRCode from 'qrcode';
import { collectExtensionEntries, createZipArchive } from './src/utils/zip';
import { extractCompanyHint, inspectUrl } from './src/engine/linkGuard';
import {
  LINK_POLICY_VERSION,
  getInstitution,
} from './src/engine/protectedLinks';
import { AdminAuth, ADMIN_COOKIE_NAME, type AdminSession } from './src/server/adminAuth';
import { ProtectedLinkService, isValidLinkId } from './src/server/protectedLinkService';
import { ProtectionLinkStore } from './src/server/protectedLinkStore';

const PORT = 3000;

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const liveAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

function isPublicHttpsUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const h = parsed.hostname.toLowerCase();
    if (
      !h ||
      h === 'localhost' ||
      h.endsWith('.local') ||
      h.endsWith('.internal') ||
      h.endsWith('.example') ||
      /^(\d{1,3}\.){3}\d{1,3}$/.test(h) ||
      h.startsWith('[')
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function fetchPublicContactsFromSite(siteUrl: string): Promise<{
  phones: string[];
  emails: string[];
}> {
  if (!isPublicHttpsUrl(siteUrl)) {
    return { phones: [], emails: [] };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2200);
  try {
    const response = await fetch(siteUrl, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': 'TryFirstLinkGuard/1.2 (+https://tryfirst.example)',
        Accept: 'text/html,application/xhtml+xml',
      },
    });
    if (!response.ok) return { phones: [], emails: [] };
    const html = (await response.text()).slice(0, 140_000);

    const emails = new Set<string>();
    const mailtoMatches = html.matchAll(/mailto:([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/gi);
    for (const m of mailtoMatches) {
      if (m[1]) emails.add(m[1].toLowerCase());
    }
    const textEmails = html.matchAll(/\b([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})\b/g);
    for (const m of textEmails) {
      const candidate = m[1].toLowerCase();
      if (!candidate.endsWith('.png') && !candidate.endsWith('.jpg') && !candidate.endsWith('.svg')) {
        emails.add(candidate);
      }
      if (emails.size >= 4) break;
    }

    const phones = new Set<string>();
    const telMatches = html.matchAll(/tel:([+\d][\d\s().-]{5,20})/gi);
    for (const m of telMatches) {
      const cleaned = m[1].trim();
      if (cleaned.replace(/\D/g, '').length >= 7) phones.add(cleaned);
    }
    const ugPhoneMatches = html.matchAll(/(?:\+256|0800|03\d|04\d|07\d)[\s-]?\d{3}[\s-]?\d{3,4}(?:[\s-]?\d{3})?/g);
    for (const m of ugPhoneMatches) {
      const cleaned = m[0].replace(/\s+/g, ' ').trim();
      if (cleaned.replace(/\D/g, '').length >= 7) phones.add(cleaned);
      if (phones.size >= 4) break;
    }

    return {
      phones: Array.from(phones).slice(0, 4),
      emails: Array.from(emails).slice(0, 4),
    };
  } catch {
    return { phones: [], emails: [] };
  } finally {
    clearTimeout(timer);
  }
}

function parseJsonObjectFromModelText(raw: string): Record<string, unknown> | null {
  const cleaned = raw.trim();
  const fenced = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : cleaned;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

async function probePublicCompanySite(companyName: string): Promise<{
  officialWebsite: string | null;
  phones: string[];
  emails: string[];
}> {
  const slug = companyName
    .toLowerCase()
    .replace(/\b(uganda|limited|ltd|plc|bank|group|corp|inc|official|careers|jobs)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, '')
    .trim();
  if (!slug || slug.length < 3 || slug.length > 32) {
    return { officialWebsite: null, phones: [], emails: [] };
  }

  const candidates = [
    `https://www.${slug}.co.ug`,
    `https://${slug}.co.ug`,
    `https://${slug}.ug`,
    `https://www.${slug}.com`,
    `https://${slug}.org`,
  ];

  for (const candidateUrl of candidates) {
    if (!isPublicHttpsUrl(candidateUrl)) continue;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1600);
    try {
      const resp = await fetch(candidateUrl, {
        method: 'GET',
        redirect: 'follow',
        signal: controller.signal,
        headers: {
          'User-Agent': 'TryFirstLinkGuard/1.2',
          Accept: 'text/html,application/xhtml+xml',
        },
      });
      clearTimeout(timer);
      if (resp.ok && resp.url && isPublicHttpsUrl(resp.url)) {
        const contacts = await fetchPublicContactsFromSite(resp.url);
        return {
          officialWebsite: new URL(resp.url).origin,
          phones: contacts.phones,
          emails: contacts.emails,
        };
      }
    } catch {
      clearTimeout(timer);
    }
  }

  return { officialWebsite: null, phones: [], emails: [] };
}

function formatReadableApiError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return 'Live web search quota reached right now; showing verified local & direct website checks.';
  }
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return 'Check GEMINI_API_KEY in Settings > Secrets for live web search.';
  }
  return 'Live web search is temporarily unavailable; showing local verification.';
}

function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const separator = part.indexOf('=');
    if (separator <= 0) continue;
    const key = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();
    try {
      out[key] = decodeURIComponent(value);
    } catch {
      out[key] = value;
    }
  }
  return out;
}

function requestOrigin(req: express.Request): string {
  const configured = process.env.TRYFIRST_PUBLIC_ORIGIN;
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured.replace(/\/+$/, '');
  }
  return `${req.protocol}://${req.get('host') || `localhost:${PORT}`}`;
}

function isSameOriginRequest(req: express.Request): boolean {
  const origin = req.get('origin');
  if (!origin) return true;
  try {
    return new URL(origin).origin === new URL(requestOrigin(req)).origin;
  } catch {
    return false;
  }
}

interface RateBucket {
  count: number;
  resetAtMs: number;
}

function createRateLimiter() {
  const buckets = new Map<string, RateBucket>();
  return function allow(key: string, max: number, windowMs: number): boolean {
    const now = Date.now();
    if (buckets.size > 5000) {
      for (const [bucketKey, bucket] of buckets) {
        if (bucket.resetAtMs <= now) buckets.delete(bucketKey);
      }
    }
    const current = buckets.get(key);
    if (!current || current.resetAtMs <= now) {
      buckets.set(key, { count: 1, resetAtMs: now + windowMs });
      return true;
    }
    if (current.count >= max) return false;
    current.count += 1;
    return true;
  };
}

function continueNoticeFor(reason: string): string {
  switch (reason) {
    case 'link_expired':
      return 'expired';
    case 'link_revoked':
      return 'revoked';
    case 'link_missing':
      return 'missing';
    case 'institution_unknown':
    case 'directory_stale':
      return 'unavailable';
    case 'invalid_token':
    case 'expired_token':
    case 'used_token':
      return 'invalid_token';
    default:
      return 'blocked';
  }
}

async function createServer() {
  const app = express();
  const server = http.createServer(app);
  app.use(express.json({ limit: '16kb' }));
  app.use(express.urlencoded({ extended: false, limit: '16kb' }));

  const isProduction = process.env.NODE_ENV === 'production';
  const demoMode =
    process.env.TRYFIRST_DEMO_MODE === 'true' ||
    (!isProduction && process.env.TRYFIRST_DEMO_MODE !== 'false');
  const envPublisherKey = process.env.TRYFIRST_PUBLISHER_KEY;
  const publisherKey = envPublisherKey || (!isProduction ? 'tryfirst-demo' : '');
  // Optional comma-separated institution allowlist for the configured key.
  // Unset means all reviewed institutions (the local demo default). A school
  // pilot should set this so its publisher cannot create or revoke links for
  // another school.
  const publisherScope = (process.env.TRYFIRST_PUBLISHER_SCOPE ?? '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);
  // Only ever publish the well-known development key, never a configured
  // production secret, and only when the built-in demo fixtures are active.
  const demoPublisherHint =
    !isProduction && !envPublisherKey && demoMode ? 'tryfirst-demo' : null;
  const adminAuth = new AdminAuth({
    accessKey: publisherKey,
    enabled: Boolean(publisherKey),
    institutionIds: publisherScope,
  });
  const linkStorePath =
    process.env.TRYFIRST_LINK_STORE ||
    path.join(process.cwd(), 'data', 'protected-links.json');
  const linkService = new ProtectedLinkService({
    store: new ProtectionLinkStore(linkStorePath),
    secret: process.env.TRYFIRST_LINK_SECRET,
    demoMode,
  });
  linkService.seedDemoFixtures();
  const allowRequest = createRateLimiter();

  // `form-action 'self'` would also apply to the final 303 response and block
  // the approved destination. The only form on student pages is the token-bound
  // continue POST, so keep the other restrictive directives without form-action.
  const csp = isProduction
    ? "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"
    : "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data:; connect-src 'self' ws: wss:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'";

  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=()');
    res.setHeader('Content-Security-Policy', csp);
    if (
      req.path.startsWith('/api/') ||
      req.path.startsWith('/v/') ||
      req.path === '/check' ||
      req.path === '/admin'
    ) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
    }
    next();
  });

  const getAdminSession = (req: express.Request) =>
    adminAuth.getSession(parseCookies(req.headers.cookie)[ADMIN_COOKIE_NAME]);

  const canAccessInstitution = (session: AdminSession, institutionId: string) =>
    !session.institutionIds || session.institutionIds.includes(institutionId);

  const requireAdmin: express.RequestHandler = (req, res, next) => {
    const session = getAdminSession(req);
    if (!session) {
      res.status(401).json({ error: 'Publisher sign-in required.' });
      return;
    }
    res.locals.adminSession = session;
    next();
  };

  const requirePublisherMutation: express.RequestHandler = (req, res, next) => {
    const session = getAdminSession(req);
    if (!session) {
      res.status(401).json({ error: 'Publisher sign-in required.' });
      return;
    }
    if (!isSameOriginRequest(req)) {
      res.status(403).json({ error: 'Cross-origin publisher request rejected.' });
      return;
    }
    if (!adminAuth.verifyCsrf(session, req.get('x-tryfirst-csrf'))) {
      res.status(403).json({ error: 'Missing or invalid CSRF token.' });
      return;
    }
    res.locals.adminSession = session;
    next();
  };

  const publisherSessionPayload = (req: express.Request, session: AdminSession | null) => ({
    authenticated: true,
    name: session?.name ?? 'School publisher',
    csrfToken: session?.csrfToken ?? '',
    demoMode,
    publisherEnabled: adminAuth.isEnabled(),
    demoPublisherKey: demoPublisherHint,
    policyVersion: LINK_POLICY_VERSION,
    publicBaseUrl: requestOrigin(req),
    institutionScope: session?.institutionIds ?? null,
    institutions: linkService
      .getInstitutionOptions()
      .filter((entry) => (session ? canAccessInstitution(session, entry.id) : true))
      .map((entry) => ({
        id: entry.id,
        organization: entry.organization,
        category: entry.category,
        officialHost: entry.officialHost,
        demoOnly: Boolean(entry.demoOnly),
      })),
  });

  // Optional AI hint rephraser: accepts ONLY scenarioId, stepId, and approvedHint.
  // Bounded latency + strict output validation + deterministic fallback to authored hint.
  app.post('/api/coach/rephrase', async (req, res) => {
    const { scenarioId, stepId, approvedHint } = req.body ?? {};
    if (
      typeof scenarioId !== 'string' ||
      typeof stepId !== 'string' ||
      typeof approvedHint !== 'string' ||
      approvedHint.trim().length === 0 ||
      approvedHint.length > 400
    ) {
      res.status(400).json({ error: 'Invalid hint payload' });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.json({ text: approvedHint, source: 'authored' });
      return;
    }

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 2200);

      const responsePromise = ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Rephrase this digital literacy hint in plain, encouraging Ugandan student English in 1-2 short sentences. Keep all facts identical and do not invent steps, URLs, or amounts. Scenario: ${scenarioId}, Step: ${stepId}. Approved hint: "${approvedHint}"`,
      });

      const result = await Promise.race([
        responsePromise,
        new Promise<null>((resolve) => {
          controller.signal.addEventListener('abort', () => resolve(null));
        }),
      ]);
      clearTimeout(timeoutId);

      const candidate = result?.text?.trim();
      if (candidate && candidate.length >= 12 && candidate.length <= 320) {
        res.json({ text: candidate, source: 'rephrased' });
        return;
      }
      res.json({ text: approvedHint, source: 'authored' });
    } catch {
      res.json({ text: approvedHint, source: 'authored' });
    }
  });

  // Live company website, careers portal, and official contact (phone + email) verification
  // Used by both the PWA sandbox and the installed browser extension before opening external links.
  app.options('/api/extension/verify-company', (_req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.status(204).end();
  });

  app.post('/api/extension/verify-company', async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    // Optional AI lookup can incur provider cost, so keep the legacy endpoint
    // bounded even though the local check itself is cheap.
    if (!allowRequest(`extension-verify:${req.ip}`, 30, 60_000)) {
      res.status(429).json({ error: 'Too many company lookups. Wait a minute.' });
      return;
    }

    const { url, companyHint } = (req.body ?? {}) as {
      url?: unknown;
      companyHint?: unknown;
    };

    if (typeof url !== 'string' || url.trim().length === 0 || url.length > 1000) {
      res.status(400).json({ error: 'Provide a valid URL string under 1000 characters.' });
      return;
    }

    const hintStr = typeof companyHint === 'string' ? companyHint.trim().slice(0, 140) : undefined;
    const localInspection = inspectUrl(url, hintStr);
    const companyName = localInspection.detectedCompanyHint || extractCompanyHint(url, hintStr);

    const basePayload = {
      url: localInspection.normalizedUrl,
      companyName: localInspection.matchedOfficial?.organization || companyName || null,
      localVerdict: localInspection.verdict,
      proceedDecision: localInspection.proceedDecision,
      isHostedJobScamSignal: localInspection.isHostedJobScamSignal,
      officialWebsite: localInspection.matchedOfficial?.officialUrl || null,
      careersUrl: localInspection.matchedOfficial?.careersUrl || null,
      phones: localInspection.matchedOfficial?.contacts.phones ?? [],
      emails: localInspection.matchedOfficial?.contacts.emails ?? [],
      domainMatchesCompany:
        localInspection.matchedOfficial && localInspection.verdict === 'safe' ? true : null,
      liveStatus: 'registry' as 'registry' | 'verified' | 'unavailable' | 'error',
      liveMessage: localInspection.matchedOfficial
        ? `Matched verified ${localInspection.matchedOfficial.organization} entry.`
        : 'Checked URL locally.',
      sources: [] as { title: string; uri: string }[],
    };

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.json({
        ...basePayload,
        liveStatus: localInspection.matchedOfficial ? 'registry' : 'unavailable',
        liveMessage: localInspection.matchedOfficial
          ? `Matched verified ${localInspection.matchedOfficial.organization} website and contacts from TryFirst registry.`
          : 'Live web search is unavailable because GEMINI_API_KEY is not configured in Settings > Secrets.',
      });
      return;
    }

    const queryTarget =
      basePayload.companyName ||
      localInspection.parsed.registeredDomain ||
      localInspection.parsed.hostname;
    if (!queryTarget) {
      res.json(basePayload);
      return;
    }

    try {
      const prompt = [
        'Verify the legitimate official organization referenced by this link or recruitment post.',
        // Privacy: only the hostname is sent to the AI search. Paths, queries,
        // fragments and continuation tokens must never leave the server.
        `Inspected hostname: ${localInspection.parsed.hostname}`,
        `Suspected organization / person: ${queryTarget}`,
        'Return ONLY a compact JSON object with keys:',
        '{',
        '  "companyName": string,',
        '  "officialWebsite": string (official HTTPS root URL or empty string if unknown),',
        '  "careersUrl": string (official careers/jobs URL or empty string),',
        '  "phones": string[] (official public customer/HR phone numbers with country code),',
        '  "emails": string[] (official public HR/contact emails),',
        '  "matchesInspectedHost": boolean (true ONLY if inspected URL belongs to the real official organization website),',
        '  "isLikelyHostedScam": boolean (true if inspected URL looks like an impersonated or third-party hosted fake job/scam link),',
        '  "summary": string (1 short sentence telling the student whether it is genuine or how to contact the real company)',
        '}',
      ].join('\n');

      const result = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }],
        },
      });

      const parsed = result.text ? parseJsonObjectFromModelText(result.text) : null;
      const chunks = result.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const sources = chunks
        .map((c) => c.web)
        .filter((w): w is { uri: string; title?: string } => Boolean(w?.uri))
        .slice(0, 4)
        .map((w) => ({
          title: w.title || w.uri,
          uri: w.uri,
        }));

      const liveWebsite =
        typeof parsed?.officialWebsite === 'string' && parsed.officialWebsite.startsWith('http')
          ? parsed.officialWebsite
          : basePayload.officialWebsite || (sources[0]?.uri ?? null);
      const liveCareers =
        typeof parsed?.careersUrl === 'string' && parsed.careersUrl.startsWith('http')
          ? parsed.careersUrl
          : basePayload.careersUrl;

      let livePhones = Array.isArray(parsed?.phones)
        ? parsed.phones.filter((p): p is string => typeof p === 'string' && p.trim().length > 2)
        : [];
      let liveEmails = Array.isArray(parsed?.emails)
        ? parsed.emails.filter((e): e is string => typeof e === 'string' && e.includes('@'))
        : [];

      if (liveWebsite && (livePhones.length === 0 || liveEmails.length === 0)) {
        const fetchedContacts = await fetchPublicContactsFromSite(liveWebsite);
        if (livePhones.length === 0) livePhones = fetchedContacts.phones;
        if (liveEmails.length === 0) liveEmails = fetchedContacts.emails;
      }

      const mergedPhones = Array.from(new Set([...basePayload.phones, ...livePhones])).slice(0, 4);
      const mergedEmails = Array.from(new Set([...basePayload.emails, ...liveEmails])).slice(0, 4);

      const matchesHost =
        typeof parsed?.matchesInspectedHost === 'boolean'
          ? parsed.matchesInspectedHost
          : basePayload.domainMatchesCompany;
      const likelyHostedScam =
        parsed?.isLikelyHostedScam === true || localInspection.isHostedJobScamSignal;

      res.json({
        url: localInspection.normalizedUrl,
        companyName:
          (typeof parsed?.companyName === 'string' && parsed.companyName.trim()) ||
          basePayload.companyName ||
          queryTarget,
        localVerdict:
          likelyHostedScam || matchesHost === false ? 'danger' : localInspection.verdict,
        proceedDecision:
          likelyHostedScam || matchesHost === false
            ? 'do_not_proceed'
            : localInspection.proceedDecision,
        isHostedJobScamSignal: localInspection.isHostedJobScamSignal || likelyHostedScam,
        officialWebsite: liveWebsite,
        careersUrl: liveCareers || liveWebsite,
        phones: mergedPhones,
        emails: mergedEmails,
        domainMatchesCompany: matchesHost,
        liveStatus: 'verified',
        liveMessage:
          (typeof parsed?.summary === 'string' && parsed.summary.trim()) ||
          'Checked live official website and contact records.',
        sources,
      });
    } catch (err) {
      const readableError = formatReadableApiError(err);
      if (localInspection.matchedOfficial) {
        res.json({
          ...basePayload,
          liveStatus: 'registry',
          liveMessage: `${localInspection.matchedOfficial.notes} (${readableError})`,
        });
        return;
      }

      const probed = await probePublicCompanySite(queryTarget);
      if (probed.officialWebsite) {
        res.json({
          ...basePayload,
          officialWebsite: probed.officialWebsite,
          careersUrl: probed.officialWebsite,
          phones: probed.phones,
          emails: probed.emails,
          liveStatus: 'verified',
          liveMessage: `Verified official company site (${probed.officialWebsite}). ${readableError}`,
          sources: [{ title: probed.officialWebsite, uri: probed.officialWebsite }],
        });
        return;
      }

      res.status(502).json({
        ...basePayload,
        liveStatus: 'error',
        liveMessage: readableError,
      });
    }
  });

  // Downloadable MV3 browser extension package (.zip) for Chrome, Edge, Brave, and Firefox
  app.get('/api/extension/download', (req, res) => {
    const extDir = path.resolve(process.cwd(), 'extension');
    if (!fs.existsSync(extDir)) {
      res.status(404).json({ error: 'Extension bundle not found.' });
      return;
    }

    const envAppUrl = process.env.APP_URL;
    const reqOrigin = `${req.protocol}://${req.get('host') || `localhost:${PORT}`}`;
    const apiBase =
      envAppUrl && envAppUrl.startsWith('http') && envAppUrl !== 'MY_APP_URL'
        ? envAppUrl.replace(/\/+$/, '')
        : reqOrigin.replace(/\/+$/, '');

    const entries = collectExtensionEntries(extDir, 'tryfirst-link-guard').map((entry) => {
      if (entry.name === 'tryfirst-link-guard/config.js') {
        return {
          ...entry,
          data: Buffer.from(
            `(function (root) {\n  'use strict';\n  root.TRYFIRST_CONFIG = { apiBase: ${JSON.stringify(
              apiBase
            )} };\n})(typeof globalThis !== 'undefined' ? globalThis : window);\n`,
            'utf8'
          ),
        };
      }
      return entry;
    });

    const zipBuffer = createZipArchive(entries);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="tryfirst-link-guard-extension.zip"'
    );
    res.setHeader('Content-Length', String(zipBuffer.length));
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(zipBuffer);
  });

  app.get('/api/extension/source', (_req, res) => {
    const extDir = path.resolve(process.cwd(), 'extension');
    const previewNames = [
      'manifest.json',
      'config.js',
      'guard-core.js',
      'background.js',
      'verify.html',
      'verify.js',
      'landing.html',
      'landing.js',
      'rules.js',
      'content.js',
      'popup.html',
    ];
    const files = previewNames
      .filter((name) => fs.existsSync(path.join(extDir, name)))
      .map((name) => ({
        name,
        content: fs.readFileSync(path.join(extDir, name), 'utf8'),
      }));
    res.json({ files });
  });

  // ---------------------------------------------------------------------------
  // Protected links (V2): opaque school links that open a first-party check
  // page before the destination is contacted. The destination URL is never
  // serialized by a public endpoint and no destination fetch happens here.
  // ---------------------------------------------------------------------------
  app.get('/api/public/links/:id', (req, res) => {
    if (!allowRequest(`resolve:${req.ip}`, 120, 60_000)) {
      res.status(429).json({ error: 'Too many checks. Wait a minute and try again.' });
      return;
    }
    const view = linkService.getPublicView(req.params.id);
    res.json(view);
  });

  app.post('/v/:id/continue', (req, res) => {
    if (!allowRequest(`continue:${req.ip}`, 30, 60_000)) {
      res.status(429).send('Too many continue attempts. Wait a minute and try again.');
      return;
    }
    const id = req.params.id;
    if (!isValidLinkId(id)) {
      res.redirect(303, '/check?notice=invalid_link');
      return;
    }
    const token = typeof req.body?.token === 'string' ? req.body.token : '';
    const result = linkService.consumeContinue(id, token);
    if (result.ok) {
      res.status(303);
      res.setHeader('Location', result.destinationUrl);
      res.end();
      return;
    }
    const notice = continueNoticeFor(result.reason);
    res.redirect(303, `/v/${encodeURIComponent(id)}?notice=${encodeURIComponent(notice)}`);
  });

  app.get('/api/admin/session', (req, res) => {
    const session = getAdminSession(req);
    if (!session) {
      res.json({
        authenticated: false,
        publisherEnabled: adminAuth.isEnabled(),
        demoMode,
        demoPublisherKey: demoPublisherHint,
        policyVersion: LINK_POLICY_VERSION,
        publicBaseUrl: requestOrigin(req),
      });
      return;
    }
    res.json(publisherSessionPayload(req, session));
  });

  app.post('/api/admin/login', (req, res) => {
    if (!isSameOriginRequest(req)) {
      res.status(403).json({ error: 'Cross-origin sign-in rejected.' });
      return;
    }
    if (!allowRequest(`login:${req.ip}`, 10, 5 * 60_000)) {
      res.status(429).json({ error: 'Too many sign-in attempts. Wait five minutes.' });
      return;
    }
    const accessKey = typeof req.body?.accessKey === 'string' ? req.body.accessKey : '';
    const displayName = typeof req.body?.name === 'string' ? req.body.name : '';
    if (!accessKey || accessKey.length > 200) {
      res.status(400).json({ error: 'Enter the school publisher key.' });
      return;
    }
    const result = adminAuth.login(accessKey, displayName, req.ip || 'unknown');
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    const secureCookie = req.secure || req.get('x-forwarded-proto') === 'https';
    res.cookie(ADMIN_COOKIE_NAME, result.session.token, {
      httpOnly: true,
      sameSite: 'strict',
      secure: secureCookie,
      path: '/',
      maxAge: 8 * 60 * 60 * 1000,
    });
    res.json(publisherSessionPayload(req, result.session));
  });

  app.post('/api/admin/logout', (req, res) => {
    if (!isSameOriginRequest(req)) {
      res.status(403).json({ error: 'Cross-origin sign-out rejected.' });
      return;
    }
    adminAuth.logout(parseCookies(req.headers.cookie)[ADMIN_COOKIE_NAME]);
    res.clearCookie(ADMIN_COOKIE_NAME, { path: '/' });
    res.json({ ok: true });
  });

  app.get('/api/links', requireAdmin, (req, res) => {
    const session = res.locals.adminSession as AdminSession;
    const links = linkService
      .listLinks()
      .filter((link) => canAccessInstitution(session, link.institutionId));
    res.json({
      links,
      publicBaseUrl: requestOrigin(req),
      demoMode,
      policyVersion: LINK_POLICY_VERSION,
    });
  });

  app.post('/api/links', requirePublisherMutation, (req, res) => {
    const session = res.locals.adminSession as AdminSession;
    if (!allowRequest(`create:${session.token}`, 30, 60_000)) {
      res.status(429).json({ error: 'Too many published links. Wait a minute.' });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    if (
      typeof body.destinationUrl !== 'string' ||
      typeof body.institutionId !== 'string' ||
      typeof body.purpose !== 'string' ||
      typeof body.expiresAt !== 'string'
    ) {
      res.status(400).json({ error: 'Provide a destination, institution, purpose and expiry.' });
      return;
    }
    if (!canAccessInstitution(session, body.institutionId)) {
      res.status(403).json({ error: 'This publisher key is not allowed to publish for that school.' });
      return;
    }
    const result = linkService.createLink({
      destinationUrl: body.destinationUrl,
      institutionId: body.institutionId,
      purpose: body.purpose,
      expiresAt: body.expiresAt,
      createdBy: session.name,
    });
    if (!result.ok) {
      res.status(result.status).json({
        error: result.message,
        reasonCodes: result.reasonCodes,
      });
      return;
    }
    res.status(201).json({
      link: result.link,
      publicBaseUrl: requestOrigin(req),
    });
  });

  app.post('/api/links/:id/revoke', requirePublisherMutation, (req, res) => {
    const session = res.locals.adminSession as AdminSession;
    if (!allowRequest(`revoke:${session.token}`, 30, 60_000)) {
      res.status(429).json({ error: 'Too many revocations. Wait a minute.' });
      return;
    }
    const existing = linkService.getAdminLink(req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Link not found.' });
      return;
    }
    if (!canAccessInstitution(session, existing.institutionId)) {
      res.status(403).json({ error: 'This publisher key is not allowed to manage that school link.' });
      return;
    }
    const updated = linkService.revokeLink(req.params.id, session.name);
    if (!updated) {
      res.status(404).json({ error: 'Link not found.' });
      return;
    }
    res.json({ link: updated });
  });

  app.get('/api/links/:id/qr.svg', requireAdmin, async (req, res) => {
    const session = res.locals.adminSession as AdminSession;
    const id = req.params.id;
    const existing = isValidLinkId(id) ? linkService.getAdminLink(id) : null;
    if (!existing) {
      res.status(404).json({ error: 'Link not found.' });
      return;
    }
    if (!canAccessInstitution(session, existing.institutionId)) {
      res.status(403).json({ error: 'This publisher key is not allowed to manage that school link.' });
      return;
    }
    const shareUrl = `${requestOrigin(req)}/v/${id}`;
    try {
      const svg = await QRCode.toString(shareUrl, {
        type: 'svg',
        margin: 1,
        width: 512,
        errorCorrectionLevel: 'M',
        color: { dark: '#0D1B3E', light: '#FFFFFF' },
      });
      res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `${req.query.download === '1' ? 'attachment' : 'inline'}; filename="tryfirst-${id}.svg"`
      );
      res.send(svg);
    } catch {
      res.status(500).json({ error: 'Could not generate the QR code.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: { server },
        hmr: !hmrDisabled,
        watch: hmrDisabled ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build not found. Run npm run build first.');
      }
    });
  }

  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const url = new URL(request.url ?? '/', `http://${request.headers.host ?? 'localhost'}`);
    if (url.pathname === '/api/live-translate') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    } else if (process.env.NODE_ENV === 'production') {
      socket.destroy();
    }
  });

  wss.on('connection', async (clientWs, request) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      clientWs.send(
        JSON.stringify({
          error: 'GEMINI_API_KEY is not configured in Settings > Secrets for live translation.',
        })
      );
      clientWs.close();
      return;
    }

    const url = new URL(request.url ?? '/', `http://${request.headers.host}`);
    const targetLanguageCode = url.searchParams.get('targetLang') || 'lg';
    const voiceName = url.searchParams.get('voice');

    let session: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;
    try {
      session = await liveAi.live.connect({
        model: 'gemini-4-live-translate',
        config: {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          translationConfig: {
            targetLanguageCode,
            echoTargetLanguage: false,
          },
          ...(voiceName
            ? {
                speechConfig: {
                  voiceConfig: { prebuiltVoiceConfig: { voiceName } },
                },
              }
            : {}),
        },
        callbacks: {
          onmessage: (message: LiveServerMessage) => {
            if (clientWs.readyState !== 1) return;
            const content = message.serverContent;
            if (content?.inputTranscription?.text) {
              clientWs.send(
                JSON.stringify({ inputTranscript: content.inputTranscription.text })
              );
            }
            if (content?.outputTranscription?.text) {
              clientWs.send(
                JSON.stringify({ outputTranscript: content.outputTranscription.text })
              );
            }
            for (const part of content?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                clientWs.send(JSON.stringify({ audio: part.inlineData.data }));
              }
            }
            if (content?.interrupted) {
              clientWs.send(JSON.stringify({ interrupted: true }));
            }
          },
          onerror: () => {
            if (clientWs.readyState === 1) {
              clientWs.send(
                JSON.stringify({ error: 'Live translation stream encountered an error.' })
              );
            }
          },
        },
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to connect to live translation service.';
      if (clientWs.readyState === 1) {
        clientWs.send(JSON.stringify({ error: msg }));
      }
      clientWs.close();
      return;
    }

    clientWs.on('message', (raw) => {
      if (!session) return;
      try {
        const parsed = JSON.parse(raw.toString()) as { audio?: string };
        if (parsed.audio) {
          session.sendRealtimeInput({
            audio: { data: parsed.audio, mimeType: 'audio/pcm;rate=16000' },
          });
        }
      } catch {
        // ignore invalid frames
      }
    });

    clientWs.on('close', () => {
      try {
        session?.close();
      } catch {
        // ignore
      }
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`TryFirst server running on http://localhost:${PORT}`);
    if (demoMode) {
      console.log('Demo protected links (isolated fixtures are seeded in data/protected-links.json):');
      console.log(`  Green:   http://localhost:${PORT}/v/demo-green-class-portal`);
      console.log(`  Blocked: http://localhost:${PORT}/v/demo-blocked-lookalike`);
      console.log(`  Expired: http://localhost:${PORT}/v/demo-expired-class-link`);
      console.log(`  Revoked: http://localhost:${PORT}/v/demo-revoked-class-link`);
      console.log(`  Publisher dashboard: http://localhost:${PORT}/admin`);
      if (!envPublisherKey) {
        console.log('  Development publisher key: tryfirst-demo (never use this in production)');
      }
    } else if (!adminAuth.isEnabled()) {
      console.warn(
        'Publisher dashboard disabled. Set TRYFIRST_PUBLISHER_KEY to enable protected-link publishing.'
      );
    }
  });
}

createServer();
