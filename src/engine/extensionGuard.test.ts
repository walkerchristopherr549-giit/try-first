import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { inspectUrl } from './linkGuard';

type Approval = { url: string; expiresAt: number };
interface GuardCore {
  normalizeNavigationUrl(raw: string): string;
  isTryFirstAppUrl(raw: string, apiBase?: string): boolean;
  isTryFirstProtectedPath(raw: string, apiBase?: string): boolean;
  createApproval(raw: string, now: number, ttl: number): Approval | null;
  isApprovalValid(entry: Approval | null, raw: string, now: number): boolean;
  takeApproval(
    collection: Record<string, Approval>,
    raw: string,
    now: number
  ): { approved: boolean; next: Record<string, Approval> };
  safeHost(raw: string): string;
}

function loadGuardCore(): GuardCore {
  const extDir = path.resolve(process.cwd(), 'extension');
  const source = fs.readFileSync(path.join(extDir, 'guard-core.js'), 'utf8');
  const sandbox: { globalThis: Record<string, unknown>; URL: typeof URL } = {
    globalThis: {},
    URL,
  };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(source, sandbox);
  return (sandbox as Record<string, unknown>).TryFirstGuardCore as GuardCore;
}

test('approval scope is the exact normalized destination, never the whole origin', () => {
  const core = loadGuardCore();
  assert.equal(
    core.normalizeNavigationUrl('HTTPS://Example.COM:443/class/../portal?day=1#notes'),
    'https://example.com/portal?day=1'
  );
  assert.equal(core.normalizeNavigationUrl('javascript:alert(1)'), '');
  assert.equal(core.normalizeNavigationUrl('https://user:pass@example.com/'), '');

  const approval = core.createApproval('https://example.com/class#top', 1_000, 90_000);
  assert.ok(approval);
  assert.equal(approval.url, 'https://example.com/class');
  assert.equal(approval.expiresAt, 91_000);

  assert.equal(core.isApprovalValid(approval, 'https://example.com/class#other', 2_000), true);
  assert.equal(core.isApprovalValid(approval, 'https://example.com/other-class', 2_000), false);
  assert.equal(core.isApprovalValid(approval, 'https://example.com/class?extra=1', 2_000), false);
  assert.equal(core.isApprovalValid(approval, 'https://evil.example/class', 2_000), false);
  assert.equal(core.isApprovalValid(approval, 'https://example.com/class', 92_000), false);
});

test('an approval is consumed once and cannot be reused for a second navigation', () => {
  const core = loadGuardCore();
  const approval = core.createApproval('https://example.com/class', 1_000, 90_000);
  assert.ok(approval);
  const collection: Record<string, Approval> = { [approval.url]: approval };

  const first = core.takeApproval(collection, 'https://example.com/class', 2_000);
  assert.equal(first.approved, true);
  assert.equal(Object.keys(first.next).length, 0);

  const replay = core.takeApproval(first.next, 'https://example.com/class', 3_000);
  assert.equal(replay.approved, false);

  const otherLink = core.createApproval('https://example.com/other', 1_000, 90_000);
  assert.ok(otherLink);
  const other = core.takeApproval({ [otherLink.url]: otherLink }, 'https://example.com/class', 2_000);
  assert.equal(other.approved, false);
  assert.equal(Object.keys(other.next).length, 1, 'unrelated approvals survive');
});

test('TryFirst app and protected pages are never wrapped in a second prompt', () => {
  const core = loadGuardCore();
  assert.equal(core.isTryFirstAppUrl('http://localhost:3000/v/demo-green-class-portal', ''), true);
  assert.equal(core.isTryFirstAppUrl('https://tryfirst.giitlearn.com/check', ''), true);
  assert.equal(
    core.isTryFirstAppUrl('https://preview.example.test/check', 'https://preview.example.test'),
    true
  );
  assert.equal(
    core.isTryFirstAppUrl('https://preview.example.test.attacker.test/check', 'https://preview.example.test'),
    false
  );
  assert.equal(core.isTryFirstProtectedPath('https://tryfirst.giitlearn.com/v/abc', ''), true);
  assert.equal(core.isTryFirstProtectedPath('https://tryfirst.giitlearn.com/', ''), false);
  assert.equal(core.safeHost('https://Example.com/private?token=abc'), 'example.com');
});

test('extension manifest ships the guard core, exact-URL approvals and no broad activeTab grant', () => {
  const extDir = path.resolve(process.cwd(), 'extension');
  const manifest = JSON.parse(
    fs.readFileSync(path.join(extDir, 'manifest.json'), 'utf8')
  ) as {
    version: string;
    permissions: string[];
    content_scripts: { js: string[] }[];
    background: { service_worker: string };
  };
  assert.equal(manifest.version, '2.0.0');
  assert.deepEqual(manifest.permissions.sort(), ['storage', 'tabs', 'webNavigation']);
  assert.deepEqual(manifest.content_scripts[0].js, [
    'config.js',
    'guard-core.js',
    'rules.js',
    'content.js',
  ]);
  assert.equal(manifest.background.service_worker, 'background.js');
  for (const name of ['guard-core.js', 'landing.html', 'landing.js', 'verify.html', 'verify.js']) {
    assert.ok(fs.existsSync(path.join(extDir, name)), `${name} should exist`);
  }

  const background = fs.readFileSync(path.join(extDir, 'background.js'), 'utf8');
  assert.match(background, /APPROVAL_TTL_MS = 90 \* 1000/);
  assert.match(background, /CORE\.takeApproval/);
  assert.match(background, /GO_BACK_SAFELY/);
  assert.doesNotMatch(background, /getOriginKey/);

  const content = fs.readFileSync(path.join(extDir, 'content.js'), 'utf8');
  assert.match(content, /!isDanger/);
  assert.match(content, /OPEN_VERIFY_TAB/);
  assert.match(content, /isTryFirstAppUrl/);
});

test('extension and TypeScript checks stay aligned on the shared safety corpus', () => {
  const extDir = path.resolve(process.cwd(), 'extension');
  const rulesSource = fs.readFileSync(path.join(extDir, 'rules.js'), 'utf8');
  const sandbox: { globalThis: Record<string, unknown>; URL: typeof URL } = {
    globalThis: {},
    URL,
  };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(rulesSource, sandbox);
  const extGuard = (sandbox as Record<string, unknown>).TryFirstLinkGuard as {
    inspectUrl: (url: string, hint?: string) => { verdict: string; proceedDecision: string };
  };

  const corpus = [
    'https://careers.lakesidedesign.example/apply',
    'https://portal.giit-kampala.example/submit',
    'https://myportal.mak.ac.ug/login',
    'https://www.mtn.co.ug/careers/',
    'https://www.stanbicbank.co.ug',
    'https://stanbic-recruitment-ug.vercel.app/shortlist',
    'http://lakeside-intern-ug.freehost.example/pay-reg',
  ];

  for (const url of corpus) {
    const ts = inspectUrl(url);
    const ext = extGuard.inspectUrl(url);
    assert.equal(ext.verdict, ts.verdict, `verdict drift for ${url}`);
    assert.equal(ext.proceedDecision, ts.proceedDecision, `decision drift for ${url}`);
  }
});
