// Signing material never enters the repository or command-line arguments.
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const releaseDir = process.env.RECONNECT_RELEASE_DIR || path.join(os.homedir(), 'Desktop/RECONNECT-ANDROID');
const credentials = JSON.parse(fs.readFileSync(path.join(releaseDir, 'KEYSTORE_CREDENTIALS.txt'), 'utf8'));
const tools = JSON.parse(fs.readFileSync(path.join(os.homedir(), '.bubblewrap/config.json'), 'utf8'));
const sdk = process.env.RECONNECT_ANDROID_SDK_ROOT || tools.androidSdkPath;
const env = { ...process.env, JAVA_HOME: tools.jdkPath, ANDROID_HOME: sdk, ANDROID_SDK_ROOT: sdk,
  RECONNECT_KEYSTORE_PATH: credentials.keystorePath, RECONNECT_STORE_PASSWORD: credentials.keystorePassword, RECONNECT_KEY_PASSWORD: credentials.keyPassword, RECONNECT_KEY_ALIAS: credentials.alias, NODE_ENV: 'production' };
const buildRoot = process.env.RECONNECT_BUILD_ROOT || root;
const command = 'gradlew.bat assembleRelease --no-daemon --max-workers=2 --console=plain -Dorg.gradle.internal.http.connectionTimeout=30000 -Dorg.gradle.internal.http.socketTimeout=30000' + (process.env.RECONNECT_BUILD_INFO ? ' --info --stacktrace' : '');
const result = spawnSync('cmd.exe', ['/d', '/s', '/c', command], { cwd: path.join(buildRoot, 'android'), env, stdio: 'inherit', windowsHide: true });
if (result.status !== 0) process.exit(result.status || 1);
const apk = path.join(buildRoot, 'android/app/build/outputs/apk/release/app-release.apk');
const destination = path.join(releaseDir, 'Reconnect-native-release.apk');
fs.copyFileSync(apk, destination);
console.log(JSON.stringify({ apk: destination, bytes: fs.statSync(destination).size }));
