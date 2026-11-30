import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { connectionPage, connectionRow } from '../src/connections.js';
test('125 connections paginate and filter by name, role and email without losing entries', () => {
  const people = Array.from({ length: 125 }, (_, i) => ({ id: String(i), name: `Builder ${String(i).padStart(3, '0')}`, headline: i % 2 ? 'Frontend Engineer' : 'Backend Engineer', email: `builder${i}@example.test` }));
  assert.equal(connectionPage(people).items.length, 20);
  assert.equal(connectionPage(people, '', 7).items.length, 5);
  assert.equal(connectionPage(people, '', 99).page, 7);
  assert.equal(connectionPage(people, 'frontend').total, 62);
  assert.equal(connectionPage(people, 'Builder 124').items[0].id, '124');
  assert.equal(connectionPage(people, 'builder37@example.test').items[0].id, '37');
  assert.equal(connectionPage(people, 'no match').total, 0);
});
test('profile action uses profile ID, messaging uses user ID, and unsafe names are escaped', () => {
  const html = connectionRow({ id: 'user', profileId: 'a'.repeat(24), name: '<script>', email: 'a@example.test' });
  assert.match(html, /data-message="user"/);
  assert.ok(html.includes('/profile/' + 'a'.repeat(24)));
  assert.match(html, /View Profile/); assert.match(html, /&lt;script&gt;/);
  assert.match(connectionRow({ id: 'user', name: 'Deleted profile' }), /Profile unavailable/);
});
test('remove opens a named prompt; Cancel sends nothing; Confirm sends reason and note', async () => {
  const source = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const block = source.slice(source.indexOf('// Removal reasons'), source.indexOf('// Project submissions'));
  const elements = new Map(), listeners = {}, sent = [];
  const button = { disabled: false };
  const $ = id => { if (!elements.has(id)) elements.set(id, { open: false, textContent: '', focus() {}, reset() {}, showModal() { this.open = true; }, close() { this.open = false; }, querySelector: () => button }); return elements.get(id); };
  const context = vm.createContext({ $, document: { body: { insertAdjacentHTML(position, html) { assert.match(html, />Confirm</); assert.match(html, /name="reason" required/); } }, addEventListener: (name, fn) => { listeners[name] = fn; } },
    state: { user: { id: 'me' }, token: 'token', invitations: [] }, connectionPeople: [{ id: 'other', name: 'Alex' }], connectionRevision: 0,
    FormData: class { *[Symbol.iterator]() { yield ['reason', 'No longer collaborating']; yield ['note', 'Finished']; } },
    send: async (...args) => { sent.push(args); }, renderConnections() {}, renderProfiles() {}, renderViewedProfile() {}, social: { forgetConnection() {} }, refreshNotifications: async () => {}, toast() {},
  });
  vm.runInContext(block, context);
  const click = () => listeners.click({ target: { closest: () => ({ dataset: { removeConnection: 'other' } }) } });
  click(); assert.equal($('remove-connection').open, true); assert.match($('remove-connection-prompt').textContent, /remove Alex/); assert.equal(sent.length, 0);
  $('cancel-remove-connection').onclick(); assert.equal($('remove-connection').open, false); assert.equal(sent.length, 0);
  click(); await $('remove-connection-form').onsubmit({ preventDefault() {}, target: $('remove-connection-form') });
  assert.equal(sent.length, 1); assert.equal(sent[0][0], '/connections/other'); assert.equal(sent[0][1].note, 'Finished'); assert.equal(sent[0][2], 'DELETE');
  assert.equal(context.connectionPeople.length, 0); assert.equal($('remove-connection').open, false);
});
