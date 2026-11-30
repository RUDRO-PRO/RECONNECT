import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

test('reset countdown runs 01:30 to enabled resend and cleans up on close/back', () => {
  const source = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  let now = 0, tick;
  const button = {}, dialog = { open: true };
  const context = vm.createContext({
    $: id => id === 'auth-dialog' ? dialog : button,
    Date: { now: () => now }, authMode: 'reset', resendUntil: 0, resendTimer: undefined,
    setInterval: fn => { tick = fn; return 1; }, clearInterval: () => { tick = undefined; },
  });
  vm.runInContext(source.slice(source.indexOf('function verificationCountdown('), source.indexOf('function beginVerification(')), context);
  context.verificationCountdown(90, 'reset');
  assert.equal(button.textContent, "Didn't get the email? Resend in 01:30"); assert.equal(button.disabled, true);
  now = 89000; tick(); assert.match(button.textContent, /00:01$/);
  now = 90000; tick(); assert.equal(button.disabled, false); assert.equal(button.textContent, "Didn't get the email? Resend code"); assert.equal(tick, undefined);
  context.verificationCountdown(90, 'reset'); dialog.open = false; tick(); assert.equal(tick, undefined);
  dialog.open = true; context.verificationCountdown(90, 'reset'); context.authMode = 'login'; tick(); assert.equal(tick, undefined);
  context.authMode = 'reset'; context.verificationCountdown(12, 'reset'); assert.match(button.textContent, /00:12$/);
  context.verificationCountdown(0, 'reset'); assert.equal(button.disabled, false); assert.equal(tick, undefined);
});
