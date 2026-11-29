import test from 'node:test';
import assert from 'node:assert/strict';
import { createClient, mediaUrl, query } from '../src/api/transport.mjs';
import { mergeMessages, cursor } from '../src/lib/messages.mjs';
const ok = data => ({ ok: true, status: 200, json: async () => data });
test('GET coalescing, TTL, mutation invalidation and bearer session isolation', async () => {
  let count = 0, release;
  const client = createClient({ fetcher: async (url, options) => { count++; if (count === 1) await new Promise(r => release = r); return ok({ count, authorization: options.headers.Authorization }); } });
  client.setToken('first');
  const a = client.request('/profiles'), b = client.request('/profiles');
  assert.equal(count, 1); release(); assert.deepEqual(await a, await b);
  await client.request('/profiles'); assert.equal(count, 1);
  await client.request('/profiles', { method: 'POST', body: { fullName: 'Builder' } });
  await client.request('/profiles'); assert.equal(count, 3);
  client.setToken('second'); assert.equal((await client.request('/profiles')).authorization, 'Bearer second');
  assert.equal(count, 4);
});
test('structured unverified errors survive and old-session 401s cannot clear a new session', async () => {
  let release, expired = 0;
  const client = createClient({ onUnauthorized: () => expired++, fetcher: async () => { await new Promise(r => release = r); return { ok: false, status: 401, json: async () => ({ message: 'Expired' }) }; } });
  client.setToken('old'); const request = client.request('/auth/me'); client.setToken('new'); release(); await assert.rejects(request, /Expired/); assert.equal(expired, 0);
  const auth = createClient({ fetcher: async () => ({ ok: false, status: 403, json: async () => ({ code: 'EMAIL_NOT_VERIFIED', email: 'a@valid.test', message: 'Verify' }) }) });
  await assert.rejects(auth.request('/auth/login', { method: 'POST', body: {} }), e => e.code === 'EMAIL_NOT_VERIFIED' && e.email === 'a@valid.test');
});
test('optimistic chat reconciles polling echoes and preserves failed messages and timestamp ties', () => {
  const pending = { _id: 'local', clientMessageId: 'same', senderId: 'u', createdAt: '2026-01-01T00:00:00.000Z', local: true };
  const stored = { ...pending, _id: 'a'.repeat(24), local: undefined };
  const failed = { ...pending, _id: 'failed', clientMessageId: 'other', failed: true };
  const messages = mergeMessages([pending, failed], [stored]);
  assert.equal(messages.length, 2); assert.equal(messages.filter(x => x.clientMessageId === 'same').length, 1);
  assert.deepEqual(cursor(messages), { after: stored.createdAt, afterId: stored._id });
  assert.equal(mergeMessages(messages, [stored]).length, 2);
  assert.equal(mediaUrl('/api/avatars/abc'), 'https://reconnect-network.vercel.app/api/avatars/abc');
  assert.equal(mediaUrl('javascript:alert(1)'), undefined);
  assert.equal(query({ search: 'AI & ML', page: 2 }), '?search=AI%20%26%20ML&page=2');
});
