import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contentPage } from '../src/content.js';
import { showcaseCard, projectRow, publicProfile } from '../src/ui.js';
const project = { title: '<A project>', description: 'Project summary', repoUrl: 'https://github.com/example/repo', liveUrl: 'https://example.test', videoUrl: 'https://youtube.com/watch?v=test', thumbnail: 'javascript:alert(1)', builder: { userId: 'owner', fullName: 'Publisher' } };
test('showcase and details are public, page contains eight projects and owner actions retain auth hooks', async () => {
  const calls = [];
  const html = await contentPage('/showcase', { state: { user: null, invitations: [] }, api: async path => { calls.push(path); return Array.from({ length: 8 }, () => project); } });
  assert.deepEqual(calls, ['/projects?limit=8']);
  assert.equal((html.match(/class="showcase-card"/g) || []).length, 8);
  for (const expected of ['data-publish-project', 'data-invite="owner"', '<details>', 'Publisher', 'Live Demo', 'Video']) assert.ok(html.includes(expected));
  assert.ok(!html.includes('javascript:')); assert.ok(html.includes('&lt;A project&gt;'));
});
test('multiple profile projects retain editable video and thumbnail fields and safe rendering', () => {
  const row = projectRow({ ...project, thumbnail: 'https://example.test/image.png' });
  assert.match(row, /data-field="videoUrl"/); assert.match(row, /data-field="thumbnail"/); assert.match(row, /data-project-upload/);
  const state = { user: { id: 'owner' }, invitations: [] };
  const html = publicProfile({ userId: 'owner', fullName: 'Owner', projects: [project, { ...project, title: 'Second project' }] }, state);
  assert.match(html, /Second project/); assert.match(html, /Video demo/);
  assert.match(showcaseCard(project, state), /Your profile/);
  assert.match(showcaseCard({ ...project, thumbnail: 'data:image/jpeg;base64,aGVsbG8=' }, state), /data-project-thumbnail/);
});
