import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ProtectionLinkStore } from './protectedLinkStore';
import { ProtectedLinkService } from './protectedLinkService';

function makeService() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tryfirst-links-'));
  const store = new ProtectionLinkStore(path.join(dir, 'links.json'));
  let now = new Date('2026-12-12T10:00:00.000Z');
  const service = new ProtectedLinkService({
    store,
    demoMode: true,
    now: () => now,
    secret: 'test-secret-for-protected-links',
  });
  return {
    service,
    dir,
    advance(ms: number) {
      now = new Date(now.getTime() + ms);
    },
    cleanup() {
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}

function createGreen(service: ProtectedLinkService, destinationUrl = 'https://example.com/classroom') {
  const result = service.createLink({
    destinationUrl,
    institutionId: 'giit-demo',
    purpose: 'class-portal',
    expiresAt: '2026-12-19T10:00:00.000Z',
    createdBy: 'Teacher Sarah',
  });
  assert.equal(result.ok, true);
  if (!result.ok) throw new Error('expected a published link');
  return result.link;
}

test('public protected-link view exposes the verdict but never the stored destination', () => {
  const ctx = makeService();
  try {
    const link = createGreen(ctx.service);
    const view = ctx.service.getPublicView(link.id);
    assert.ok(view);
    assert.equal(view.verdict, 'green');
    assert.equal(view.destinationHost, 'example.com');
    assert.equal(view.institution?.id, 'giit-demo');
    assert.equal(typeof view.continueToken, 'string');
    assert.equal('destinationUrl' in (view as object), false);
  } finally {
    ctx.cleanup();
  }
});

test('continue tokens are bound to one link, short-lived and single-use', () => {
  const ctx = makeService();
  try {
    const first = createGreen(ctx.service);
    const second = createGreen(ctx.service, 'https://example.com/other-class');
    const firstView = ctx.service.getPublicView(first.id);
    const secondView = ctx.service.getPublicView(second.id);
    assert.ok(firstView?.continueToken);
    assert.ok(secondView?.continueToken);

    const wrongLink = ctx.service.consumeContinue(second.id, firstView.continueToken ?? '');
    assert.equal(wrongLink.ok, false);
    if (!wrongLink.ok) assert.equal(wrongLink.reason, 'invalid_token');

    const consumed = ctx.service.consumeContinue(first.id, firstView.continueToken ?? '');
    assert.equal(consumed.ok, true);
    if (consumed.ok) assert.equal(consumed.destinationUrl, 'https://example.com/classroom');

    const replay = ctx.service.consumeContinue(first.id, firstView.continueToken ?? '');
    assert.equal(replay.ok, false);
    if (!replay.ok) assert.equal(replay.reason, 'used_token');

    ctx.advance(2 * 60 * 1000 + 1000);
    const expired = ctx.service.consumeContinue(second.id, secondView.continueToken ?? '');
    assert.equal(expired.ok, false);
    if (!expired.ok) assert.equal(expired.reason, 'expired_token');
  } finally {
    ctx.cleanup();
  }
});

test('revocation and expiry stop an already-issued continuation', () => {
  const ctx = makeService();
  try {
    const link = createGreen(ctx.service);
    const view = ctx.service.getPublicView(link.id);
    const token = view?.continueToken ?? '';
    ctx.service.revokeLink(link.id, 'Teacher Sarah');

    const revoked = ctx.service.consumeContinue(link.id, token);
    assert.equal(revoked.ok, false);
    if (!revoked.ok) assert.equal(revoked.reason, 'link_revoked');

    const revokedView = ctx.service.getPublicView(link.id);
    assert.equal(revokedView?.verdict, 'unavailable');
    assert.equal(revokedView?.continueToken, undefined);

    const expiring = ctx.service.createLink({
      destinationUrl: 'https://example.com/expiring',
      institutionId: 'giit-demo',
      purpose: 'assignment',
      expiresAt: '2026-12-12T10:01:40.000Z',
      createdBy: 'Teacher Sarah',
    });
    assert.equal(expiring.ok, true);
    if (!expiring.ok) return;
    const expiringView = ctx.service.getPublicView(expiring.link.id);
    const expiringToken = expiringView?.continueToken ?? '';

    // The link expires before the two-minute continuation token does.
    ctx.advance(105 * 1000);
    const expired = ctx.service.consumeContinue(expiring.link.id, expiringToken);
    assert.equal(expired.ok, false);
    if (!expired.ok) assert.equal(expired.reason, 'link_expired');

    const afterExpiry = ctx.service.getPublicView(expiring.link.id);
    assert.equal(afterExpiry?.verdict, 'unavailable');
    assert.ok(afterExpiry?.reasonCodes.includes('link_expired'));
  } finally {
    ctx.cleanup();
  }
});

test('publishing rejects host mismatches, private data and unknown institutions', () => {
  const ctx = makeService();
  try {
    const mismatch = ctx.service.createLink({
      destinationUrl: 'https://example.com.attacker.test/class',
      institutionId: 'giit-demo',
      purpose: 'class-portal',
      expiresAt: '2026-12-19T10:00:00.000Z',
      createdBy: 'Teacher Sarah',
    });
    assert.equal(mismatch.ok, false);
    if (!mismatch.ok) {
      assert.equal(mismatch.status, 422);
      assert.ok(
        mismatch.reasonCodes.includes('school_host_mismatch') ||
          mismatch.reasonCodes.includes('scam_signal')
      );
    }

    const privateData = ctx.service.createLink({
      destinationUrl: 'https://example.com/reset?token=abc123',
      institutionId: 'giit-demo',
      purpose: 'class-portal',
      expiresAt: '2026-12-19T10:00:00.000Z',
      createdBy: 'Teacher Sarah',
    });
    assert.equal(privateData.ok, false);
    if (!privateData.ok) assert.ok(privateData.reasonCodes.includes('private_data_in_url'));

    const unknown = ctx.service.createLink({
      destinationUrl: 'https://example.com/',
      institutionId: 'unreviewed-school',
      purpose: 'class-portal',
      expiresAt: '2026-12-19T10:00:00.000Z',
      createdBy: 'Teacher Sarah',
    });
    assert.equal(unknown.ok, false);
    if (!unknown.ok) assert.deepEqual(unknown.reasonCodes, ['institution_unknown']);

    const tooLong = ctx.service.createLink({
      destinationUrl: 'https://example.com/',
      institutionId: 'giit-demo',
      purpose: 'class-portal',
      expiresAt: '2027-06-01T00:00:00.000Z',
      createdBy: 'Teacher Sarah',
    });
    assert.equal(tooLong.ok, false);
    if (!tooLong.ok) assert.ok(tooLong.reasonCodes.includes('expiry_invalid'));
  } finally {
    ctx.cleanup();
  }
});

test('the publisher list keeps destinations admin-only and records revocation metadata', () => {
  const ctx = makeService();
  try {
    const link = createGreen(ctx.service);
    const adminList = ctx.service.listLinks();
    assert.equal(adminList.length, 1);
    assert.equal(adminList[0].destinationUrl, 'https://example.com/classroom');
    assert.equal(adminList[0].status, 'active');

    const revoked = ctx.service.revokeLink(link.id, 'Teacher Sarah');
    assert.ok(revoked);
    assert.equal(revoked?.status, 'revoked');
    assert.equal(revoked?.revokedBy, 'Teacher Sarah');
    assert.equal(ctx.service.getAdminLink(link.id)?.status, 'revoked');
  } finally {
    ctx.cleanup();
  }
});
