import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const root = new URL('../', import.meta.url);
const read = name => readFileSync(new URL(name, root), 'utf8');
test('native routes do not contain embedded websites and every screen uses native components', () => {
  const walk = dir => readdirSync(dir).flatMap(name => { const p = join(dir, name); return statSync(p).isDirectory() ? walk(p) : [p]; });
  const files = walk(fileURLToPath(new URL('src', root)));
  for (const file of files.filter(f => /\.[jt]sx?$/.test(f))) assert.doesNotMatch(readFileSync(file, 'utf8'), /\bWebView\b|react-native-webview|use dom/, file);
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.main, 'expo-router/entry');
  assert.ok(!pkg.dependencies['react-native-webview']);
  for (const route of ['(tabs)/index', '(tabs)/teams', '(tabs)/communities', '(tabs)/inbox', '(tabs)/profile', 'login', 'register', 'forgot-password', 'team', 'chat', 'notifications', 'edit-profile', 'community', 'resource']) assert.match(read(`src/app/${route}.js`), /routeScreen/);
});
test('all bundled Inter weights are real font files and the hero retains its 20-second loop', () => {
  for (const weight of [400, 500, 600, 700, 800, 900]) {
    const font = readFileSync(new URL(`assets/fonts/Inter-${weight}.ttf`, root));
    assert.equal(font.readUInt32BE(0), 0x00010000); assert.ok(font.length > 100000);
    assert.ok(read('src/app/_layout.js').includes(`Inter${weight}:`));
  }
  assert.match(read('src/theme/tokens.js'), /heroLoop: 20000/);
  assert.match(read('../frontend/src/canvas.js'), /const LOOP = 20/);
  assert.match(read('android/gradle.properties'), /expo.webp.animated=true/);
});
