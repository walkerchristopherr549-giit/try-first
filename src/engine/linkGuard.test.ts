import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { extractCompanyHint, extractLinkFromSharedInput, inspectUrl } from './linkGuard';
import { collectExtensionEntries, createZipArchive } from '../utils/zip';

test('inspectUrl verifies official Ugandan student and employer HTTPS portals as safe', () => {
  const safeUrls = [
    'https://careers.lakesidedesign.example/apply',
    'https://portal.giit-kampala.example/submit',
    'https://myportal.mak.ac.ug/login',
    'https://www.mtn.co.ug',
    'https://www.stanbicbank.co.ug',
  ];
  for (const url of safeUrls) {
    const res = inspectUrl(url);
    assert.equal(res.valid, true);
    assert.equal(res.verdict, 'safe', `Expected ${url} to be safe, got ${res.verdict}`);
    assert.equal(res.proceedDecision, 'safe_to_proceed');
    assert.equal(res.checks.length, 4);
    assert.ok(res.checks.every((c) => c.status === 'pass'));
    assert.equal(res.flags.length, 0);
  }
});

test('inspectUrl immediately flags scam links and shows exact real official link comparison', () => {
  const lakesideScam = inspectUrl('http://lakeside-intern-ug.freehost.example/pay-reg');
  assert.equal(lakesideScam.verdict, 'danger');
  assert.equal(lakesideScam.proceedDecision, 'do_not_proceed');
  assert.ok(lakesideScam.checks.some((c) => c.id === 'tls' && c.status === 'fail'));
  assert.ok(lakesideScam.flags.some((f) => f.id === 'http_unencrypted'));
  assert.ok(lakesideScam.flags.some((f) => f.id === 'free_host'));
  assert.ok(lakesideScam.flags.some((f) => f.id === 'brand_impersonation'));
  assert.equal(lakesideScam.suggestedRealLink, 'https://careers.lakesidedesign.example/apply');
  assert.equal(lakesideScam.anatomy.tapped.scheme, 'http://');
  assert.equal(lakesideScam.anatomy.real.scheme, 'https://');
  assert.equal(lakesideScam.anatomy.real.host, 'careers.lakesidedesign.example');

  const momoScam = inspectUrl('http://mtn-momo-promo.claim-ug.xyz/verify-pin');
  assert.equal(momoScam.verdict, 'danger');
  assert.ok(momoScam.flags.some((f) => f.id === 'suspicious_tld'));
  assert.equal(momoScam.suggestedRealLink, 'https://www.mtn.co.ug');

  const atTrick = inspectUrl('https://portal.giit-kampala.example@freehost.example/reset');
  assert.equal(atTrick.verdict, 'danger');
  assert.ok(atTrick.flags.some((f) => f.id === 'at_sign_trick'));
  assert.equal(atTrick.suggestedRealLink, 'https://portal.giit-kampala.example/submit');

  const typo = inspectUrl('https://g00gle-verify.click/login');
  assert.equal(typo.verdict, 'danger');
  assert.ok(typo.flags.some((f) => f.id === 'typosquat'));
  assert.equal(typo.suggestedRealLink, 'https://accounts.google.com');

  const ipHost = inspectUrl('http://45.33.12.10/momo-pin');
  assert.equal(ipHost.verdict, 'danger');
  assert.ok(ipHost.flags.some((f) => f.id === 'ip_host'));
});

test('inspectUrl tracks hosted fake job & recruitment links with official site and phone/email contacts', () => {
  const stanbicHosted = inspectUrl('https://stanbic-recruitment-ug.vercel.app/shortlist');
  assert.equal(stanbicHosted.verdict, 'danger');
  assert.equal(stanbicHosted.proceedDecision, 'do_not_proceed');
  assert.equal(stanbicHosted.isHostedJobScamSignal, true);
  assert.ok(stanbicHosted.flags.some((f) => f.id === 'hosted_job_scam'));
  assert.ok(stanbicHosted.flags.some((f) => f.id === 'brand_impersonation'));
  assert.equal(stanbicHosted.matchedOfficial?.organization, 'Stanbic Bank Uganda');
  assert.equal(
    stanbicHosted.suggestedRealLink,
    'https://www.stanbicbank.co.ug/uganda/personal/about-us/careers'
  );
  assert.ok((stanbicHosted.matchedOfficial?.contacts.phones.length ?? 0) > 0);
  assert.ok((stanbicHosted.matchedOfficial?.contacts.emails.length ?? 0) > 0);

  const mtnHosted = inspectUrl('https://mtn-uganda-careers.netlify.app/apply-now');
  assert.equal(mtnHosted.verdict, 'danger');
  assert.equal(mtnHosted.isHostedJobScamSignal, true);
  assert.equal(mtnHosted.matchedOfficial?.organization, 'MTN Uganda & MoMo');
  assert.equal(mtnHosted.suggestedRealLink, 'https://www.mtn.co.ug/careers/');
  assert.ok(mtnHosted.matchedOfficial?.contacts.emails.includes('customercare.ug@mtn.com'));

  const blogspotJob = inspectUrl('https://totalenergies-ug-jobs.blogspot.com/vacancy');
  assert.equal(blogspotJob.verdict, 'danger');
  assert.equal(blogspotJob.isHostedJobScamSignal, true);
  assert.equal(extractCompanyHint('https://totalenergies-ug-jobs.blogspot.com/vacancy'), 'Totalenergies');
  assert.equal(
    extractCompanyHint('https://fast-apply-2026.netlify.app/shortlist', 'TotalEnergies Uganda'),
    'TotalEnergies Uganda'
  );
});

test('extractLinkFromSharedInput parses forwarded WhatsApp/SMS text for Android and iOS share sheets', () => {
  const whatsappStanbic = extractLinkFromSharedInput({
    text: 'Urgent! Stanbic Bank Uganda graduate shortlist open! Apply at https://stanbic-recruitment-ug.vercel.app/shortlist, deadline tonight.',
  });
  assert.equal(whatsappStanbic.hasUrl, true);
  assert.equal(whatsappStanbic.url, 'https://stanbic-recruitment-ug.vercel.app/shortlist');
  assert.equal(whatsappStanbic.companyHint, 'Stanbic Bank Uganda');

  const whatsappUnknown = extractLinkFromSharedInput({
    text: 'TotalEnergies Uganda Graduate Vacancies 2026 — fill https://fast-apply-2026.netlify.app/form)',
  });
  assert.equal(whatsappUnknown.hasUrl, true);
  assert.equal(whatsappUnknown.url, 'https://fast-apply-2026.netlify.app/form');
  assert.equal(whatsappUnknown.companyHint, 'TotalEnergies Uganda');

  const androidShareParams = extractLinkFromSharedInput({
    title: 'MTN Uganda Internship',
    url: 'https://mtn-uganda-careers.netlify.app/apply-now',
  });
  assert.equal(androidShareParams.hasUrl, true);
  assert.equal(androidShareParams.url, 'https://mtn-uganda-careers.netlify.app/apply-now');
  assert.equal(androidShareParams.companyHint, 'MTN Uganda & MoMo');

  const bareDomain = extractLinkFromSharedInput({
    text: 'Check mtn-uganda-careers.netlify.app/apply-now right now',
  });
  assert.equal(bareDomain.hasUrl, true);
  assert.equal(bareDomain.url, 'mtn-uganda-careers.netlify.app/apply-now');

  const noUrl = extractLinkFromSharedInput({
    text: 'Hello friend, call me after lecture',
  });
  assert.equal(noUrl.hasUrl, false);
  assert.equal(noUrl.url, '');
});

test('MV3 browser extension manifest, config.js, rules.js contacts, icons, and ZIP archive are valid', () => {
  const extDir = path.resolve(process.cwd(), 'extension');
  const manifestRaw = fs.readFileSync(path.join(extDir, 'manifest.json'), 'utf8');
  const manifest = JSON.parse(manifestRaw) as {
    manifest_version: number;
    permissions: string[];
    content_scripts: { js: string[] }[];
    icons: Record<string, string>;
    web_accessible_resources: { resources: string[] }[];
  };
  assert.equal(manifest.manifest_version, 3);
  assert.ok(manifest.permissions.includes('webNavigation'));
  assert.ok(manifest.permissions.includes('tabs'));
  assert.deepEqual(manifest.content_scripts[0].js, [
    'config.js',
    'guard-core.js',
    'rules.js',
    'content.js',
  ]);
  assert.ok(manifest.web_accessible_resources[0].resources.includes('verify.html'));
  assert.ok(manifest.web_accessible_resources[0].resources.includes('config.js'));
  assert.ok(fs.existsSync(path.join(extDir, 'verify.html')));
  assert.ok(fs.existsSync(path.join(extDir, 'verify.js')));
  assert.ok(fs.existsSync(path.join(extDir, 'config.js')));
  for (const iconRel of Object.values(manifest.icons)) {
    const iconBytes = fs.readFileSync(path.join(extDir, iconRel));
    assert.equal(iconBytes[0], 137);
    assert.equal(iconBytes[1], 80);
    assert.equal(iconBytes[2], 78);
    assert.equal(iconBytes[3], 71);
  }

  // Evaluate extension/rules.js directly inside an isolated VM context
  const rulesSource = fs.readFileSync(path.join(extDir, 'rules.js'), 'utf8');
  const sandbox: { globalThis: Record<string, unknown>; URL: typeof URL } = {
    globalThis: {},
    URL,
  };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(rulesSource, sandbox);
  const extGuard = (sandbox as Record<string, unknown>).TryFirstLinkGuard as {
    inspectUrl: (
      u: string,
      hint?: string
    ) => {
      verdict: string;
      proceedDecision: string;
      isHostedJobScamSignal: boolean;
      checks: { status: string }[];
      suggestedRealLink: string;
      matchedOfficial: {
        organization: string;
        contacts: { phones: string[]; emails: string[] };
      } | null;
    };
  };
  const vmResult = extGuard.inspectUrl('http://lakeside-intern-ug.freehost.example/pay-reg');
  assert.equal(vmResult.verdict, 'danger');
  assert.equal(vmResult.proceedDecision, 'do_not_proceed');
  assert.equal(vmResult.checks.length, 4);
  assert.equal(vmResult.suggestedRealLink, 'https://careers.lakesidedesign.example/apply');

  const vmJobScam = extGuard.inspectUrl('https://stanbic-recruitment-ug.vercel.app/shortlist');
  assert.equal(vmJobScam.verdict, 'danger');
  assert.equal(vmJobScam.isHostedJobScamSignal, true);
  assert.equal(vmJobScam.matchedOfficial?.organization, 'Stanbic Bank Uganda');
  assert.ok((vmJobScam.matchedOfficial?.contacts.phones.length ?? 0) > 0);
  assert.ok((vmJobScam.matchedOfficial?.contacts.emails.length ?? 0) > 0);

  const vmSafe = extGuard.inspectUrl('https://careers.lakesidedesign.example/apply');
  assert.equal(vmSafe.verdict, 'safe');
  assert.equal(vmSafe.proceedDecision, 'safe_to_proceed');
  assert.ok(vmSafe.checks.every((c) => c.status === 'pass'));

  // Verify downloadable ZIP archive builds cleanly with Windows-compatible attributes & directory entries
  const entries = collectExtensionEntries(extDir, 'tryfirst-link-guard');
  assert.ok(entries.some((e) => e.name === 'tryfirst-link-guard/' && e.isDirectory));
  assert.ok(entries.some((e) => e.name === 'tryfirst-link-guard/icons/' && e.isDirectory));
  assert.ok(entries.some((e) => e.name === 'tryfirst-link-guard/manifest.json' && !e.isDirectory));
  assert.ok(entries.some((e) => e.name === 'tryfirst-link-guard/config.js' && !e.isDirectory));
  assert.ok(entries.some((e) => e.name === 'tryfirst-link-guard/content.js' && !e.isDirectory));
  const zipBuf = createZipArchive(entries);
  assert.equal(zipBuf[0], 0x50);
  assert.equal(zipBuf[1], 0x4b);
  assert.equal(zipBuf[2], 0x03);
  assert.equal(zipBuf[3], 0x04);

  const eocdOffset = zipBuf.length - 22;
  assert.equal(zipBuf.readUInt32LE(eocdOffset), 0x06054b50);
  const totalEntries = zipBuf.readUInt16LE(eocdOffset + 10);
  const centralOffset = zipBuf.readUInt32LE(eocdOffset + 16);
  assert.equal(totalEntries, entries.length);

  let cursor = centralOffset;
  let sawDirAttr = false;
  let sawFileAttr = false;
  for (let i = 0; i < totalEntries; i++) {
    assert.equal(zipBuf.readUInt32LE(cursor), 0x02014b50);
    const nameLen = zipBuf.readUInt16LE(cursor + 28);
    const extraLen = zipBuf.readUInt16LE(cursor + 30);
    const commentLen = zipBuf.readUInt16LE(cursor + 32);
    const extAttrs = zipBuf.readUInt32LE(cursor + 38);
    const localOffset = zipBuf.readUInt32LE(cursor + 42);
    const entryName = zipBuf.subarray(cursor + 46, cursor + 46 + nameLen).toString('utf8');
    assert.equal(zipBuf.readUInt32LE(localOffset), 0x04034b50);
    if (entryName.endsWith('/')) {
      assert.equal(extAttrs, 0x00000010);
      sawDirAttr = true;
    } else {
      assert.equal(extAttrs, 0x00000020);
      sawFileAttr = true;
    }
    cursor += 46 + nameLen + extraLen + commentLen;
  }
  assert.ok(sawDirAttr && sawFileAttr);
});
