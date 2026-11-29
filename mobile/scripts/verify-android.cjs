const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');

const releaseDir = process.env.RECONNECT_RELEASE_DIR || path.join(os.homedir(), 'Desktop/RECONNECT-ANDROID');
const apk = process.argv[2] || path.join(releaseDir, 'Reconnect-native-release.apk');
const config = JSON.parse(fs.readFileSync(path.join(os.homedir(), '.bubblewrap/config.json'), 'utf8'));
const credentials = JSON.parse(fs.readFileSync(path.join(releaseDir, 'KEYSTORE_CREDENTIALS.txt'), 'utf8'));
const versions = fs.readdirSync(path.join(config.androidSdkPath, 'build-tools')).filter(v => /^\d+(\.\d+)+$/.test(v));
versions.sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
const buildTools = path.join(config.androidSdkPath, 'build-tools', versions[0]);
const run = (binary, args, options = {}) => execFileSync(binary, args, { encoding: 'utf8', windowsHide: true, ...options });
const signature = run(path.join(config.jdkPath, 'bin/java.exe'), ['-jar', path.join(buildTools, 'lib/apksigner.jar'), 'verify', '--verbose', '--print-certs', apk]);
const actual = signature.match(/Signer #1 certificate SHA-256 digest: ([a-f0-9]+)/i)?.[1].toLowerCase();
const key = run(path.join(config.jdkPath, 'bin/keytool.exe'), ['-J-Duser.language=en', '-list', '-v', '-keystore', credentials.keystorePath, '-alias', credentials.alias, '-storepass:env', 'RECONNECT_VERIFY_PASSWORD'], { env: { ...process.env, RECONNECT_VERIFY_PASSWORD: credentials.keystorePassword } });
const expected = key.match(/SHA256:\s*([A-F0-9:]+)/i)?.[1].replaceAll(':', '').toLowerCase();
if (!actual || actual !== expected) throw Error('The APK signer does not match the existing release keystore.');
const badging = run(path.join(buildTools, 'aapt.exe'), ['dump', 'badging', apk]);
if (!badging.includes("package: name='com.rudro.reconnect'")) throw Error('Unexpected Android application ID.');
if (badging.includes('application-debuggable')) throw Error('The release APK must not be debuggable.');
const contents = run(path.join(config.jdkPath, 'bin/jar.exe'), ['tf', apk]);
for (const entry of ['assets/index.android.bundle', ...['arm64-v8a', 'armeabi-v7a'].flatMap(abi =>
  ['libhermesvm.so', 'libappmodules.so', 'libreactnative.so', 'libc++_shared.so'].map(library => `lib/${abi}/${library}`))]) {
  if (!contents.includes(entry)) throw Error(`Standalone native APK is missing ${entry}.`);
}
const report = {
  apk, bytes: fs.statSync(apk).size,
  sha256: crypto.createHash('sha256').update(fs.readFileSync(apk)).digest('hex'),
  packageId: 'com.rudro.reconnect', certificateSha256: actual,
  signatureVerified: true, matchesExistingKeystore: true, debuggable: false,
  embeddedBundle: true, architectures: ['arm64-v8a', 'armeabi-v7a'], verifiedAt: new Date().toISOString(),
};
fs.writeFileSync(path.join(releaseDir, 'native-release-verification.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
