const fs = require('node:fs');
const path = require('node:path');

// Include only the installed release's changelog for first-launch offline reading.
module.exports = ({ config }) => ({
  ...config,
  extra: {
    ...config.extra,
    releaseNotes: fs.readFileSync(path.join(__dirname, 'docs', `changelog-v${config.version}.md`), 'utf8').trim(),
  },
});
