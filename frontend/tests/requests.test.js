import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApiClient } from '../src/apiClient.js';
test('GET deduplication, TTL, canonical query keys, invalidation, session isolation and failures', async () => {
  let session = 'a', time = 0; const calls = [];
  const api = createApiClient((path, options) => new Promise((resolve, reject) => calls.push({ path, options, resolve, reject })), () => session, { now: () => time });
  const first = api('/profiles?b=2&a=1'); assert.equal(api('/profiles?a=1&b=2'), first);
  await Promise.resolve(); calls.at(-1).resolve([{ value: 1 }]); await first;
  const cached = await api('/profiles?a=1&b=2'); cached[0].value = 9;
  assert.equal((await api('/profiles?b=2&a=1'))[0].value, 1); assert.equal(calls.length, 1);
  time = 21000; const expired = api('/profiles?a=1&b=2'); await Promise.resolve(); calls.at(-1).resolve([]); await expired;
  const stale = api('/connections'); await Promise.resolve(); const staleCall = calls.at(-1);
  const write = api('/invitations', { method: 'POST' }); await Promise.resolve(); calls.at(-1).resolve({}); await write;
  staleCall.resolve(['old']); await stale;
  const fresh = api('/connections'); await Promise.resolve(); assert.notEqual(calls.at(-1), staleCall); calls.at(-1).resolve(['new']); await fresh;
  session = 'b'; const another = api('/connections'); await Promise.resolve(); calls.at(-1).reject(Error('offline')); await assert.rejects(another, /offline/);
  const retry = api('/connections'); await Promise.resolve(); calls.at(-1).resolve([]); await retry;
  const chat = api('/messages/peer?after=2026-01-01'); await Promise.resolve(); calls.at(-1).resolve([]); await chat;
  const nextPoll = api('/messages/peer?after=2026-01-01'); await Promise.resolve(); calls.at(-1).resolve([]); await nextPoll;
  assert.equal(api.stats.deduplicated, 1); assert.equal(api.stats.cacheHits, 2);
});
import { createRequest } from '../src/apiClient.js';

test('profile writes and signed-in reads carry auth; anonymous reads do not', async () => {
  let token = 'session';
  const calls = [];
  const request = createRequest(() => token, () => assert.fail('unexpected logout'), async (url, options) => {
    calls.push({ url, ...options });
    return { ok: true, json: async () => ({ fullName: 'Updated Builder' }) };
  });
  await request('/auth/me');
  await request('/profiles/me');
  await request('/profiles', { method: 'POST', body: '{}' });
  await request('/profiles?search=Updated');
  for (const call of calls) assert.equal(call.headers.Authorization, 'Bearer session');
  assert.equal(calls[2].method, 'POST');
  token = null;
  await request('/profiles');
  assert.equal(calls.at(-1).headers.Authorization, undefined);
});

test('only current authenticated 401s clear auth; validation and service errors preserve it', async () => {
  let token = 'session', clears = 0, status = 400;
  const request = createRequest(() => token, () => clears++, async () => ({
    ok: false, status, json: async () => ({ message: 'failed' }),
  }));
  for (status of [400, 403, 500, 503]) await assert.rejects(request('/profiles', { method: 'POST' }));
  status = 401;
  await assert.rejects(request('/auth/login', { method: 'POST' }));
  assert.equal(clears, 0);
  await assert.rejects(request('/profiles/me'));
  assert.equal(clears, 1);
  token = null;
  await assert.rejects(request('/profiles'));
  assert.equal(clears, 1);
  token = 'old';
  const stale = createRequest(() => token, () => assert.fail('stale logout'), async () => {
    token = 'new';
    return { ok: false, status: 401, json: async () => ({}) };
  });
  await assert.rejects(stale('/profiles/me'), /session changed/);
});
