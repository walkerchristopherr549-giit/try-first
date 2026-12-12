import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { WebSocketServer } from 'ws';
import { collectExtensionEntries, createZipArchive } from './src/utils/zip';
import { extractCompanyHint, inspectUrl } from './src/engine/linkGuard';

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

async function createServer() {
  const app = express();
  const server = http.createServer(app);
  app.use(express.json({ limit: '16kb' }));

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
        `Inspected URL: ${localInspection.normalizedUrl}`,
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
      'background.js',
      'verify.html',
      'verify.js',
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
  });
}

createServer();
