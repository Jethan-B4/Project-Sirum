const fs = require('node:fs');
const path = require('node:path');

// Bundle the same guide and release notes that readers see in the repository.
module.exports = ({ config }) => ({
  ...config,
  extra: {
    ...config.extra,
    readerGuide: fs.readFileSync(path.join(__dirname, 'guide', 'reader-guide.md'), 'utf8').trim(),
    releaseNotes: fs.readFileSync(path.join(__dirname, 'docs', `changelog-v${config.version}.md`), 'utf8').trim(),
  },
});
