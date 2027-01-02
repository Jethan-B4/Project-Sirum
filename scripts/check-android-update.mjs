// Exercise the installed app's update contract offline, using real APK metadata.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { unzipSync } from 'fflate';
import { inspectUniversalApk } from './android-package.mjs';
import { availableApk } from '../src/features/updates/githubRelease.ts';
import config from '../app.json' with { type: 'json' };

const { version, android } = config.expo;
const previous = process.argv[2];
assert.match(previous ?? '', /^\d+\.\d+\.\d+$/, 'Pass the previous version, e.g. 1.10.0');
const read = path => readFileSync(new URL('../' + path, import.meta.url));

function inspect(expected) {
  const name = 'sirum-' + expected + '.apk';
  const bytes = read('releases/android/' + name);
  // Also cover artifacts produced by EAS, which bypass the local signing checks.
  if (expected === version) inspectUniversalApk(bytes);
  const path = 'assets/app.config';
  let configs = 0;
  let bundles = 0;
  const files = unzipSync(bytes, { filter(entry) {
    if (entry.name === 'assets/index.android.bundle') {
      assert.ok(entry.originalSize > 0, name + ' has an empty Android bundle');
      bundles++;
    }
    if (entry.name !== path) return false;
    configs++;
    return true;
  } });
  assert.equal(configs, 1, name + ' must contain exactly one Expo configuration');
  assert.equal(bundles, 1, name + ' must contain exactly one Android bundle');
  const embedded = JSON.parse(Buffer.from(files[path]).toString('utf8'));
  assert.equal(embedded.version, expected, name);
  assert.equal(embedded.android.package, android.package, name);
  return { name, embedded, size: bytes.length, digest: createHash('sha256').update(bytes).digest('hex') };
}

const baseline = inspect(previous);
const { name, embedded, size, digest } = inspect(version);
assert.equal(embedded.android.versionCode, android.versionCode);
assert.ok(android.versionCode > baseline.embedded.android.versionCode, 'Android version code must increase');
const notes = read('docs/changelog-v' + version + '.md').toString('utf8').trim().replaceAll('\r\n', '\n');
assert.equal(embedded.extra.releaseNotes.trim().replaceAll('\r\n', '\n'), notes);
const guide = read('guide/reader-guide.md').toString('utf8').trim().replaceAll('\r\n', '\n');
assert.ok(embedded.extra.readerGuide?.trim().replaceAll('\r\n', '\n') === guide,
  'Packaged Reader Guide differs from the release source');
const tag = 'v' + version;
const url = `https://github.com/Jethan-B4/Project-Sirum/releases/download/${tag}/${name}`;
const candidate = {
  tag_name: tag,
  body: notes,
  assets: [{ name, browser_download_url: url, size, digest: 'sha256:' + digest, state: 'uploaded' }],
};
assert.deepEqual(availableApk(candidate, previous), { version, url, size, digest, notes });
assert.equal(availableApk(candidate, version), null);
console.log(`Offline update check passed for ${previous} → ${version}. No self-update offered.`);
console.log(name, size, 'bytes', 'SHA-256', digest);
