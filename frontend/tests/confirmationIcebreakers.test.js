import { test } from 'node:test';
import assert from 'node:assert/strict';
import { confirmRemoval } from '../src/confirmRemoval.js';
import { icebreakers } from '../src/icebreakers.js';

test('named removal defaults to Cancel and resolves true only on explicit confirmation', async () => {
  const original = globalThis.document;
  let dialog, focused;
  const nodes = Object.fromEntries(['h2', 'p', '[data-cancel]', '[data-confirm]'].map(key => [key, { focus() { focused = key; } }]));
  globalThis.document = {
    getElementById: () => dialog,
    body: { append(value) { dialog = value; } },
    createElement: () => ({ setAttribute() {}, querySelector: key => nodes[key], addEventListener(name, fn) { this.closed = fn; }, showModal() { this.open = true; }, close(value) { this.returnValue = value; this.open = false; this.closed(); } }),
  };
  try {
    let answer = confirmRemoval('Architecture diagram');
    assert.equal(focused, '[data-cancel]'); assert.match(nodes.h2.textContent, /Architecture diagram/);
    nodes['[data-cancel]'].onclick(); assert.equal(await answer, false);
    answer = confirmRemoval('Architecture diagram'); nodes['[data-confirm]'].onclick(); assert.equal(await answer, true);
    answer = confirmRemoval('Architecture diagram'); dialog.close(''); assert.equal(await answer, false);
  } finally { globalThis.document = original; }
});
test('three editable icebreakers use recorded context without placeholder claims', () => {
  const chips = icebreakers({ skills: [{ name: 'React' }], headline: 'Frontend engineer' });
  assert.equal(chips.length, 3); assert.match(chips[0], /React/); assert.match(chips[1], /Frontend engineer/);
  assert.ok(icebreakers().every(text => !text.includes('[Role]') && !text.includes('[Top Skill')));
});
