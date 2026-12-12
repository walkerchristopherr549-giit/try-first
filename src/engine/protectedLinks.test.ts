import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkPublicLink,
  evaluateProtectedLink,
  inspectDestination,
  protectedLinkPathFromUrl,
} from './protectedLinks';

test('protected school links are green only for the exact reviewed host', () => {
  const approved = evaluateProtectedLink({
    destinationUrl: 'https://example.com/classroom',
    institutionId: 'giit-demo',
  });
  assert.equal(approved.verdict, 'green');
  assert.deepEqual(approved.reasonCodes, ['registered_school_link']);

  const subdomain = evaluateProtectedLink({
    destinationUrl: 'https://class.example.com/',
    institutionId: 'giit-demo',
  });
  assert.equal(subdomain.verdict, 'blocked');
  assert.ok(subdomain.reasonCodes.includes('school_host_mismatch'));

  const lookalike = evaluateProtectedLink({
    destinationUrl: 'https://example.com.attacker.test/classroom',
    institutionId: 'giit-demo',
  });
  assert.equal(lookalike.verdict, 'blocked');
  assert.ok(
    lookalike.reasonCodes.includes('school_host_mismatch') ||
      lookalike.reasonCodes.includes('scam_signal')
  );
});

test('valid TLS and a familiar word never override a school host mismatch', () => {
  const result = evaluateProtectedLink({
    destinationUrl: 'https://portal.giit-kampala.example.attacker.test/submit',
    institutionId: 'giit-demo',
  });
  assert.equal(result.verdict, 'blocked');
  assert.ok(result.reasonCodes.length > 0);
  assert.notEqual(result.verdict, 'green');
});

test('private, insecure and credential-bearing destinations are rejected for publishing', () => {
  const insecure = inspectDestination('http://example.com/classroom');
  assert.equal(insecure.ok, false);
  assert.ok(insecure.reasonCodes.includes('https_required'));

  const credentials = inspectDestination('https://student:secret@example.com/');
  assert.equal(credentials.ok, false);
  assert.ok(credentials.reasonCodes.includes('credentials_in_url'));

  const token = inspectDestination('https://example.com/reset?access_token=abc123');
  assert.equal(token.ok, false);
  assert.ok(token.reasonCodes.includes('private_data_in_url'));

  const email = inspectDestination('https://example.com/invite/student@school.ac.ug');
  assert.equal(email.ok, false);
  assert.ok(email.reasonCodes.includes('private_data_in_url'));

  const ipHost = inspectDestination('https://192.0.2.10/portal');
  assert.equal(ipHost.ok, false);
  assert.ok(ipHost.reasonCodes.includes('ip_address_host'));
});

test('expired, revoked and unknown institutions can never proceed', () => {
  const now = new Date('2026-12-12T10:00:00.000Z');
  const expired = evaluateProtectedLink({
    destinationUrl: 'https://example.com/',
    institutionId: 'giit-demo',
    expiresAt: '2026-12-12T09:59:00.000Z',
    now,
  });
  assert.equal(expired.verdict, 'unavailable');
  assert.ok(expired.reasonCodes.includes('link_expired'));

  const revoked = evaluateProtectedLink({
    destinationUrl: 'https://example.com/',
    institutionId: 'giit-demo',
    expiresAt: '2026-12-13T10:00:00.000Z',
    revokedAt: '2026-12-12T09:00:00.000Z',
    now,
  });
  assert.equal(revoked.verdict, 'unavailable');
  assert.ok(revoked.reasonCodes.includes('link_revoked'));

  const unknown = evaluateProtectedLink({
    destinationUrl: 'https://example.com/',
    institutionId: 'not-reviewed',
    now,
  });
  assert.equal(unknown.verdict, 'unavailable');
  assert.deepEqual(unknown.reasonCodes, ['institution_unknown']);
});

test('the public checker clears only reviewed hosts and treats unknown clean domains as uncertain', () => {
  const official = checkPublicLink('https://www.mtn.co.ug/careers/');
  assert.equal(official.verdict, 'green');
  assert.equal(official.institution?.id, 'mtn');

  const unknown = checkPublicLink('https://scholars.example/apply');
  assert.equal(unknown.verdict, 'uncertain');
  assert.deepEqual(unknown.reasonCodes, ['unrecognized_domain']);

  const demoHost = checkPublicLink('https://example.com/');
  assert.equal(demoHost.verdict, 'uncertain', 'demo-only institutions must not clear public links');

  const lookalike = checkPublicLink('https://portal.giit-kampala.example.attacker.test/submit');
  assert.equal(lookalike.verdict, 'blocked');
  assert.ok(lookalike.reasonCodes.includes('scam_signal'));

  const malformed = checkPublicLink('not a web address');
  assert.equal(malformed.verdict, 'uncertain');
  assert.equal(malformed.inputValid, false);
});

test('only same-origin protected paths are routed into the protected-link flow', () => {
  const origin = 'https://tryfirst.example';
  assert.equal(
    protectedLinkPathFromUrl('https://tryfirst.example/v/demo-green-class-portal', origin),
    '/v/demo-green-class-portal'
  );
  assert.equal(
    protectedLinkPathFromUrl('/v/demo-blocked-lookalike', origin),
    '/v/demo-blocked-lookalike'
  );
  assert.equal(
    protectedLinkPathFromUrl('https://attacker.example/v/demo-green-class-portal', origin),
    null,
    'a foreign origin must never be treated as a TryFirst link'
  );
  assert.equal(protectedLinkPathFromUrl('https://tryfirst.example/v/short', origin), null);
  assert.equal(protectedLinkPathFromUrl('https://tryfirst.example/check', origin), null);
});
