const { withAppBuildGradle, withGradleProperties } = require('expo/config-plugins');
module.exports = function withReleaseSigning(config) {
  config = withAppBuildGradle(config, config => {
    let source = config.modResults.contents;
    if (!source.includes('RECONNECT_KEYSTORE_PATH')) {
      source = source.replace('signingConfigs {', `signingConfigs {
        release {
            def releaseStore = System.getenv('RECONNECT_KEYSTORE_PATH')
            if (releaseStore) storeFile file(releaseStore)
            storePassword System.getenv('RECONNECT_STORE_PASSWORD')
            keyAlias System.getenv('RECONNECT_KEY_ALIAS') ?: 'android'
            keyPassword System.getenv('RECONNECT_KEY_PASSWORD')
        }`);
    }
    // Scope replacements to buildTypes: signingConfigs also contains release {}.
    source = source.replace(/(buildTypes\s*\{\s*debug\s*\{\s*signingConfig signingConfigs\.)\w+/, '$1debug');
    source = source.replace(/(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?signingConfig signingConfigs\.)\w+/, '$1release');
    config.modResults.contents = source;
    return config;
  });
  return withGradleProperties(config, config => {
    const values = { reactNativeArchitectures: 'arm64-v8a,armeabi-v7a', 'expo.useLegacyPackaging': 'true', 'org.gradle.parallel': 'false', 'org.gradle.workers.max': '2' };
    for (const [key, value] of Object.entries(values)) {
      config.modResults = config.modResults.filter(p => p.key !== key);
      config.modResults.push({ type: 'property', key, value });
    }
    return config;
  });
};
