import { test } from 'node:test';
import assert from 'node:assert/strict';
import { proofBadge, squadRing } from '../src/ui.js';
test('proof badges distinguish unverified claims, escape AI text and disclose account ownership limits', () => {
  assert.match(proofBadge({}), /Role not verified/);
  const html = proofBadge({ proofVerification: { verified: true, role: 'Frontend Engineer', summary: '<script>bad</script>', checkedAt: new Date().toISOString(), confidence: .8, ownership: 'Ownership not confirmed', evidence: { github: { repos: [] }, leetcode: { status: 'unavailable' } } } }, true);
  assert.match(html, /public evidence checked/); assert.match(html, /80%/); assert.match(html, /Ownership not confirmed/);
  assert.ok(!html.includes('<script>')); assert.match(html, /unavailable/);
});
test('monochrome score ring is bounded, accessible, and includes the breakdown', () => {
  const html = squadRing({ score: 90, suggestion: '<improve>', breakdown: { coverage: 60, complementarySkills: 20, proofSignals: 10 } });
  assert.match(html, /90 out of 100/); assert.match(html, /--score:90%/); assert.match(html, /Coverage 60\/60/); assert.match(html, /&lt;improve&gt;/);
  assert.match(squadRing({ score: 500 }), /100 out of 100/);
});
