import test from 'node:test';
import assert from 'node:assert/strict';
import { AdminAuth } from './adminAuth';

test('publisher sessions require the correct key, expire and carry CSRF state', () => {
  let now = new Date('2026-12-12T10:00:00.000Z');
  const auth = new AdminAuth({
    accessKey: 'school-secret',
    enabled: true,
    now: () => now,
    sessionTtlMs: 60_000,
  });

  const wrong = auth.login('wrong-key', 'Teacher Sarah', '203.0.113.4');
  assert.equal(wrong.ok, false);
  if (!wrong.ok) assert.equal(wrong.status, 401);

  const correct = auth.login('school-secret', 'Teacher Sarah', '203.0.113.4');
  assert.equal(correct.ok, true);
  if (!correct.ok) return;

  assert.equal(auth.getSession(correct.session.token)?.name, 'Teacher Sarah');
  assert.equal(auth.verifyCsrf(correct.session, correct.session.csrfToken), true);
  assert.equal(auth.verifyCsrf(correct.session, 'not-the-token'), false);

  now = new Date(now.getTime() + 61_000);
  assert.equal(auth.getSession(correct.session.token), null);
});

test('publisher login is rate limited after repeated failures', () => {
  const auth = new AdminAuth({
    accessKey: 'school-secret',
    enabled: true,
    now: () => new Date('2026-12-12T10:00:00.000Z'),
  });

  for (let i = 0; i < 8; i++) {
    const result = auth.login(`wrong-${i}`, 'Teacher', '198.51.100.8');
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.status, 401);
  }
  const limited = auth.login('school-secret', 'Teacher', '198.51.100.8');
  assert.equal(limited.ok, false);
  if (!limited.ok) assert.equal(limited.status, 429);

  const otherIp = auth.login('school-secret', 'Teacher', '198.51.100.9');
  assert.equal(otherIp.ok, true);
});

test('the publisher dashboard fails closed when no key is configured', () => {
  const auth = new AdminAuth({ accessKey: '', enabled: false });
  const result = auth.login('anything', 'Teacher', '203.0.113.4');
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.status, 503);
});

test('a publisher key can be scoped to specific reviewed institutions', () => {
  const auth = new AdminAuth({
    accessKey: 'school-secret',
    enabled: true,
    institutionIds: ['giit-demo'],
    now: () => new Date('2026-12-12T10:00:00.000Z'),
  });
  const result = auth.login('school-secret', 'Teacher Sarah', '203.0.113.4');
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.deepEqual(result.session.institutionIds, ['giit-demo']);
});
