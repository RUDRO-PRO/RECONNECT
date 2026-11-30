import { replyMarkup } from '../src/replies.js';
import { mergeMessages, cursorQuery } from "../src/messages.js";
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { escape, squadRing } from '../src/ui.js';
test('workspace sends optimistically, reconciles polling, preserves drafts, and cleans up polling', async () => {
  const elements = new Map(), timers = new Map(), listeners = new Map(); let timerId = 0, resolveSend; const sent = [];
  const $ = id => {
    if (!elements.has(id)) elements.set(id, { dataset: {}, innerHTML: '', textContent: '', hidden: false, open: false, value: '', style: {}, scrollHeight: 100, scrollTop: 0, clientHeight: 100,
      elements: Object.fromEntries(['idea', 'stack', 'text', 'image', 'title', 'caption', 'imageUrl', 'progressPercent', 'currentSprintGoal', 'assigneeName'].map(name => [name, { value: '', files: [] }])),
      reset() { for (const el of Object.values(this.elements)) { el.value = ''; el.files = []; } },
      insertAdjacentHTML() {}, replaceChildren() { this.innerHTML = ''; }, setAttribute() {}, addEventListener() {}, querySelector() { return { disabled: false }; },
      showModal() { this.open = true; }, close() { this.open = false; },
    }); return elements.get(id);
  };
  const document = { hidden: false, body: { insertAdjacentHTML() {} }, querySelector: () => ({ setAttribute() {} }), addEventListener: (name, fn) => listeners.set(name, fn) };
  const state = { user: { id: 'me', name: 'Builder' }, token: 'token' };
  const result = { name: 'Khichuri', event: 'Hackathon', members: [{ name: 'Builder' }], messages: [], milestones: [], assets: [], projectState: 'Ideation', progressPercent: 0 };
  const context = vm.createContext({ $, document, squadRing, replyMarkup, installReplies: () => ({ get: () => ({}), clear() {} }), mergeMessages, cursorQuery, escape, avatar: () => '', safeUrl: () => '', crypto: { randomUUID: () => 'client-1' }, setTimeout: (fn, delay) => { timers.set(++timerId, { fn, delay }); return timerId; }, clearTimeout: id => timers.delete(id) });
  const source = readFileSync(new URL('../src/teamWorkspace.js', import.meta.url), 'utf8').replace(/^import .*;\r?\n/gm, '').replace('export function', 'function');
  vm.runInContext(source, context);
  const ui = context.installTeamWorkspace({ state, api: async path => structuredClone(path.includes('/messages') ? result.messages : result), send: (path, body, method) => { sent.push({ path, body, method }); return new Promise(resolve => { resolveSend = resolve; }); }, toast() {} });
  await ui.open('team'); assert.equal(timers.size, 0); assert.equal(typeof ui.activePoll(), 'function');
  const form = $('workspace-compose'); form.elements.text.value = '<hello>';
  const sending = form.onsubmit({ preventDefault() {}, target: form });
  assert.match($('workspace-feed').innerHTML, /&lt;hello&gt;/); assert.match($('workspace-feed').innerHTML, /Sending/);
  const saved = { _id: 'saved', clientMessageId: 'client-1', text: '<hello>', senderId: 'me', senderName: 'Builder', createdAt: new Date().toISOString() };
  result.messages = [saved]; await ui.activePoll()();
  assert.equal(($('workspace-feed').innerHTML.match(/&lt;hello&gt;/g) || []).length, 1);
  resolveSend(saved); await sending; assert.equal(($('workspace-feed').innerHTML.match(/&lt;hello&gt;/g) || []).length, 1);
  $('workspace-goal').elements.currentSprintGoal.value = 'Unsaved draft'; $('workspace-goal').oninput();
  await ui.activePoll()(); assert.equal($('workspace-goal').elements.currentSprintGoal.value, 'Unsaved draft');
  assert.equal(timers.size, 0); // Scheduling belongs exclusively to the shared poller.
  await listeners.get('click')({ target: { closest: () => ({ dataset: { workTab: 'progress' } }) } });
  assert.equal($('workspace-progress').hidden, false); assert.equal($('workspace-chat').hidden, true);
  const stageButton = { dataset: { workStage: '0' } };
  const stageChange = listeners.get('click')({ target: { closest: () => stageButton } });
  assert.equal(sent.at(-1).body.projectState, 'Ideation'); assert.equal(stageButton.disabled, true);
  resolveSend({}); await stageChange; assert.equal(stageButton.disabled, false);
  const ideation = $('workspace-ideation'); ideation.elements.idea.value = 'A team demo'; ideation.elements.stack.value = 'JS';
  const generating = ideation.onsubmit({ preventDefault() {}, target: ideation });
  resolveSend({ source: 'ai', summary: '<unsafe>', steps: [{ stage: 'Ideation', action: 'Interview users' }], suggestedPercent: 50, basis: '1/2 completed' });
  await generating; assert.match($('workspace-ai-result').innerHTML, /&lt;unsafe&gt;/);
  $('workspace-apply-ai').onclick(); assert.equal($('workspace-goal').elements.progressPercent.value, 50);
  assert.equal($('workspace-goal').elements.currentSprintGoal.value, 'Unsaved draft');
  ui.reset(); assert.equal($('workspace').open, false);
});
