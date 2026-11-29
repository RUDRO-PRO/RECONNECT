const { withGradleProperties } = require('expo/config-plugins');
module.exports = config => withGradleProperties(config, result => {
  for (const key of ['expo.webp.enabled', 'expo.webp.animated']) {
    const current = result.modResults.find(p => p.key === key);
    if (current) current.value = 'true';
    else result.modResults.push({ type: 'property', key, value: 'true' });
  }
  return result;
});
