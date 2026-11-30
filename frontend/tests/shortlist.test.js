import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createShortlist } from '../src/shortlist.js';
import { profileCard, proofBadge } from '../src/ui.js';
test('shortlists persist across reloads, isolate accounts, and survive project index changes', () => {
  const data = new Map(), storage = { getItem: k => data.get(k), setItem: (k, v) => data.set(k, v) };
  const saved = createShortlist(storage), builder = { _id: 'a', fullName: 'Builder' };
  assert.equal(saved.toggle('alice', 'builders', builder), true);
  assert.equal(createShortlist(storage).list('alice', 'builders').length, 1);
  assert.equal(saved.list('bob', 'builders').length, 0);
  const project = { id: 'a:0', title: 'Demo', builder: { userId: 'a' }, repoUrl: 'https://github.com/a/demo' };
  saved.toggle('alice', 'projects', project);
  assert.equal(saved.has('alice', 'projects', { ...project, id: 'a:1' }), true);
  assert.equal(saved.toggle('alice', 'builders', builder), false);
  assert.equal(saved.list('alice', 'builders').length, 0);
});
test('match explanations escape facts and proof pills distinguish submitted links', () => {
  const html = profileCard({ _id: 'a', userId: 'b', fullName: 'Builder', matchBreakdown: { complementarySkills: ['<script>'], yourCoverage: ['Frontend'], candidateCoverage: ['Backend / AI'], sharedDomains: [], availability: 'Ask first', fallback: true } }, { invitations: [] });
  assert.match(html, /Why You Match/); assert.match(html, /No shared domains/); assert.ok(!html.includes('<script>'));
  const proof = proofBadge({ proofVerification: { verified: false, summary: 'Fetched', evidence: { github: { repos: [{ id: 'a/demo', url: 'https://github.com/a/demo', languages: { JavaScript: 100 }, sampledAuthorCommits: 3 }] }, projectLinks: { demos: 2, videos: 1 }, leetcode: { status: 'live', solved: [{ difficulty: 'All', count: 42 }] } } } });
  assert.match(proof, /GitHub: JavaScript/); assert.match(proof, /LeetCode All: 42/); assert.match(proof, /2 submitted demos/); assert.match(proof, /not verified deployments/);
});
