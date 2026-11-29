import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Exercise the prebuild plugin without generating or replacing the native project.
function applyPlugin(contents) {
  const sandbox = { module: { exports: {} }, require: () => ({
    withAppBuildGradle: (config, action) => { config.modResults = { contents }; return action(config); },
    withGradleProperties: config => config,
  }) };
  vm.runInNewContext(fs.readFileSync(new URL('../plugins/withReleaseSigning.js', import.meta.url), 'utf8'), sandbox);
  return sandbox.module.exports({}).modResults.contents;
}

test('prebuild signs release with the release key and keeps debug signing separate, including repeated prebuilds', () => {
  const template = `android {
    signingConfigs { debug { storeFile file('debug.keystore') } }
    buildTypes {
      debug { signingConfig signingConfigs.debug }
      release { signingConfig signingConfigs.debug }
    }
  }`;
  const result = applyPlugin(template);
  const types = result.slice(result.indexOf('buildTypes'));
  assert.match(types, /debug\s*\{\s*signingConfig signingConfigs.debug/);
  assert.match(types, /release\s*\{\s*signingConfig signingConfigs.release/);
  assert.match(result, /RECONNECT_KEYSTORE_PATH/);
  assert.equal(applyPlugin(result), result);
  const broken = result.replace('debug { signingConfig signingConfigs.debug', 'debug { signingConfig signingConfigs.release')
    .replace('release { signingConfig signingConfigs.release', 'release { signingConfig signingConfigs.debug');
  assert.equal(applyPlugin(broken), result);
});
