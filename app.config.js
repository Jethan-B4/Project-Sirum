const fs = require('node:fs');
const path = require('node:path');

// Include only the installed release's changelog for first-launch offline reading.
module.exports = ({ config }) => ({
  ...config,
  // Keep the universal download compressed. An ABI-specific package can load
  // aligned native libraries directly without installing a second copy.
  plugins: config.plugins.map(plugin => {
    const abi = process.env.SIRUM_ANDROID_ABI;
    if (!abi || plugin[0] !== 'expo-build-properties') return plugin;
    if (!['arm64-v8a', 'armeabi-v7a', 'x86_64', 'x86'].includes(abi)) throw new Error('Unsupported Android ABI');
    return [plugin[0], { ...plugin[1], android: {
      ...plugin[1].android, buildArchs: [abi], useLegacyPackaging: false,
    } }];
  }),
  extra: {
    ...config.extra,
    releaseNotes: fs.readFileSync(path.join(__dirname, 'docs', `changelog-v${config.version}.md`), 'utf8').trim(),
  },
});
